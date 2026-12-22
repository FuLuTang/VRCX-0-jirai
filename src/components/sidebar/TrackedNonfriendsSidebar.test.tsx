// @vitest-environment jsdom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    accountId: 'owner',
    tracked: {
        currentUserId: 'owner',
        entries: [{ userId: 'usr_test', displayName: 'Test user' }],
        loadStatus: 'ready',
        error: null,
        load: vi.fn(),
        reset: vi.fn(),
        add: vi.fn(),
        remove: vi.fn(),
        updateName: vi.fn()
    },
    open: vi.fn(),
    confirm: vi.fn()
}));
vi.mock('@/state/runtimeStore', () => ({
    useRuntimeStore: (select: (state: unknown) => unknown) =>
        select({
            auth: {
                currentUserId: mocks.accountId,
                currentUserEndpoint: 'test'
            }
        })
}));
vi.mock('@/state/trackedNonfriendsStore', () => ({
    useTrackedNonfriendsStore: (select: (state: unknown) => unknown) =>
        select(mocks.tracked)
}));
vi.mock('@/services/dialogService', () => ({ openUserDialog: mocks.open }));
it('hides friends and restores them without re-adding', () => {
    useFriendRosterStore.setState({
        currentUserId: 'owner',
        loadStatus: 'ready',
        friendsById: { usr_test: { id: 'usr_test' } } as never
    });
    render(<TrackedNonfriendsSidebar />);
    expect(screen.queryByText('Test user')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('"count":0');
    act(() => useFriendRosterStore.setState({ friendsById: {} }));
    expect(screen.getByRole('status').textContent).toContain('"count":1');
    expect(screen.getByText('Test user')).toBeTruthy();
    expect(mocks.tracked.remove).not.toHaveBeenCalled();
});
vi.mock('@/services/jiraiTrackedNames', () => ({
    refreshTrackedNames: vi.fn()
}));
vi.mock('@/state/modalStore', () => ({
    useModalStore: <T,>(
        selector: (state: { confirm: typeof mocks.confirm }) => T
    ) => selector({ confirm: mocks.confirm })
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values?: unknown) =>
            key + (values ? JSON.stringify(values) : '')
    })
}));
vi.mock('@/ui/shadcn/button', () => ({
    Button: ({
        size: _size,
        variant: _variant,
        ...props
    }: import('react').ComponentProps<'button'> & {
        size?: string;
        variant?: string;
    }) => <button {...props} />
}));
vi.mock('@/ui/shadcn/input', () => ({
    Input: (props: import('react').ComponentProps<'input'>) => (
        <input {...props} />
    )
}));
import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useUserFactsStore } from '@/state/userFactsStore';

import { TrackedNonfriendsSidebar } from './TrackedNonfriendsSidebar';

beforeEach(() => {
    vi.clearAllMocks();
    mocks.accountId = 'owner';
    mocks.tracked.currentUserId = 'owner';
    mocks.tracked.loadStatus = 'ready';
    mocks.tracked.error = null;
    mocks.tracked.updateName.mockResolvedValue(true);
    useUserFactsStore.getState().resetUserFacts();
    useFriendRosterStore.getState().resetRoster();
});
afterEach(cleanup);
describe('tracked nonfriends sidebar', () => {
    it('uses fresh profile names for display, filtering and dialog titles without adding friends', () => {
        const { rerender } = render(
            <TrackedNonfriendsSidebar filterQuery="new name" />
        );
        expect(screen.queryByRole('button', { name: 'Test user' })).toBeNull();
        act(() => {
            useUserFactsStore.getState().replaceUserFacts([
                {
                    id: 'usr_test',
                    endpoint: 'test',
                    displayName: 'New name',
                    isFriend: false
                }
            ]);
        });
        fireEvent.click(screen.getByRole('button', { name: 'New name' }));
        expect(mocks.open).toHaveBeenCalledWith({
            userId: 'usr_test',
            title: 'New name'
        });
        expect(mocks.tracked.updateName).toHaveBeenCalledWith(
            'owner',
            'usr_test',
            'New name'
        );
        expect(useFriendRosterStore.getState().friendsById).toEqual({});
        rerender(<TrackedNonfriendsSidebar filterQuery="Test user" />);
        expect(screen.queryByRole('button', { name: 'New name' })).toBeNull();
    });
    it('ignores other endpoints and empty names, keeping the tracked name as fallback', () => {
        useUserFactsStore.getState().replaceUserFacts([
            {
                id: 'usr_test',
                endpoint: 'other',
                displayName: 'Wrong endpoint'
            },
            { id: 'usr_test', endpoint: 'test', displayName: ' ' }
        ]);
        render(<TrackedNonfriendsSidebar />);
        expect(screen.getByRole('button', { name: 'Test user' })).toBeTruthy();
        expect(mocks.tracked.updateName).not.toHaveBeenCalled();
    });
    it('loads the account list, displays its count and opens the selected profile', () => {
        render(<TrackedNonfriendsSidebar />);
        expect(mocks.tracked.load).toHaveBeenCalledWith('owner');
        expect(screen.getByRole('status').textContent).toContain('"count":1');
        fireEvent.click(screen.getByRole('button', { name: 'Test user' }));
        expect(mocks.open).toHaveBeenCalledWith({
            userId: 'usr_test',
            title: 'Test user'
        });
    });
    it('confirms before removing only the selected entry without opening its profile', async () => {
        let resolveConfirmation!: (result: {
            ok: boolean;
            reason: string;
        }) => void;
        mocks.confirm.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveConfirmation = resolve;
                })
        );
        render(<TrackedNonfriendsSidebar />);
        fireEvent.click(
            screen.getByRole('button', {
                name: 'tracked_nonfriends.remove_user'
            })
        );

        expect(mocks.confirm).toHaveBeenCalledWith({
            title: 'tracked_nonfriends.confirm_remove.title',
            description: 'tracked_nonfriends.confirm_remove.description',
            confirmText: 'common.actions.delete',
            cancelText: 'common.actions.cancel',
            destructive: true
        });
        expect(mocks.tracked.remove).not.toHaveBeenCalled();
        expect(mocks.open).not.toHaveBeenCalled();

        resolveConfirmation({ ok: true, reason: 'ok' });
        await waitFor(() => {
            expect(mocks.tracked.remove).toHaveBeenCalledTimes(1);
            expect(mocks.tracked.remove).toHaveBeenCalledWith(
                'owner',
                'usr_test'
            );
        });
        expect(mocks.open).not.toHaveBeenCalled();
    });
    it('filters the list without changing the total count', () => {
        render(<TrackedNonfriendsSidebar filterQuery="absent" />);
        expect(screen.queryByRole('button', { name: 'Test user' })).toBeNull();
        expect(screen.getByRole('status').textContent).toContain('"count":1');
    });
    it('does not expose entries or counts from another account', () => {
        mocks.tracked.currentUserId = 'other';
        useUserFactsStore
            .getState()
            .replaceUserFacts([
                { id: 'usr_test', endpoint: 'test', displayName: 'New name' }
            ]);
        render(<TrackedNonfriendsSidebar />);
        expect(screen.queryByRole('button', { name: 'Test user' })).toBeNull();
        expect(screen.getByRole('status').textContent).toContain('"count":0');
        expect(mocks.tracked.updateName).not.toHaveBeenCalled();
    });
    it('resets the list when logged out', () => {
        mocks.accountId = '';
        render(<TrackedNonfriendsSidebar />);
        expect(mocks.tracked.reset).toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'Test user' })).toBeNull();
    });
});
