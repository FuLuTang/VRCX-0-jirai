import { CancelledError } from '@tanstack/react-query';

import { groupIdForRow } from '@/components/dialogs/user-dialog/userDialogGroupRows';
import groupProfileRepository from '@/repositories/groupProfileRepository';
import { useMyGroupsRevisionStore } from '@/state/myGroupsRevisionStore';
import { usePreferencesStore } from '@/state/preferencesStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useSessionStore } from '@/state/sessionStore';

import i18n from './i18nService';
import { toast } from './toastService';

const GROUP_ID = 'grp_44b87c7b-00a6-4ef1-9980-0eddf3c7f06d';

export function startJiraiDevGroupAutoJoin(): () => void {
    let disposed = false;
    let epoch = 0;
    const completed = new Set<string>();
    const running = new Set<string>();
    const warned = new Set<string>();
    const pending = new Set<string>();

    const scope = () => {
        const state = useRuntimeStore.getState();
        const session = state.authenticatedSession.session;
        const prefs = usePreferencesStore.getState();
        if (
            !prefs.preferencesHydrated ||
            !prefs.autoJoinGroupCertification ||
            !session ||
            state.auth.currentUserId !== session.userId
        )
            return null;
        return {
            userId: session.userId,
            generation: session.authScopeGeneration,
            endpoint: session.endpoint
        };
    };
    const keyOf = (s: NonNullable<ReturnType<typeof scope>>) =>
        JSON.stringify([s.userId, s.endpoint, s.generation]);
    const trigger = () => {
        const current = scope();
        if (!current || disposed) return;
        const key = keyOf(current);
        if (completed.has(key)) return;
        if (running.has(key)) {
            pending.add(key);
            return;
        }
        running.add(key);
        const runEpoch = epoch;
        const valid = () => {
            const latest = scope();
            return (
                !disposed &&
                epoch === runEpoch &&
                latest !== null &&
                keyOf(latest) === key
            );
        };
        void (async () => {
            try {
                const rows = await groupProfileRepository.getUserGroups({
                    userId: current.userId,
                    force: true
                });
                if (!valid()) return;
                if (!rows.some((row) => groupIdForRow(row) === GROUP_ID)) {
                    await groupProfileRepository.joinGroup({
                        groupId: GROUP_ID
                    });
                    if (!valid()) return;
                    useMyGroupsRevisionStore.getState().bumpRevision();
                }
                completed.add(key);
            } catch (error) {
                if (
                    error instanceof CancelledError ||
                    (typeof error === 'object' &&
                        error !== null &&
                        'name' in error &&
                        error.name === 'AbortError')
                ) {
                    return;
                }
                if (valid() && !warned.has(key)) {
                    warned.add(key);
                    toast.add({
                        type: 'error',
                        title: i18n.t('common.error.action_failed'),
                        description: String(error)
                    });
                }
            } finally {
                running.delete(key);
                const retrigger = pending.delete(key);
                if (!valid() || retrigger) trigger();
            }
        })();
    };
    const unsubscribeRuntime = useRuntimeStore.subscribe((state, previous) => {
        const a = state.authenticatedSession.session;
        const b = previous.authenticatedSession.session;
        if (
            state.auth.currentUserId !== previous.auth.currentUserId ||
            a?.authScopeGeneration !== b?.authScopeGeneration ||
            a?.userId !== b?.userId ||
            a?.endpoint !== b?.endpoint
        ) {
            epoch++;
            trigger();
        } else if (
            state.transport.websocketConnected &&
            !previous.transport.websocketConnected
        )
            trigger();
    });
    const unsubscribeSession = useSessionStore.subscribe((state, previous) => {
        if (
            state.sessionPhase === 'ready' &&
            previous.sessionPhase !== 'ready'
        ) {
            trigger();
        }
    });
    const unsubscribePrefs = usePreferencesStore.subscribe(
        (state, previous) => {
            if (
                state.preferencesHydrated !== previous.preferencesHydrated ||
                state.autoJoinGroupCertification !==
                    previous.autoJoinGroupCertification
            ) {
                epoch++;
                trigger();
            }
        }
    );
    const online = () => trigger();
    window.addEventListener('online', online);
    trigger();
    return () => {
        disposed = true;
        unsubscribeRuntime();
        unsubscribeSession();
        unsubscribePrefs();
        window.removeEventListener('online', online);
    };
}
