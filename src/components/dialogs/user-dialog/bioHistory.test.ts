import { describe, expect, it } from 'vitest';

import type { FeedRowOutput } from '@/platform/tauri/bindings';

import { buildInlineBioDiff, groupBioHistoryRows } from './bioHistory';

it('does not highlight equivalent API and legacy Bio symbols as edits', () => {
    expect(
        buildInlineBioDiff(
            'バカ (确信) o.O 20,000 night.',
            'バカ （确信） o․O 20‚000 night․'
        )
    ).toEqual([{ type: 'equal', text: 'バカ (确信) o.O 20,000 night.' }]);
    expect(buildInlineBioDiff('旧 （确信）', '新 (确信)')).toEqual([
        { type: 'remove', text: '旧' },
        { type: 'add', text: '新' },
        { type: 'equal', text: ' (确信)' }
    ]);
});

function bioRow(
    created_at: string,
    previousBio: string | null,
    bio: string | null
): FeedRowOutput {
    return { type: 'Bio', created_at, previousBio, bio };
}

describe('groupBioHistoryRows', () => {
    it('merges a burst of edits within 24 hours into one net change', () => {
        const groups = groupBioHistoryRows([
            bioRow('2026-01-01T12:00:00Z', 'Draft', 'Final'),
            bioRow('2026-01-01T01:00:00Z', 'Original', 'Draft')
        ]);

        expect(groups).toHaveLength(1);
        expect(groups[0]).toMatchObject({
            previousBio: 'Original',
            bio: 'Final',
            count: 2
        });
        expect(groups[0].earliest.created_at).toBe('2026-01-01T01:00:00Z');
        expect(groups[0].latest.created_at).toBe('2026-01-01T12:00:00Z');
    });

    it('includes edits exactly 24 hours apart and separates a longer gap', () => {
        const groups = groupBioHistoryRows([
            bioRow('2026-01-04T00:00:01Z', 'C', 'D'),
            bioRow('2026-01-03T00:00:00Z', 'B', 'C'),
            bioRow('2026-01-02T00:00:00Z', 'A', 'B')
        ]);

        expect(groups).toHaveLength(2);
        expect(groups[0]).toMatchObject({
            previousBio: 'C',
            bio: 'D',
            count: 1
        });
        expect(groups[1]).toMatchObject({
            previousBio: 'A',
            bio: 'C',
            count: 2
        });
    });

    it('keeps blank Bios as valid values and orders groups newest first', () => {
        const groups = groupBioHistoryRows([
            bioRow('2026-01-03T00:00:00Z', 'Text', ''),
            bioRow('2026-01-01T00:00:00Z', '', 'Text')
        ]);

        expect(groups).toHaveLength(2);
        expect(
            groups.map(({ previousBio, bio }) => [previousBio, bio])
        ).toEqual([
            ['Text', ''],
            ['', 'Text']
        ]);
    });
});

