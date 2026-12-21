import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    update: vi.fn().mockResolvedValue(true),
    replace: vi.fn()
}));
vi.mock('@/platform/tauri/bindings', () => ({
    commands: { appVrchatUserGet: mocks.get }
}));
vi.mock('@/repositories/vrchatRequest', () => ({
    unwrapVrchatResponse: (x: unknown) => ({ json: x })
}));
vi.mock('@/state/runtimeStore', () => ({
    useRuntimeStore: {
        getState: () => ({
            auth: { currentUserId: 'owner', currentUserEndpoint: 'test' },
            authenticatedSession: { session: { authScopeGeneration: 1 } }
        })
    }
}));
vi.mock('@/state/trackedNonfriendsStore', () => ({
    useTrackedNonfriendsStore: {
        getState: () => ({
            currentUserId: 'owner',
            loadStatus: 'ready',
            isTracked: () => true,
            updateName: mocks.update
        })
    }
}));
vi.mock('@/state/userFactsStore', () => ({
    useUserFactsStore: {
        getState: () => ({ usersByKey: {}, replaceUserFacts: mocks.replace })
    }
}));
import { refreshTrackedNames } from './jiraiTrackedNames';

describe('tracked name refresh', () => {
    it('deduplicates requests and persists the new name', async () => {
        mocks.get.mockResolvedValue({ displayName: 'New name' });
        refreshTrackedNames('owner', ['usr_test', 'usr_test']);
        refreshTrackedNames('owner', ['usr_test']);
        await vi.waitFor(() =>
            expect(mocks.update).toHaveBeenCalledWith(
                'owner',
                'usr_test',
                'New name'
            )
        );
        expect(mocks.get).toHaveBeenCalledTimes(1);
        expect(mocks.replace).toHaveBeenCalledWith([
            expect.objectContaining({ displayName: 'New name' })
        ]);
        refreshTrackedNames('owner', ['usr_test']);
        await Promise.resolve();
        expect(mocks.get).toHaveBeenCalledTimes(1);
    });
});
