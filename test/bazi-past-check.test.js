import test from 'node:test';
import assert from 'node:assert/strict';

import { loadDataFiles } from '../scripts/lib/dataFiles.mjs';
import { agreementOf, evaluatePastCheck, evaluatePastTrust, evaluateReversedCharts } from '../scripts/lib/baziCases.mjs';
import { buildBaziChart } from '../src/utils/baziChart.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import {
  buildPastItems, describePastItem, describePastLines, describeRate, describeSuggestion, fitsBetter, isPassedKey, neighborHoursOf, PAST_EVIDENCE, PAST_MIN, PAST_TRUST,
  oneSidedOf, pastAdviceOf, pastQuestionText, pastRecordWith, pastToneOf, pastTrustOf, suggestPast, tallyPast,
} from '../src/utils/baziPastCheck.js';
import { buildPlainSummary } from '../src/utils/baziPlainSummary.js';
import { altFavorBasisOf, claimOf, describeReading, favorBasisFor } from '../src/utils/baziReading.js';
import { analyzeStrength, favorBasisOf, favorConfidenceOf } from '../src/utils/baziStrength.js';
import { answerPastItem, describePastStanding, isFirstAnswer, pastCountsOf, pastRecordOf, pastStandingOf, resetPastAnswers, samePastCounts } from '../src/utils/pastRecord.js';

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

