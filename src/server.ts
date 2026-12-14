import "reflect-metadata";
import express from "express";
import http from "http";
import matchesRouter from "./routes/matches.js";
import homeRouter from "./routes/home.js";
import { attachWebSocketServer } from "./ws/server.js";

const PORT = Number(process.env.PORT || 3000);
const app = express();
const server = http.createServer(app);

app.use(express.json());

app.get("/", homeRouter);
app.use("/matches", matchesRouter);

app.locals.broadcastMatchCreated = attachWebSocketServer(server);

server.listen(PORT, () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
    console.log(`WebSocket is running on ws://0.0.0.0:${PORT}/ws`);
});