describe('buildInlineBioDiff', () => {
    it('keeps mixed-script words intact and preserves spaces and CRLF', () => {
        expect(
            buildInlineBioDiff('abc1中文  😀\r\n', 'abc2中文  😀\r\n')
        ).toEqual([
            { type: 'remove', text: 'abc1' },
            { type: 'add', text: 'abc2' },
            { type: 'equal', text: '中文  😀\r\n' }
        ]);
    });

    it('keeps meaningful shared text between two changes in a similar line', () => {
        expect(buildInlineBioDiff('旧共同内容甲', '新共同内容乙')).toEqual([
            { type: 'remove', text: '旧' },
            { type: 'add', text: '新' },
            { type: 'equal', text: '共同内容' },
            { type: 'remove', text: '甲' },
            { type: 'add', text: '乙' }
        ]);
    });

    it('keeps punctuation separate from Latin words when diffing', () => {
        expect(
            buildInlineBioDiff('喜欢cosplay，喜欢被踩', '喜欢cosplay')
        ).toEqual([
            { type: 'equal', text: '喜欢cosplay' },
            { type: 'remove', text: '，喜欢被踩' }
        ]);
        expect(
            buildInlineBioDiff('kiger、コスプレが', 'kiger、cosplayが')
        ).toEqual([
            { type: 'equal', text: 'kiger、' },
            { type: 'remove', text: 'コスプレ' },
            { type: 'add', text: 'cosplay' },
            { type: 'equal', text: 'が' }
        ]);
    });

    it('does not preserve isolated matching characters in a large rewrite', () => {
        const oldBio =
            '我喜欢分享生活，也记录受伤之后的恢复过程，还会分享日常的点滴与感受。';
        expect(buildInlineBioDiff(oldBio, '享受贴贴')).toEqual([
            { type: 'remove', text: oldBio },
            { type: 'add', text: '享受贴贴' }
        ]);
    });

    it('cleans matching line breaks when every line is rewritten', () => {
        const oldBio = '夜空に星が輝く\n君の声を探して\n遠い夢を見ている';
        const newBio = '窗外微风轻轻吹\n我在这里等你\n今天也要开心呀';
        expect(buildInlineBioDiff(oldBio, newBio)).toEqual([
            { type: 'remove', text: oldBio },
            { type: 'add', text: newBio }
        ]);
    });

    it('preserves unchanged lines when only the middle line changes', () => {
        expect(
            buildInlineBioDiff(
                '第一行保持不变\n第二行保持不变\n旧第三行内容不同\n第四行保持不变\n第五行保持不变',
                '第一行保持不变\n第二行保持不变\n新第三行内容不同\n第四行保持不变\n第五行保持不变'
            )
        ).toEqual([
            { type: 'equal', text: '第一行保持不变\n第二行保持不变\n' },
            { type: 'remove', text: '旧' },
            { type: 'add', text: '新' },
            {
                type: 'equal',
                text: '第三行内容不同\n第四行保持不变\n第五行保持不变'
            }
        ]);
    });

    it('moves inserted text away from a matching character at a word boundary', () => {
        expect(
            buildInlineBioDiff(
                '…熟悉以后\n·\n我在人间捡故事\n·\n清醒真是…',
                '…熟悉以后\n·\n如果你也睡不着听我的歌单\n·\n我在人间捡故事\n·\n清醒真是…'
            )
        ).toEqual([
            { type: 'equal', text: '…熟悉以后\n·\n' },
            { type: 'add', text: '如果你也睡不着听我的歌单\n·\n' },
            { type: 'equal', text: '我在人间捡故事\n·\n清醒真是…' }
        ]);
    });

    it('cleans whitespace and short common words in a full English rewrite', () => {
        const oldBio =
            'Imaginary is the boundary of what we can achieve. Be ambitious.';
        const newBio = 'May the future be driven by curiosity.';
        expect(buildInlineBioDiff(oldBio, newBio)).toEqual([
            { type: 'remove', text: oldBio },
            { type: 'add', text: newBio }
        ]);
    });

    it('cleans scattered punctuation matches in a full rewrite', () => {
        const oldBio =
            'VRCTI - 16人格：ISDU\n多行说明与故事。\n只需呆在你身边一起就能感到安心。\n男娘绕道。人太多会走。';
        const newBio = '怎么这样。该休息一下了？';
        expect(buildInlineBioDiff(oldBio, newBio)).toEqual([
            { type: 'remove', text: oldBio },
            { type: 'add', text: newBio }
        ]);
    });

    it('keeps unchanged English context around a single word replacement', () => {
        expect(buildInlineBioDiff('I like cats.', 'I like dogs.')).toEqual([
            { type: 'equal', text: 'I like ' },
            { type: 'remove', text: 'cats' },
            { type: 'add', text: 'dogs' },
            { type: 'equal', text: '.' }
        ]);
    });

    it('highlights changed CJK text inline while preserving surrounding text', () => {
        expect(
            buildInlineBioDiff(
                '你好，目前在国内实习。',
                '你好，喜欢安静的地方。'
            )
        ).toEqual([
            { type: 'equal', text: '你好，' },
            { type: 'remove', text: '目前在国内实习' },
            { type: 'add', text: '喜欢安静的地方' },
            { type: 'equal', text: '。' }
        ]);
    });

    it('treats an empty Bio as a deletion or addition', () => {
        expect(buildInlineBioDiff('Old bio', '')).toEqual([
            { type: 'remove', text: 'Old bio' }
        ]);
        expect(buildInlineBioDiff('', 'New bio')).toEqual([
            { type: 'add', text: 'New bio' }
        ]);
    });
});
