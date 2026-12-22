// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { RelationshipTimelinePage } from './RelationshipTimelinePageImpl';
const mocks = vi.hoisted(() => ({
    chart: { on: vi.fn(), off: vi.fn(), dispose: vi.fn(), setOption: vi.fn() },
    range: vi.fn().mockResolvedValue([]),
    friends: {},
    t: (key: string) => key
}));
vi.mock('@/lib/echarts', () => ({ echarts: { init: () => mocks.chart } }));
vi.mock('@/repositories/jiraiRelationshipTimelineRepository', () => ({
    timelineBounds: async () => ['2024-01-01', '2026-01-01'],
    timelineRange: mocks.range
}));
vi.mock('@/state/runtimeStore', () => ({ useRuntimeStore: () => 'usr_me' }));
vi.mock('@/state/friendRosterStore', () => ({
    useFriendRosterStore: () => mocks.friends
}));
vi.mock('@/state/shellStore', () => ({ useShellStore: () => 'light' }));
vi.mock('@/services/themeService', () => ({
    getResolvedThemeMode: () => 'light'
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: mocks.t }) }));
vi.mock('@/components/layout/PageScaffold', () => ({
    PageScaffold: 'div',
    PageTitle: 'span',
    PageToolbar: 'div'
}));
vi.mock('@/ui/shadcn/slider', () => ({ Slider: () => null }));
vi.mock('@/ui/shadcn/checkbox', () => ({ Checkbox: () => null }));
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});
it('leaves cached zoom to ECharts and loads only after zoom settles', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            disconnect() {}
        }
    );
    await act(async () => {
        render(<RelationshipTimelinePage />);
    });
    expect(mocks.range).toHaveBeenCalledTimes(1);
    const zoom = mocks.chart.on.mock.calls.find(
        ([name]) => name === 'datazoom'
    )![1];
    mocks.chart.setOption.mockClear();
    const advance = async (ms: number) =>
        act(async () => {
            await vi.advanceTimersByTimeAsync(ms);
        });
    zoom({ start: 95, end: 100 });
    await advance(250);
    expect(mocks.chart.setOption).not.toHaveBeenCalled();
    zoom({ start: 50, end: 60 });
    await advance(200);
    zoom({ batch: [{ start: 0, end: 10 }] });
    await advance(249);
    expect(mocks.range).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(mocks.range).toHaveBeenCalledTimes(2);
    expect(mocks.range.mock.calls[1][1]).toBe(
        Date.parse('2024-01-01') / 86400000
    );
    expect(mocks.chart.setOption).not.toHaveBeenCalled();
});