test('往事对得怎样就是这张盘的把握：没对过、对上、一半、对不上、看不准，各说各的话', () => {
  // 说清的不到三条：还没对过，只说这一类盘笼统的数，提醒再说清几条。
  const fresh = pastTrustOf({ total: 0, hits: 0 }, { base: 70 });
  assert.deepEqual([fresh.status, fresh.tone, fresh.blocked, fresh.label, fresh.rate, fresh.hint], ['unchecked', 'neutral', false, '还没对过去', 70, '']);
  assert.equal(fresh.text, '古书的命例里，这一类盘程序的话十句里约对七句。对真人准几成还没有数，先对一对过去，才知道这一张准不准。');
  assert.equal(fresh.fact, '古书的命例里，这一类盘程序的话十句里约对七句。');
  assert.equal(fresh.short, '还没对过去，古书命例里，这一类盘十句里约对七句');
  assert.equal(pastTrustOf({ total: 1, hits: 1 }, { base: 90, special: true }).hint, '再说清 2 条，就看得出这张盘准不准。');
  assert.match(pastTrustOf({ total: 2, hits: 0 }, { base: 90, special: true }).text, /这一类盘程序的话十句里约对九句。对真人准几成还没有数/);
  // 换过看法的盘没有笼统的数，不编。
  assert.equal(pastTrustOf({ total: 2, hits: 2 }).short, '还没对过去，对过才知道准不准');
  assert.equal(pastTrustOf({ total: 2, hits: 2 }).text, '古书的命例里，往事对得上的十句里约对八句，对不上的只对四句左右。对真人准几成还没有数，先对一对过去，才知道这一张准不准。');

  // 对上过半就算对上；一半是一半；不到一半是对不上。
  assert.deepEqual([[5, 5], [5, 4], [4, 3], [5, 3], [3, 2], [4, 2], [6, 3], [5, 2], [3, 1], [4, 0]].map(([total, hits]) => pastTrustOf({ total, hits }).status),
    ['matched', 'matched', 'matched', 'matched', 'matched', 'tie', 'tie', 'unreadable', 'unreadable', 'unreadable']);
  const matched = pastTrustOf({ total: 5, hits: 4 });
  assert.deepEqual([matched.tone, matched.blocked, matched.label, matched.rate], ['good', false, '往事对上 4/5', PAST_TRUST.matched.fuyi]);
  assert.equal(matched.text, '说清的 5 条往事对上 4 条。古书的命例里，往事对得上的这一类盘，后面的话十句里约对八句。');
  assert.equal(matched.fact, matched.text, '对上的没有要往哪儿点的话');
  assert.equal(matched.short, '往事对上 4/5，古书命例里，这样的盘十句里约对八句');
  const special = pastTrustOf({ total: 5, hits: 5 }, { special: true });
  assert.equal(special.rate, PAST_TRUST.matched.special);
  assert.match(special.text, /后面的话十句里对九句以上。$/);

  // 照往事换过看法、换过时辰以后对上的：把握另算，写明是照着往事挑的。
  const fitted = pastTrustOf({ total: 4, hits: 3 }, { fitted: true });
  assert.deepEqual([fitted.status, fitted.tone, fitted.label, fitted.rate], ['fitted', 'good', '换过看法，对上 3/4', PAST_TRUST.switched.after]);
  assert.equal(fitted.text, '照往事换过看法以后，说清的 4 条往事对上 3 条。古书的命例里，这样换过的，后面的话十句里约对八句；不换，十句里只对四句左右。这是照着往事挑的，往后遇到事再接着对。');
  assert.equal(pastTrustOf({ total: 4, hits: 3 }, { fitted: true, trial: true }).label, '换过时辰，对上 3/4');

  const tie = pastTrustOf({ total: 4, hits: 2 });
  assert.deepEqual([tie.status, tie.tone, tie.blocked, tie.label, tie.rate], ['tie', 'mixed', false, '往事一半对一半', PAST_TRUST.tie]);
  assert.equal(tie.text, '说清的 4 条往事对上 2 条，一半对一半。古书的命例里，这样的盘后面的话十句里约对七句，先当参考。');
  const tieSwitch = pastTrustOf({ total: 4, hits: 2 }, { canSwitch: true });
  assert.equal(tieSwitch.text, `${tie.text}往下有合得更多的看法，可以换过去看。`);
  assert.equal(tieSwitch.fact, tie.text, '长图、页脚上没有「往下」，只用照实说的那两句');

  // 对不上：有合得更多的看法就先换；换什么都合不上的，老实说程序看不准。两种都要把往后的话收起来。
  const mismatched = pastTrustOf({ total: 5, hits: 1 }, { canSwitch: true });
  assert.deepEqual([mismatched.status, mismatched.tone, mismatched.blocked, mismatched.label, mismatched.rate], ['mismatched', 'bad', true, '往事对不上', PAST_TRUST.below]);
  assert.equal(mismatched.text, '说清的 5 条往事只对上 1 条。照现在的看法，后面的话靠不住：古书的命例里，这样的十句里只对四句左右。往下有合得更多的看法，先换过去再看。');
  const stuck = pastTrustOf({ total: 5, hits: 1 });
  assert.deepEqual([stuck.status, stuck.tone, stuck.blocked, stuck.label, stuck.rate], ['unreadable', 'bad', true, '程序看不准这张盘', PAST_TRUST.stuck]);
  assert.equal(stuck.text, '说清的 5 条往事只对上 1 条，换一种看法、换前后的时辰也好不了多少。这张盘程序看不准：古书的命例里，这样的十句里只对三句左右。下面说顺、说紧的话不要当真。');
  assert.equal(stuck.short, '程序看不准这张盘，往事只对上 1/5，换看法也好不了多少');
  assert.equal(mismatched.fact, '说清的 5 条往事只对上 1 条。照现在的看法，后面的话靠不住：古书的命例里，这样的十句里只对四句左右。');
  assert.equal(stuck.fact, '说清的 5 条往事只对上 1 条，换一种看法、换前后的时辰也好不了多少。这张盘程序看不准：古书的命例里，这样的十句里只对三句左右。');
  assert.match(pastTrustOf({ total: 5, hits: 1 }, { hours: false }).text, /，换一种看法也好不了多少。这张盘程序看不准/, '时辰不详的没有前后时辰可换，不说换过');
  // 换过看法还是对不上的，照样拦住。
  assert.equal(pastTrustOf({ total: 5, hits: 1 }, { fitted: true }).status, 'unreadable');
  // 问不出往事的盘没有这一道。
  assert.equal(pastTrustOf({ total: 5, hits: 5 }, { asked: false }), null);

  assert.deepEqual([70, 76, 79, 88, 90, 93, 97].map(describeRate),
    ['十句里约对七句', '十句里约对七八句', '十句里约对八句', '十句里约对九句', '十句里约对九句', '十句里对九句以上', '十句里对九句以上']);
  assert.match(pastAdviceOf(build(1990, 5, 20, undefined, 'male', { timeMode: 'unknown' }).chart), /^时辰不详/);
  assert.match(pastAdviceOf(build(1990, 5, 20, undefined, 'male', { timeMode: 'exact', clockHour: 8, clockMinute: 0 }).chart), /^出生地没有填/);
  assert.match(pastAdviceOf(build(1990, 5, 20, 6).chart), /^最常见的是出生时间不准/);
});

