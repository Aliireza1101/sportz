import "reflect-metadata";
import express from "express";
import { rateLimit } from "express-rate-limit";

import http from "http";

import matchesRouter from "./routes/matches.js";
import commentaryRouter from "./routes/commentary.js";
import homeRouter from "./routes/home.js";
import { attachWebSocketServer } from "./ws/server.js";

const PORT = Number(process.env.PORT || 3000);
const app = express();
const server = http.createServer(app);

// Rate Limit implementation
const limiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minutes
    limit: 30, // 30 requests per window
    standardHeaders: "draft-8",
    legacyHeaders: false,
});

app.use(limiter);

app.use(express.json());

app.get("/", homeRouter);
app.use("/matches", matchesRouter);
app.use("/matches/:id/commentary", commentaryRouter);

const { broadcastMatchCreated, broadcastCommentary } =
    attachWebSocketServer(server);
app.locals.broadcastMatchCreated = broadcastMatchCreated;
app.locals.broadcastCommentary = broadcastCommentary;

server.listen(PORT, () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
    console.log(`WebSocket is running on ws://0.0.0.0:${PORT}/ws`);
});
