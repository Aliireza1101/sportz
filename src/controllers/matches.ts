import type { NextFunction, Response, Request } from "express";
import {
    createMatchSchema,
    listMatchesQuerySchema,
} from "../validation/matches.js";
import { matches } from "../db/schema.js";
import { db } from "../db/db.js";
import { getMatchStatus } from "../utils/match-status.js";
import { desc } from "drizzle-orm";

const MAX_LIMIT = 100 as const;

export const listMatches = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    const parsed = listMatchesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({
            status: "failed",
            error: "invalid query",
            details: parsed.error.issues,
        });
    }
    const limit = Math.min(parsed.data.limit ?? 50, MAX_LIMIT);
    try {
        const data = await db
            .select()
            .from(matches)
            .orderBy(desc(matches.createdAt))
            .limit(limit);
        res.status(200).json({ status: "success", data });
    } catch (err) {
        return res.status(500).json({
            status: "failed",
            error: "failed to list matches",
        });
    }
};

export const createMatch = async (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    const parsed = createMatchSchema.safeParse(req.body);

    if (!parsed.success) {
        return res.status(400).json({
            status: "failed",
            error: "invalid payload",
            details: parsed.error.issues,
        });
    }

    try {
        const [event] = await db
            .insert(matches)
            .values({
                ...parsed.data,
                startTime: new Date(parsed.data.startTime),
                endTime: new Date(parsed.data.endTime),
                homeScore: parsed.data.homeScore ?? 0,
                awayScore: parsed.data.awayScore ?? 0,
                status:
                    getMatchStatus(
                        parsed.data.startTime,
                        parsed.data.endTime,
                    ) ?? "scheduled",
            })
            .returning();
        if (res.app.locals.broadcastMatchCreated) {
            res.app.locals.broadcastMatchCreated(event);
        }

        return res.status(201).json({ status: "success", match: event });
    } catch (err) {
        console.log(err);
        return res.status(500).json({
            status: "failed",
            error: "failed to create match",
        });
    }
};
