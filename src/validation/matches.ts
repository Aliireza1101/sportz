import { z } from "zod";

export const MATCH_STATUS = {
    SCHEDULED: "scheduled",
    LIVE: "live",
    FINISHED: "finished",
} as const;

const isoDateString = (field: string) =>
    z.string().refine((value) => z.iso.datetime({ offset: true }).safeParse(value).success, {
        message: `${field} must be a valid ISO 8601 date string`,
    });

export const listMatchesQuerySchema = z.object({
    limit: z.coerce.number().int().positive().max(100).optional(),
});

export const matchIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
});

export const createMatchSchema = z
    .object({
        sport: z.string().trim().min(1),
        homeTeam: z.string().trim().min(1),
        awayTeam: z.string().trim().min(1),
        startTime: isoDateString("startTime"),
        endTime: isoDateString("endTime"),
        homeScore: z.coerce.number().int().nonnegative().optional(),
        awayScore: z.coerce.number().int().nonnegative().optional(),
    })
    .superRefine(({ startTime, endTime }, ctx) => {
        const start = Date.parse(startTime);
        const end = Date.parse(endTime);

        if (Number.isNaN(start) || Number.isNaN(end)) return;

        if (end <= start) {
            ctx.addIssue({
                code: "custom",
                message: "endTime must be chronologically after startTime",
                path: ["endTime"],
            });
        }
    });

export const updateScoreSchema = z.object({
    homeScore: z.coerce.number().int().nonnegative(),
    awayScore: z.coerce.number().int().nonnegative(),
});

export type ListMatchesQuery = z.infer<typeof listMatchesQuerySchema>;
export type MatchIdParam = z.infer<typeof matchIdParamSchema>;
export type CreateMatchInput = z.infer<typeof createMatchSchema>;
export type UpdateScoreInput = z.infer<typeof updateScoreSchema>;
