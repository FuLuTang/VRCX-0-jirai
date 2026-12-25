import type { FeedRowOutput } from '@/platform/tauri/bindings';
import { replaceBioSymbols } from '@/shared/utils/string';

const BIO_CHANGE_MERGE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type BioHistoryGroup = {
    /** Newest record in this change group. */
    latest: FeedRowOutput;
    /** Oldest record in this change group. */
    earliest: FeedRowOutput;
    /** Bio before the first change in this group. */
    previousBio: string;
    /** Bio after the last change in this group. */
    bio: string;
    count: number;
};

export type BioInlineDiffSegment = {
    type: 'equal' | 'add' | 'remove';
    text: string;
};

function getCreatedAtMs(row: FeedRowOutput) {
    const timestamp = Date.parse(String(row.created_at || ''));
    return Number.isFinite(timestamp) ? timestamp : 0;
}

/**
 * Merge adjacent Bio edits no more than 24 hours apart, matching the legacy
 * VRCX-jirai Bio Diff behavior. Return groups newest-first for the UI picker.
 */
export function groupBioHistoryRows(rows: FeedRowOutput[]): BioHistoryGroup[] {
    const chronological = [...rows].sort(
        (left, right) => getCreatedAtMs(left) - getCreatedAtMs(right)
    );
    const groups: BioHistoryGroup[] = [];

    for (const row of chronological) {
        const group = groups.at(-1);
        if (
            group &&
            getCreatedAtMs(row) - getCreatedAtMs(group.latest) <=
                BIO_CHANGE_MERGE_WINDOW_MS
        ) {
            group.latest = row;
            group.bio = row.bio || '';
            group.count += 1;
            continue;
        }

        groups.push({
            latest: row,
            earliest: row,
            previousBio: row.previousBio || '',
            bio: row.bio || '',
            count: 1
        });
    }

    return groups.reverse();
}

const CJK =
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

function tokenizeBio(value: string) {
    const tokens: string[] = [];
    let inWord = false;
    for (const char of value.match(/\r\n|[^\S\r\n]+|./gsu) ?? []) {
        const word = /[\p{L}\p{N}\p{M}]/u.test(char) && !CJK.test(char);
        if (word && inWord) tokens[tokens.length - 1] += char;
        else tokens.push(char);
        inWord = word;
    }
    return tokens;
}

/** Build a safe, CJK-aware inline diff without generating HTML. */
export function buildInlineBioDiff(
    previousBio: unknown,
    bio: unknown
): BioInlineDiffSegment[] {
    const lines = (text: unknown) =>
        String(text ?? '').match(/[^\n]*\n|[^\n]+$/g) ?? [];
    const result: BioInlineDiffSegment[] = [];
    const append = (type: BioInlineDiffSegment['type'], text: string) => {
        if (!text) return;
        const last = result.at(-1);
        if (last?.type === type) last.text += text;
        else result.push({ type, text });
    };

    for (const { equal, remove, add } of diffBlocks(
        lines(previousBio),
        lines(bio)
    )) {
        append('equal', equal);
        if (!remove || !add) {
            append('remove', remove);
            append('add', add);
            continue;
        }
        for (const block of diffChangedLines(remove, add)) {
            append('equal', block.equal);
            append('remove', block.remove);
            append('add', block.add);
        }
    }
    return result;
}

const BIO_INLINE_THRESHOLD = 0.4;

function diffChangedLines(remove: string, add: string): BioBlock[] {
    // Normalize equivalent API symbols without collapsing spaces or trimming newlines.
    const normalize = (text: string) =>
        text.replace(/\S+/gu, replaceBioSymbols);
    const a = tokenizeBio(normalize(remove));
    const b = tokenizeBio(normalize(add));
    const limit = Math.min(a.length, b.length);
    let start = 0;
    let end = 0;
    while (start < limit && a[start] === b[start]) start++;
    while (start + end < limit && a.at(-1 - end) === b.at(-1 - end)) end++;
    const prefix = a.slice(0, start).join('');
    const suffix = a.slice(a.length - end).join('');
    const before = a.slice(start, a.length - end);
    const after = b.slice(start, b.length - end);
    const oldText = before.join('');
    const newText = after.join('');
    if (similarity(oldText, newText) < BIO_INLINE_THRESHOLD) {
        // A shared sentence stop alone is not context for an otherwise full rewrite.
        if (oldText && newText && !/[^\p{P}\s]/u.test(prefix + suffix)) {
            return [{ equal: '', remove, add }];
        }
        return [
            { equal: prefix, remove: oldText, add: newText },
            { equal: suffix, remove: '', add: '' }
        ];
    }
    const blocks = diffBlocks(before, after);
    shiftBoundaries(blocks);
    cleanupChanges(blocks);
    shiftBoundaries(blocks);
    blocks[0].equal = prefix + blocks[0].equal;
    if (suffix) blocks.push({ equal: suffix, remove: '', add: '' });
    return blocks;
}

