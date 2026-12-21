// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/assets/jirai-theme/theme.css?inline', () => ({
    default: '.jirai {}'
}));
vi.mock('@/services/community-theme/appearanceControl', () => ({
    syncCommunityThemeAppearanceControl: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('@/services/vrcx0CssLayerService', () => ({
    setVrcxCssLayer: vi.fn()
}));

import { setVrcxCssLayer } from '@/services/vrcx0CssLayerService';

import { isJiraiThemeEnabled, setJiraiTheme } from './jiraiThemeService';

describe('jirai theme preference', () => {
    beforeEach(() => localStorage.clear());
    it('defaults off, saves and applies immediately, and restores default', async () => {
        expect(isJiraiThemeEnabled()).toBe(false);
        await setJiraiTheme(true);
        expect(isJiraiThemeEnabled()).toBe(true);
        expect(setVrcxCssLayer).toHaveBeenLastCalledWith(
            'jirai-theme',
            '.jirai {}'
        );
        await setJiraiTheme(false);
        expect(isJiraiThemeEnabled()).toBe(false);
        expect(setVrcxCssLayer).toHaveBeenLastCalledWith('jirai-theme', '');
    });
});
