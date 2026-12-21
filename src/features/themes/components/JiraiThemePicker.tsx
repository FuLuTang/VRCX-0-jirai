import { useSyncExternalStore } from 'react';

import preview from '@/assets/jirai-theme/preview.webp';
import {
    isJiraiThemeEnabled,
    setJiraiTheme,
    subscribeJiraiTheme
} from '@/services/jiraiThemeService';

export function JiraiThemePicker() {
    const enabled = useSyncExternalStore(
        subscribeJiraiTheme,
        isJiraiThemeEnabled,
        () => false
    );
    return (
        <section className="rounded-lg border p-3" aria-label="主题选择">
            <div className="grid grid-cols-2 gap-3">
                <button
                    type="button"
                    aria-pressed={!enabled}
                    onClick={() => void setJiraiTheme(false)}
                    className="overflow-hidden rounded-md border text-left"
                >
                    <div
                        className="flex h-20 items-center justify-center bg-slate-800 text-white"
                        aria-hidden="true"
                    >
                        VRCX-0
                    </div>
                    <span className="block p-2">
                        默认{!enabled ? ' ✓' : ''}
                    </span>
                </button>
                <button
                    type="button"
                    aria-pressed={enabled}
                    onClick={() => void setJiraiTheme(true)}
                    className="overflow-hidden rounded-md border text-left"
                >
                    <img
                        src={preview}
                        alt=""
                        className="h-20 w-full object-cover object-top"
                    />
                    <span className="block p-2">地雷{enabled ? ' ✓' : ''}</span>
                </button>
            </div>
            <p className="text-muted-foreground mt-2 text-xs">
                选择地雷主题将使用深色模式，并暂时停用其他社区主题；切回默认后恢复。
            </p>
        </section>
    );
}
