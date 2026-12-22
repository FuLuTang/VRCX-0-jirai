import { userFactKey } from '@/domain/users/userFacts';
import { commands } from '@/platform/tauri/bindings';
import { unwrapVrchatResponse } from '@/repositories/vrchatRequest';
import { isRecord } from '@/shared/utils/record';
import { isCurrentFriend } from '@/state/jiraiTrackedVisibility';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';
import { useUserFactsStore } from '@/state/userFactsStore';

const freshnessMs = 24 * 60 * 60 * 1000;
const intervalMs = 3000;
const checked = new Map<string, number>();
const queued = new Set<string>();
let chain: Promise<void> = Promise.resolve();
let nextRequestAt = 0;

export function refreshTrackedNames(
    accountId: string,
    userIds: string[]
): void {
    const runtime = useRuntimeStore.getState();
    const endpoint = runtime.auth.currentUserEndpoint || '';
    const generation =
        runtime.authenticatedSession.session?.authScopeGeneration;
    for (const userId of new Set(userIds)) {
        const key = JSON.stringify([accountId, endpoint, userId]);
        if (
            queued.has(key) ||
            Date.now() - (checked.get(key) || 0) < freshnessMs
        )
            continue;
        queued.add(key);
        chain = chain.then(async () => {
            const current = () => {
                const state = useRuntimeStore.getState();
                const tracked = useTrackedNonfriendsStore.getState();
                return (
                    state.auth.currentUserId === accountId &&
                    state.auth.currentUserEndpoint === endpoint &&
                    state.authenticatedSession.session?.authScopeGeneration ===
                        generation &&
                    tracked.currentUserId === accountId &&
                    tracked.loadStatus === 'ready' &&
                    tracked.isTracked(userId) &&
                    !isCurrentFriend(accountId, userId)
                );
            };
            try {
                if (!current()) return;
                await new Promise((resolve) =>
                    setTimeout(resolve, Math.max(0, nextRequestAt - Date.now()))
                );
                if (!current()) return;
                nextRequestAt = Date.now() + intervalMs;
                const response = await commands.appVrchatUserGet({
                    userId,
                    force: true,
                    dialog: false,
                    isFriend: false
                });
                const profile = unwrapVrchatResponse(
                    response,
                    `users/${userId}`
                ).json;
                if (
                    !current() ||
                    !isRecord(profile) ||
                    typeof profile.displayName !== 'string' ||
                    !profile.displayName.trim()
                )
                    return;
                const displayName = profile.displayName.trim();
                const facts = useUserFactsStore.getState();
                const old = facts.usersByKey[userFactKey(endpoint, userId)];
                facts.replaceUserFacts([
                    {
                        ...old,
                        id: userId,
                        endpoint,
                        displayName,
                        updatedAt: new Date().toISOString()
                    }
                ]);
                await useTrackedNonfriendsStore
                    .getState()
                    .updateName(accountId, userId, displayName);
                if (current()) checked.set(key, Date.now());
            } catch (error) {
                checked.set(key, Date.now() - freshnessMs + 60_000);
                console.warn('Failed to refresh tracked name:', error);
            } finally {
                queued.delete(key);
            }
        });
    }
}
