import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';

import { reconcileTrackedNonfriends } from './jiraiTrackedNonfriendsCoordinator';

describe('tracked friend reconciliation', () => {
    const roster = useFriendRosterStore.getState();
    const runtime = useRuntimeStore.getState();
    const tracked = useTrackedNonfriendsStore.getState();
    afterEach(() => {
        useRuntimeStore.setState(runtime, true);
        useFriendRosterStore.setState(roster, true);
        useTrackedNonfriendsStore.setState(tracked, true);
    });
    it('only removes matches for a ready roster of the current account', async () => {
        const remove = vi.fn().mockResolvedValue(true);
        useRuntimeStore.setState({
            auth: { ...runtime.auth, currentUserId: 'owner' }
        });
        useTrackedNonfriendsStore.setState({
            currentUserId: 'owner',
            loadStatus: 'ready',
            entries: [
                { userId: 'friend', displayName: '', addedAt: '' },
                { userId: 'other', displayName: '', addedAt: '' }
            ],
            remove
        });
        useFriendRosterStore.setState({
            currentUserId: 'other',
            loadStatus: 'ready',
            friendsById: {}
        });
        reconcileTrackedNonfriends();
        expect(remove).not.toHaveBeenCalled();
        useFriendRosterStore.setState({
            currentUserId: 'owner',
            loadStatus: 'ready',
            friendsById: { friend: { id: 'friend' } } as never
        });
        reconcileTrackedNonfriends();
        expect(remove).toHaveBeenCalledTimes(1);
        expect(remove).toHaveBeenCalledWith('owner', 'friend');
        await Promise.resolve();
    });
});
