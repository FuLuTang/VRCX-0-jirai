// @ts-nocheck
import { invoke } from '@tauri-apps/api/core';
import {
    ArrowLeftRightIcon,
    ClockIcon,
    CrownIcon,
    HashIcon,
    InfoIcon,
    RefreshCcwIcon,
    UsersIcon
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Location } from '@/components/Location';
import { formatDateTime, timeToText } from '@/lib/dateTime';
import { commands } from '@/platform/tauri/bindings';
import feedRepository from '@/repositories/feedRepository';
import userProfileRepository from '@/repositories/userProfileRepository';
import { openWorldDialog } from '@/services/dialogService';
import { userImage } from '@/services/entityMediaService';
import { isUserId } from '@/shared/constants/vrchatIds';
import { parseLocation } from '@/shared/utils/location';
import { useFriendRosterStore } from '@/state/friendRosterStore';
import { useRuntimeStore } from '@/state/runtimeStore';
import { useTrackedNonfriendsStore } from '@/state/trackedNonfriendsStore';
import { Button } from '@/ui/shadcn/button';
import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxList
} from '@/ui/shadcn/combobox';
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger
} from '@/ui/shadcn/hover-card';
import { Switch } from '@/ui/shadcn/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/shadcn/tooltip';

import {
    logSpans,
    logOverlaps,
    mergePairOverlaps,
    locationSpans,
    selfPresence
} from './jiraiPairCopresence';
import {
    observedJoinOrder,
    observedPeakPlayerCount
} from './relationship-recommendations/relationshipEvidence';
import {
    buildRelationshipSessions,
    findRelationshipOverlaps
} from './relationshipHistory';

function buildFriendOptions(friendsById, trackedEntries) {
    const options = new Map();
    for (const friend of [
        ...Object.values(friendsById || {}),
        ...trackedEntries
    ]) {
        const id = String(friend?.id || friend?.userId || '').trim();
        if (!id || options.has(id)) continue;
        options.set(id, {
            id,
            label:
                String(friend?.displayName || friend?.username || '').trim() ||
                id
        });
    }
    return [...options.values()].sort((left, right) =>
        left.label.localeCompare(right.label)
    );
}

function createLookup() {
    const requests = new Map();
    return (id) => {
        if (!requests.has(id))
            requests.set(
                id,
                userProfileRepository
                    .getUserProfile({ userId: id })
                    .then((profile) => ({
                        id,
                        label: profile.displayName || id,
                        image: userImage(profile, 128)
                    }))
                    .catch(() => {
                        requests.delete(id);
                        return null;
                    })
            );
        return requests.get(id);
    };
}

function RelationshipPlayerSelect({
    options,
    value,
    selectedLabel,
    excludedId,
    placeholder,
    onSelect,
    lookup
}) {
    const [input, setInput] = useState(selectedLabel);
    const [found, setFound] = useState([]);
    const [profile, setProfile] = useState(null);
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
                .catch(() => {});
        }, 250);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [query, excludedId, lookup]);
    const choices = useMemo(() => {
        const q = query.toLowerCase();
        const merged = new Map();
        for (const option of options)
            if (
                option.label.toLowerCase().includes(q) ||
                option.id.toLowerCase().includes(q)
            )
                merged.set(option.id, option);
        for (const option of found)
            if (option.id && !merged.has(option.id))
                merged.set(option.id, option);
        if (profile) merged.set(profile.id, profile);
        merged.delete(excludedId);
        return merged;
    }, [options, query, found, profile, excludedId]);
    const items = useMemo(() => [...choices.keys()], [choices]);
    const label = useCallback(
        (id) => choices.get(id)?.label || (id === value ? selectedLabel : id),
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
                    {(id) => (
                        <ComboboxItem key={id} value={id}>
                            {choices.get(id)?.image ? (
                                <img
                                    alt=""
                                    className="mr-2 size-6 rounded-full"
                                    src={choices.get(id).image}
                                />
                            ) : null}
                            <span className="truncate">{label(id)}</span>
                        </ComboboxItem>
                    )}
                </ComboboxList>
            </ComboboxContent>
        </Combobox>
    );
}
function groupOverlapsByLocation(overlapRows, selfSessions) {
    const grouped = new Map();

    for (const row of overlapRows) {
        const key = row.location;
        if (!grouped.has(key)) {
            grouped.set(key, {
                location: row.location,
                worldName: row.worldName,
                coexistenceTime: 0,
                joinLeavesCount: 0,

                latestStartMs: 0,

                evidenceRow: row,
                nameMatched: false
            });
        }

        const item = grouped.get(key);
        item.coexistenceTime += row.overlapMs;
        item.joinLeavesCount += 1;

        if (row.startMs > item.latestStartMs) {
            item.latestStartMs = row.startMs;
        }
        if (row.startMs >= item.evidenceRow.startMs) item.evidenceRow = row;
        item.nameMatched ||= Boolean(row.nameMatched);
    }

    const results = [];
    for (const item of grouped.values()) {
        const initiator = observedJoinOrder(
            item.evidenceRow.leftStartMs,
            item.evidenceRow.rightStartMs
        );

        const selfPresent = selfPresence(
            item.evidenceRow,
            selfSessions.spans,
            selfSessions.loaded
        );

        const parsed = parseLocation(item.location);
        const instanceCreatorId = parsed?.userId || null;

        results.push({
            location: item.location,
            worldName: item.worldName,
            coexistenceTime: item.coexistenceTime,
            joinLeavesCount: item.joinLeavesCount,
            latestStartMs: item.latestStartMs,
            formattedDate: formatDateTime(item.latestStartMs, {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            }),
            initiator,
            selfPresent,
            nameMatched: item.nameMatched,
            instanceCreatorId
        });
    }

    return results.sort((a, b) => b.latestStartMs - a.latestStartMs);
}

