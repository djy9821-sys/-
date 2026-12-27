import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBaziChart } from '../src/utils/baziChart.js';
import { analyzeStrength, favorBasisOf, favorConfidenceOf } from '../src/utils/baziStrength.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import { buildPlainSummary, plainFootnoteOf } from '../src/utils/baziPlainSummary.js';
import { describeReading, favorBasisFor } from '../src/utils/baziReading.js';
import { sideOf } from '../src/utils/baziYearText.js';
import { findSolarDateByPillars } from '../scripts/lib/baziCases.mjs';

const NOW = new Date('2026-12-25T12:00:00');
// 生辰都是编出来的。
const summaryOf = (year, month, day, hourIndex, gender = 'male', extra = {}) => {
  const chart = buildBaziChart({ calendarType: 'solar', year, month, day, hourIndex, gender, ...extra }, NOW);
  const strength = analyzeStrength(chart);
  const favorBasis = favorBasisOf(strength, judgeBaziPattern(chart, strength).special);
  return { chart, strength, favorBasis, summary: buildPlainSummary(chart, { strength, favorBasis }) };
};

test('一句话结论：旺弱、最要紧的一行、大运、今年、往后', () => {
  const { summary } = summaryOf(1990, 5, 20, 6);
  assert.equal(summary.conclusion, '木很弱，最要紧的是水。现在走的乙酉运是顺的，今年丙午紧一些；2031 年起接连五年都顺，会松下来。');
  assert.equal(summary.self.heading, '乙木 · 很弱');
  assert.equal(summary.self.intro, '你是乙木，生在初夏（巳月），火气当令。八个字里火、金最重。月令不帮木，地支没有根，天干有壬相帮，所以木很弱。');
  assert.equal(summary.self.body, '木弱，要靠水来生。最要紧的是水；金能生水，也是喜用；木也用得上。怕土（克水）、火（耗水）。');
  assert.deepEqual([summary.favorable, summary.unfavorable], [['水', '木', '金'], ['土', '火']]);
  assert.equal(summary.self.special, null);
});

test('结论与下面各块说的是同一回事：顺逆、年份都对得上', () => {
  const { summary, chart } = summaryOf(1990, 5, 20, 6);
  assert.equal(summary.year.year, 2026);
  assert.equal(summary.year.label, '紧');
  assert.equal(summary.yun.ganZhi, chart.yun.dayun.find((item) => item.isCurrent).ganZhi);
  assert.equal(summary.yun.label, '顺');
  assert.deepEqual(summary.years.map((item) => item.year), [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036]);
  assert.deepEqual(summary.years.slice(4, 9).map((item) => item.tone), ['good', 'good', 'good', 'good', 'good']);
  assert.notEqual(summary.years[9].tone, 'good');
  assert.equal(summary.steps.filter((item) => item.isCurrent).length, 1);
  assert.ok(summary.steps.length >= 8);
  for (const item of [summary.yun, summary.year, ...summary.years, ...summary.steps]) assert.ok(item.text && item.sources.length, item.ganZhi);
});

test('旺的、调候为急的、中和的，各有各的说法', () => {
  const strong = summaryOf(1985, 11, 3, 2, 'female').summary;
  assert.match(strong.self.body, /^火旺，宜往外泄，用土。最要紧的是土；/);
  assert.match(strong.self.intro, /地支寅午戌会成火局/);
  assert.match(strong.conclusion, /一直到 2030 年都顺，之后顺紧交错。$/);
  const winter = summaryOf(2001, 1, 7, 11, 'female').summary;
  assert.match(winter.conclusion, /^金不强不弱，生在冬天，最要紧的是火。/);
  assert.match(winter.self.body, /^生在冬天，寒气重，先要火来暖。/);
  assert.ok(winter.self.sources.some((item) => item.quote.includes('得气之寒，遇暖而发')));
  // 用神是日主同类的，不说成「水偏弱，最要紧的是水」。
  const peer = summaryOf(1961, 6, 27, 2).summary;
  assert.match(peer.conclusion, /最要紧的是同类的金来帮。/);
});

