import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { commands } from '@/platform/tauri/bindings';
import { isUserId } from '@/shared/constants/vrchatIds';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxList
} from '@/ui/shadcn/combobox';

export type RelationshipUserOption = {
    id: string;
    label: string;
    image?: string;
};

export function RelationshipUserPicker({
    options,
    value,
    selectedLabel,
    excludedId,
    placeholder,
    onSelect,
    lookup
}: {
    options: RelationshipUserOption[];
    value: string;
    selectedLabel: string;
    excludedId: string;
    placeholder: string;
    onSelect: (id: string, label: string) => void;
    lookup: (id: string) => Promise<RelationshipUserOption | null>;
}) {
    const { t } = useTranslation();
    const [input, setInput] = useState(selectedLabel);
    const [found, setFound] = useState<RelationshipUserOption[]>([]);
    const [profile, setProfile] = useState<RelationshipUserOption | null>(null);
    useEffect(() => setInput(selectedLabel), [selectedLabel]);
    const query = input === selectedLabel && value ? '' : input.trim();
    useEffect(() => {
        let active = true;
        setFound([]);
        setProfile(null);
        if (!query) return;
        const timer = setTimeout(() => {
            const id = query.toLowerCase();
            if (isUserId(id)) {
                if (id !== excludedId)
                    lookup(id).then((person) => {
                        if (active) setProfile(person);
                    });
                return;
            }
            commands
                .appSeenPlayersSearch(query, 50)
                .then((rows) => {
                    if (active)
                        setFound(
                            rows.map((row) => ({
                                id: row.userId,
                                label:
                                    row.displayName ||
                                    row.matchedName ||
                                    row.userId
                            }))
                        );
                })
                .catch((error: unknown) => {
                    if (
                        error &&
                        typeof error === 'object' &&
                        'name' in error &&
                        (error.name === 'AbortError' ||
                            error.name === 'CancelledError')
                    )
                        return;
                    console.warn(
                        '[RelationshipUserPicker] Seen players search failed',
                        { queryLength: query.length, error }
                    );
                });
        }, 250);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [query, excludedId, lookup]);
    const choices = useMemo(() => {
        const q = query.toLowerCase();
        const merged = new Map<string, RelationshipUserOption>();
        for (const option of options)
            if (
                option.label.toLowerCase().includes(q) ||
                (q.startsWith('usr_')
                    ? option.id.toLowerCase()
                    : option.id.toLowerCase().replace(/^usr_/, '')
                ).includes(q)
            )
                merged.set(option.id, option);
        for (const option of found)
            if (option.id && !merged.has(option.id))
                merged.set(option.id, option);
        if (isUserId(q) && !merged.has(q)) merged.set(q, { id: q, label: q });
        if (profile) merged.set(profile.id, profile);
        merged.delete(excludedId);
        return merged;
    }, [options, query, found, profile, excludedId]);
    const items = useMemo(() => [...choices.keys()], [choices]);
    const label = useCallback(
        (id: string) =>
            choices.get(id)?.label || (id === value ? selectedLabel : id),
        [choices, value, selectedLabel]
    );
    return (
        <Combobox
            items={items}
            filter={null}
            value={value || null}
            itemToStringLabel={label}
            inputValue={input}
            onInputValueChange={(text, details) => {
                setInput(text);
                if (!text && value && details.reason === 'input-change')
                    onSelect('', '');
            }}
            onValueChange={(id) => {
                if (id) onSelect(id, label(id));
            }}
        >
            <ComboboxInput
                className="w-full"
                aria-label={placeholder}
                placeholder={placeholder}
                onKeyDown={(event) => {
                    const id = event.currentTarget.value.trim().toLowerCase();
                    if (event.key === 'Enter' && isUserId(id)) {
                        event.preventDefault();
                        event.preventBaseUIHandler();
                        if (id !== excludedId) onSelect(id, label(id));
                    }
                }}
            />
            <ComboboxContent>
                <ComboboxList>
                    {(id: string) => (
                        <ComboboxItem key={id} value={id}>
                            {choices.get(id)?.image ? (
                                <img
                                    alt=""
                                    className="mr-2 size-6 rounded-full"
                                    src={choices.get(id)?.image}
                                />
                            ) : null}
                            <span className="truncate">
                                {label(id) === id
                                    ? t(
                                          'view.charts.two_person_relationship.use_id',
                                          { id }
                                      )
                                    : label(id)}
                            </span>
                        </ComboboxItem>
                    )}
                </ComboboxList>
            </ComboboxContent>
        </Combobox>
    );
}