function computeTotalTime(groupedItems) {
    return groupedItems.reduce((acc, item) => acc + item.coexistenceTime, 0);
}

export function TwoPersonRelationshipPage() {
    const { t } = useTranslation();
    const currentUserId = useRuntimeStore((state) => state.auth.currentUserId);
    const friendsById = useFriendRosterStore((state) => state.friendsById);
    const trackedEntries = useTrackedNonfriendsStore((state) => state.entries);
    const trackedAccountId = useTrackedNonfriendsStore(
        (state) => state.currentUserId
    );

    const friendOptions = useMemo(
        () =>
            buildFriendOptions(
                friendsById,
                trackedAccountId === currentUserId ? trackedEntries : []
            ),
        [friendsById, trackedEntries, trackedAccountId, currentUserId]
    );

    const [selectedNames, setSelectedNames] = useState({});
    const [leftUserId, setLeftUserId] = useState('');
    const [rightUserId, setRightUserId] = useState('');
    const [lookup] = useState(createLookup);
    const resolveLabel = (id) =>
        friendOptions.find((option) => option.id === id)?.label ||
        selectedNames[id] ||
        id;
    const leftLabel = resolveLabel(leftUserId),
        rightLabel = resolveLabel(rightUserId);
    useEffect(() => {
        let active = true;
        for (const id of [leftUserId, rightUserId])
            if (id && selectedNames[id] === id)
                lookup(id).then((person) => {
                    if (active && person && person.label !== id)
                        setSelectedNames((old) => ({
                            ...old,
                            [id]: person.label
                        }));
                });
        return () => {
            active = false;
        };
    }, [leftUserId, rightUserId, selectedNames, lookup]);
    const [status, setStatus] = useState('idle');
    const [detail, setDetail] = useState('');
    const [overlapRows, setOverlapRows] = useState([]);
    const [selfSessions, setSelfSessions] = useState({
        spans: [],
        loaded: false
    });
    const [revision, refresh] = useState(0);
    const [showSelfPresence, setShowSelfPresence] = useState(false);
    const [peakCounts, setPeakCounts] = useState(new Map());

    useEffect(() => {
        let active = true;
        setPeakCounts(new Map());
        const locations = [...new Set(overlapRows.map((row) => row.location))];
        void (async () => {
            const counts = new Map();
            for (const location of locations) {
                if (
                    !active ||
                    useRuntimeStore.getState().auth.currentUserId !==
                        currentUserId
                )
                    return;
                const result = await commands.appGameLogQuery({
                    kind: 'playersFromInstanceRows',
                    params: { location }
                });
                if (result.kind === 'playersFromInstanceRows')
                    counts.set(location, observedPeakPlayerCount(result.value));
            }
            if (
                active &&
                useRuntimeStore.getState().auth.currentUserId === currentUserId
            )
                setPeakCounts(counts);
        })().catch(() => {
            /* Missing log evidence stays unknown. */
        });
        return () => {
            active = false;
        };
    }, [currentUserId, overlapRows]);

    useEffect(() => {
        let active = true;

        if (
            !currentUserId ||
            !leftUserId ||
            !rightUserId ||
            leftUserId === rightUserId
        ) {
            setStatus('idle');
            setOverlapRows([]);
            setSelfSessions({ spans: [], loaded: false });
            setDetail('');
            return () => {
                active = false;
            };
        }

        setStatus('running');
        setDetail(t('view.charts.two_person_relationship.status.loading'));

        const history = async (targetUserId) => {
            const rows = await feedRepository
                .queryFeedUserHistory({
                    userId: currentUserId,
                    targetUserId,
                    types: ['GPS', 'Offline'],
                    maxEntries: 50000
                })
                .catch(() => []);
            return buildRelationshipSessions(rows).filter(
                (s) => s.userId === targetUserId
            );
        };
        Promise.all([
            history(leftUserId),
            history(rightUserId),
            history(currentUserId)
        ])
            .then(async ([left, right, self]) => {
                if (!active) return;
                const feed = findRelationshipOverlaps(left, right).map((o) => ({
                    location: o.location,
                    worldName: o.worldName,
                    startMs: o.startMs,
                    endMs: o.endMs,
                    overlapMs: o.durationMs,
                    leftStartMs: o.left.startMs,
                    rightStartMs: o.right.startMs,
                    leftEndMs: o.left.endMs,
                    rightEndMs: o.right.endMs
                }));
                const leftName = leftLabel === leftUserId ? '' : leftLabel;
                const rightName = rightLabel === rightUserId ? '' : rightLabel;
                const result = await invoke('app__jirai_pair_copresence', {
                    leftId: leftUserId,
                    rightId: rightUserId,
                    leftName,
                    rightName,
                    feedLocations: [...new Set(feed.map((o) => o.location))]
                });
                if (!active) return;
                const local = logOverlaps(
                    logSpans(result.rows, { id: leftUserId, label: leftName }),
                    logSpans(result.rows, { id: rightUserId, label: rightName })
                );
                const worlds = new Map(
                    result.locations.map((row) => [row.location, row.worldName])
                );
                for (const row of local)
                    row.worldName = worlds.get(row.location) || '';
                setOverlapRows(mergePairOverlaps(local, feed));
                setSelfSessions({
                    spans: [...locationSpans(result.locations), ...self],
                    loaded: self.length > 0
                });
                setStatus('ready');
                setDetail('');
            })
            .catch((error) => {
                if (!active) return;

                setStatus('error');
                setOverlapRows([]);
                setSelfSessions({ spans: [], loaded: false });
                setDetail(
                    error instanceof Error
                        ? error.message
                        : t('view.charts.two_person_relationship.status.error')
                );
            });

        return () => {
            active = false;
        };
    }, [
        currentUserId,
        leftLabel,
        rightLabel,
        leftUserId,
        rightUserId,
        revision,
        t
    ]);

    const groupedItems = useMemo(
        () => groupOverlapsByLocation(overlapRows, selfSessions),
        [overlapRows, selfSessions]
    );

    const totalCoexistenceTime = useMemo(
        () => computeTotalTime(groupedItems),
        [groupedItems]
    );

    const hasBothSelected = Boolean(
        leftUserId && rightUserId && leftUserId !== rightUserId
    );

    function handleFriendASelect(friendId, name) {
        setSelectedNames((old) => ({ ...old, [friendId]: name }));
        setLeftUserId(friendId);
    }

    function handleFriendBSelect(friendId, name) {
        setSelectedNames((old) => ({ ...old, [friendId]: name }));
        setRightUserId(friendId);
    }

    function swapFriends() {
        const tmp = leftUserId;
        setLeftUserId(rightUserId);
        setRightUserId(tmp);
        setOverlapRows([]);
    }

    function openInstance(location) {
        if (!location) return;
        const parsed = parseLocation(location);
        const worldId = parsed?.tag || parsed?.worldId || location;
        openWorldDialog({ worldId });
    }

    function resolveCreatorName(creatorId) {
        if (!creatorId) return null;
        const friend = friendsById[creatorId];
        return friend?.displayName || creatorId;
    }

    return (
        <div
            id="chart"
            className="x-container flex h-full min-h-0 flex-col overflow-y-auto p-6"
        >
            <div className="pt-12">
                <div className="options-container mt-0 flex items-center gap-2">
                    <div className="flex items-center gap-2">
                        <span className="shrink-0">
                            {t('view.charts.two_person_relationship.header')}
                        </span>
                        <HoverCard>
                            <HoverCardTrigger asChild>
                                <InfoIcon className="ml-1 size-3.5 cursor-help opacity-70" />
                            </HoverCardTrigger>
                            <HoverCardContent
                                side="bottom"
                                align="start"
                                className="w-80"
                            >
                                <div className="text-xs">
                                    {t(
                                        'view.charts.two_person_relationship.tips.description'
                                    )}
                                </div>
                            </HoverCardContent>
                        </HoverCard>
                    </div>
                </div>

                <p className="text-muted-foreground mt-3 text-xs">
                    {t('jirai.two_person_relationship.search_hint', {
                        defaultValue: '可以输入名字或 UID'
                    })}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-[1_1_13rem]">
                        <RelationshipPlayerSelect
                            options={friendOptions}
                            lookup={lookup}
                            selectedLabel={leftLabel}
                            value={leftUserId}
                            excludedId={rightUserId}
                            onSelect={handleFriendASelect}
                            placeholder={t(
                                'jirai.two_person_relationship.select_player_a',
                                {
                                    defaultValue: 'Select player A'
                                }
                            )}
                        />
                    </div>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="shrink-0 rounded-full"
                                disabled={!leftUserId && !rightUserId}
                                onClick={swapFriends}
                            >
                                <ArrowLeftRightIcon className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                            {t(
                                'view.charts.two_person_relationship.swap_friends'
                            )}
                        </TooltipContent>
                    </Tooltip>

                    <div className="min-w-0 flex-[1_1_13rem]">
                        <RelationshipPlayerSelect
                            options={friendOptions}
                            lookup={lookup}
                            selectedLabel={rightLabel}
                            value={rightUserId}
                            excludedId={leftUserId}
                            onSelect={handleFriendBSelect}
                            placeholder={t(
                                'jirai.two_person_relationship.select_player_b',
                                {
                                    defaultValue: 'Select player B'
                                }
                            )}
                        />
                    </div>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="shrink-0 rounded-full"
                                disabled={
                                    !hasBothSelected || status === 'running'
                                }
                                onClick={() => refresh((n) => n + 1)}
                            >
                                <RefreshCcwIcon
                                    className={[
                                        'size-4',
                                        status === 'running'
                                            ? 'animate-spin'
                                            : ''
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                            {t('common.actions.refresh')}
                        </TooltipContent>
                    </Tooltip>

                    <div className="ml-auto flex shrink-0 items-center gap-2 px-0.5">
                        <span className="shrink-0 text-sm">
                            {t(
                                'view.charts.two_person_relationship.show_self_presence'
                            )}
                        </span>
                        <Switch
                            checked={showSelfPresence}
                            onCheckedChange={setShowSelfPresence}
                        />
                    </div>
                </div>

                {status === 'running' ? (
                    <div className="mt-[100px] flex items-center justify-center">
                        <RefreshCcwIcon className="text-muted-foreground size-6 animate-spin" />
                    </div>
                ) : !hasBothSelected ? (
                    <div className="text-muted-foreground mt-[100px] flex flex-col items-center justify-center gap-2">
                        <UsersIcon className="size-12 opacity-20" />
                        <p>
                            {t(
                                'view.charts.two_person_relationship.no_friend_selected'
                            )}
                        </p>
                    </div>
                ) : groupedItems.length === 0 && status === 'ready' ? (
                    <div className="text-muted-foreground mt-[100px] flex flex-col items-center justify-center gap-2">
                        <p>
                            {t(
                                'view.charts.two_person_relationship.status.no_data'
                            )}
                        </p>
                    </div>
                ) : null}

                {groupedItems.length > 0 ? (
                    <>
                        <div className="mx-auto mt-3 flex max-w-[900px] flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                                <ClockIcon className="text-muted-foreground size-3.5" />
                                <span className="text-sm font-medium">
                                    {timeToText(totalCoexistenceTime, true)}
                                </span>
                                <span className="text-muted-foreground text-xs">
                                    {t(
                                        'view.charts.two_person_relationship.total_coexistence_time'
                                    )}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
                                <HashIcon className="text-muted-foreground size-3.5" />
                                <span className="text-sm font-medium">
                                    {groupedItems.length}
                                </span>
                                <span className="text-muted-foreground text-xs">
                                    {t(
                                        'view.charts.two_person_relationship.instance_count'
                                    )}
                                </span>
                            </div>
                        </div>

                        <div className="mx-auto mt-3 flex max-w-[900px] flex-col gap-3 pb-8">
                            {groupedItems.map((item) => (
                                <button
                                    key={item.location}
                                    type="button"
                                    className="group hover:bg-accent flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-all hover:shadow-sm"
                                    onClick={() => openInstance(item.location)}
                                >
                                    <div className="text-muted-foreground w-32 shrink-0 text-xs tabular-nums">
                                        {item.formattedDate}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <Location location={item.location} />
                                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                            <span className="text-muted-foreground text-xs">
                                                {t(
                                                    'jirai.relationship_evidence.observed_peak',
                                                    {
                                                        defaultValue:
                                                            '本地记录峰值人数'
                                                    }
                                                )}
                                                :{' '}
                                                {peakCounts.get(
                                                    item.location
                                                ) ??
                                                    t(
                                                        'jirai.relationship_evidence.unknown',
                                                        { defaultValue: '未知' }
                                                    )}
                                            </span>
                                            {item.instanceCreatorId ? (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <span className="text-muted-foreground flex items-center gap-1 text-xs">
                                                            <CrownIcon className="size-3 shrink-0" />
                                                            <span className="max-w-[120px] truncate">
                                                                {resolveCreatorName(
                                                                    item.instanceCreatorId
                                                                )}
                                                            </span>
                                                        </span>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="top">
                                                        {t(
                                                            'view.charts.two_person_relationship.instance_creator'
                                                        )}
                                                    </TooltipContent>
                                                </Tooltip>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                                        <div className="text-muted-foreground mr-1 flex items-center gap-1.5 text-xs">
                                            {item.joinLeavesCount > 1 ? (
                                                <span className="bg-muted rounded px-1.5 py-0.5 text-[10px] leading-none tabular-nums opacity-80">
                                                    {t(
                                                        'view.charts.two_person_relationship.meet_count',
                                                        {
                                                            count: item.joinLeavesCount
                                                        }
                                                    )}
                                                </span>
                                            ) : null}
                                            <ClockIcon className="size-3 shrink-0" />
                                            <span className="font-medium tabular-nums">
                                                {timeToText(
                                                    item.coexistenceTime,
                                                    true
                                                )}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {item.nameMatched ? (
                                                <span className="text-xs">
                                                    {t(
                                                        'jirai.two_person_relationship.name_match',
                                                        {
                                                            defaultValue:
                                                                '按名字匹配'
                                                        }
                                                    )}
                                                </span>
                                            ) : null}
                                            {showSelfPresence ? (
                                                <span
                                                    className={[
                                                        'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium leading-none',
                                                        item.selfPresent ===
                                                        'present'
                                                            ? 'bg-green-500/15 text-green-600 dark:text-green-400'
                                                            : item.selfPresent ===
                                                                'absent'
                                                              ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                                              : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400'
                                                    ].join(' ')}
                                                >
                                                    {item.selfPresent ===
                                                    'present'
                                                        ? t(
                                                              'view.charts.two_person_relationship.self_present'
                                                          )
                                                        : item.selfPresent ===
                                                            'absent'
                                                          ? t(
                                                                'view.charts.two_person_relationship.self_not_present'
                                                            )
                                                          : t(
                                                                'jirai.two_person_relationship.self_unknown',
                                                                {
                                                                    defaultValue:
                                                                        '不确定'
                                                                }
                                                            )}
                                                </span>
                                            ) : null}
                                            <span
                                                className={[
                                                    'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium leading-none',
                                                    item.initiator === 'mutual'
                                                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                                                        : item.initiator ===
                                                            'unknown'
                                                          ? 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800'
                                                          : 'text-orange-600 dark:text-orange-400'
                                                ].join(' ')}
                                                style={
                                                    item.initiator ===
                                                    'leftPlayer'
                                                        ? {
                                                              background:
                                                                  'linear-gradient(to right, rgb(249 115 22 / 0.3), rgb(249 115 22 / 0))'
                                                          }
                                                        : item.initiator ===
                                                            'rightPlayer'
                                                          ? {
                                                                background:
                                                                    'linear-gradient(to left, rgb(249 115 22 / 0.3), rgb(249 115 22 / 0))'
                                                            }
                                                          : {}
                                                }
                                            >
                                                {t(
                                                    'jirai.relationship_evidence.' +
                                                        (item.initiator ===
                                                        'unknown'
                                                            ? 'unknown_order'
                                                            : item.initiator),
                                                    {
                                                        defaultValue:
                                                            item.initiator ===
                                                            'unknown'
                                                                ? '进入先后未知（近时记录不等于共同进入）'
                                                                : item.initiator ===
                                                                    'leftPlayer'
                                                                  ? '左侧玩家较晚出现于记录'
                                                                  : '右侧玩家较晚出现于记录'
                                                    }
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </>
                ) : null}

                {status !== 'running' && detail ? (
                    <div className="text-muted-foreground px-1 text-sm">
                        {detail}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