test('只凭存着的条数也分得出这四种：档案页、首页卡片不用排盘', () => {
  assert.equal(PAST_MIN, 3);
  assert.deepEqual([[2, 2], [3, 2], [4, 2], [5, 2], [3, 0]].map(([total, hits]) => pastStandingOf({ total, hits })), ['few', 'matched', 'tie', 'below', 'below']);
  const record = (pastCheck) => ({ pastCheck });
  assert.equal(describePastStanding(record(undefined)), null);
  assert.deepEqual(describePastStanding(record({ total: 2, hits: 2, mainHits: 2 })), { standing: 'few', tone: 'neutral', text: '往事只说清 2 条，还看不出准不准' });
  assert.deepEqual(describePastStanding(record({ total: 5, hits: 4, mainHits: 4 })), { standing: 'matched', tone: 'good', text: '往事对上 4/5' });
  assert.deepEqual(describePastStanding(record({ total: 5, hits: 5, mainHits: 0, reading: 'alt' })), { standing: 'matched', tone: 'good', text: '换过看法，往事对上 5/5' });
  assert.deepEqual(describePastStanding(record({ total: 4, hits: 2, mainHits: 2 })), { standing: 'tie', tone: 'mixed', text: '往事对上 2/4，一半对一半' });
  assert.deepEqual(describePastStanding(record({ total: 5, hits: 1, mainHits: 1 })), { standing: 'below', tone: 'bad', text: '往事只对上 1/5，现在的看法靠不住' });
});

test('同一张盘上：照程序的话答是对上，反着答是对不上；有合得更多的看法就提，换过去以后是换过看法对上', () => {
  const sample = build(1962, 6, 12, 3);
  const { chart, strength, special, readings } = sample;
  const trustOf = (reading, answers) => {
    const suggestions = suggestPast({ chart, strength, special, reading, answers, now: NOW });
    return pastTrustOf(tallyPast(chart, readings[reading], answers), { fitted: reading === 'alt', canSwitch: suggestions.length > 0, special: readings[reading].source === 'special' });
  };
  assert.equal(trustOf('main', answersBy(sample, 'main')).status, 'matched');
  assert.equal(trustOf('main', answersBy(sample, 'alt')).status, 'mismatched');
  assert.equal(trustOf('alt', answersBy(sample, 'alt')).status, 'fitted');
  assert.equal(trustOf('alt', answersBy(sample, 'main')).status, 'mismatched');
  // 两种看法、前后两个时辰都合不上的答法：一条顺一条紧地反着答，谁也过不了半。
  const mixedUp = Object.fromEntries(sample.items.map(({ key }, index) => {
    const tones = ['main', 'alt'].map((reading) => describePastItem(chart, readings[reading], key).tone);
    return [key, index % 2 ? tones[0] : tones[1]];
  }));
  const tally = tallyPast(chart, readings.main, mixedUp);
  assert.deepEqual(tally, { total: 5, hits: 2 });
  assert.deepEqual(suggestPast({ chart, strength, special, answers: mixedUp, now: NOW }), []);
  assert.equal(trustOf('main', mixedUp).status, 'unreadable');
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
  assert.deepEqual(pastRecordWith(chart, readings, { answers, reading: 'alt', counted: true }), { answers, reading: 'alt', counted: true, total: 5, hits: 5, mainHits: 0, upTo: 2025 });
  assert.deepEqual(pastRecordOf({ answers: { y2020: 'good', y20: 'good', constructor: 'bad', y2021: '好' }, first: { y2020: 'bad', y2019: '好' }, reading: 'x' }),
    { answers: { y2020: 'good' }, first: { y2020: 'bad' }, reading: 'main', counted: false, trial: false, upTo: 2025 });
  for (const bad of [null, undefined, 'x', { answers: null }, { answers: ['good'], first: 'x', upTo: '2025', trial: 1 }]) assert.deepEqual(pastRecordOf(bad), { answers: {}, first: {}, reading: 'main', counted: false, trial: false, upTo: null });
  assert.deepEqual(pastCountsOf({ pastCheck: { total: 5, hits: 4, mainHits: 1 } }), { total: 5, hits: 4, mainHits: 1 });
  for (const bad of [undefined, {}, { pastCheck: { total: 0, hits: 0, mainHits: 0 } }, { pastCheck: { total: 3, hits: 9, mainHits: 1 } }, { pastCheck: { total: '3', hits: 1, mainHits: 1 } }]) assert.equal(pastCountsOf(bad), null);
});

