import test from 'node:test';
import assert from 'node:assert/strict';

import { loadDataFiles } from '../scripts/lib/dataFiles.mjs';
import { agreementOf, evaluatePastCheck } from '../scripts/lib/baziCases.mjs';
import { buildBaziChart } from '../src/utils/baziChart.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import {
  buildPastItems, describePastItem, describePastLines, describePastResult, describeSuggestion, fitsBetter, neighborHoursOf, PAST_EVIDENCE, pastAdviceOf, pastRecordWith, suggestPast, tallyPast,
} from '../src/utils/baziPastCheck.js';
import { buildPlainSummary } from '../src/utils/baziPlainSummary.js';
import { altFavorBasisOf, describeReading, favorBasisFor } from '../src/utils/baziReading.js';
import { analyzeStrength, favorBasisOf, favorConfidenceOf } from '../src/utils/baziStrength.js';
import { pastCountsOf, pastRecordOf } from '../src/utils/pastRecord.js';

const NOW = new Date('2026-12-26T12:00:00');
// 生辰都是编出来的。
const build = (year, month, day, hourIndex, gender = 'male', extra = {}) => {
  const chart = buildBaziChart({ calendarType: 'solar', year, month, day, hourIndex, gender, ...extra }, NOW);
  const strength = analyzeStrength(chart);
  const { special } = judgeBaziPattern(chart, strength);
  const readings = { main: favorBasisFor(chart, strength, special, 'main'), alt: favorBasisFor(chart, strength, special, 'alt') };
  return { chart, strength, special, readings, items: buildPastItems(chart, readings) };
};
const elements = (basis) => [basis.favorable.map((item) => item.element).join(''), basis.unfavorable.map((item) => item.element).join('')];
/** 照某一种看法来答：那种看法说顺就答顺；它说不清的，答和程序原来的相反。 */
const answersBy = ({ chart, readings, items }, reading) => Object.fromEntries(items.map(({ key }) => {
  const { tone } = describePastItem(chart, readings[reading], key);
  const main = describePastItem(chart, readings.main, key).tone;
  return [key, tone === 'good' || tone === 'bad' ? tone : main === 'good' ? 'bad' : 'good'];
}));

test('另一种看法：偏弱的当强看，认出从格的照平常看；不给看法就和原来一样', () => {
  const weak = build(1962, 6, 12, 3);
  assert.equal(weak.strength.band, '偏弱');
  assert.deepEqual(weak.readings.main, favorBasisOf(weak.strength, weak.special));
  assert.equal(weak.readings.alt.side, 'strong');
  assert.equal(weak.readings.alt.band, '偏弱', '打分的旺衰档不变，只换取用的一边');
  assert.notDeepEqual(elements(weak.readings.alt), elements(weak.readings.main));
  assert.equal(describeReading(weak.readings.alt, '金'), '当金强来看');
  assert.equal(describeReading(weak.readings.main, '金'), '照程序原来的看法');

  const cong = build(1975, 2, 26, 6);
  assert.equal(cong.readings.main.source, 'special');
  assert.equal(cong.readings.alt.source, 'fuyi');
  assert.deepEqual(elements(cong.readings.alt), elements(cong.strength));
  assert.equal(describeReading(cong.readings.alt, '水'), '不当从儿格，照平常的旺弱看');

  // 弱到底的反过来就是顺势，不说成「当强看」。
  const extreme = build(1967, 10, 8, 11);
  assert.equal(extreme.strength.band, '极弱');
  assert.equal(describeReading(extreme.readings.alt, '木'), '不扶木，顺着旺的几行看');
  assert.equal(altFavorBasisOf(extreme.chart, null), null);
  assert.equal(favorBasisFor(extreme.chart, extreme.strength, null, '乱写的').reading, undefined);
});

test('挑来问的：大运最多两步，都已经走完；年份在十二年以内、十七岁以后；盘上都说得清', () => {
  for (const [year, month, day, hour, gender] of [[1978, 3, 14, 4, 'male'], [1967, 10, 8, 11, 'male'], [1990, 5, 20, 6, 'male'], [1955, 1, 1, 0, 'female'], [2003, 2, 3, 0, 'male']]) {
    const { chart, readings, items } = build(year, month, day, hour, gender);
    assert.ok(items.length >= 3 && items.length <= 5, `${year} 年挑了 ${items.length} 条`);
    assert.ok(items.filter((item) => item.kind === 'step').length <= 2);
    assert.equal(new Set(items.map((item) => item.key)).size, items.length);
    for (const item of items) {
      const verdict = describePastItem(chart, readings.main, item.key);
      assert.ok(['good', 'bad'].includes(verdict.tone), `${item.title} 盘上说不清，不该拿来问`);
      assert.ok(verdict.text.length > 8);
      if (item.kind === 'step') assert.ok(Number(item.key.slice(6)) < 2026);
      else {
        const at = Number(item.key.slice(1));
        assert.ok(at < 2026 && at >= 2014 && at - year + 1 >= 16, item.title);
      }
    }
  }
  // 小孩、刚成年的问不出几条，不问。
  assert.deepEqual(build(2012, 6, 1, 5).items, []);
  assert.deepEqual(build(2025, 3, 1, 4).items, []);
});

