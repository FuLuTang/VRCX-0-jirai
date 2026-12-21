import { afterEach, describe, expect, it, vi } from 'vitest';

import { createJiraiEnhancedFetchScheduler } from './jiraiEnhancedFetchScheduler';

afterEach(() => vi.useRealTimers());
describe('enhanced fetch scheduler', () => {
    it('schedules an hour after completion, ignoring periodic baselines', async () => {
        vi.useFakeTimers();
        let finish!: () => void;
        const run = vi
            .fn()
            .mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        finish = resolve;
                    })
            )
            .mockResolvedValue(undefined);
        const scheduler = createJiraiEnhancedFetchScheduler({
            scope: () => 'a',
            account: () => 'a',
            enabled: async () => true,
            run,
            isRunning: () => false
        });
        scheduler.baseline('a', 'startup');
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersByTimeAsync(3600000);
        expect(run).toHaveBeenCalledTimes(1);
        scheduler.baseline('a', 'periodic');
        finish();
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersByTimeAsync(3599999);
        expect(run).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(run).toHaveBeenCalledTimes(2);
        scheduler.dispose();
    });
    it('invalidates an old account timer and pending config response', async () => {
        vi.useFakeTimers();
        let scope = 'a';
        let resolve!: (value: boolean) => void;
        const enabled = vi
            .fn()
            .mockImplementationOnce(
                () =>
                    new Promise<boolean>((r) => {
                        resolve = r;
                    })
            )
            .mockResolvedValue(true);
        const run = vi.fn().mockResolvedValue(undefined);
        const scheduler = createJiraiEnhancedFetchScheduler({
            scope: () => scope,
            account: () => scope,
            enabled,
            run,
            isRunning: () => false
        });
        scheduler.baseline('a', 'startup');
        scope = 'b';
        scheduler.reset();
        resolve(true);
        await vi.advanceTimersByTimeAsync(0);
        expect(run).not.toHaveBeenCalled();
        scheduler.baseline('b', 'startup');
        await vi.advanceTimersByTimeAsync(0);
        expect(run).toHaveBeenCalledTimes(1);
        scheduler.settingsChanged(false);
        await vi.advanceTimersByTimeAsync(7200000);
        expect(run).toHaveBeenCalledTimes(1);
        scheduler.dispose();
    });
});