test('头一回点的是什么记得住：改过口、重新点过的认得出，改回去的照样算', () => {
  let saved = { ...answerPastItem(null, 'y2020', 'good') };
  assert.deepEqual(saved, { answers: { y2020: 'good' }, first: {} });
  assert.ok(isFirstAnswer(saved, 'y2020'));
  saved = answerPastItem(saved, 'y2020', 'bad');
  assert.deepEqual(saved, { answers: { y2020: 'bad' }, first: { y2020: 'good' } });
  assert.equal(isFirstAnswer(saved, 'y2020'), false);
  // 再改也只认头一回的；改回头一回点的，又算了。
  saved = answerPastItem(answerPastItem(saved, 'y2020', 'unsure'), 'y2020', 'good');
  assert.deepEqual(saved.first, { y2020: 'good' });
  assert.ok(isFirstAnswer(saved, 'y2020'));

  // 重新点：答案清掉，头一回的留着底；重新点成别的不算，照旧的才算。
  const reset = resetPastAnswers({ answers: { y2020: 'good', y2021: 'bad' }, first: { y2021: 'good' }, reading: 'alt' });
  assert.deepEqual(reset, { answers: {}, first: { y2020: 'good', y2021: 'good' }, reading: 'main' });
  const again = answerPastItem(answerPastItem(reset, 'y2020', 'good'), 'y2021', 'bad');
  assert.deepEqual([isFirstAnswer(again, 'y2020'), isFirstAnswer(again, 'y2021')], [true, false]);

  const sample = build(1962, 6, 12, 3);
  const kept = pastRecordWith(sample.chart, sample.readings, { answers: { [sample.items[0].key]: 'good' }, first: { [sample.items[0].key]: 'bad' }, trial: true });
  assert.deepEqual([kept.first, kept.trial], [{ [sample.items[0].key]: 'bad' }, true]);
  assert.ok(samePastCounts(kept, { ...kept, hits: kept.hits, reading: 'alt' }) && !samePastCounts(kept, { ...kept, mainHits: 9 }) && !samePastCounts(kept, undefined));
});

test('对过以后每过完一年，多问一条；头一回来对的不多问', () => {
  const sample = build(1962, 6, 12, 3);
  const saved = pastRecordWith(sample.chart, sample.readings, { answers: answersBy(sample, 'main') });
  assert.equal(saved.upTo, 2025, '2026 年还没过完，不算在里头');
  assert.deepEqual(sample.items.filter((item) => item.passed), []);

  // 2027 年再来：2026 那一年过完了，盘上说得清的多一条，原来说过的五条都还在。
  const at = (year) => {
    const chart = buildBaziChart({ calendarType: 'solar', year: 1962, month: 6, day: 12, hourIndex: 3, gender: 'male' }, new Date(`${year}-06-01T12:00:00`));
    const strength = analyzeStrength(chart);
    const { special } = judgeBaziPattern(chart, strength);
    return { chart, readings: { main: favorBasisFor(chart, strength, special, 'main'), alt: favorBasisFor(chart, strength, special, 'alt') } };
  };
  const next = at(2027);
  assert.ok(['good', 'bad'].includes(pastToneOf(next.chart, next.readings.main, 'y2026')));
  const items = buildPastItems(next.chart, next.readings, saved.answers, saved.upTo);
  assert.equal(items.length, 6);
  assert.deepEqual(items.filter((item) => item.passed).map((item) => item.key), ['y2026']);
  assert.ok(sample.items.every(({ key }) => items.some((item) => item.key === key)));
  // 点过以后还认得它是后来过完的；隔了好几年再来，最多添三条，近的先问。
  const answered = buildPastItems(next.chart, next.readings, { ...saved.answers, y2026: 'good' }, saved.upTo);
  assert.deepEqual([answered.length, answered.at(-1).key, answered.at(-1).passed], [6, 'y2026', true]);
  const later = at(2033);
  const passed = buildPastItems(later.chart, later.readings, saved.answers, saved.upTo).filter((item) => item.passed);
  assert.ok(passed.length > 0 && passed.length <= 3 && passed.every(({ key }) => ['good', 'bad'].includes(pastToneOf(later.chart, later.readings.main, key))));
  // 2027 年才头一回来对的，照样五条，没有「上回」。
  const fresh = buildPastItems(next.chart, next.readings);
  assert.deepEqual([fresh.length, fresh.some((item) => item.passed)], [5, false]);
  assert.equal(pastRecordWith(next.chart, next.readings, { answers: { [fresh[0].key]: 'good' }, upTo: null }).upTo, 2026);
  assert.deepEqual([isPassedKey('y2026', 2025), isPassedKey('y2025', 2025), isPassedKey('s2020-2029', 2025), isPassedKey('y2026', null)], [true, false, false, false]);
});

