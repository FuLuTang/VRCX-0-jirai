import {
    cloneElement,
    useEffect,
    useRef,
    useState,
    type ReactElement
} from 'react';

import userProfileRepository from '@/repositories/userProfileRepository';
import { useRuntimeStore } from '@/state/runtimeStore';

let queue = Promise.resolve();
const pending = new Map<string, Promise<string>>();

function requestName(
    id: string,
    owner: string,
    endpoint: string,
    isVisible: () => boolean
): Promise<string> {
    const key = JSON.stringify([owner, endpoint, id]);
    const existing = pending.get(key);
    if (existing) return existing;
    const task = queue.then(async () => {
        const auth = useRuntimeStore.getState().auth;
        if (
            !isVisible() ||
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
    pending.set(key, task);
    void task.finally(() => pending.delete(key));
    return task;
}

export function JiraiVisibleHistoryName({
    id,
    enabled,
    children
}: {
    id: string;
    enabled: boolean;
    children: ReactElement<{ displayName: string }>;
}) {
    const owner = useRuntimeStore((state) => state.auth.currentUserId);
    const endpoint = useRuntimeStore((state) => state.auth.currentUserEndpoint);
    const ref = useRef<HTMLDivElement>(null);
    const [value, setValue] = useState<{ key: string; name: string } | null>(
        null
    );
    const key = JSON.stringify([owner, endpoint, id]);
    useEffect(() => {
        const node = ref.current;
        if (
            !node ||
            !owner ||
            !enabled ||
            !id ||
            typeof IntersectionObserver === 'undefined'
        )
            return;
        let active = true;
        let visible = false;
        let requested = false;
        const observer = new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            if (!visible || requested) return;
            requested = true;
            void requestName(id, owner, endpoint, () => active && visible).then(
                (name) => {
                    if (!name && active && !visible) requested = false;
                    if (
                        active &&
                        name &&
                        name !== id &&
                        name !== 'Unknown' &&
                        !name.startsWith('usr_')
                    )
                        setValue({ key, name });
                }
            );
        });
        observer.observe(node);
        return () => {
            active = false;
            observer.disconnect();
        };
    }, [id, enabled, owner, endpoint, key]);
    return (
        <div ref={ref}>
            {value?.key === key && enabled
                ? cloneElement(children, { displayName: value.name })
                : children}
        </div>
    );
}
