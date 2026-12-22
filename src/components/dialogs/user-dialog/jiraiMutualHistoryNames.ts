import { useEffect, useState } from 'react';

import { isUserId } from '@/shared/constants/vrchatIds';
import { isCurrentFriend } from '@/state/jiraiTrackedVisibility';

export function resolveDisplayNameCandidate(
    value: unknown,
    id: string
): string {
    const name = typeof value === 'string' ? value.trim() : '';
    return !name || name === id || name === 'Unknown' || isUserId(name)
        ? ''
        : name;
}
import friendLogHistoryRepository from '@/repositories/friendLogHistoryRepository';
import gameLogRepository from '@/repositories/gameLogRepository';
import trackedNonfriendsRepository from '@/repositories/trackedNonfriendsRepository';
import userProfileRepository from '@/repositories/userProfileRepository';
import { getKnownUserFact } from '@/services/userFactAccessService';

type Candidate = { name: string; time: number };

export async function resolveMutualHistoryNames(
    ids: string[],
    owner: string,
    endpoint: string,
    signal?: AbortSignal
) {
    const unique = [...new Set(ids.filter(Boolean))];
    const names: Record<string, string> = {};
    for (const id of unique) {
        const name = resolveDisplayNameCandidate(
            getKnownUserFact(endpoint, id)?.displayName,
            id
        );
        if (name) names[id] = name;
    }
    const missing = unique.filter((id) => !names[id]);
    const cached = await userProfileRepository
        .getCachedUserProfiles(missing)
        .catch(() => null);
    for (const id of missing) {
        const name = resolveDisplayNameCandidate(cached?.[id]?.displayName, id);
        if (name) names[id] = name;
    }
    const remaining = missing.filter((id) => !names[id]);
    if (signal?.aborted || !remaining.length) return names;
    const candidates: Record<string, Candidate> = {};
    const add = (id: string, value: unknown, date: string) => {
        const name = resolveDisplayNameCandidate(value, id);
        const time = Date.parse(date);
        if (
            name &&
            (!candidates[id] ||
                (Number.isFinite(time) && time > candidates[id].time))
        ) {
            candidates[id] = { name, time: Number.isFinite(time) ? time : 0 };
        }
    };
    const [game, tracked] = await Promise.all([
        gameLogRepository
            .getAllUserStats({ userIds: remaining })
            .catch(() => []),
        trackedNonfriendsRepository.list(owner).catch(() => [])
    ]);
    for (const row of game) add(row.userId, row.displayName, row.lastSeen);
    const wanted = new Set(remaining);
    for (const row of tracked)
        if (wanted.has(row.userId) && !isCurrentFriend(owner, row.userId))
            add(row.userId, row.displayName, row.addedAt);
    // History queries are bounded and sequential to avoid flooding the local database.
    for (const id of remaining.filter((userId) => !candidates[userId])) {
        if (signal?.aborted) return names;
        const rows = await friendLogHistoryRepository
            .getFriendLogHistory(owner, { targetUserId: id, limit: 50 })
            .catch(() => []);
        for (const row of rows) add(id, row.displayName, row.created_at);
    }
    for (const [id, candidate] of Object.entries(candidates))
        names[id] = candidate.name;
    return names;
}

export function useMutualHistoryNames(
    ids: string[],
    owner: string | null,
    endpoint: string,
    dialogId: string
) {
    const key = JSON.stringify([
        owner,
        endpoint,
        dialogId,
        [...new Set(ids)].sort()
    ]);
    const [result, setResult] = useState<{
        key: string;
        names: Record<string, string>;
    } | null>(null);
    useEffect(() => {
        let active = true;
        const [requestOwner, requestEndpoint, , requestIds] = JSON.parse(
            key
        ) as [string | null, string, string, string[]];
        if (requestOwner && requestIds.length) {
            void resolveMutualHistoryNames(
                requestIds,
                requestOwner,
                requestEndpoint
            ).then((names) => {
                if (active) setResult({ key, names });
            });
        }
        return () => {
            active = false;
        };
        // The key captures the ids and identity; array identity is deliberately ignored.
    }, [key]);
    return {
        names: result?.key === key ? result.names : {},
        ready: result?.key === key || ids.length === 0
    };
}
