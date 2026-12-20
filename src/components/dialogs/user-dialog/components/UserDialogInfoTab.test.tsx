// @vitest-environment jsdom

import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/economy/useEconomyBalance', () => ({
    useEconomyBalance: () => ({ data: 2450, refetch: vi.fn() })
}));

import { useAssistantChatStore } from '@/state/assistantChatStore';

import {
    UserDialogActivitySummaryPanel,
    UserDialogBioPanel,
    UserDialogStatusDistributionPanel
} from './UserDialogInfoTab';

const mocks = vi.hoisted(() => ({
    queryFeedUserHistory: vi.fn(),
    querySelfBioHistory: vi.fn()
}));

vi.mock('@/platform/tauri/bindings', () => ({
    commands: { appSelfBioHistoryQuery: mocks.querySelfBioHistory }
}));

vi.mock('@/repositories/feedRepository', () => ({
    default: {
        queryFeed: mocks.queryFeedUserHistory,
        queryFeedPage: mocks.queryFeedUserHistory
    }
}));

vi.mock('@/lib/echarts', () => ({
    echarts: {
        init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() })
    }
}));
vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
    }
);

vi.mock('@/state/runtimeStore', () => ({
    useRuntimeStore: (
        selector: (state: { auth: { currentUserId: string } }) => unknown
    ) => selector({ auth: { currentUserId: 'usr_owner' } })
}));

vi.mock('react-i18next', async (importOriginal) => ({
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({
        i18n: { language: 'en', resolvedLanguage: 'en' },
        t: (key: string) => key
    })
}));

afterEach(() => {
    cleanup();
    mocks.queryFeedUserHistory.mockReset();
    mocks.querySelfBioHistory.mockReset();
});

describe('UserDialogStatusDistributionPanel', () => {
    it('loads only the displayed user history on request', async () => {
        const user = userEvent.setup();
        mocks.queryFeedUserHistory.mockResolvedValue([
            {
                rowId: 2,
                type: 'Online',
                created_at: '2026-01-01T00:00:00Z',
                userId: 'usr_target',
                displayName: 'Target'
            },
            {
                rowId: 1,
                type: 'Status',
                created_at: '2026-01-01T00:00:00Z',
                userId: 'usr_target',
                displayName: 'Target',
                status: 'active'
            }
        ]);
        render(
            <UserDialogStatusDistributionPanel
                profile={{ id: 'usr_target', state: 'online' }}
            />
        );

        expect(mocks.queryFeedUserHistory).not.toHaveBeenCalled();
        await user.click(
            screen.getByRole('button', {
                name: 'dialog.user.info.refresh_status_distribution'
            })
        );

        expect(mocks.queryFeedUserHistory).toHaveBeenCalledWith({
            userId: 'usr_owner',
            scopedUserIds: ['usr_target'],
            filters: ['Status', 'Online', 'Offline'],
            maxEntries: 1000,
            cursor: null
        });
        expect(
            await screen.findByText('dialog.user.info.status.active')
        ).toBeTruthy();
        expect(
            screen.getByText('dialog.user.info.status_distribution_scope')
        ).toBeTruthy();
    });

    it('shows query failure separately from an empty history', async () => {
        const user = userEvent.setup();
        mocks.queryFeedUserHistory.mockRejectedValue(
            new Error('database unavailable')
        );
        render(
            <UserDialogStatusDistributionPanel profile={{ id: 'usr_target' }} />
        );
        await user.click(
            screen.getByRole('button', {
                name: 'dialog.user.info.refresh_status_distribution'
            })
        );
        expect((await screen.findByRole('alert')).textContent).toBe(
            'dialog.user.info.status_distribution_error'
        );
        expect(
            screen.queryByText('dialog.user.info.no_status_distribution')
        ).toBeNull();
    });
});

