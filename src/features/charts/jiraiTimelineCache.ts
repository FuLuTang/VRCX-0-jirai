import type { FeedRowOutput } from '@/platform/tauri/bindings';

export type DayRange = { from: number; to: number }; // UTC days, half-open

export function missingDayRanges(
    loaded: ReadonlySet<number>,
    from: number,
    to: number
): DayRange[] {
    const ranges: DayRange[] = [];
    for (let day = from; day < to; day += 1) {
        if (loaded.has(day)) continue;
        const last = ranges[ranges.length - 1];
        if (last && last.to === day) last.to = day + 1;
        else ranges.push({ from: day, to: day + 1 });
    }
    return ranges;
}

export class TimelineDayCache {
    readonly loaded = new Set<number>();
    readonly rows = new Map<string, FeedRowOutput>();
    private generation = 0;

    nextRequest() {
        return ++this.generation;
    }
    isCurrent(request: number) {
        return request === this.generation;
    }
    clear() {
        this.generation += 1;
        this.loaded.clear();
        this.rows.clear();
    }
    add(range: DayRange, rows: FeedRowOutput[]) {
        for (let day = range.from; day < range.to; day += 1)
            this.loaded.add(day);
        for (const row of rows) {
            const key = `${row.sourceRank}:${row.rowId}`;
            this.rows.set(key, row);
        }
    }
}

export function visibleDays(
    firstDay: number,
    lastDay: number,
    bucketDays: number,
    start: number,
    end: number
): DayRange {
    const count = Math.floor((lastDay - firstDay) / bucketDays) + 1;
    const first = Math.max(
        0,
        Math.min(count - 1, Math.floor(((count - 1) * start) / 100))
    );
    const last = Math.max(
        first,
        Math.min(count - 1, Math.ceil(((count - 1) * end) / 100))
    );
    return {
        from: Math.max(firstDay, firstDay + first * bucketDays - 1),
        to: Math.min(lastDay + 1, firstDay + (last + 1) * bucketDays + 1)
    };
}
