import { invoke } from '@tauri-apps/api/core';

import type { FeedRowOutput } from '@/platform/tauri/bindings';
import { DAY_MS } from '@/shared/constants/time';

const PAGE_SIZE = 1000;

export async function timelineBounds(
    userId: string
): Promise<[string | null, string | null]> {
    return invoke('app__relationship_timeline_bounds', { userId });
}

export async function timelineRange(
    userId: string,
    fromDay: number,
    toDay: number,
    signal?: AbortSignal
): Promise<FeedRowOutput[]> {
    const rows: FeedRowOutput[] = [];
    let cursor: {
        createdAt: string;
        rowId: number;
        sourceRank: number;
    } | null = null;
    while (true) {
        const page: FeedRowOutput[] = await invoke(
            'app__relationship_timeline_range',
            {
                userId,
                from: new Date(fromDay * DAY_MS).toISOString(),
                to: new Date(toDay * DAY_MS).toISOString(),
                limit: PAGE_SIZE,
                cursor
            }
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