test('两种看法说法相反的先挑：照另一种看法作答，多半能分出来', () => {
  const sample = build(1962, 6, 12, 3);
  const split = sample.items.filter(({ key }) => {
    const [a, b] = ['main', 'alt'].map((reading) => describePastItem(sample.chart, sample.readings[reading], key).tone);
    return a !== b && ['good', 'bad'].includes(b);
  });
  assert.equal(split.length, 5);
  assert.deepEqual(tallyPast(sample.chart, sample.readings.main, answersBy(sample, 'main')), { total: 5, hits: 5 });
  assert.deepEqual(tallyPast(sample.chart, sample.readings.main, answersBy(sample, 'alt')), { total: 5, hits: 0 });
});

test('提议换看法：多对上两条、自己也过半才提；说不清的不算，说得太少的不提', () => {
  const sample = build(1962, 6, 12, 3);
  const { chart, strength, special, readings } = sample;
  const against = answersBy(sample, 'alt');
  const [first] = suggestPast({ chart, strength, special, answers: against, now: NOW });
  assert.equal(first.kind, 'reading');
  assert.equal(first.reading, 'alt');
  assert.deepEqual([first.hits, first.total], [5, 5]);
  assert.deepEqual(describeSuggestion(first, '金'), { text: `反过来，当金强来看（最要紧的是${readings.alt.favorable[0].element}），5 条能对上 5 条。`, action: '按这个看' });
  // 已经换过来的，对得上就不再提；照原来的看法答，提议换回去。
  assert.deepEqual(suggestPast({ chart, strength, special, reading: 'alt', answers: against, now: NOW }).filter((item) => item.kind === 'reading'), []);
  assert.equal(suggestPast({ chart, strength, special, reading: 'alt', answers: answersBy(sample, 'main'), now: NOW })[0].reading, 'main');
  assert.deepEqual(suggestPast({ chart, strength, special, answers: answersBy(sample, 'main'), now: NOW }), []);

  const keys = Object.keys(against);
  const few = { [keys[0]]: against[keys[0]], [keys[1]]: against[keys[1]], [keys[2]]: 'unsure' };
  assert.deepEqual(tallyPast(chart, readings.main, few), { total: 2, hits: 0 });
  assert.deepEqual(suggestPast({ chart, strength, special, answers: few, now: NOW }), []);

  assert.equal(fitsBetter({ hits: 3, total: 5 }, { hits: 1, total: 5 }), true);
  assert.equal(fitsBetter({ hits: 3, total: 5 }, { hits: 2, total: 5 }), false);
  assert.equal(fitsBetter({ hits: 2, total: 5 }, { hits: 0, total: 5 }), false, '自己也对不上一半的，不提');
});

test('提议核对时辰：邻近的时辰合得多就说，并给出那个时辰的盘怎么排', () => {
  const sample = build(1974, 3, 19, 1, 'female');
  const { chart, strength, special } = sample;
  const answers = answersBy(sample, 'alt');
  const [hour] = suggestPast({ chart, strength, special, answers, now: NOW });
  assert.equal(hour.kind, 'hour');
  assert.equal(hour.hour.hourName, '寅时');
  assert.equal(describeSuggestion(hour, '').text, `要是晚一个时辰出生（寅时，03:00—05:00），${hour.total} 条能对上 ${hour.hits} 条。先把出生时间问清楚，别只凭这个改。`);
  assert.equal(buildBaziChart(hour.hour.input, NOW).pillars[3].zhi, '寅');
  assert.deepEqual(hour.hour.form, { calendarType: 'solar', year: 1974, month: 3, day: 19, hourIndex: 2 });
});

