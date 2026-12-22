// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    RelationshipUserPicker,
    type RelationshipUserOption
} from './RelationshipUserPicker';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, string>) =>
            key === 'view.charts.two_person_relationship.use_id'
                ? 'Use this ID: ' + values?.id
                : key
    })
}));

const seen = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock('@/platform/tauri/bindings', () => ({
    commands: { appSeenPlayersSearch: seen }
}));
const lookup = async () => null;
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const options: RelationshipUserOption[] = [
    { id: 'usr_11111111-1111-1111-1111-111111111111', label: 'Sora' },
    { id: 'usr_22222222-2222-2222-2222-222222222222', label: 'Mika' },
    { id: 'usr_33333333-3333-3333-3333-333333333333', label: 'Sumi' }
];

function renderPicker(excludeUserId = '') {
    const onValueChange = vi.fn();
    function ControlledPicker() {
        const [value, setValue] = useState('');
        return (
            <RelationshipUserPicker
                value={value}
                options={options}
                excludedId={excludeUserId}
                lookup={lookup}
                selectedLabel={
                    options.find((o) => o.id === value)?.label ?? value
                }
                placeholder="Select person"
                onSelect={(next) => {
                    onValueChange(next);
                    setValue(next);
                }}
            />
        );
    }

    render(<ControlledPicker />);
    return {
        onValueChange,
        input: screen.getByRole('combobox') as HTMLInputElement
    };
}

describe('RelationshipUserPicker', () => {
    it.each(['AbortError', 'CancelledError', 'DatabaseError'])(
        'handles seen search %s',
        async (name) => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const error = Object.assign(new Error('search failed'), { name });
            seen.mockClear().mockRejectedValueOnce(error);
            const { input } = renderPicker();
            fireEvent.change(input, { target: { value: 'Sor' } });
            await waitFor(() => expect(seen).toHaveBeenCalledWith('Sor', 50));
            if (name === 'DatabaseError')
                expect(warn).toHaveBeenCalledWith(
                    expect.stringContaining('Seen players'),
                    { queryLength: 3, error }
                );
            else expect(warn).not.toHaveBeenCalled();
        }
    );
    it('filters to display names containing the typed text', async () => {
        const { input } = renderPicker();
        await userEvent.type(input, 'S');

        await waitFor(() => {
            const list = screen.getByRole('listbox');
            expect(within(list).getByText('Sora')).toBeTruthy();
            expect(within(list).getByText('Sumi')).toBeTruthy();
            expect(within(list).queryByText('Mika')).toBeNull();
        });
    });

    it('matches an ID fragment independent of display name', async () => {
        const { input } = renderPicker();
        await userEvent.type(input, '22222222');

        await waitFor(() => {
            const list = screen.getByRole('listbox');
            expect(within(list).getByText('Mika')).toBeTruthy();
            expect(within(list).queryByText('Sora')).toBeNull();
        });
    });

    it('offers and selects an unlisted complete user ID', async () => {
        const { input, onValueChange } = renderPicker();
        const id = 'usr_abcdef12-3456-7890-abcd-ef1234567890';
        await userEvent.type(input, id);

        const option = await screen.findByText('Use this ID: ' + id);
        await userEvent.click(option);

        await waitFor(() => expect(onValueChange).toHaveBeenCalledWith(id));
        expect(input.value).toBe(id);
    });

    it('excludes the person selected on the other side', async () => {
        const { input } = renderPicker(options[0].id);
        await userEvent.type(input, 'S');

        await waitFor(() => {
            const list = screen.getByRole('listbox');
            expect(within(list).queryByText('Sora')).toBeNull();
            expect(within(list).getByText('Sumi')).toBeTruthy();
        });
    });
});