function similarity(before: string, after: string) {
    const a = before.match(/[^\s\p{P}]/gu) ?? [];
    const b = after.match(/[^\s\p{P}]/gu) ?? [];
    const length = Math.max(a.length, b.length);
    return length ? lcsTable(a, b)[0][0] / length : 0;
}

function lcsTable(previousTokens: string[], currentTokens: string[]) {
    const rows = previousTokens.length + 1;
    const columns = currentTokens.length + 1;
    const lcs = Array.from({ length: rows }, () => new Uint32Array(columns));

    for (let row = previousTokens.length - 1; row >= 0; row -= 1) {
        for (let column = currentTokens.length - 1; column >= 0; column -= 1) {
            lcs[row][column] =
                previousTokens[row] === currentTokens[column]
                    ? lcs[row + 1][column + 1] + 1
                    : Math.max(lcs[row + 1][column], lcs[row][column + 1]);
        }
    }
    return lcs;
}

function diffBlocks(previousTokens: string[], currentTokens: string[]) {
    const lcs = lcsTable(previousTokens, currentTokens);
    // Each change owns its preceding context; the last block may be context only.
    const blocks: BioBlock[] = [{ equal: '', remove: '', add: '' }];
    const append = (type: BioInlineDiffSegment['type'], text: string) => {
        let block = blocks[blocks.length - 1];
        if (type === 'equal' && (block.remove || block.add)) {
            block = { equal: '', remove: '', add: '' };
            blocks.push(block);
        }
        block[type] += text;
    };

    let row = 0;
    let column = 0;
    while (row < previousTokens.length && column < currentTokens.length) {
        if (previousTokens[row] === currentTokens[column]) {
            append('equal', currentTokens[column]);
            row += 1;
            column += 1;
        } else if (lcs[row + 1][column] >= lcs[row][column + 1]) {
            append('remove', previousTokens[row]);
            row += 1;
        } else {
            append('add', currentTokens[column]);
            column += 1;
        }
    }
    while (row < previousTokens.length) {
        append('remove', previousTokens[row]);
        row += 1;
    }
    while (column < currentTokens.length) {
        append('add', currentTokens[column]);
        column += 1;
    }
    return blocks;
}

type BioBlock = { equal: string; remove: string; add: string };

function boundaryScore(tokens: string[], index: number) {
    const left = tokens[index - 1];
    const right = tokens[index];
    if (!left || !right) return 4;
    if (/[\r\n]/u.test(left + right)) return 3;
    if (/[\s\p{P}\p{S}]/u.test(left + right)) return 2;
    return CJK.test(left) !== CJK.test(right) ? 1 : 0;
}

function shiftBoundaries(blocks: BioBlock[]) {
    for (let i = 0; i + 1 < blocks.length; i++) {
        const block = blocks[i];
        const next = blocks[i + 1];
        if (!block.equal || !next.equal || (block.remove && block.add))
            continue;
        const type = block.remove ? 'remove' : 'add';
        const left = tokenizeBio(block.equal);
        const edit = tokenizeBio(block[type]);
        const tokens = [...left, ...edit, ...tokenizeBio(next.equal)];
        const size = edit.length;
        // Sliding the fixed-size window is lossless only when the exchanged tokens match.
        let start = left.length;
        while (start > 0 && tokens[start - 1] === tokens[start + size - 1])
            start--;
        let best = start;
        let bestScore = -1;
        for (; ; start++) {
            const score =
                boundaryScore(tokens, start) +
                boundaryScore(tokens, start + size);
            if (score >= bestScore) {
                best = start;
                bestScore = score;
            }
            if (tokens[start] !== tokens[start + size]) break;
        }
        block.equal = tokens.slice(0, best).join('');
        block[type] = tokens.slice(best, best + size).join('');
        next.equal = tokens.slice(best + size).join('');
    }
}

function changeSize(block: BioBlock) {
    return Math.max(block.remove.length, block.add.length);
}

function cleanupChanges(blocks: BioBlock[]) {
    let i = 1;
    while (i < blocks.length) {
        const left = blocks[i - 1];
        const right = blocks[i];
        const common = right.equal;
        if (!changeSize(right)) break;
        if (
            common.trim() &&
            common.length > Math.min(changeSize(left), changeSize(right))
        ) {
            i++;
            continue;
        }
        left.remove += common + right.remove;
        left.add += common + right.add;
        blocks.splice(i, 1);
        i = Math.max(1, i - 1);
    }
}
