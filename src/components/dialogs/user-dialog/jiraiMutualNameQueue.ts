import userProfileRepository from '@/repositories/userProfileRepository';
import { useRuntimeStore } from '@/state/runtimeStore';

let queue = Promise.resolve();
const pending = new Map<
    string,
    { task: Promise<string>; consumers: (() => boolean)[] }
>();

export function requestName(
    id: string,
    owner: string,
    endpoint: string,
    isActive: () => boolean
): Promise<string> {
    const key = JSON.stringify([owner, endpoint, id]);
    const existing = pending.get(key);
    if (existing) {
        existing.consumers.push(isActive);
        return existing.task;
    }
    const consumers = [isActive];
    const task = queue.then(async () => {
        const auth = useRuntimeStore.getState().auth;
        if (
            !consumers.some((active) => active()) ||
            auth.currentUserId !== owner ||
            auth.currentUserEndpoint !== endpoint
        )
            return '';
        try {
            const profile = await userProfileRepository.getUserProfile({
                userId: id
            });
            return profile.displayName || '';
        } catch {
            return '';
        }
    });
    queue = task.then(
        () => new Promise<void>((resolve) => setTimeout(resolve, 300))
    );
    pending.set(key, { task, consumers });
    void task.finally(() => pending.delete(key));
    return task;
}
