import { describe, expect, it } from 'vitest';

import {
    missingDayRanges,
    TimelineDayCache,
    visibleDays
} from './jiraiTimelineCache';

describe('timeline day cache', () => {
    it('reuses unchanged daily snapshots and merges complete days newest first', () => {
        const cache = new TimelineDayCache();
        const row = {
            type: 'GPS',
            userId: 'usr_a',
            previousLocation: 'wrld_one:instance',
            time: 60000,
            created_at: '1970-01-02T00:00:01Z'
        };
        cache.add(
            { from: 1, to: 2 },
            [row, row, { ...row, userId: 'usr_me' }],
            'usr_me'
        );
        const snapshot = cache.dailyValues;
        expect(snapshot).toMatchObject([
            { day: 1, totalTime: 60000, joinCount: 1 }
        ]);
        cache.add({ from: 2, to: 3 }, []);
        expect(cache.dailyValues).toBe(snapshot);
        cache.add({ from: 3, to: 4 }, [
            { ...row, created_at: '1970-01-04T00:00:01Z' }
        ]);
        expect(cache.dailyValues.map((value) => value.day)).toEqual([3, 1]);
        expect(cache.dailyValues[1]).toBe(snapshot[0]);
        cache.clear();
        expect(cache.dailyValues).toEqual([]);
    });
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
