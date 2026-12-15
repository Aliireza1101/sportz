import { WebSocket, WebSocketServer } from "ws";
import { MemoryStore, rateLimit } from "express-rate-limit";
import { matches } from "../db/schema.js";

interface JsonPayload {
    [key: string]: unknown;
}

type Match = typeof matches.$inferSelect;

const MAX_CLIENTS = 100;
const MAX_BUFFERED_BYTES = 1024 * 1024;
const WS_UPGRADE_WINDOW_MS = 2000;
const MAX_WS_UPGRADES_PER_WINDOW = 5;

function sendJson(socket: WebSocket, payload: JsonPayload) {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > MAX_BUFFERED_BYTES) {
        socket.terminate();
        return;
    }
    socket.send(JSON.stringify(payload));
}

function broadcast(wss: WebSocketServer, payload: JsonPayload) {
    for (const client of wss.clients) {
        sendJson(client, payload)
    }
}

export function attachWebSocketServer(server: import("node:http").Server){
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
            const ip = req.socket.remoteAddress ?? "unknown";
            try {
                const { totalHits } = await wsUpgradeStore.increment(ip);
                if (totalHits > MAX_WS_UPGRADES_PER_WINDOW) {
                    cb(false, 429, "Too many websocket connections, try again later");
                    return;
                }
                cb(true);
            } catch (error) {
                console.error(error);
                cb(false, 500, "Internal server error");
            }
        },
    });

    wss.on("connection", (socket) => {
        if (wss.clients.size > MAX_CLIENTS) {
            socket.close(1013, "Server busy, try again later");
            return;
        }
        sendJson(socket, { type: "welcome" });
        socket.on("error", console.error);
    });

    function broadcastMatchCreated(match: Match) {
        broadcast(wss, { type: "match_created", data: match });
    }

    return broadcastMatchCreated;
}
