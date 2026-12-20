import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    ensureUserTables: vi.fn(),
    getInt: vi.fn(),
    lookupFeedDatabase: vi.fn(),
    queryFeedLatest: vi.fn(),
    searchFeedDatabase: vi.fn(),
    searchFeedPage: vi.fn()
}));

vi.mock('./configRepository', () => ({
    default: {
        getInt: mocks.getInt
    }
}));

vi.mock('./feedPersistenceRepository', () => ({
    default: {
        lookupFeedDatabase: mocks.lookupFeedDatabase,
        queryFeedLatest: mocks.queryFeedLatest,
        searchFeedDatabase: mocks.searchFeedDatabase,
        searchFeedPage: mocks.searchFeedPage
    }
}));

vi.mock('./userSessionRepository', () => ({
    default: {
        ensureUserTables: mocks.ensureUserTables
    }
}));

import feedRepository from './feedRepository';

describe('feedRepository', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getInt.mockImplementation((key: string) =>
            Promise.resolve(key === 'searchLimit' ? 50_000 : 500)
        );
        mocks.ensureUserTables.mockResolvedValue({
            userId: 'usr_feed_limit',
            userPrefix: 'usrfeedlimit'
        });
        mocks.lookupFeedDatabase.mockResolvedValue([]);
        mocks.queryFeedLatest.mockResolvedValue({
            rows: [],
            maxSequence: 0
        });
        mocks.searchFeedDatabase.mockResolvedValue({
            rows: [],
            maxSequence: 0
        });
        mocks.searchFeedPage.mockResolvedValue([]);
    });

    it('honors an explicit persistence read limit', async () => {
        await feedRepository.queryFeedLatest({
            userId: 'usr_feed_limit',
            maxRows: 80
        });

        expect(mocks.queryFeedLatest).toHaveBeenCalledWith(
            expect.objectContaining({
                maxRows: 80
            })
        );
    });

    it('routes a search continuation page through the cursor query', async () => {
        const cursor = {
            createdAt: '2026-05-15T00:00:00.000Z',
            sourceRank: 60,
            rowId: 7
        };
        await feedRepository.queryFeed({
            userId: 'usr_feed_limit',
            search: ' needle ',
            favoriteUserIds: ['usr_fav'],
            maxEntries: 80,
            cursor
        });

        expect(mocks.searchFeedPage).toHaveBeenCalledWith({
            userId: 'usr_feed_limit',
            search: 'needle',
            filters: [],
            vipList: [],
            scopedUserIds: [],
            excludedUserIds: [],
            locationHiddenUserIds: [],
            maxEntries: 80,
            dateFrom: '',
            dateTo: '',
            cursor
        });
        expect(mocks.lookupFeedDatabase).not.toHaveBeenCalled();
    });

    it('uses the configured search limit when the first search page has no size', async () => {
        await feedRepository.queryFeedSearch({
            userId: 'usr_feed_limit',
            search: 'needle'
        });

        expect(mocks.searchFeedDatabase).toHaveBeenCalledWith(
            'needle',
            [],
            [],
            50_000,
            '',
            '',
            'usr_feed_limit',
            [],
            [],
            undefined,
            []
        );
    });

    it('serves a friend-scope-only search from the latest query', async () => {
        await feedRepository.queryFeedSearch({
            userId: 'usr_feed_limit',
            scopedUserIds: ['usr_friend'],
            maxRows: 80
        });

        expect(mocks.queryFeedLatest).toHaveBeenCalledWith(
            expect.objectContaining({
                scopedUserIds: ['usr_friend'],
                maxRows: 80
            })
        );
        expect(mocks.searchFeedDatabase).not.toHaveBeenCalled();
    });

    it('loads all relationship timeline pages from the current owner scope', async () => {
        const page = Array.from({ length: 1000 }, (_, index) => ({
            created_at: `2026-01-${String((index % 28) + 1).padStart(2, '0')}T00:00:00Z`,
            rowId: 1000 - index,
            sourceRank: 60
        }));
        mocks.lookupFeedDatabase
            .mockResolvedValueOnce(page)
            .mockResolvedValueOnce([
                {
                    created_at: '2025-01-01T00:00:00Z',
                    rowId: 2,
                    sourceRank: 60
                }
            ]);

        const rows =
            await feedRepository.queryRelationshipTimelineHistory(
                ' usr_feed_limit '
            );

        expect(rows).toHaveLength(1001);
        expect(mocks.lookupFeedDatabase).toHaveBeenNthCalledWith(
            1,
            'usr_feed_limit',
            ['GPS', 'Offline'],
            [],
            1000,
            null
        );
        expect(mocks.lookupFeedDatabase).toHaveBeenNthCalledWith(
            2,
            'usr_feed_limit',
            ['GPS', 'Offline'],
            [],
            1000,
            {
                createdAt: page[page.length - 1].created_at,
                rowId: 1,
                sourceRank: 60
            }
        );
    });

    it('fails instead of silently truncating when a full page has no cursor', async () => {
        mocks.lookupFeedDatabase.mockResolvedValueOnce(
            Array.from({ length: 1000 }, () => ({}))
        );

        await expect(
            feedRepository.queryRelationshipTimelineHistory('usr_feed_limit')
        ).rejects.toThrow('missing its cursor');
    });
});
