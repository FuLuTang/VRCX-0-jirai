// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';

import { useJiraiMutualGraphNames } from './jiraiMutualGraphNames';

const mocks = vi.hoisted(() => ({
    cached: vi.fn(),
    profile: vi.fn(),
    history: vi.fn()
}));
vi.mock('@/state/runtimeStore', () => ({
    useRuntimeStore: Object.assign(() => 'api', {
        getState: () => ({
            auth: { currentUserId: 'me', currentUserEndpoint: 'api' }
        })
    })
}));
vi.mock('@/repositories/userProfileRepository', () => ({
    default: {
        getCachedUserProfiles: mocks.cached,
        getUserProfile: mocks.profile
    }
}));
vi.mock('@/repositories/gameLogRepository', () => ({
    default: { getAllUserStats: async () => [] }
}));
vi.mock('@/repositories/trackedNonfriendsRepository', () => ({
    default: { list: async () => [] }
}));
vi.mock('@/repositories/friendLogHistoryRepository', () => ({
    default: { getFriendLogHistory: mocks.history }
}));
vi.mock('@/services/userFactAccessService', () => ({
    getKnownUserFact: () => null
}));

function node(id: string, label = id) {
    return {
        id,
        label,
        degree: 1,
        mutualCount: 1,
        optedOut: false,
        lastFetchedAt: null
    };
}
beforeEach(() => {
    vi.useFakeTimers();
    mocks.cached.mockReset().mockResolvedValue({});
    mocks.history.mockReset().mockResolvedValue([]);
    mocks.profile.mockReset().mockResolvedValue({ displayName: 'Remote' });
});
afterEach(async () => {
    cleanup();
    await vi.runAllTimersAsync();
    vi.useRealTimers();
});

it('uses local names first and limits unique remote lookups to 50 at 300ms intervals', async () => {
    mocks.cached.mockResolvedValue({ usr_local: { displayName: 'Local' } });
    const graph = {
        nodes: [
            node('usr_known', 'Known'),
            node('usr_local'),
            node('usr_0'),
            ...Array.from({ length: 51 }, (_, i) => node('usr_' + i))
        ],
        links: []
    };
    const { result } = renderHook(() =>
        useJiraiMutualGraphNames(graph, 'me', true)
    );
    await act(async () => {
        await vi.advanceTimersByTimeAsync(299);
    });
    expect(result.current.nodes.slice(0, 3).map((n) => n.label)).toEqual([
        'Known',
        'Local',
        'usr_0'
    ]);
    expect(mocks.profile).toHaveBeenCalledTimes(1);
    await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
    });
    expect(mocks.profile).toHaveBeenCalledTimes(2);
    await act(async () => {
        await vi.runAllTimersAsync();
    });
    expect(mocks.profile).toHaveBeenCalledTimes(50);
    expect(
        new Set(mocks.profile.mock.calls.map(([arg]) => arg.userId)).size
    ).toBe(50);
    expect(result.current.nodes[2]?.label).toBe('Remote');
    expect(result.current.links).toBe(graph.links);
});

it('drops queued lookups and unpublished labels when refreshing', async () => {
    const graph = { nodes: [node('usr_a'), node('usr_b')], links: [] };
    const { result, rerender } = renderHook(
        (ready) => useJiraiMutualGraphNames(graph, 'me', ready),
        { initialProps: true }
    );
    await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
    });
    rerender(false);
    await act(async () => {
        await vi.runAllTimersAsync();
    });
    expect(mocks.profile).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(graph);
});

it('stops local history and discards late results after logout', async () => {
    const graph = { nodes: [node('usr_a'), node('usr_b')], links: [] };
    const { result, rerender } = renderHook(
        (owner) => useJiraiMutualGraphNames(graph, owner, true),
        { initialProps: 'me' }
    );
    rerender('');
    await act(async () => {
        await vi.runAllTimersAsync();
    });
    expect(mocks.history).not.toHaveBeenCalled();
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(result.current).toBe(graph);
});
