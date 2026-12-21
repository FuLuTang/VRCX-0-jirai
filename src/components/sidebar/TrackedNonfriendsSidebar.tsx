import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useKnownUserFacts } from '@/lib/useKnownUser';
import { openUserDialog } from '@/services/dialogService';
import { refreshTrackedNames } from '@/services/jiraiTrackedNames';
import { isCurrentFriend } from '@/services/jiraiTrackedNonfriendsCoordinator';
import { useModalStore } from '@/state/modalStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';
import { Button } from '@/ui/shadcn/button';
import { Input } from '@/ui/shadcn/input';

export function TrackedNonfriendsSidebar({
    filterQuery = ''
}: {
    filterQuery?: string;
}) {
    const { t } = useTranslation();
    const confirm = useModalStore((state) => state.confirm);
    const accountId = useRuntimeStore(
        (state) => state.auth.currentUserId || ''
    );
    const currentUserId = useTrackedNonfriendsStore(
        (state) => state.currentUserId
    );
    const entries = useTrackedNonfriendsStore((state) => state.entries);
    const loadStatus = useTrackedNonfriendsStore((state) => state.loadStatus);
    const error = useTrackedNonfriendsStore((state) => state.error);
    const load = useTrackedNonfriendsStore((state) => state.load);
    const reset = useTrackedNonfriendsStore((state) => state.reset);
    const add = useTrackedNonfriendsStore((state) => state.add);
    const remove = useTrackedNonfriendsStore((state) => state.remove);
    const updateName = useTrackedNonfriendsStore((state) => state.updateName);
    const trackedUserIds = useMemo(
        () =>
            currentUserId === accountId && accountId
                ? entries.map((entry) => entry.userId)
                : [],
        [accountId, currentUserId, entries]
    );
    const knownUsers = useKnownUserFacts(trackedUserIds);
    const [userId, setUserId] = useState('');
    const [friendError, setFriendError] = useState(false);

    useEffect(() => {
        if (
            accountId &&
            currentUserId === accountId &&
            loadStatus === 'ready'
        ) {
            refreshTrackedNames(
                accountId,
                entries.map((entry) => entry.userId)
            );
        }
    }, [accountId, currentUserId, loadStatus, entries]);

    useEffect(() => {
        if (accountId) {
            void load(accountId);
        } else {
            reset();
        }
    }, [accountId, load, reset]);

    useEffect(() => {
        if (!accountId || currentUserId !== accountId) return;
        for (const entry of entries) {
            const name = knownUsers[entry.userId]?.displayName?.trim();
            if (name && name !== entry.displayName) {
                void updateName(accountId, entry.userId, name).catch(
                    (error) => {
                        console.warn(
                            'Failed to persist tracked user name:',
                            error
                        );
                    }
                );
            }
        }
    }, [accountId, currentUserId, entries, knownUsers, updateName]);

    const query = filterQuery.trim().toLowerCase();
    const visibleEntries =
        currentUserId === accountId && accountId
            ? entries
                  .map((entry) => ({
                      ...entry,
                      displayName:
                          knownUsers[entry.userId]?.displayName?.trim() ||
                          entry.displayName ||
                          entry.userId
                  }))
                  .filter((entry) =>
                      !query
                          ? true
                          : `${entry.displayName} ${entry.userId}`
                                .toLowerCase()
                                .includes(query)
                  )
            : [];

    async function addEntry() {
        const normalizedUserId = userId.trim();
        if (!accountId || !normalizedUserId) {
            return;
        }
        if (isCurrentFriend(accountId, normalizedUserId)) {
            setFriendError(true);
            return;
        }
        setFriendError(false);
        if (await add(accountId, normalizedUserId)) {
            setUserId('');
        }
    }

    async function removeEntry(targetUserId: string) {
        const result = await confirm({
            title: t('tracked_nonfriends.confirm_remove.title'),
            description: t('tracked_nonfriends.confirm_remove.description'),
            confirmText: t('common.actions.delete'),
            cancelText: t('common.actions.cancel'),
            destructive: true
        });
        if (result.ok) {
            await remove(accountId, targetUserId);
        }
    }

    return (
        <section className="flex h-full min-h-0 flex-col gap-2 px-1 pb-1">
            <p className="text-muted-foreground px-2 text-xs" role="status">
                {t('tracked_nonfriends.count', {
                    count:
                        currentUserId === accountId && accountId
                            ? entries.length
                            : 0
                })}
            </p>
            <div className="flex gap-1">
                <Input
                    value={userId}
                    placeholder="usr_…"
                    aria-label={t('tracked_nonfriends.add_user')}
                    onChange={(event) => setUserId(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            void addEntry();
                        }
                    }}
                />
                <Button
                    size="icon"
                    aria-label={t('tracked_nonfriends.add_user')}
                    disabled={!accountId || !userId.trim()}
                    onClick={() => void addEntry()}
                >
                    <PlusIcon />
                </Button>
            </div>
            {friendError ? (
                <p role="alert">
                    {t('tracked_nonfriends.already_friend', {
                        defaultValue: 'This user is already your friend.'
                    })}
                </p>
            ) : null}
            {loadStatus === 'loading' ? (
                <p className="text-muted-foreground px-2 text-sm">
                    {t('common.loading')}
                </p>
            ) : null}
            {loadStatus === 'error' ? (
                <p className="text-destructive px-2 text-sm" role="alert">
                    {error || t('tracked_nonfriends.load_error')}
                </p>
            ) : null}
            {loadStatus === 'ready' && !visibleEntries.length ? (
                <p className="text-muted-foreground px-2 text-sm">
                    {t('tracked_nonfriends.empty')}
                </p>
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto">
                {visibleEntries.map((entry) => (
                    <div
                        key={entry.userId}
                        className="group hover:bg-accent flex items-center gap-2 rounded px-2 py-1.5"
                    >
                        <button
                            type="button"
                            className="focus-visible:outline-ring min-w-0 flex-1 truncate rounded text-left text-sm focus-visible:outline-2"
                            title={entry.userId}
                            onClick={() =>
                                openUserDialog({
                                    userId: entry.userId,
                                    title: entry.displayName || entry.userId
                                })
                            }
                        >
                            {entry.displayName || entry.userId}
                        </button>
                        <Button
                            size="icon-xs"
                            variant="ghost"
                            className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                            aria-label={t('tracked_nonfriends.remove_user')}
                            onClick={() => void removeEntry(entry.userId)}
                        >
                            <Trash2Icon />
                        </Button>
                    </div>
                ))}
            </div>
        </section>
    );
}
