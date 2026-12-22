import { useMemo } from 'react';

import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';

export function isCurrentFriend(accountId: string, userId: string): boolean {
    const roster = useFriendRosterStore.getState();
    return (
        roster.currentUserId === accountId &&
        roster.loadStatus === 'ready' &&
        Boolean(roster.friendsById[userId])
    );
}

export function useActiveTrackedEntries() {
    const entries = useTrackedNonfriendsStore((state) => state.entries);
    const owner = useTrackedNonfriendsStore((state) => state.currentUserId);
    const friends = useFriendRosterStore((state) =>
        state.currentUserId === owner && state.loadStatus === 'ready'
            ? state.friendsById
            : null
    );
    return useMemo(
        () =>
            friends
                ? entries.filter(({ userId }) => !friends[userId])
                : entries,
        [entries, friends]
    );
}
