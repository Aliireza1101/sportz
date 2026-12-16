import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import {
    createCommentarySchema,
    listCommentaryQuerySchema,
} from "../validation/commentary.js";
import { matchIdParamSchema } from "../validation/matches.js";
import { commentary } from "../db/schema.js";
import { db } from "../db/db.js";
import { desc, eq } from "drizzle-orm";

const MAX_LIMIT = 100 as const;

export const listCommentary = async (req: Request, res: Response) => {
    const paramsResult = matchIdParamSchema.safeParse(req.params);
    if (!paramsResult.success) {
        return res.status(400).json({
            status: "failed",
            error: "Invalid match ID",
            details: paramsResult.error.issues,
        });
    }

    const queryResult = listCommentaryQuerySchema.safeParse(req.query);
    if (!queryResult.success) {
        return res.status(400).json({
            status: "failed",
            error: "Invalid query",
            details: queryResult.error.issues,
        });
    }

    const limit = Math.min(queryResult.data.limit ?? MAX_LIMIT, MAX_LIMIT);

    try {
        const data = await db
            .select()
            .from(commentary)
            .where(eq(commentary.matchId, paramsResult.data.id))
            .orderBy(desc(commentary.createdAt))
            .limit(limit);

        return res.status(200).json({ status: "success", data });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            status: "failed",
            error: "failed to list commentary",
        });
    }
};

export const createCommentary = async (req: Request, res: Response) => {
    const paramsResult = matchIdParamSchema.safeParse(req.params);
    if (!paramsResult.success) {
        return res.status(400).json({
            status: "failed",
            error: "Invalid match ID",
            details: paramsResult.error.issues,
        });
    }

    const bodyResult = createCommentarySchema.safeParse(req.body);

    if (!bodyResult.success) {
        return res.status(400).json({
            status: "failed",
            error: "Invalid commentary payload",
            details: bodyResult.error.issues,
        });
    }

    try {
        const [created] = await db
            .insert(commentary)
            .values({
                matchId: paramsResult.data.id,
                ...bodyResult.data,
            })
            .returning();

        if (res.app.locals.broadcastCommentary) {
            res.app.locals.broadcastCommentary(created?.matchId, created);
        }

        return res.status(201).json({ status: "success", commentary: created });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            status: "failed",
            error: "failed to create commentary",
        });
    }
};