test('疑似从格：两种看法都说，先按此格', () => {
  const { summary, favorBasis } = summaryOf(1975, 2, 26, 6);
  assert.equal(favorBasis.source, 'special');
  assert.match(summary.conclusion, /^这张盘像从儿格，最要紧的是火。/);
  assert.match(summary.self.body, /程序认出这张盘像「从儿格」：水没有根，帮手也靠不住/);
  assert.match(summary.self.special.other, /^要是不算从儿格，就按平常的看法：水弱，要靠金来生。/);
  assert.match(summary.confidence, /十次里约九次/);
  // 最上面写了这张盘信得过几成的，末尾不再报一遍数；问不出往事的盘上面没有那一块，数写在末尾。
  assert.equal(plainFootnoteOf(summary, { status: 'unchecked' }), '喜是对命局有利，忌是不利。说顺、说紧是倾向，不是定论；上面的几成是拿古书的命例考的，对真人准几成，还没有数。');
  assert.match(plainFootnoteOf(summary), /^喜是对命局有利，忌是不利。.*十次里约九次.*是倾向，不是定论。对真人准几成，还没有数。$/);
});

test('顺局：说清是顺着生出来的走；换了看法，照平常来扶日主', () => {
  // 庚子 戊子 戊戌 庚申：戊土偏弱，食伤（金）重，官杀全无、印无力，一路生到水。
  const { chart, strength, favorBasis, summary } = summaryOf(1961, 1, 5, 8);
  assert.equal(chart.pillars.map(({ ganZhi }) => ganZhi).join(' '), '庚子 戊子 戊戌 庚申');
  assert.equal(strength.shunJu, true);
  assert.equal(favorBasis.source, 'fuyi');
  assert.match(summary.conclusion, /^土偏弱，顺势看，最要紧的是水。/);
  assert.equal(summary.self.body, '土不算强，可它生出来的金又多又顺，一路生到水，没有东西拦着，就跟着这股气走。最要紧的是水；金能生水，也是喜用。怕土（克水）、火（耗水）。');
  assert.ok(summary.self.sources.some((item) => item.quote === '从儿不管身强弱，只要吾儿又得儿'));
  assert.equal(sideOf(strength), 'special', '不说「身弱见财」一类的话');

  const alt = favorBasisFor(chart, strength, null, 'alt');
  assert.deepEqual([alt.dropped, alt.side, alt.shunJu], ['顺局', undefined, undefined]);
  assert.deepEqual([alt.favorable.map(({ element }) => element), alt.unfavorable.map(({ element }) => element)], [['土', '火'], ['木', '水']]);
  assert.equal(describeReading(alt, strength.dayWuxing), '不顺着走，照平常来扶土');
  const changed = buildPlainSummary(chart, { strength, favorBasis: alt });
  assert.match(changed.conclusion, /^对过往事，照平常来扶土，最要紧的是同类的土来帮。/);
  assert.match(changed.self.body, /^对过往事，不顺着走、照平常来扶土，合得更多：土弱，要靠同类的土来帮。/);
  assert.match(favorConfidenceOf(alt).text, /不按顺局论，照扶抑看/);

  // 另认出从儿格的（己未 辛未 丙戌 戊戌），「平常的看法」也是照身弱扶身，不和从儿格说成一回事。
  const date = findSolarDateByPillars('己未 辛未 丙戌 戊戌'.split(' '));
  const er = summaryOf(date.year, date.month, date.day, date.hourIndex);
  assert.equal(er.favorBasis.specialName, '疑似从儿格');
  assert.match(er.summary.self.special.other, /^要是不算从儿格，就按平常的看法：火弱，要靠木来生。/);
  assert.equal(favorBasisFor(er.chart, er.strength, judgeBaziPattern(er.chart, er.strength).special, 'alt').favorable[0].element, '木');
});

test('时辰不详、还没起运的小孩也有话说', () => {
  const unknown = summaryOf(1990, 5, 20, 6, 'female', { timeMode: 'unknown', hourIndex: undefined }).summary;
  assert.equal(unknown.pillars[3].gan, null);
  assert.ok(unknown.conclusion);
  const baby = summaryOf(2025, 3, 1, 4).summary;
  assert.equal(baby.yun, null);
  assert.match(baby.beforeYun, /^还没有起运：\d{4} 年（虚岁 \d+）起走第一步大运/);
  assert.match(baby.conclusion, /还没有起运，今年丙午/);
  assert.equal(baby.years.length, 10);
});

test('没有喜忌可依时返回 null，页面照旧显示基本命盘', () => {
  const { chart, strength, favorBasis } = summaryOf(1990, 5, 20, 6);
  assert.equal(buildPlainSummary(null, {}), null);
  assert.equal(buildPlainSummary(chart, { strength: null, favorBasis }), null);
  assert.equal(buildPlainSummary(chart, { strength, favorBasis: { ...favorBasis, favorable: [] } }), null);
});
