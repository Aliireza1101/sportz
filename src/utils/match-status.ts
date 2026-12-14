import type { matches } from "../db/schema.js";
import { MATCH_STATUS } from "../validation/matches.js";

export type Match = typeof matches.$inferSelect;
export type MatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

function toDate(value: Date | string): Date {
    return value instanceof Date ? value : new Date(value);
}

export function getMatchStatus(
    startTime: Date | string,
    endTime: Date | string | null,
    now: Date = new Date(),
): MatchStatus | null {
    const start = toDate(startTime);
    const startMs = start.getTime();
    const nowMs = now.getTime();

    if (Number.isNaN(startMs) || Number.isNaN(nowMs)) {
        return null;
    }

    if (nowMs < startMs) {
        return MATCH_STATUS.SCHEDULED;
    }

    if (endTime === null) {
        return MATCH_STATUS.LIVE;
    }

    const endMs = toDate(endTime).getTime();
    if (Number.isNaN(endMs)) {
        return null;
    }

    if (nowMs >= endMs) {
        return MATCH_STATUS.FINISHED;
    }

    return MATCH_STATUS.LIVE;
}

export async function syncMatchStatus(
    match: Match,
    updateStatus: (status: MatchStatus) => Promise<void> | void,
    now: Date = new Date(),
): Promise<MatchStatus> {
    const nextStatus = getMatchStatus(match.startTime, match.endTime, now);
    if (nextStatus === null || match.status === nextStatus) {
        return match.status;
    }

    await updateStatus(nextStatus);
    match.status = nextStatus;

    return match.status;
}
