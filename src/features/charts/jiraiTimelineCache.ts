import type { FeedRowOutput } from '@/platform/tauri/bindings';

import {
    buildRelationshipDailyValues,
    buildRelationshipSessions,
    type RelationshipDailyValue
} from './relationshipHistory';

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
    private values: RelationshipDailyValue[] = [];
    get dailyValues(): readonly RelationshipDailyValue[] {
        return this.values;
    }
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
        this.values = [];
    }
    // Missing ranges contain complete UTC days. Both session identity
    // and daily aggregation use the end timestamp, so ranges are independent.
    add(range: DayRange, rows: FeedRowOutput[], ownerId?: string) {
        const next = buildRelationshipDailyValues(
            buildRelationshipSessions(rows).filter(
                (session) => session.userId !== ownerId
            )
        ).filter((value) => !this.loaded.has(value.day));
        if (next.length) {
            // Preserve newest-first order for display names and tied scores.
            this.values = this.values
                .concat(next)
                .sort((a, b) => b.day - a.day);
        }
        for (let day = range.from; day < range.to; day += 1)
            this.loaded.add(day);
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