describe('UserDialogActivitySummaryPanel', () => {
    it('shows the relationship timeline without navigating on click', async () => {
        const onOpenFeed = vi.fn();
        const onOpenInstanceHistory = vi.fn();
        const history = [
            {
                rowId: 3,
                type: 'Unfriend' as const,
                created_at: '2026-09-01T00:00:00Z'
            },
            {
                rowId: 2,
                type: 'Friend' as const,
                created_at: '2026-01-01T00:00:00Z'
            },
            {
                rowId: 1,
                type: 'Unfriend' as const,
                created_at: '2025-01-01T00:00:00Z'
            }
        ];
        render(
            <UserDialogActivitySummaryPanel
                friendedAt="2024-01-01T00:00:00Z"
                relationshipHistory={history}
                onOpenFeed={onOpenFeed}
                onOpenInstanceHistory={onOpenInstanceHistory}
                isCurrentUser={false}
                isFriend={false}
                lastSeen={undefined}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );
        const trigger = screen.getByRole('button', {
            name: /dialog.user.info.unfriended/
        });
        expect(trigger.textContent).toContain('2026');
        expect(trigger.textContent).not.toContain('2024');
        fireEvent.click(trigger);
        const popup = await screen.findByRole('dialog', {
            name: 'dialog.user.info.relationship_history'
        });
        expect(
            within(popup)
                .getAllByRole('listitem')
                .map((row) => row.querySelector('time')?.dateTime)
        ).toEqual(history.map((row) => row.created_at));
        expect(
            within(popup).getAllByText('view.friend_log.filters.Unfriend')
        ).toHaveLength(2);
        expect(
            within(popup).getByText('view.friend_log.filters.Friend')
        ).toBeTruthy();
        expect(onOpenFeed).not.toHaveBeenCalled();
        expect(onOpenInstanceHistory).not.toHaveBeenCalled();
    });

    it('opens a single relationship event only after clicking', async () => {
        const user = userEvent.setup();
        render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                relationshipHistory={[
                    {
                        rowId: 1,
                        type: 'Friend',
                        created_at: '2026-09-01T00:00:00Z'
                    }
                ]}
                isCurrentUser={false}
                isFriend
                lastSeen={undefined}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );
        const trigger = screen.getByRole('button', {
            name: /dialog.user.info.friended/
        });
        await user.hover(trigger);
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 400));
        });
        expect(screen.queryByRole('dialog')).toBeNull();
        await user.click(trigger);
        const popup = await screen.findByRole('dialog', {
            name: 'dialog.user.info.relationship_history'
        });
        expect(within(popup).getAllByRole('listitem')).toHaveLength(1);
    });

    it('does not offer an empty relationship popup', () => {
        render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                relationshipHistory={[]}
                isCurrentUser={false}
                isFriend={false}
                lastSeen={undefined}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );
        expect(
            screen.queryByRole('button', { name: /dialog.user.info.friended/ })
        ).toBeNull();
    });

    it('opens instance history from join count but not time together', () => {
        const onOpenInstanceHistory = vi.fn();

        render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                isCurrentUser={false}
                isFriend
                lastSeen={undefined}
                onOpenInstanceHistory={onOpenInstanceHistory}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test' }}
                userTimeSpent={3_600_000}
                userJoinCount={3}
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: /dialog\.user\.info\.join_count/
            })
        );
        expect(
            screen.queryByRole('button', {
                name: /dialog\.user\.info\.time_together/
            })
        ).toBeNull();
        expect(screen.getByText('dialog.user.info.time_together')).toBeTruthy();

        expect(onOpenInstanceHistory).toHaveBeenCalledOnce();
    });

    it('keeps encounter rows with placeholders when another user has no history', () => {
        render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                isCurrentUser={false}
                isFriend={false}
                lastSeen={undefined}
                onOpenInstanceHistory={vi.fn()}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );

        expect(
            screen
                .getAllByText(/^dialog\.user\.info\./)
                .map((element) => element.textContent)
        ).toEqual([
            'dialog.user.info.activity_summary',
            'dialog.user.info.last_seen',
            'dialog.user.info.join_count',
            'dialog.user.info.time_together'
        ]);
        expect(screen.getAllByText('—')).toHaveLength(3);
        expect(
            screen.queryByRole('button', {
                name: /dialog\.user\.info\.join_count/
            })
        ).toBeNull();
    });

    it('hides the friended date for the current user', () => {
        render(
            <UserDialogActivitySummaryPanel
                friendedAt="2026-08-12T00:00:00Z"
                isCurrentUser
                isFriend={false}
                lastSeen={undefined}
                presenceActivityAt="2026-08-12T00:00:00Z"
                profile={{ id: 'usr_self' }}
                userTimeSpent={3_600_000}
                userJoinCount={0}
            />
        );

        expect(screen.queryByText('dialog.user.info.friended')).toBeNull();
        expect(
            screen
                .getAllByText(/^dialog\.user\.info\./)
                .map((element) => element.textContent)
        ).toEqual([
            'dialog.user.info.activity_summary',
            'dialog.user.info.last_activity',
            'dialog.user.info.play_time',
            'dialog.user.info.vrc_credits'
        ]);
        expect(screen.getByText(`${(2450).toLocaleString()}V`)).toBeTruthy();
    });

    it('opens Feed from last activity only for friends', () => {
        const onOpenFeed = vi.fn();
        const { rerender } = render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                isCurrentUser={false}
                isFriend={false}
                lastSeen={undefined}
                onOpenFeed={onOpenFeed}
                presenceActivityAt={'2026-08-12T00:00:00Z'}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );

        expect(
            screen.queryByRole('button', {
                name: /dialog\.user\.info\.last_activity/
            })
        ).toBeNull();

        rerender(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                isCurrentUser={false}
                isFriend
                lastSeen={undefined}
                onOpenFeed={onOpenFeed}
                presenceActivityAt={'2026-08-12T00:00:00Z'}
                profile={{ id: 'usr_test' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: /dialog\.user\.info\.last_activity/
            })
        );
        expect(onOpenFeed).toHaveBeenCalledOnce();
    });

    it('starts an assistant chat about the person', () => {
        render(
            <UserDialogActivitySummaryPanel
                friendedAt={undefined}
                isCurrentUser={false}
                isFriend
                lastSeen={undefined}
                presenceActivityAt={undefined}
                profile={{ id: 'usr_test', displayName: 'Mika' }}
                userTimeSpent={0}
                userJoinCount={0}
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'assistant.title'
            })
        );
        expect(useAssistantChatStore.getState()).toMatchObject({
            open: true,
            assistantDraft: {
                topic: 'profile',
                target: { kind: 'user', id: 'usr_test', name: 'Mika' }
            }
        });
    });
});