test('前后两个时辰：子时跨过零点换一天；精确到分钟的挪钟表时间，出生地照旧；时辰不详的没有', () => {
  const zhiOf = (hour) => buildBaziChart(hour.input, NOW).pillars[3].zhi;
  const at = (hourIndex, day = 10) => neighborHoursOf(build(1990, 5, day, hourIndex).chart);
  assert.deepEqual(at(6).map((hour) => [hour.hourName, hour.input.day]), [['巳时', 10], ['未时', 10]]);
  assert.deepEqual(at(0).map((hour) => [hour.hourName, hour.input.day]), [['亥时', 9], ['丑时', 10]]);
  assert.deepEqual(at(12).map((hour) => [hour.hourName, hour.input.day]), [['亥时', 10], ['丑时', 11]]);
  assert.deepEqual(at(11).map((hour) => [hour.hourName, hour.input.day, hour.range]), [['戌时', 10, '19:00-21:00'], ['子时', 10, '23:00-01:00']]);
  assert.deepEqual(at(1).map((hour) => [hour.hourName, hour.input.day]), [['子时', 10], ['寅时', 10]]);
  assert.deepEqual(at(0, 1).map((hour) => [hour.input.month, hour.input.day]), [[4, 30], [5, 1]]);
  assert.deepEqual(neighborHoursOf(build(1990, 5, 20, undefined, 'male', { timeMode: 'unknown' }).chart), []);

  // 吉隆坡 1968 年用 UTC+7:30：钟表 7:10，真太阳时约 6:43（卯时）。
  const exact = { timeMode: 'exact', clockHour: 7, clockMinute: 10, longitude: 101.69, timezone: 7.5, placeName: '吉隆坡' };
  const { chart } = build(1968, 11, 3, undefined, 'female', exact);
  assert.equal(chart.pillars[3].zhi, '卯');
  const [before, after] = neighborHoursOf(chart);
  assert.deepEqual([zhiOf(before), zhiOf(after)], ['寅', '辰']);
  assert.deepEqual([before.input.timezone, before.input.longitude, before.input.placeName], [7.5, 101.69, '吉隆坡']);
  assert.match(after.form.clockTime, /^08:\d\d$/);
  assert.equal(buildBaziChart(after.input, NOW).timeInfo.correctedTime, '08:00', '挪到那个时辰的当中');
  // 钟表与真太阳时分在零点两边：按真太阳时认时辰，日子跟着钟表走。
  const midnight = build(1990, 5, 20, undefined, 'male', { timeMode: 'exact', clockHour: 0, clockMinute: 20, longitude: 87.6, timezone: 8 }).chart;
  assert.equal(midnight.pillars[3].zhi, '亥');
  assert.deepEqual(neighborHoursOf(midnight).map(zhiOf), ['戌', '子']);
});

test('数完以后的话：合得来、一半一半、对不上；照往事挑的看法不拿来当凭据', () => {
  assert.equal(describePastResult({ total: 0, hits: 0 }).text, '');
  assert.equal(describePastResult({ total: 1, hits: 1 }).text, '再说清 2 条，就看得出这张盘准不准。');
  assert.deepEqual([[5, 5], [5, 4], [4, 3], [5, 3], [4, 2], [5, 2], [3, 1]].map(([total, hits]) => describePastResult({ total, hits }).level),
    ['good', 'good', 'good', 'half', 'half', 'poor', 'poor']);
  assert.equal(describePastResult({ total: 5, hits: 5 }).text, '你说清了 5 条，盘上对上 5 条，条条都对。往后的可以照着看，留一点余地。');
  assert.match(describePastResult({ total: 5, hits: 5 }, { fitted: true }).text, /这是照着往事挑的，往后遇到事再接着对，才算数。$/);
  assert.match(pastAdviceOf(build(1990, 5, 20, undefined, 'male', { timeMode: 'unknown' }).chart), /^时辰不详/);
  assert.match(pastAdviceOf(build(1990, 5, 20, undefined, 'male', { timeMode: 'exact', clockHour: 8, clockMinute: 0 }).chart), /^出生地没有填/);
  assert.match(pastAdviceOf(build(1990, 5, 20, 6).chart), /^最常见的是出生时间不准/);
});

test('说过的都留着：过了年、换了时辰的盘上，照样列出来', () => {
  const sample = build(1978, 3, 14, 4);
  const answers = { y2009: 'bad', [sample.items[0].key]: 'good' };
  const items = buildPastItems(sample.chart, sample.readings, answers);
  assert.ok(items.some((item) => item.key === 'y2009'), '超出十二年的，说过就留着');
  assert.equal(items.length, 5);
  assert.deepEqual(items.map((item) => item.kind), [...items.map((item) => item.kind)].sort((a, b) => (a === b ? 0 : a === 'step' ? -1 : 1)), '大运在前，年份在后');
  const other = build(1978, 3, 14, 5);
  assert.ok(buildPastItems(other.chart, other.readings, answers).some((item) => item.key === sample.items[0].key));
});

