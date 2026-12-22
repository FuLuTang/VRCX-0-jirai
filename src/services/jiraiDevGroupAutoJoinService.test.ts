// @vitest-environment jsdom
import { CancelledError } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getUserGroups: vi.fn(),
    joinGroup: vi.fn(),
    toast: vi.fn()
}));
vi.mock('@/repositories/groupProfileRepository', () => ({ default: mocks }));
vi.mock('./toastService', () => ({ toast: { add: mocks.toast } }));
vi.mock('./i18nService', () => ({ default: { t: (key: string) => key } }));

import { useMyGroupsRevisionStore } from '@/state/myGroupsRevisionStore';
import { usePreferencesStore } from '@/state/preferencesStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useSessionStore } from '@/state/sessionStore';

import { startJiraiDevGroupAutoJoin } from './jiraiDevGroupAutoJoinService';

const groupId = 'grp_44b87c7b-00a6-4ef1-9980-0eddf3c7f06d';
const session = (userId: string, generation = 1) =>
    ({
        userId,
        authScopeGeneration: generation,
        endpoint: 'https://api.vrchat.cloud',
        displayName: '',
        websocket: '',
        currentUserSnapshot: {}
    }) as NonNullable<
        ReturnType<
            typeof useRuntimeStore.getState
        >['authenticatedSession']['session']
    >;
const setSession = (userId: string, generation = 1) => {
    const state = useRuntimeStore.getState();
    useRuntimeStore.setState({
        auth: { ...state.auth, currentUserId: userId },
        authenticatedSession: {
            ...state.authenticatedSession,
            session: session(userId, generation)
        }
    });
};
const flush = async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
};
let stop = () => {};
beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUserGroups.mockResolvedValue([]);
    mocks.joinGroup.mockResolvedValue({});
    usePreferencesStore.setState({
        preferencesHydrated: true,
        autoJoinGroupCertification: true
    });
    useMyGroupsRevisionStore.setState({ revision: 0 });
    setSession('usr_a');
});
afterEach(() => stop());
describe('developer group auto join', () => {
    it('joins without opening the groups page and bumps revision only once', async () => {
        stop = startJiraiDevGroupAutoJoin();
        await flush();
        expect(mocks.joinGroup).toHaveBeenCalledOnce();
        expect(useMyGroupsRevisionStore.getState().revision).toBe(1);
        window.dispatchEvent(new Event('online'));
        await flush();
        expect(mocks.joinGroup).toHaveBeenCalledOnce();
    });
    it('runs when enabled later', async () => {
        usePreferencesStore.setState({ autoJoinGroupCertification: false });
        stop = startJiraiDevGroupAutoJoin();
        await flush();
        expect(mocks.getUserGroups).not.toHaveBeenCalled();
        usePreferencesStore.setState({ autoJoinGroupCertification: true });
        await flush();
        expect(mocks.joinGroup).toHaveBeenCalledOnce();
    });
    it('does not join an existing member', async () => {
        mocks.getUserGroups.mockResolvedValue([{ id: groupId }]);
        stop = startJiraiDevGroupAutoJoin();
        await flush();
        expect(mocks.joinGroup).not.toHaveBeenCalled();
    });
    it.each([new CancelledError(), new DOMException('Aborted', 'AbortError')])(
        'silently retries %s when the new session becomes ready',
        async (error) => {
            useSessionStore.getState().setSessionPhase('bootstrapping');
            mocks.getUserGroups.mockResolvedValueOnce([{ id: groupId }]);
            stop = startJiraiDevGroupAutoJoin();
            await flush();
            mocks.getUserGroups.mockRejectedValueOnce(error);
            setSession('usr_b', 2);
            await flush();
            expect(mocks.toast).not.toHaveBeenCalled();
            expect(mocks.getUserGroups).toHaveBeenCalledTimes(2);

            useSessionStore.getState().setSessionPhase('ready');
            await flush();
            expect(mocks.getUserGroups).toHaveBeenCalledTimes(3);
            expect(mocks.getUserGroups).toHaveBeenLastCalledWith({
                userId: 'usr_b',
                force: true
            });
            expect(mocks.joinGroup).toHaveBeenCalledOnce();
        }
    );
    it('warns once and retries after connectivity returns', async () => {
        mocks.joinGroup.mockRejectedValueOnce(new Error('offline'));
        stop = startJiraiDevGroupAutoJoin();
        await flush();
        expect(mocks.toast).toHaveBeenCalledOnce();
        window.dispatchEvent(new Event('online'));
        await flush();
        expect(mocks.joinGroup).toHaveBeenCalledTimes(2);
        expect(useMyGroupsRevisionStore.getState().revision).toBe(1);
    });
    it('ignores the old account response on account change', async () => {
        let resolve!: (rows: never[]) => void;
        mocks.getUserGroups
            .mockReturnValueOnce(
                new Promise((r) => {
                    resolve = r;
                })
            )
            .mockResolvedValueOnce([]);
        stop = startJiraiDevGroupAutoJoin();
        setSession('usr_b', 2);
        await flush();
        resolve([]);
        await flush();
        expect(mocks.joinGroup).toHaveBeenCalledOnce();
        expect(mocks.getUserGroups).toHaveBeenCalledWith({
            userId: 'usr_b',
            force: true
        });
    });
});
