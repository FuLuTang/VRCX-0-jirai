import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';

let loadingAccount = '';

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
    }
}

useFriendRosterStore.subscribe(reconcileTrackedNonfriends);
useTrackedNonfriendsStore.subscribe(reconcileTrackedNonfriends);
useRuntimeStore.subscribe(reconcileTrackedNonfriends);