test('存进档案的一份：另数好对上几条；导入的坏数据不会把页面弄坏', () => {
  const sample = build(1962, 6, 12, 3);
  const { chart, readings } = sample;
  const answers = answersBy(sample, 'alt');
  assert.deepEqual(pastRecordWith(chart, readings, { answers, reading: 'alt', counted: true }), { answers, reading: 'alt', counted: true, total: 5, hits: 5, mainHits: 0 });
  assert.deepEqual(pastRecordOf({ answers: { y2020: 'good', y20: 'good', constructor: 'bad', y2021: '好' }, reading: 'x' }), { answers: { y2020: 'good' }, reading: 'main', counted: false });
  for (const bad of [null, undefined, 'x', { answers: null }, { answers: ['good'] }]) assert.deepEqual(pastRecordOf(bad), { answers: {}, reading: 'main', counted: false });
  assert.deepEqual(pastCountsOf({ pastCheck: { total: 5, hits: 4, mainHits: 1 } }), { total: 5, hits: 4, mainHits: 1 });
  for (const bad of [undefined, {}, { pastCheck: { total: 0, hits: 0, mainHits: 0 } }, { pastCheck: { total: 3, hits: 9, mainHits: 1 } }, { pastCheck: { total: '3', hits: 1, mainHits: 1 } }]) assert.equal(pastCountsOf(bad), null);
});

test('换了看法以后，白话结论照换过的说，写明是怎么换的', () => {
  const weak = build(1962, 6, 12, 3);
  const summary = buildPlainSummary(weak.chart, { strength: weak.strength, favorBasis: weak.readings.alt });
  assert.match(summary.conclusion, /^对过往事，当金强看，最要紧的是/);
  assert.match(summary.self.heading, /金 · 当金强看$/);
  assert.match(summary.self.body, /^对过往事，反过来看合得更多：/);
  assert.deepEqual(summary.favorable, weak.readings.alt.favorable.map((item) => item.element));
  assert.equal(summary.confidence, '是倾向，不是定论。');
  assert.match(favorConfidenceOf(weak.readings.alt).text, /对过往事，改按另一种看法取喜忌（反过来当身强看）/);

  const extreme = build(1967, 10, 8, 11);
  const shun = buildPlainSummary(extreme.chart, { strength: extreme.strength, favorBasis: extreme.readings.alt });
  assert.match(shun.self.body, /木弱到底，索性不去扶它，顺着旺的几行走。/);

  const cong = build(1975, 2, 26, 6);
  const plain = buildPlainSummary(cong.chart, { strength: cong.strength, favorBasis: cong.readings.alt });
  assert.match(plain.conclusion, /^对过往事，不当从儿格看，水/);
  assert.equal(plain.self.special, null);
});

test('导出给 AI 的几行：本人怎么说、程序怎么说，说不清的不写', () => {
  const sample = build(1962, 6, 12, 3);
  const answers = answersBy(sample, 'alt');
  const [last] = Object.keys(answers).slice(-1);
  const lines = describePastLines(sample.chart, sample.readings, { answers: { ...answers, [last]: 'unsure' }, reading: 'main' });
  assert.equal(lines.length, 5);
  assert.match(lines[0], /^- \d{4}—\d{4} 年（..运那十年，虚岁 \d+–\d+）：本人说[顺紧]，程序说[顺紧]，对不上$/);
  assert.match(lines[4], /^- 说清 4 条，对上 0 条。程序的旺衰、喜忌若与往事不合，请以往事为准，先复核旺衰与出生时辰。$/);
  assert.match(describePastLines(sample.chart, sample.readings, { answers, reading: 'alt' }).at(-1), /运限喜忌已照对过往事后换的看法：当金强来看。$/);
  assert.deepEqual(describePastLines(sample.chart, sample.readings, null), []);
});

test('页面上写的数字和拿古书命例试出来的一致，三种情形都是对过往事更准', () => {
  const entries = loadDataFiles().cases
    .filter(({ doc }) => doc?.module === 'bazi')
    .flatMap(({ doc }) => doc.entries ?? [])
    .filter((entry) => entry?.expected?.yun && Array.isArray(entry.pillars) && !/自检/.test(entry.notes ?? ''));
  const result = evaluatePastCheck(entries);
  assert.equal(result.cases, PAST_EVIDENCE.cases);
  for (const key of ['known', 'wrongHour', 'unknownHour']) {
    const { before, after } = result[key];
    assert.deepEqual({ before: agreementOf(before), after: agreementOf(after) }, PAST_EVIDENCE[key], key);
    assert.ok(after.same > before.same && after.reversed < before.reversed, key);
  }
});
