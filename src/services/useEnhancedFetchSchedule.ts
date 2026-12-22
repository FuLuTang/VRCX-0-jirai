import { useEffect, useState } from 'react';

import {
    commands,
    type RuntimeBackgroundJobSnapshot
} from '@/platform/tauri/bindings';
import { subscribeAuthenticatedRuntimeEnhancedBaseline } from '@/services/authenticatedRuntimeService';
import { useRuntimeStore } from '@/state/runtimeStore';

// No deadline is synthesized: nextRunAt is copied from native job telemetry.
export function useEnhancedFetchSchedule(open: boolean, accountId: string) {
    const session = useRuntimeStore(
        (state) => state.authenticatedSession.session
    );
    const generation = session?.authScopeGeneration;
    const endpoint = session?.endpoint;
    const [state, setState] = useState<{
        scope: string;
        jobs: RuntimeBackgroundJobSnapshot[];
        error: boolean;
    } | null>(null);
    const scope = JSON.stringify([accountId, generation, endpoint]);
    useEffect(() => {
        if (!open || !accountId || generation == null) return;
        let disposed = false;
        let revision = 0;
        async function refresh() {
            const current = ++revision;
            try {
                const result =
                    await commands.appBackendRuntimeCombinedSnapshotGet();
                if (disposed || current !== revision) return;
                const nativeSession = result.authenticatedSession.session;
                if (
                    !disposed &&
                    nativeSession?.userId === accountId &&
                    nativeSession.authScopeGeneration === generation &&
                    nativeSession.endpoint === endpoint
                ) {
                    setState({
                        scope,
                        jobs: (result.backgroundJobs || []).filter(
                            (job) =>
                                job.name === 'backgroundSocialBaselineRefresh'
                        ),
                        error: false
                    });
                } else if (!disposed)
                    setState({ scope, jobs: [], error: false });
            } catch (error) {
                if (!disposed && current === revision) {
                    console.warn(
                        'Failed to read enhanced fetch schedule:',
                        error
                    );
                    setState({ scope, jobs: [], error: true });
                }
            }
        }
        // Only the combined snapshot exposes job deadlines. Refresh on baseline events, not a timer.
        let replayed = false;
        const unsubscribe = subscribeAuthenticatedRuntimeEnhancedBaseline(
            (userId) => {
                if (userId === accountId) {
                    replayed = true;
                    void refresh();
                }
            }
        );
        if (!replayed) void refresh();
        return () => {
            disposed = true;
            unsubscribe();
        };
    }, [open, accountId, generation, endpoint, scope]);
    return open && state?.scope === scope ? state : null;
}
