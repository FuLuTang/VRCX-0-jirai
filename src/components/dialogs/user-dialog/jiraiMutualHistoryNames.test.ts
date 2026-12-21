import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    cached: vi.fn(),
    game: vi.fn(),
    tracked: vi.fn(),
    history: vi.fn(),
    fact: vi.fn()
}));
vi.mock('@/repositories/userProfileRepository', () => ({
    default: { getCachedUserProfiles: mocks.cached }
}));
vi.mock('@/repositories/gameLogRepository', () => ({
    default: { getAllUserStats: mocks.game }
}));
vi.mock('@/repositories/trackedNonfriendsRepository', () => ({
    default: { list: mocks.tracked }
}));
vi.mock('@/repositories/friendLogHistoryRepository', () => ({
    default: { getFriendLogHistory: mocks.history }
}));
vi.mock('@/services/userFactAccessService', () => ({
    getKnownUserFact: mocks.fact
}));
import { resolveMutualHistoryNames } from './jiraiMutualHistoryNames';

describe('mutual history name resolution', () => {
    beforeEach(() => {
        mocks.fact.mockReset();
        mocks.cached.mockReset().mockResolvedValue({});
        mocks.game.mockReset().mockResolvedValue([]);
        mocks.tracked.mockReset().mockResolvedValue([]);
        mocks.history.mockReset().mockResolvedValue([]);
    });
    it('uses facts and cached profiles before local records and deduplicates ids', async () => {
        mocks.fact.mockImplementation((_endpoint, id) =>
            id === 'usr_a' ? { displayName: 'Fact' } : null
        );
        mocks.cached.mockResolvedValue({ usr_b: { displayName: 'Cached' } });
        expect(
            await resolveMutualHistoryNames(
                ['usr_a', 'usr_b', 'usr_b'],
                'owner',
                'endpoint'
            )
        ).toEqual({ usr_a: 'Fact', usr_b: 'Cached' });
        expect(mocks.cached).toHaveBeenCalledWith(['usr_b']);
        expect(mocks.game).not.toHaveBeenCalled();
    });
    it('selects the latest valid local name and ignores invalid names', async () => {
        mocks.game.mockResolvedValue([]);
        mocks.tracked.mockResolvedValue([]);
        mocks.history.mockResolvedValue([
            { displayName: 'New', created_at: '2025-01-01' },
            { displayName: 'Unknown', created_at: '2026-01-01' }
        ]);
        expect(
            await resolveMutualHistoryNames(['usr_a'], 'owner', 'endpoint')
        ).toEqual({ usr_a: 'New' });
    });
});