test('翻开一条只说喜忌，不带「容易得罪人」一类谁都像的话', () => {
  for (const [year, month, day, hour] of [[1962, 6, 12, 3], [1967, 10, 8, 11], [1990, 5, 20, 6]]) {
    const { chart, readings, items } = build(year, month, day, hour);
    for (const { key } of items) {
      const { text } = describePastItem(chart, readings.main, key);
      assert.match(text, /(喜用|忌神|截|压住|相冲|相合|一气相连|凑齐)/);
      assert.doesNotMatch(text, /：/, text);
    }
  }
});

test('抄给本人去答的几句：先说清钱、事、人怎么算，再写哪几年、虚岁；不写干支，不漏盘上怎么说；号数和页面一样', () => {
  const sample = build(1962, 6, 12, 3);
  const items = sample.items.map((item, index) => ({ ...item, no: index + 1 }));
  const text = pastQuestionText(items);
  const lines = text.split('\n');
  assert.equal(lines.length, items.length + 6);
  assert.deepEqual(lines.slice(1, 4), ['钱：攒得下是顺；破财、欠债是紧', '事：办得成是顺；卡住、丢差事是紧', '人：家里平安是顺；有人生病、过世是紧']);
  assert.match(text, /^1\. \d{4}—\d{4} 年（虚岁 \d+–\d+）$/m);
  assert.match(text, /回我「1顺，2紧，3说不清」这样就行。$/);
  assert.doesNotMatch(text, /[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]|喜用|忌神|盘/);
  // 说过两条的，只抄剩下的，号数不重排。
  assert.match(pastQuestionText(items.slice(3)), /^4\. .*\n5\. .*\n回我「4顺，5紧」这样就行。$/m);
});

