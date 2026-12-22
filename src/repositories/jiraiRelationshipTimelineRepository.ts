import {
    commands,
    type FeedCursorInput,
    type FeedRowOutput
} from '@/platform/tauri/bindings';
import { DAY_MS } from '@/shared/constants/time';

const PAGE_SIZE = 1000;

export async function timelineBounds(
    userId: string
): Promise<[string | null, string | null]> {
    const [first, last] = await commands.appRelationshipTimelineBounds(userId);
    return [first ?? null, last ?? null];
}

export async function timelineRange(
    userId: string,
    fromDay: number,
    toDay: number,
    signal?: AbortSignal
): Promise<FeedRowOutput[]> {
    const rows: FeedRowOutput[] = [];
    let cursor: FeedCursorInput | null = null;
    const from = new Date(fromDay * DAY_MS).toISOString();
    const to = new Date(toDay * DAY_MS).toISOString();
    while (true) {
        const page: FeedRowOutput[] =
            await commands.appRelationshipTimelineRange(
                userId,
                from,
                to,
                PAGE_SIZE,
                cursor
            );
        signal?.throwIfAborted();
        rows.push(...page);
        if (page.length < PAGE_SIZE) return rows;
        const last = page[page.length - 1];
        if (!last.created_at || last.rowId == null || last.sourceRank == null)
            throw new Error('Missing timeline cursor');
        cursor = {
            createdAt: last.created_at,
            rowId: last.rowId,
            sourceRank: last.sourceRank
        };
    }
}
