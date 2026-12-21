import { describe, expect, it } from 'vitest';

import {
    locationSpans,
    logOverlaps,
    logSpans,
    mergePairOverlaps,
    selfPresence
} from './jiraiPairCopresence';

describe('pair log evidence', () => {
    it('matches ids or legacy names and intersects intervals', () => {
        const rows = [
            {
                rowId: 1,
                type: 'OnPlayerLeft',
                created_at: '2026-01-01T00:10:00Z',
                time: 600000,
                location: 'wrld_a:1',
                userId: 'usr_a',
                displayName: 'A'
            },
            {
                rowId: 2,
                type: 'OnPlayerLeft',
                created_at: '2026-01-01T00:12:00Z',
                time: 600000,
                location: 'wrld_a:1',
                userId: '',
                displayName: 'B'
            }
        ];
        const overlaps = logOverlaps(
            logSpans(rows, { id: 'usr_a', label: 'A' }),
            logSpans(rows, { id: 'usr_b', label: 'B' })
        );
        expect(overlaps).toHaveLength(1);
        expect(overlaps[0].overlapMs).toBe(480000);
        expect(overlaps[0].nameMatched).toBe(true);
        expect(mergePairOverlaps(overlaps, overlaps)).toHaveLength(1);
    });
    it('does not infer absence from missing location data', () => {
        const row = {
            location: 'wrld_a:1',
            worldName: '',
            startMs: 1000,
            endMs: 2000,
            overlapMs: 1000,
            leftStartMs: 1000,
            leftEndMs: 2000,
            rightStartMs: 1000,
            rightEndMs: 2000
        };
        expect(selfPresence(row, [], false)).toBe('unknown');
        expect(
            selfPresence(
                row,
                [{ location: 'wrld_a:1', startMs: 500, endMs: 1500 }],
                true
            )
        ).toBe('present');
        expect(
            selfPresence(
                row,
                [{ location: 'wrld_b:1', startMs: 500, endMs: 2500 }],
                true
            )
        ).toBe('absent');
        expect(locationSpans([])).toEqual([]);
        expect(
            selfPresence(
                row,
                [{ location: 'other', startMs: 0, endMs: 3000 }],
                false
            )
        ).toBe('unknown');
        expect(
            selfPresence(
                row,
                [{ location: 'other', startMs: 0, endMs: 1200 }],
                true
            )
        ).toBe('unknown');
        const log = { ...row, source: 'log' };
        expect(selfPresence(log, [], false)).toBe('present');
        expect(
            mergePairOverlaps(
                [log],
                [{ ...row, startMs: 800, endMs: 2300, leftStartMs: 500 }]
            )
        ).toMatchObject([
            { overlapMs: 1500, leftStartMs: 1000, source: 'log' }
        ]);
    });
});