describe('UserDialogBioPanel', () => {
    it('keeps an empty bio panel only when it can be edited', () => {
        mocks.queryFeedUserHistory.mockResolvedValue([]);
        const { rerender } = render(
            <UserDialogBioPanel profile={{ id: 'usr_test', bio: '  ' }} />
        );
        expect(screen.queryByText('dialog.user.info.bio')).toBeNull();

        rerender(
            <UserDialogBioPanel
                profile={{ id: 'usr_self', bio: '' }}
                onEditBio={vi.fn()}
            />
        );
        expect(screen.getByText('dialog.user.info.bio')).toBeTruthy();
    });

    it('offers bio editing only when an edit handler is provided', () => {
        const onEditBio = vi.fn();
        mocks.queryFeedUserHistory.mockResolvedValue([]);
        const { rerender } = render(
            <UserDialogBioPanel
                profile={{ id: 'usr_test', bio: 'hello' }}
                isCurrentUser={false}
            />
        );
        expect(
            screen.queryByRole('button', {
                name: 'dialog.user.actions.edit_profile_details'
            })
        ).toBeNull();

        rerender(
            <UserDialogBioPanel
                profile={{ id: 'usr_self', bio: 'hello' }}
                isCurrentUser={true}
                onEditBio={onEditBio}
            />
        );
        fireEvent.click(
            screen.getByRole('button', {
                name: 'dialog.user.actions.edit_profile_details'
            })
        );
        expect(onEditBio).toHaveBeenCalledOnce();
    });

    it('loads self Bio history and selects real change groups through the current-owner log query', async () => {
        mocks.querySelfBioHistory.mockResolvedValue([
            {
                type: 'Bio',
                userId: 'usr_owner',
                bio: 'current',
                previousBio: 'previous',
                created_at: '2026-01-03T00:00:00Z'
            },
            {
                type: 'Bio',
                userId: 'usr_owner',
                bio: 'previous',
                previousBio: 'original',
                created_at: '2026-01-01T00:00:00Z'
            }
        ]);
        render(
            <UserDialogBioPanel
                profile={{ id: 'usr_owner', bio: 'current' }}
                isCurrentUser={true}
            />
        );
        expect(await screen.findByText('current')).toBeTruthy();
        expect(mocks.querySelfBioHistory).toHaveBeenCalledWith({
            expectedOwnerUserId: 'usr_owner'
        });
        expect(mocks.queryFeedUserHistory).not.toHaveBeenCalled();
        const slider = screen.getByRole('slider', {
            name: 'dialog.user.info.bio_history'
        });
        fireEvent.change(slider, { target: { value: '0' } });
        expect(screen.getByText('original')).toBeTruthy();
    });

    it('keeps friend Bio history in the observing account Feed', async () => {
        mocks.queryFeedUserHistory.mockResolvedValue([]);
        render(
            <UserDialogBioPanel
                profile={{ id: 'usr_friend', bio: 'friend bio' }}
                isCurrentUser={false}
            />
        );
        await act(async () => {});
        expect(mocks.queryFeedUserHistory).toHaveBeenCalledWith({
            userId: 'usr_owner',
            scopedUserIds: ['usr_friend'],
            filters: ['Bio'],
            maxEntries: 50
        });
        expect(mocks.querySelfBioHistory).not.toHaveBeenCalled();
    });

    it('does not query any account when a self profile id disagrees with the authenticated owner', async () => {
        render(
            <UserDialogBioPanel
                profile={{ id: 'usr_stale', bio: 'stale profile' }}
                isCurrentUser={true}
            />
        );
        await act(async () => {});
        expect(mocks.querySelfBioHistory).not.toHaveBeenCalled();
        expect(mocks.queryFeedUserHistory).not.toHaveBeenCalled();
    });

    it('shows a history error instead of treating a failed query as an empty history', async () => {
        mocks.querySelfBioHistory.mockRejectedValue(
            new Error('database unavailable')
        );
        render(
            <UserDialogBioPanel
                profile={{ id: 'usr_owner', bio: 'current' }}
                isCurrentUser={true}
            />
        );

        expect(await screen.findByRole('alert')).toBeTruthy();
    });
});
