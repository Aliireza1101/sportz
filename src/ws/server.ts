import { WebSocket, WebSocketServer } from "ws";
import { matches } from "../db/schema.js";

interface JsonPayload {
    [key: string]: unknown;
}

type Match = typeof matches.$inferSelect;

const MAX_CLIENTS = 100;
const MAX_BUFFERED_BYTES = 1024 * 1024;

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
    const wss = new WebSocketServer({
        server,
        path: "/ws",
        maxPayload: 1024 * 1024,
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
