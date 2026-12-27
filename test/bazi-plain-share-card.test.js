import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBaziChart } from '../src/utils/baziChart.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import { pastTrustOf } from '../src/utils/baziPastCheck.js';
import { buildPlainSummary } from '../src/utils/baziPlainSummary.js';
import {
  boundaryNoteOf, buildPlainShareModel, drawPlainShareCard, layoutPlainShareCard, PLAIN_SHARE_MAX_PIXELS, PLAIN_SHARE_WIDTH, plainShareRatio, renderPlainShareCard, wrapSegments, wrapText,
} from '../src/utils/baziPlainShareCard.js';
import { favorBasisFor } from '../src/utils/baziReading.js';
import { analyzeStrength } from '../src/utils/baziStrength.js';
import { TONE_LEGEND, TONE_LIMIT, TONE_MONEY_NOTE } from '../src/utils/toneMeaning.js';

const NOW = new Date('2026-12-26T12:00:00');
// 生辰都是编出来的。
const summaryOf = (input, reading = 'main') => {
  const chart = buildBaziChart({ calendarType: 'solar', gender: 'male', ...input }, NOW);
  const strength = analyzeStrength(chart);
  const favorBasis = favorBasisFor(chart, strength, judgeBaziPattern(chart, strength).special, reading);
  return { chart, summary: buildPlainSummary(chart, { strength, favorBasis }) };
};
const { summary } = summaryOf({ year: 1990, month: 5, day: 20, hourIndex: 6 });

// 假的 2D 上下文：字宽按字号算（汉字一个字号宽，数字字母半个），记下画了哪些字。
const fakeContext = () => {
  const texts = [];
  const noop = () => {};
  const ctx = {
    texts,
    letterSpacing: '0px',
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillRect: noop,
    fillText: (value) => texts.push(value),
    measureText: (value) => {
      const size = Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 10);
      return { width: [...value].reduce((sum, char) => sum + (/[\x20-\x7e]/.test(char) ? size / 2 : size), 0) };
    },
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    closePath: noop,
    stroke: noop,
    fill: noop,
    setTransform: noop,
  };
  return ctx;
};
const textsOf = (layout) => layout.ops.filter((op) => op.type === 'text').map((op) => op.text);

test('长图的内容就是白话页说的那些：结论、四柱、喜忌、大运、今年、往后十年、一生的大运', () => {
  const model = buildPlainShareModel(summary, { personName: ' 测试 ', gender: 'male', birthLine: '公历 1990.5.20 · 农历一九九〇年四月廿六 · 午时', today: NOW });
  assert.equal(model.name, '测试');
  assert.equal(model.gender, '男');
  assert.equal(model.conclusion, summary.conclusion);
  assert.equal(model.self.heading, '乙木 · 很弱');
  assert.deepEqual([model.favorable, model.unfavorable], [['水', '木', '金'], ['土', '火']]);
  assert.deepEqual([model.yun.title, model.yun.note, model.yun.label], ['现在走乙酉运', '2025—2034 年，虚岁 36–45', '顺']);
  assert.deepEqual([model.yun.how, model.yun.hint], [`${summary.yun.how}。`, `书上的提醒：${summary.yun.hint}。`]);
  assert.deepEqual([model.year.title, model.year.label, model.year.how, model.year.hint], ['今年 2026 丙午', '紧', '大运是顺的，这一年紧一些，撑一撑就过去。', '书上的提醒：心气高、话说得直，容易得罪人，先想后说。']);
  assert.equal(model.years.length, 10);
  assert.deepEqual([model.years[4].year, model.years[4].gan.char, model.years[4].zhi.char, model.years[4].label], [2031, '辛', '亥', '顺']);
  assert.equal(model.steps.filter((item) => item.isCurrent).length, 1);
  assert.equal(model.steps[0].ages, '6–15岁');
  assert.ok(model.sources.includes('《滴天髓》·衰旺') && model.sources.includes('《滴天髓》·岁运'));
  assert.equal(new Set(model.sources).size, model.sources.length, '书名不重复');
  assert.match(model.confidence, /十次里约七次和书上一样。是倾向，不是定论。对真人准几成，还没有数。$/);
  assert.equal(model.madeOn, '2026 年 12 月 26 日排');
  assert.throws(() => buildPlainShareModel(null), /缺少白话提要/);
});