test('一张盘算哪一类说法：特殊格局、顺局、调候为急排在旺弱前头', () => {
  const claim = (...args) => claimOf(build(...args).readings.main);
  assert.equal(claim(1975, 2, 26, 6), 'special');
  assert.equal(claim(1957, 7, 13, 10), 'shunju');
  assert.equal(claim(1962, 6, 12, 3), 'weak');
  assert.equal(claimOf(null), null);
  const seen = new Set();
  for (let year = 1950; year < 1956; year += 1) for (let month = 1; month <= 12; month += 1) {
    const { strength, readings } = build(year, month, 11, (year + month) % 12);
    const key = claimOf(readings.main);
    seen.add(key);
    if (key === 'season') assert.match(strength.tiaoHouNote, /调候为急/);
    if (key === 'strong') assert.match(strength.band, /强/);
    if (key === 'weak') assert.match(strength.band, /弱/);
    if (key === 'even') assert.equal(strength.band, '中和');
  }
  for (const key of ['special', 'season', 'strong', 'weak', 'even']) assert.ok(seen.has(key), key);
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
  assert.equal(lines[4], `- 说清 4 条，对上 0 条。对上的不到一半：古书命例里，这样的盘程序断运只有约 ${PAST_TRUST.below}% 与原书相同。下文程序标的喜忌、顺紧请勿采信，以往事为准，先复核旺衰、取用与出生时辰。`);
  const fittedLine = describePastLines(sample.chart, sample.readings, { answers, reading: 'alt' }).at(-1);
  assert.match(fittedLine, /^- 说清 5 条，对上 5 条。对上过半：/);
  assert.match(fittedLine, /运限喜忌已照对过往事后换的看法：当金强来看。$/);
  const [first, second] = Object.keys(answers);
  assert.match(describePastLines(sample.chart, sample.readings, { answers: { [first]: answers[first], [second]: answers[second] }, reading: 'main' }).at(-1), /^- 说清 2 条，对上 0 条。条数少，不足为凭；/);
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

test('往事对得怎样、后面的话说对几成：页面上写的数和拿古书命例数出来的一致，高低的次序也对', () => {
  const entries = loadDataFiles().cases
    .filter(({ doc }) => doc?.module === 'bazi')
    .flatMap(({ doc }) => doc.entries ?? [])
    .filter((entry) => entry?.expected?.yun && Array.isArray(entry.pillars) && !/自检/.test(entry.notes ?? ''));
  const result = evaluatePastTrust(entries);
  assert.deepEqual({ cases: result.cases, tests: result.tests }, { cases: PAST_TRUST.cases, tests: PAST_TRUST.tests });
  assert.deepEqual({
    all: agreementOf(result.matched), special: agreementOf(result.bySource.special), fuyi: agreementOf(result.bySource.fuyi),
  }, { ...PAST_TRUST.matched });
  assert.equal(agreementOf(result.oneSided), PAST_TRUST.oneSided);
  assert.ok(PAST_TRUST.oneSided < PAST_TRUST.matched.fuyi, '往事全是一头的，把握低一截');
  assert.equal(agreementOf(result.tie), PAST_TRUST.tie);
  assert.equal(agreementOf(result.mismatched), PAST_TRUST.below);
  assert.deepEqual({ tests: result.switched.tests, before: agreementOf(result.switched.before), after: agreementOf(result.switched.after) }, { ...PAST_TRUST.switched });
  assert.equal(agreementOf(result.stuck), PAST_TRUST.stuck);
  // 页面上的话靠的是这个次序：对上的最准，一半的差一截，对不上的不到一半；换过去比不换强，换什么都合不上的最差。
  assert.ok(PAST_TRUST.matched.fuyi > PAST_TRUST.tie && PAST_TRUST.tie > PAST_TRUST.below && PAST_TRUST.below < 50);
  assert.ok(PAST_TRUST.switched.after > PAST_TRUST.switched.before + 20 && PAST_TRUST.stuck < PAST_TRUST.below);
  // 要说清三条才下结论；三条以上的命例少，次序一样。
  const strict = evaluatePastTrust(entries, { minPast: PAST_MIN });
  assert.ok(agreementOf(strict.bySource.fuyi) >= 70 && agreementOf(strict.bySource.special) >= 90 && agreementOf(strict.mismatched) < 40);
});

test('按盘数：按扶抑论、书上断了两步以上的盘，八张里约有一张从根上看反；这些盘十句只对一两句，其余的十句对八九句', () => {
  const entries = loadDataFiles().cases
    .filter(({ doc }) => doc?.module === 'bazi')
    .flatMap(({ doc }) => doc.entries ?? [])
    .filter((entry) => entry?.expected && Array.isArray(entry.pillars) && !/自检/.test(entry.notes ?? ''));
  const { fuyi, special, alt, byBand } = evaluateReversedCharts(entries);
  assert.equal(fuyi.clean.charts + fuyi.mixed.charts + fuyi.upsideDown.charts + fuyi.silent.charts, fuyi.all.charts);
  // 只断了一步的盘说不上「从根上」，另数；断了两步以上的里头占八分之一上下。
  const several = (slot) => slot.charts - slot.single;
  const share = several(fuyi.upsideDown) / (several(fuyi.clean) + several(fuyi.mixed) + several(fuyi.upsideDown));
  assert.ok(share > 0.08 && share < 0.17, `看反的占 ${Math.round(share * 100)}%`);
  assert.ok(agreementOf(fuyi.upsideDown) < 25, '看反了的盘');
  const rest = { same: fuyi.all.same - fuyi.upsideDown.same, reversed: fuyi.all.reversed - fuyi.upsideDown.reversed };
  assert.ok(agreementOf(rest) >= 85, '其余的盘');
  assert.ok(agreementOf(special.all) >= 90, '按特殊格局论的盘');
  // 换成反过来的看法，过半的盘能拉回来。
  assert.ok(alt.fixed * 2 > fuyi.upsideDown.charts && agreementOf(alt) > 55);
  // 光看旺衰档认不出是哪一张：盘数够的七档里，六档都有看反的。
  const bands = Object.entries(byBand).filter(([, slot]) => slot.charts >= 14);
  assert.ok(bands.length >= 6 && bands.filter(([, slot]) => slot.upsideDown > 0).length >= bands.length - 1, JSON.stringify(byBand));
});

test('题目两头都问：挑得出另一头的，不会问来问去全是顺、或者全是紧', () => {
  const now = new Date('2026-12-27T12:00:00+08:00');
  let seed = 20261227;
  const pick = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  let asked = 0;
  let oneSided = 0;
  for (let i = 0; i < 240; i += 1) {
    const chart = buildBaziChart({ calendarType: 'solar', gender: pick(2) ? 'male' : 'female', year: 1955 + pick(51), month: 1 + pick(12), day: 1 + pick(28), timeMode: 'shichen', hourIndex: pick(13), daySect: 2, yearBoundary: 'lichun' }, now);
    const strength = analyzeStrength(chart);
    const { special } = judgeBaziPattern(chart, strength);
    const readings = { main: favorBasisFor(chart, strength, special, 'main'), alt: favorBasisFor(chart, strength, special, 'alt') };
    const items = buildPastItems(chart, readings);
    if (!items.length) continue;
    asked += 1;
    const tones = new Set(items.map(({ key }) => pastToneOf(chart, readings.main, key)));
    assert.ok([...tones].every((tone) => tone === 'good' || tone === 'bad'));
    if (tones.size === 2) continue;
    oneSided += 1;
    // 真挑不出：走完的大运、近十二年里，说得清的全是同一头。
    const missing = tones.has('good') ? 'bad' : 'good';
    const past = [
      ...chart.yun.dayun.filter((step) => step.endYear < 2026 && step.startAge >= 15).map((step) => `s${step.startYear}-${step.endYear}`),
      ...[...(chart.yun.xiaoYun?.years ?? []), ...chart.yun.dayun.flatMap((step) => step.liuNian)].filter(({ year, age }) => year < 2026 && year >= 2014 && age >= 17).map(({ year }) => `y${year}`),
    ];
    assert.equal(past.some((key) => pastToneOf(chart, readings.main, key) === missing), false, items.map(({ key }) => key).join());
  }
  assert.ok(asked > 200 && oneSided < asked * 0.05, `${asked} 张里 ${oneSided} 张`);
});

test('答的全是一头：随口一答也对得上，把握打个折，请他再想想；按特殊格局的、换过看法的不受影响', () => {
  assert.equal(oneSidedOf({ y2020: 'good', y2021: 'good', y2022: 'good', y2023: 'unsure' }), 'good');
  assert.equal(oneSidedOf({ y2020: 'bad', y2021: 'bad', y2022: 'bad' }), 'bad');
  assert.equal(oneSidedOf({ y2020: 'good', y2021: 'good', y2022: 'bad' }), null);
  assert.equal(oneSidedOf({ y2020: 'good', y2021: 'good' }), null);
  const trust = pastTrustOf({ total: 5, hits: 4 }, { oneSided: 'good' });
  assert.deepEqual([trust.status, trust.tone, trust.blocked, trust.label, trust.rate], ['matched', 'good', false, '往事对上 4/5', PAST_TRUST.oneSided]);
  assert.equal(trust.fact, '说清的 5 条往事对上 4 条。不过说的几条全是「顺」，随口一答也对得上，把握要打个折：古书的命例里，这样的盘，后面的话十句里约对七句。');
  assert.equal(trust.text, `${trust.fact}再想想有没有「紧」的那一段，有就改过来。`);
  assert.equal(trust.short, '往事对上 4/5，古书命例里，全是一头的十句里约对七句');
  assert.equal(pastTrustOf({ total: 5, hits: 5 }, { oneSided: 'bad', special: true }).rate, PAST_TRUST.matched.special);
  assert.equal(pastTrustOf({ total: 4, hits: 3 }, { oneSided: 'good', fitted: true }).rate, PAST_TRUST.switched.after);
  assert.equal(pastTrustOf({ total: 5, hits: 1 }, { oneSided: 'good' }).status, 'unreadable');
});
