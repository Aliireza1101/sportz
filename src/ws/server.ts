import { WebSocket, WebSocketServer } from "ws";
import { MemoryStore, rateLimit } from "express-rate-limit";
import { commentary, matches } from "../db/schema.js";

interface JsonPayload {
    [key: string]: unknown;
}

type Match = typeof matches.$inferSelect;
type Commentary = typeof commentary.$inferSelect;

type SubWebSocket = WebSocket & {
    subscriptions: Set<number>;
};

const MAX_CLIENTS = 100;
const MAX_BUFFERED_BYTES = 1024 * 1024;
const WS_UPGRADE_WINDOW_MS = 2000;
const MAX_WS_UPGRADES_PER_WINDOW = 5;

const matchSubscribers = new Map();

function subscribe(matchId: number, socket: SubWebSocket) {
    if (!matchSubscribers.has(matchId)) {
        matchSubscribers.set(matchId, new Set());
    }

    matchSubscribers.get(matchId).add(socket);
}

function unsubscribe(matchId: number, socket: SubWebSocket) {
    const subscribers = matchSubscribers.get(matchId);

    subscribers.delete(socket);

    if (subscribers.size === 0) {
        matchSubscribers.delete(matchId);
    }
}

function cleanUpSubscriptions(socket: SubWebSocket) {
    for (const matchId of socket.subscriptions) {
        unsubscribe(matchId, socket);
    }
}

function broadcastToMatch(matchId: number, payload: JsonPayload) {
    const subscribers = matchSubscribers.get(matchId);
    if (!subscribers || subscribers.size === 0) return;

    for (const socket of subscribers) {
        sendJson(socket, payload);
    }
}

function handleMessage(socket: SubWebSocket, data: WebSocket.Data) {
    let message;

    try {
        message = JSON.parse(data.toString());
    } catch (err) {
        sendJson(socket, { type: "error", message: "Invalid JSON" });
        return;
    }

    if (message.type == "subscribe" && Number.isInteger(message.matchId)) {
        subscribe(message.matchId, socket);
        socket.subscriptions.add(message.matchId);
        sendJson(socket, { type: "subscribed", matchId: message.matchId });
        return;
    }

    if (message.type == "unsubscribe" && Number.isInteger(message.matchId)) {
        unsubscribe(message.matchId, socket);
        socket.subscriptions.delete(message.matchId);
        sendJson(socket, { type: "unsubscribe", matchId: message.matchId });
        return;
    }
}

function sendJson(socket: WebSocket, payload: JsonPayload) {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
        socket.terminate();
        return;
    }
    socket.send(JSON.stringify(payload));
}

function broadcastToAll(wss: WebSocketServer, payload: JsonPayload) {
    for (const client of wss.clients) {
        sendJson(client, payload);
    }
}

export function attachWebSocketServer(server: import("node:http").Server) {
    const wsUpgradeStore = new MemoryStore();
    // Initializes the store (window + cleanup timer). The returned middleware
    // is unused: WS upgrades bypass Express, so the store is driven manually
    // from verifyClient below.
    rateLimit({
        windowMs: WS_UPGRADE_WINDOW_MS,
        limit: MAX_WS_UPGRADES_PER_WINDOW,
        store: wsUpgradeStore,
    });

    const wss = new WebSocketServer({
        server,
        path: "/ws",
        maxPayload: 1024 * 1024,
        verifyClient: async ({ req }, cb) => {
            if (wss.clients.size > MAX_CLIENTS) {
                cb(false, 1013, "Server busy, try again later");
                return;
            }
            const ip = req.socket.remoteAddress ?? "unknown";
            try {
                const { totalHits } = await wsUpgradeStore.increment(ip);
                if (totalHits > MAX_WS_UPGRADES_PER_WINDOW) {
                    cb(
                        false,
                        429,
                        "Too many websocket connections, try again later",
                    );
                    return;
                }
                cb(true);
            } catch (error) {
                console.error(error);
                cb(false, 500, "Internal server error");
            }
        },
    });

    wss.on("connection", (socket: SubWebSocket) => {
        socket.subscriptions = new Set();
        sendJson(socket, { type: "welcome" });

        socket.on("message", (data) => {
            handleMessage(socket, data);
        });

        socket.on("error", (err) => {
            console.error(err);
            socket.terminate();
        });

        socket.on("close", () => {
            cleanUpSubscriptions(socket);
        });
    });

    function broadcastMatchCreated(match: Match) {
        broadcastToAll(wss, { type: "match_created", data: match });
    }

    function broadcastCommentary(matchId: number, comment: Commentary) {
        broadcastToMatch(matchId, { type: "commentary", data: comment });
    }

    return { broadcastMatchCreated, broadcastCommentary };
}
