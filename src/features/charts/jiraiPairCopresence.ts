import type {
    JiraiPairRow,
    JiraiPairLocation
} from '@/platform/tauri/bindings';
import { isRealInstance } from '@/shared/utils/location';

export type PairRow = {
    location: string;
    worldName: string;
    startMs: number;
    endMs: number;
    overlapMs: number;
    leftStartMs: number;
    leftEndMs: number;
    rightStartMs: number;
    rightEndMs: number;
    nameMatched?: boolean;
    source?: string;
};

type Person = { id: string; label: string };
type Span = {
    location: string;
    startMs: number;
    endMs: number;
    nameMatched: boolean;
};

export function logSpans(
    rows: readonly JiraiPairRow[],
    person: Person
): Span[] {
    const pending = new Map<
        string,
        { startMs: number; nameMatched: boolean }
    >();
    const spans: Span[] = [];
    for (const row of [...rows].sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    )) {
        const id = (row.userId || '').trim();
        const byName =
            !id &&
            !!person.label &&
            person.label !== person.id &&
            row.displayName === person.label;
        if ((id !== person.id && !byName) || !isRealInstance(row.location))
            continue;
        const at = Date.parse(row.createdAt);
        if (!Number.isFinite(at)) continue;
        if (row.type === 'OnPlayerJoined') {
            pending.set(row.location, { startMs: at, nameMatched: byName });
            continue;
        }
        if (row.type !== 'OnPlayerLeft') continue;
        const joined = pending.get(row.location);
        const duration = Number(row.time);
        const startMs = duration > 0 ? at - duration : (joined?.startMs ?? at);
        if (startMs < at)
            spans.push({
                location: row.location,
                startMs,
                endMs: at,
                nameMatched: byName || Boolean(joined?.nameMatched)
            });
        pending.delete(row.location);
    }
    return spans;
}

export function logOverlaps(left: Span[], right: Span[]): PairRow[] {
    const result: PairRow[] = [];
    const byRoom = new Map<string, Span[]>();
    for (const span of right) {
        const room = byRoom.get(span.location) ?? [];
        room.push(span);
        byRoom.set(span.location, room);
    }
    for (const a of left)
        for (const b of byRoom.get(a.location) ?? []) {
            const startMs = Math.max(a.startMs, b.startMs),
                endMs = Math.min(a.endMs, b.endMs);
            if (endMs <= startMs) continue;
            result.push({
                location: a.location,
                worldName: '',
                startMs,
                endMs,
                overlapMs: endMs - startMs,
                leftStartMs: a.startMs,
                leftEndMs: a.endMs,
                rightStartMs: b.startMs,
                rightEndMs: b.endMs,
                nameMatched: a.nameMatched || b.nameMatched,
                source: 'log'
            });
        }
    return result;
}

/** Keep log evidence authoritative; add only uncovered portions from Feed. */
export function mergePairOverlaps(log: PairRow[], feed: PairRow[]): PairRow[] {
    const result: PairRow[] = [];
    const sorted = [...log, ...feed].sort(
        (a, b) => a.location.localeCompare(b.location) || a.startMs - b.startMs
    );
    for (const row of sorted) {
        const last = result.at(-1);
        if (
            !last ||
            last.location !== row.location ||
            last.endMs <= row.startMs
        ) {
            result.push({ ...row });
            continue;
        }
        // Keep both arrival times from a single observation, preferring game logs.
        const evidence = row.source === 'log' ? row : last;
        const endMs = Math.max(last.endMs, row.endMs);
        result[result.length - 1] = {
            ...evidence,
            startMs: last.startMs,
            endMs,
            overlapMs: endMs - last.startMs,
            worldName: last.worldName || row.worldName,
            nameMatched: Boolean(last.nameMatched || row.nameMatched)
        };
    }
    return result;
}

export function locationSpans(rows: readonly JiraiPairLocation[]) {
    return rows.flatMap((row) => {
        const startMs = Date.parse(row.createdAt),
            duration = Number(row.time);
        if (
            !row.location ||
            !Number.isFinite(startMs) ||
            !Number.isFinite(duration) ||
            duration <= 0
        )
            return [];
        return [{ location: row.location, startMs, endMs: startMs + duration }];
    });
}

export function selfPresence(
    row: PairRow,
    spans: ReturnType<typeof locationSpans>,
    loaded: boolean
): 'present' | 'absent' | 'unknown' {
    if (row.source === 'log') return 'present';
    if (
        spans.some(
            (s) =>
                s.location === row.location &&
                s.startMs < row.endMs &&
                s.endMs > row.startMs
        )
    )
        return 'present';
    if (!loaded || !spans.length) return 'unknown';
    const coverage = spans
        .filter((s) => s.startMs < row.endMs && s.endMs > row.startMs)
        .sort((a, b) => a.startMs - b.startMs);
    let cursor = row.startMs;
    for (const span of coverage) {
        if (span.startMs > cursor) break;
        cursor = Math.max(cursor, span.endMs);
    }
    return cursor >= row.endMs ? 'absent' : 'unknown';
}
