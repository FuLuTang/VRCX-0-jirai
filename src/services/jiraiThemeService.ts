import { syncCommunityThemeAppearanceControl } from '@/services/community-theme/appearanceControl';
import { setVrcxCssLayer } from '@/services/vrcx0CssLayerService';

import jiraiCss from '@/assets/jirai-theme/theme.css?inline';

const KEY = 'jirai-theme-enabled';
const listeners = new Set<() => void>();

export function isJiraiThemeEnabled(): boolean {
    return localStorage.getItem(KEY) === 'true';
}

export function subscribeJiraiTheme(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export async function setJiraiTheme(enabled: boolean): Promise<void> {
    localStorage.setItem(KEY, String(enabled));
    setVrcxCssLayer('jirai-theme', enabled ? jiraiCss : '');
    listeners.forEach((listener) => listener());
    await syncCommunityThemeAppearanceControl();
}

if (isJiraiThemeEnabled()) {
    void syncCommunityThemeAppearanceControl();
}
