import { describe, expect, it, vi } from 'vitest';

vi.mock('@/platform/tauri/bindings', () => ({ commands: {} }));

import { createTrackedNonfriendsRefreshExecutor } from './trackedNonfriendsRefreshExecutor';

const context = {
    accountId: 'usr_owner',
    signal: new AbortController().signal,
    translate: (key: string) => key
};

const entries = [
    {
        userId: 'usr_first',
        displayName: 'First',
        addedAt: '2026-01-01T00:00:00Z'
    },
    {
        userId: 'usr_second',
        displayName: 'Second',
        addedAt: '2026-01-01T00:00:01Z'
    }
];

import { useFriendRosterStore } from '@/state/friendRosterStore';
describe('tracked nonfriend refresh executor', () => {
    it('rechecks friendships after waiting', async () => {
        const roster = useFriendRosterStore.getState();
        const getUserProfile = vi.fn();
        try {
            const run = createTrackedNonfriendsRefreshExecutor({
                getEntries: () => entries,
                load: vi.fn(),
                isAccountCurrent: () => true,
                isTracked: () => true,
                updateName: vi.fn(),
                getUserProfile,
                wait: async () => {
                    useFriendRosterStore.setState({
                        currentUserId: context.accountId,
                        loadStatus: 'ready',
                        friendsById: { usr_first: {}, usr_second: {} } as never
                    });
                }
            });
            await run(context);
            expect(getUserProfile).not.toHaveBeenCalled();
            expect(await run(context)).toMatchObject({ status: 'skipped' });
        } finally {
            useFriendRosterStore.setState(roster, true);
        }
    });
    it('rate limits requests and skips entries removed during the run', async () => {
        const tracked = new Set(entries.map((entry) => entry.userId));
        const getUserProfile = vi.fn(
            async ({ userId }: { userId?: string }) => {
                if (userId === 'usr_first') {
                    tracked.delete('usr_second');
                }
                return { displayName: `${userId} Name` } as never;
            }
        );
        const wait = vi.fn(
            async (_milliseconds: number, _signal: AbortSignal) => {}
        );
        const executor = createTrackedNonfriendsRefreshExecutor({
            getEntries: () => entries,
            load: async () => {},
            isAccountCurrent: () => true,
            isTracked: (userId) => tracked.has(userId),
            updateName: vi.fn(async () => true),
            getUserProfile,
            wait
        });

        const outcome = await executor(context);

        expect(getUserProfile).toHaveBeenCalledTimes(1);
        expect(getUserProfile).toHaveBeenCalledWith({
            userId: 'usr_first',
            force: true,
            isFriend: false,
            signal: expect.any(AbortSignal)
        });
        expect(wait).toHaveBeenCalledTimes(1);
        expect(outcome).toEqual({
            status: 'completed',
            result: { refreshed: 1, skippedRemoved: 1 }
        });
    });

    it('waits before the second upstream profile request', async () => {
        const wait = vi.fn(
            async (_milliseconds: number, _signal: AbortSignal) => {}
        );
        const executor = createTrackedNonfriendsRefreshExecutor({
            getEntries: () => entries,
            load: async () => {},
            isAccountCurrent: () => true,
            isTracked: () => true,
            updateName: vi.fn(async () => true),
            getUserProfile: vi.fn(
                async () => ({ displayName: 'Name' }) as never
            ),
            wait
        });

        await executor(context);

        expect(wait).toHaveBeenCalledTimes(2);
        expect(wait.mock.calls[0][0]).toBe(0);
        expect(wait.mock.calls[1][0]).toBeGreaterThan(0);
    });

    it('cancels before it can refresh a later tracked entry', async () => {
        const controller = new AbortController();
        const getUserProfile = vi.fn(async () => {
            controller.abort();
            return { displayName: 'First' } as never;
        });
        const executor = createTrackedNonfriendsRefreshExecutor({
            getEntries: () => entries,
            load: async () => {},
            isAccountCurrent: () => true,
            isTracked: () => true,
            updateName: vi.fn(async () => true),
            getUserProfile,
            wait: async () => {}
        });

        await expect(
            executor({ ...context, signal: controller.signal })
        ).rejects.toMatchObject({ name: 'AbortError' });
        expect(getUserProfile).toHaveBeenCalledTimes(1);
    });

    it('stops refreshing after an account switch', async () => {
        let current = true;
        const getUserProfile = vi.fn(async () => {
            current = false;
            return { displayName: 'First' } as never;
        });
        const updateName = vi.fn(async () => true);
        const executor = createTrackedNonfriendsRefreshExecutor({
            getEntries: () => entries,
            load: async () => {},
            isAccountCurrent: () => current,
            isTracked: () => true,
            updateName,
            getUserProfile,
            wait: async () => {}
        });
        await expect(executor(context)).resolves.toMatchObject({
            status: 'skipped'
        });
        expect(getUserProfile).toHaveBeenCalledOnce();
        expect(updateName).not.toHaveBeenCalled();
    });
});
