import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';

const pending = new Set<string>();
let loadingAccount = '';

export function isCurrentFriend(accountId: string, userId: string): boolean {
    const roster = useFriendRosterStore.getState();
    return (
        roster.currentUserId === accountId &&
        roster.loadStatus === 'ready' &&
        Boolean(roster.friendsById[userId])
    );
}

export function reconcileTrackedNonfriends(): void {
    const accountId = useRuntimeStore.getState().auth.currentUserId;
    const roster = useFriendRosterStore.getState();
    if (
        !accountId ||
        roster.currentUserId !== accountId ||
        roster.loadStatus !== 'ready'
    )
        return;
    const tracked = useTrackedNonfriendsStore.getState();
    if (tracked.currentUserId !== accountId || tracked.loadStatus === 'idle') {
        if (loadingAccount !== accountId) {
            loadingAccount = accountId;
            void tracked.load(accountId).finally(() => {
                if (loadingAccount === accountId) loadingAccount = '';
            });
        }
        return;
    }
    if (tracked.loadStatus !== 'ready') return;
    for (const entry of tracked.entries) {
        const key = JSON.stringify([accountId, entry.userId]);
        if (!isCurrentFriend(accountId, entry.userId) || pending.has(key))
            continue;
        pending.add(key);
        void tracked
            .remove(accountId, entry.userId)
            .catch((error: unknown) => {
                console.warn('Failed to remove tracked friend:', error);
            })
            .finally(() => pending.delete(key));
    }
}

useFriendRosterStore.subscribe(reconcileTrackedNonfriends);
useTrackedNonfriendsStore.subscribe(reconcileTrackedNonfriends);
useRuntimeStore.subscribe(reconcileTrackedNonfriends);