test('断行：数字、字母成串不拆，逗号句号不落在行首，前括号不落在行尾', () => {
  const ctx = fakeContext();
  ctx.font = '400 10px sans';
  // 一行放得下 9 个汉字：「2031」放不下就整个挪到下一行，不拆成「20」「31」。
  assert.deepEqual(wrapText(ctx, '今年丙午紧一些；2031 年起接连五年都顺', 90), ['今年丙午紧一些；', '2031 年起接连五年', '都顺']);
  // 第十一个字是逗号：留在上一行，不另起一行。
  assert.deepEqual(wrapText(ctx, '一二三四五六七八九十，后面', 100), ['一二三四五六七八九十，', '后面']);
  // 行尾是前括号：带到下一行。
  assert.deepEqual(wrapText(ctx, '一二三四五六七八九（巳月）', 100), ['一二三四五六七八九', '（巳月）']);
  assert.deepEqual(wrapText(ctx, '当地当年用 UTC+7:30，卯时', 80), ['当地当年用', 'UTC+7:30，卯时']);
  assert.deepEqual(wrapText(ctx, '', 100), []);
  assert.deepEqual(wrapText(ctx, null, 100), []);
  for (const line of wrapText(ctx, `${summary.yun.text}${summary.year.text}${TONE_LIMIT}${TONE_MONEY_NOTE}`, 230)) {
    assert.ok(!/^[，。；：、）]/.test(line), `行首不该是标点：${line}`);
    assert.ok(!/[（「]$/.test(line), `行尾不该是前括号：${line}`);
  }
});

test('出生时间、书名按段断行：一段不拆开，不会剩一个字掉到下一行', () => {
  const ctx = fakeContext();
  ctx.font = '400 10px sans';
  const birth = '公历 1992.3.8 · 农历一九九二年二月初五 · 钟表 07:30，武汉真太阳时 06:56，卯时';
  assert.deepEqual(wrapSegments(ctx, birth.split(' · '), 300, ' · '), ['公历 1992.3.8 · 农历一九九二年二月初五', '钟表 07:30，武汉真太阳时 06:56，卯时']);
  assert.deepEqual(wrapSegments(ctx, ['甲', '', '乙'], 300, '、'), ['甲、乙']);
  // 一段比一行还长：这一段按字断，后面的段接着排。
  assert.deepEqual(wrapSegments(ctx, ['一二三四五六七八九十一二', '丙'], 100, '、'), ['一二三四五六七八九十', '一二、丙']);
  const model = buildPlainShareModel(summary, { birthLine: birth, today: NOW });
  const lines = textsOf(layoutPlainShareCard(fakeContext(), model));
  assert.ok(lines.includes('钟表 07:30，武汉真太阳时 06:56，卯时'));
  assert.ok(lines.some((line) => line.startsWith('所据古书：《滴天髓》·衰旺')));
  assert.ok(!lines.some((line) => /^子平》|^髓》/.test(line)), '书名不从中间断开');
});

