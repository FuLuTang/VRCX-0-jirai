import { useEffect, useMemo, useState } from 'react';

import {
    resolveDisplayNameCandidate,
    resolveMutualHistoryNames
} from '@/components/dialogs/user-dialog/jiraiMutualHistoryNames';
import { requestName } from '@/components/dialogs/user-dialog/jiraiMutualNameQueue';
import type { MutualFriendGraph } from '@/lib/mutual-friends/mutualFriendsTypes';
import { useRuntimeStore } from '@/state/runtimeStore';

const MAX_REMOTE_NAMES = 50;

export function useJiraiMutualGraphNames(
    graph: MutualFriendGraph,
    owner: string,
    ready: boolean
) {
    const endpoint = useRuntimeStore((state) => state.auth.currentUserEndpoint);
    // Roster changes unrelated to missing labels must not restart the queue.
    const idsKey = useMemo(
        () =>
            JSON.stringify(
                [
                    ...new Set(
                        graph.nodes
                            .filter(
                                ({ id, label }) =>
                                    !resolveDisplayNameCandidate(label, id)
                            )
                            .map((node) => node.id)
                    )
                ].sort()
            ),
        [graph.nodes]
    );
    const [result, setResult] = useState<{
        owner: string;
        endpoint: string;
        names: Record<string, string>;
    } | null>(null);

    useEffect(() => {
        if (!ready || !owner || idsKey === '[]') return;
        const ids = JSON.parse(idsKey) as string[];
        const controller = new AbortController();
        const { signal } = controller;
        const active = () => !signal.aborted;

        async function resolve() {
            const local = await resolveMutualHistoryNames(
                ids,
                owner,
                endpoint,
                signal
            );
            if (!active()) return;
            if (Object.keys(local).length)
                setResult({ owner, endpoint, names: local });

            // Each graph update restarts Sigma layout. Publish remote labels together.
            const remote: Record<string, string> = {};
            for (const id of ids
                .filter((id) => !local[id])
                .slice(0, MAX_REMOTE_NAMES)) {
                const name = await requestName(id, owner, endpoint, active);
                if (!active()) return;
                const label = resolveDisplayNameCandidate(name, id);
                if (label) remote[id] = label;
            }
            if (Object.keys(remote).length)
                setResult({ owner, endpoint, names: { ...local, ...remote } });
        }
        void resolve().catch(() => {
            // Name enrichment is optional; keep the original labels on failure.
        });
        return () => controller.abort();
    }, [owner, endpoint, idsKey, ready]);

    return useMemo(() => {
        if (result?.owner !== owner || result.endpoint !== endpoint)
            return graph;
        return {
            ...graph,
            nodes: graph.nodes.map((node) => {
                const label = result.names[node.id];
                return label &&
                    !resolveDisplayNameCandidate(node.label, node.id)
                    ? { ...node, label }
                    : node;
            })
        };
    }, [graph, owner, endpoint, result]);
}
