import { describe, expect, it } from 'vitest';

import {
    missingDayRanges,
    TimelineDayCache,
    visibleDays
} from './jiraiTimelineCache';

describe('timeline day cache', () => {
    it('fills only missing intervals, including empty days', () => {
        const cache = new TimelineDayCache();
        cache.add({ from: 2, to: 4 }, []);
        expect(missingDayRanges(cache.loaded, 1, 6)).toEqual([
            { from: 1, to: 2 },
            { from: 4, to: 6 }
        ]);
    });
    it('invalidates stale requests', () => {
        const cache = new TimelineDayCache();
        const old = cache.nextRequest();
        const current = cache.nextRequest();
        expect(cache.isCurrent(old)).toBe(false);
        expect(cache.isCurrent(current)).toBe(true);
        cache.clear();
        expect(cache.isCurrent(current)).toBe(false);
    });
    it('aligns visible buckets to global first day with extra days', () => {
        expect(visibleDays(10, 39, 5, 40, 60)).toEqual({ from: 19, to: 31 });
    });
});
