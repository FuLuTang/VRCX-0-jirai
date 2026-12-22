// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import type {
    CommunityThemeManifest,
    CommunityThemeInstallMetadata
} from '@/domain/themes/types';
import * as themes from '@/services/communityThemeService';
import { useCommunityThemeStore as store } from '@/state/communityThemeStore';

import { JiraiThemePicker } from './JiraiThemePicker';

vi.mock('@/services/communityThemeService', () => ({
    loadCatalog: vi.fn().mockRejectedValue(new Error('offline')),
    installCommunityTheme: vi.fn(),
    enableInstalledCommunityTheme: vi.fn(),
    disableInstalledCommunityTheme: vi.fn(),
    reportCommunityThemeInstall: vi.fn().mockResolvedValue(true)
}));

const theme = {
    id: 'jirai-kei-theme',
    name: 'Jirai',
    previewUrl: 'https://example.org/theme.webp'
} as CommunityThemeManifest;
const installed = { themeId: theme.id } as CommunityThemeInstallMetadata;

afterEach(() => {
    cleanup();
    store.setState(store.getInitialState());
    vi.clearAllMocks();
});

it('previews and installs only the matching catalog ID', async () => {
    store.setState({
        catalog: [{ ...theme, id: 'other', previewUrl: '' }, theme]
    });
    render(<JiraiThemePicker />);
    expect(screen.getByAltText('').getAttribute('src')).toBe(theme.previewUrl);
    fireEvent.click(screen.getByText('地雷'));
    expect(themes.installCommunityTheme).toHaveBeenCalledWith(theme);
    await waitFor(() =>
        expect(themes.reportCommunityThemeInstall).toHaveBeenCalledWith(
            theme.id
        )
    );
});

it('enables an installed copy even when the catalog is unavailable', () => {
    store.setState({ installedThemes: [installed] });
    render(<JiraiThemePicker />);
    fireEvent.click(screen.getByText('地雷'));
    expect(themes.enableInstalledCommunityTheme).toHaveBeenCalledWith(theme.id);
    expect(themes.installCommunityTheme).not.toHaveBeenCalled();
});

it('disables the active theme when choosing default', () => {
    store.setState({
        enabled: true,
        installedTheme: installed,
        installedThemes: [installed]
    });
    render(<JiraiThemePicker />);
    expect(screen.getByRole('button', { pressed: true }).textContent).toContain(
        '地雷'
    );
    fireEvent.click(screen.getByText('默认'));
    expect(themes.disableInstalledCommunityTheme).toHaveBeenCalledOnce();
});

it('keeps the previous selection on install failure', async () => {
    store.setState({ catalog: [theme] });
    vi.mocked(themes.installCommunityTheme).mockRejectedValueOnce(
        new Error('offline')
    );
    render(<JiraiThemePicker />);
    fireEvent.click(screen.getByText('地雷'));
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { pressed: true }).textContent).toContain(
        '默认'
    );
    expect(themes.reportCommunityThemeInstall).not.toHaveBeenCalled();
});