test('排版：每一块都画出来，一块接一块往下，不出左右边', () => {
  const model = buildPlainShareModel(summary, { personName: '测试', gender: 'male', birthLine: '公历 1990.5.20 · 农历一九九〇年四月廿六 · 午时', today: NOW });
  const layout = layoutPlainShareCard(fakeContext(), model);
  const drawn = textsOf(layout).join('\n');
  ['古书派 · 八字白话', '测试\u3000男', '年柱', '庚', '酉', '乙木 · 很弱', '现在走乙酉运', '今年 2026 丙午', '往后十年', '2031', '虚岁 42', '一生的大运', '6–15岁', 'www.gushupaiapp.online · 2026 年 12 月 26 日排']
    .forEach((value) => assert.ok(drawn.includes(value), `应画出「${value}」`));
  assert.ok(drawn.replace(/\n/g, '').includes(summary.conclusion.slice(0, 12)));
  assert.ok(!/undefined|null|NaN/.test(drawn));
  assert.equal(layout.width, PLAIN_SHARE_WIDTH);
  assert.ok(layout.height > 3000 && layout.height < 6000, `高 ${layout.height}`);
  // 顺、紧是什么意思，看不准的照实说，别拿「顺」当借钱的理由，都印在图上。
  const joined = drawn.replace(/\n/g, '');
  [TONE_LEGEND, TONE_LIMIT, TONE_MONEY_NOTE].forEach((value) => assert.ok(joined.includes(value), value));
  // 手机上满屏看，图只剩 390/1080：最小的字也有 12。节头上的朱印不算。
  const sizes = layout.ops.filter((op) => op.type === 'text' && op.text.length > 1).map((op) => Number(/(\d+)px/.exec(op.font)[1]));
  assert.ok(Math.min(...sizes) * 390 / PLAIN_SHARE_WIDTH >= 12, String(Math.min(...sizes)));
  for (const op of layout.ops) {
    const [top, bottom] = op.type === 'rect' ? [op.y, op.y + op.height] : [op.y - 100, op.y];
    assert.ok(top >= 0 && bottom <= layout.height, `${op.type} 出了上下边`);
    if (op.type === 'rect') assert.ok(op.x >= 0 && op.x + op.width <= PLAIN_SHARE_WIDTH, '方框出了左右边');
  }
  // 各节标题由上到下。
  const headingY = (value) => layout.ops.find((op) => op.type === 'text' && op.text === value).y;
  const order = ['乙木 · 很弱', '现在走乙酉运', '今年 2026 丙午', '往后十年', '一生的大运'].map(headingY);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('往事对得怎样印在结论下面：没对过的写没对过，对上的写对上几条、信得过几成', () => {
  const base = { personName: '测试', today: NOW };
  const plain = layoutPlainShareCard(fakeContext(), buildPlainShareModel(summary, base));
  // 问不出往事的盘（trust 是 null）不印这一行，图和原来一样。
  assert.equal(buildPlainShareModel(summary, base).trust, null);
  assert.ok(!textsOf(plain).some((line) => /对过去|往事/.test(line)));

  const unchecked = buildPlainShareModel(summary, { ...base, trust: pastTrustOf({ total: 0, hits: 0 }, { base: 70 }) });
  assert.deepEqual(unchecked.trust, { status: 'unchecked', tone: 'neutral', label: '还没对过去', claim: '古书命例里，这一类盘十句里约对七句', blocked: false, text: unchecked.trust.text });
  const uncheckedLayout = layoutPlainShareCard(fakeContext(), unchecked);
  assert.ok(textsOf(uncheckedLayout).includes('还没对过去') && textsOf(uncheckedLayout).includes('古书命例里，这一类盘十句里约对七句'));
  const pillarTop = (layout) => layout.ops.find((op) => op.type === 'text' && op.text === '年柱').y;
  assert.ok(pillarTop(uncheckedLayout) > pillarTop(plain), '多出这一行，四柱往下挪');
  assert.equal(unchecked.confidence, '喜是对命局有利，忌是不利。说顺、说紧是倾向，不是定论；上面的几成是拿古书的命例考的，对真人准几成，还没有数。', '几成上面说过了，页脚不再报一遍，只说清是怎么来的');

  const matched = buildPlainShareModel(summary, { ...base, trust: pastTrustOf({ total: 5, hits: 4 }) });
  const matchedLayout = layoutPlainShareCard(fakeContext(), matched);
  const matchedTexts = textsOf(matchedLayout);
  assert.ok(matchedTexts.includes('往事对上 4/5') && matchedTexts.includes('古书命例里，这样的盘十句里约对八句'));
  assert.equal(matched.confidence, unchecked.confidence);
  // 这一行紧跟在结论的框下面、四柱上面。
  const yOf = (value) => matchedLayout.ops.find((op) => op.type === 'text' && op.text === value).y;
  assert.ok(yOf('往事对上 4/5') < yOf('年柱'));
  assert.ok(matchedTexts.includes('现在走乙酉运') && matchedTexts.includes('往后十年'), '对上的照常印往后的话');
});

test('往事对不上的盘：图上不印结论、喜忌和往后的话，只留四柱和一句实话', () => {
  for (const trust of [
    pastTrustOf({ total: 5, hits: 1 }, { canSwitch: true }),
    { ...pastTrustOf({ total: 5, hits: 1 }), advice: '最常见的是出生时间不准。问问家里长辈，或者看看出生证，再排一次。' },
  ]) {
    const model = buildPlainShareModel(summary, { personName: '测试', gender: 'male', birthLine: '公历 1990.5.20 · 农历一九九〇年四月廿六 · 午时', trust, today: NOW });
    assert.equal(model.trust.blocked, true);
    const layout = layoutPlainShareCard(fakeContext(), model);
    const drawn = textsOf(layout).join('');
    assert.ok(drawn.includes(trust.label));
    assert.ok(drawn.includes('往事对不上的盘，喜忌和往后的顺、紧都靠不住，这张图上没有印。'));
    assert.ok(drawn.includes(trust.status === 'mismatched' ? '这样的十句里只对四句左右。' : '这样的十句里只对三句左右。'));
    assert.ok(!/往下有合得更多的看法|下面说顺、说紧的话/.test(drawn), '图上没有「往下」「下面」，这两句不印');
    if (trust.advice) assert.ok(drawn.includes('最常见的是出生时间不准。'));
    ['年柱', '庚', '酉', '测试\u3000男', 'www.gushupaiapp.online · 2026 年 12 月 26 日排', '先换一种看法，或者把出生时间核一核；往事对上了，再出图。'].forEach((value) => assert.ok(drawn.includes(value), `应画出「${value}」`));
    assert.ok(!drawn.includes('喜是对命局有利'), '没印喜忌，页脚也不解释喜忌');
    [summary.conclusion.slice(0, 10), '乙木 · 很弱', '现在走乙酉运', '今年 2026 丙午', '往后十年', '一生的大运', '所据古书'].forEach((value) => assert.ok(!drawn.includes(value), `不该画出「${value}」`));
    assert.ok(!/undefined|null|NaN/.test(drawn));
    assert.ok(layout.height < 1800, `高 ${layout.height}`);
    for (const op of layout.ops) {
      if (op.type === 'rect') assert.ok(op.x >= 0 && op.x + op.width <= PLAIN_SHARE_WIDTH && op.y >= 0 && op.y + op.height <= layout.height, '方框出了边');
    }
  }
});

test('内容多了图就长：时辰交界的提示、换过看法的说明都排得进去', () => {
  const base = buildPlainShareModel(summary, { personName: '测试', today: NOW });
  const plain = layoutPlainShareCard(fakeContext(), base);
  const noted = layoutPlainShareCard(fakeContext(), { ...base, note: '离时辰交界只有 17 分钟：钟表 07:27 及之后出生则为辰时，时柱 甲辰。出生时间记得不准时，两个时柱都值得对照。' });
  assert.ok(noted.height > plain.height);
  assert.ok(textsOf(noted).join('').includes('离时辰交界只有 17 分钟'));

  const alt = summaryOf({ year: 1962, month: 6, day: 12, hourIndex: 3 }, 'alt').summary;
  const altTexts = textsOf(layoutPlainShareCard(fakeContext(), buildPlainShareModel(alt, { today: NOW }))).join('');
  assert.ok(altTexts.includes('对过往事，当金强看'));
  assert.ok(altTexts.includes('命主'), '没写名字的叫命主');
});

test('时辰不详、还没起运的孩子、疑似从格的盘都画得出来', () => {
  const unknown = summaryOf({ year: 1990, month: 5, day: 20, timeMode: 'unknown', gender: 'female' }).summary;
  const unknownTexts = textsOf(layoutPlainShareCard(fakeContext(), buildPlainShareModel(unknown, { gender: 'female', today: NOW })));
  assert.ok(unknownTexts.includes('时辰不详'));
  assert.ok(unknownTexts.includes('命主\u3000女'));

  const baby = buildPlainShareModel(summaryOf({ year: 2025, month: 3, day: 1, hourIndex: 4 }).summary, { today: NOW });
  assert.equal(baby.yun.title, '还没有起运');
  assert.equal(baby.yun.label, '');
  assert.ok(textsOf(layoutPlainShareCard(fakeContext(), baby)).join('').includes('还没有起运：'));

  const cong = buildPlainShareModel(summaryOf({ year: 1975, month: 2, day: 26, hourIndex: 6 }).summary, { today: NOW });
  assert.equal(cong.self.heading, '癸水 · 像从儿格');
  assert.ok(cong.sources.length >= 3);
});

test('时辰交界的提示：写明差几分钟、另一个时柱是什么；不在交界的不提', () => {
  const { chart } = summaryOf({ year: 1992, month: 3, day: 8, timeMode: 'exact', clockHour: 7, clockMinute: 30, longitude: 114.31, timezone: 8 });
  const note = boundaryNoteOf(chart.timeInfo.boundary, chart.pillars[2].ganZhi);
  assert.match(note, /^离时辰交界只有 \d+ 分钟：钟表 \d\d:\d\d (及之后|之前)出生则为.时，时柱 ..。出生时间记得不准时，两个时柱都值得对照。$/);
  assert.equal(boundaryNoteOf(null), '');
  assert.equal(boundaryNoteOf(undefined, '甲子'), '');
});

test('画布不会大到手机画不出来：按屏幕放大，最多两倍，图长了往下收', () => {
  assert.equal(plainShareRatio(1, 4000), 1);
  assert.equal(plainShareRatio(3, 2000), 2);
  const tall = plainShareRatio(3, 4041);
  assert.ok(tall > 1.4 && tall < 1.6);
  assert.ok(PLAIN_SHARE_WIDTH * tall * 4041 * tall <= PLAIN_SHARE_MAX_PIXELS + 1);
  assert.equal(plainShareRatio(2, 20000), 1, '再长也不缩到一倍以下');
  assert.equal(plainShareRatio(undefined, 4000), 1);

  const model = buildPlainShareModel(summary, { personName: '测试', today: NOW });
  const contexts = [];
  const canvas = { width: 0, height: 0, getContext: () => { const ctx = fakeContext(); contexts.push(ctx); return ctx; } };
  const size = renderPlainShareCard(canvas, model, { pixelRatio: 2 });
  const ratio = plainShareRatio(2, size.height);
  assert.deepEqual([canvas.width, canvas.height], [Math.round(PLAIN_SHARE_WIDTH * ratio), Math.round(size.height * ratio)]);
  assert.ok(canvas.width * canvas.height <= PLAIN_SHARE_MAX_PIXELS * 1.001);
  // 量字用一个上下文，定好尺寸以后重新取一个来画。
  assert.equal(contexts.length, 2);
  assert.equal(contexts[0].texts.length, 0);
  assert.ok(contexts[1].texts.includes('往后十年'));
  assert.throws(() => renderPlainShareCard({ getContext: () => null }, model), /不支持 canvas/);

  // 太长的一行（标题、网址）缩短加省略号，不出边。
  const ctx = fakeContext();
  drawPlainShareCard(ctx, { width: 1080, height: 200, ops: [{ type: 'text', text: '很长很长的一个名字很长很长', x: 540, y: 100, font: '700 64px serif', color: '#000', align: 'center', letterSpacing: 0, maxWidth: 400 }] });
  assert.equal(ctx.texts[0], '很长很长的…');
});
