import { useEffect, useState } from 'react';

import {
    disableInstalledCommunityTheme,
    enableInstalledCommunityTheme,
    installCommunityTheme,
    loadCatalog,
    reportCommunityThemeInstall
} from '@/services/communityThemeService';
import { useCommunityThemeStore } from '@/state/communityThemeStore';

const JIRAI_ID = 'jirai-kei-theme';

export function JiraiThemePicker() {
    const { catalog, enabled, installedTheme, installedThemes, loading } =
        useCommunityThemeStore();
    const manifest = catalog.find((theme) => theme.id === JIRAI_ID);
    const selected = enabled && installedTheme?.themeId === JIRAI_ID;
    const installed = installedThemes.some(
        (theme) => theme.themeId === JIRAI_ID
    );
    const [error, setError] = useState('');

    useEffect(() => {
        const state = useCommunityThemeStore.getState();
        if (!state.catalog.length && !state.loading) {
            void loadCatalog().catch(() => undefined);
        }
    }, []);

    async function choose(jirai: boolean) {
        setError('');
        try {
            if (!jirai) {
                await disableInstalledCommunityTheme();
                return;
            }
            if (installed) {
                await enableInstalledCommunityTheme(JIRAI_ID);
                return;
            }
            const theme =
                manifest ??
                (await loadCatalog()).themes.find(
                    (entry) => entry.id === JIRAI_ID
                );
            if (!theme) {
                setError('社区主题目录中未找到地雷主题。');
                return;
            }
            // The community install command also activates the theme.
            await installCommunityTheme(theme);
            void reportCommunityThemeInstall(theme.id).catch(() => undefined);
        } catch {
            setError('主题切换失败，请稍后重试。');
        }
    }

    return (
        <section className="rounded-lg border p-3" aria-label="主题选择">
            <div className="grid grid-cols-2 gap-3">
                <button
                    type="button"
                    disabled={loading || !enabled}
                    aria-pressed={!enabled}
                    onClick={() => void choose(false)}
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
                    disabled={loading || selected}
                    aria-pressed={selected}
                    onClick={() => void choose(true)}
                    className="overflow-hidden rounded-md border text-left"
                >
                    {manifest?.previewUrl ? (
                        <img
                            src={manifest.previewUrl}
                            alt=""
                            className="h-20 w-full object-cover object-top"
                        />
                    ) : (
                        <div className="bg-muted h-20" />
                    )}
                    <span className="block p-2">
                        地雷{selected ? ' ✓' : ''}
                    </span>
                </button>
            </div>
            <p className="text-muted-foreground mt-2 text-xs">
                首次安装地雷主题需要联网。选择默认会停用当前社区主题。
            </p>
            {error && <p role="alert">{error}</p>}
        </section>
    );
}
