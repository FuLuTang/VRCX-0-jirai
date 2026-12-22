import {
    cloneElement,
    useEffect,
    useRef,
    useState,
    type ReactElement
} from 'react';

import { useRuntimeStore } from '@/state/runtimeStore';

import { requestName } from '../jiraiMutualNameQueue';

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
