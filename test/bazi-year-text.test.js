import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBaziChart } from '../src/utils/baziChart.js';
import { analyzeStrength, favorBasisOf } from '../src/utils/baziStrength.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import { describeYearSummary, describeYunSummary, sideOf, YEAR_TEXT_SOURCES } from '../src/utils/baziYearText.js';
import { PLAIN_SUMMARY_SOURCES } from '../src/utils/baziPlainSummary.js';
import { loadDataFiles } from '../scripts/lib/dataFiles.mjs';

const NOW = new Date('2026-12-25T12:00:00');
// 生辰都是编出来的。1990-05-20 午时：庚午 辛巳 乙酉 壬午，乙木极弱，喜水木金、忌土火。
const chartOf = (year, month, day, hourIndex, gender = 'male') => {
  const chart = buildBaziChart({ calendarType: 'solar', year, month, day, hourIndex, gender }, NOW);
  const strength = analyzeStrength(chart);
  return { chart, strength, basis: favorBasisOf(strength, judgeBaziPattern(chart, strength).special) };
};
const yearOf = ({ chart, basis }, year) => {
  const daYun = chart.yun.dayun.find((item) => item.liuNian.some((liuNian) => liuNian.year === year));
  const liuNian = daYun.liuNian.find((item) => item.year === year);
  return { liuNian, daYun, summary: describeYearSummary(liuNian, { chart, daYun, strength: basis }) };
};

test('每一条引文都在藏经阁里，一个字不差；出处写的篇名就是那一条的篇名', () => {
  const entries = new Map(loadDataFiles().classics.flatMap(({ doc }) => (doc.entries ?? []).map((entry) => [entry.id, entry])));
  for (const { id, title, quote } of [...YEAR_TEXT_SOURCES, ...PLAIN_SUMMARY_SOURCES]) {
    const entry = entries.get(id);
    assert.ok(entry, `藏经阁里没有 ${id}`);
    assert.ok(entry.original.includes(quote), `${id} 原文里没有「${quote}」`);
    const section = title.slice(title.lastIndexOf('·') + 1);
    assert.ok(entry.title === section || entry.title.startsWith(`${section}·`), `${id} 的篇名是「${entry.title}」，出处写成「${title}」`);
  }
});

test('流年提要：先天干、后地支，说十神主什么；最后放回大运里看，每句都带出处', () => {
  const sample = chartOf(1990, 5, 20, 6);
  const { summary } = yearOf(sample, 2026);
  assert.equal(summary.tone, 'bad');
  assert.equal(summary.label, '紧');
  assert.equal(summary.headline, '比较紧的一年');
  assert.deepEqual(summary.sentences, [
    '天干丙火（伤官）是忌神：心气高、话说得直，容易得罪人，先想后说。',
    '地支午火（食神）也是忌神，上下都逆，守住为上。',
    '大运是顺的，这一年紧一些，撑一撑就过去。',
  ]);
  assert.deepEqual(summary.sources.map((item) => item.id), ['ditian.liuqin.061', 'yuanhai.shishen.030', 'ditian.liuqin.061']);
  assert.equal(summary.sources[1].title, '《渊海子平》·伤官论');
});

test('页面先说的三样：怎么过、书上的提醒、凭什么；凭什么里不再重复怎么过', () => {
  const { summary } = yearOf(chartOf(1990, 5, 20, 6), 2026);
  assert.equal(summary.how, '大运是顺的，这一年紧一些，撑一撑就过去');
  assert.equal(summary.hint, '心气高、话说得直，容易得罪人，先想后说');
  assert.deepEqual(summary.reasons, summary.sentences.slice(0, 2));
  assert.equal(summary.text, summary.sentences.join(''));
  // 对过去的时候只说喜忌：「容易得罪人」一类的话谁都像，会让人把没对上的也当成对上了。
  assert.deepEqual(summary.briefs, ['天干丙火（伤官）是忌神。', '地支午火（食神）也是忌神，上下都逆，守住为上。']);
});

test('有顺有紧的，书上的提醒两头各说一句；没有大运可放的只照这一年说；从格没有合适的原文就不写提醒', () => {
  const { chart, basis } = chartOf(1990, 5, 20, 6);
  // 壬（正印，喜）戌（正财，忌）：身弱。
  const mixed = describeYearSummary({ gan: '壬', zhi: '戌', ganZhi: '壬戌', ganShiShen: '正印', hiddenShiShens: ['正财'] }, { chart, strength: basis });
  assert.equal(mixed.tone, 'mixed');
  assert.equal(mixed.hint, '顺的一头，有人帮、有依靠，学东西也进得去；紧的一头，财多力不够，摊子别铺大，先守住手里的');
  assert.equal(mixed.how, '这一年有顺有紧，挑把握大的事做');
  assert.ok(mixed.sources.some((item) => item.id === 'yuanhai.shishen.013'), '提醒里用到的原文也列出来');
  const special = chartOf(1975, 2, 26, 6);
  const plain = describeYearSummary({ gan: '丙', zhi: '寅', ganZhi: '丙寅', ganShiShen: '正财', hiddenShiShens: ['伤官'] }, { chart: special.chart, strength: special.basis });
  assert.equal(plain.tone, 'good');
  assert.equal(plain.hint, '');
  assert.equal(plain.how, '这一年省力，该办的事趁这时办');
});

test('流年冲命局：只转述书上说的，不当成会发生什么，也不标「有变动」', () => {
  const { summary } = yearOf(chartOf(1990, 5, 20, 6), 2031);
  assert.equal(summary.headline, '比较顺的一年');
  assert.ok(summary.text.includes('流年亥冲月支巳：书上说月支管父母、长辈，冲了来得急；本来是顺的，逢冲就轻一些。'), summary.text);
  assert.ok(summary.sources.some((item) => item.id === 'ziping.xingyun.028'));
});

test('地支凑成会局的按局论，不再说冲', () => {
  const { summary } = yearOf(chartOf(1990, 5, 20, 6), 2033);
  assert.ok(summary.text.includes('地支丑把巳酉丑三合金局凑齐了，按金论，是喜用。'), summary.text);
  assert.ok(!summary.text.includes('冲'));
});

test('流年与大运：运伐岁、运冲岁、相合、同气、同干支', () => {
  const { chart, basis } = chartOf(1990, 5, 20, 6);
  const run = (daYun, liuNian) => describeYearSummary(
    { gan: liuNian[0], zhi: liuNian[1], ganZhi: liuNian, ganShiShen: '', hiddenShiShens: [] },
    { chart, strength: basis, daYun: { gan: daYun[0], zhi: daYun[1], ganZhi: daYun } },
  ).text;
  assert.ok(run('甲申', '戊辰').includes('大运甲克流年戊，书上叫「运伐岁」：占上风的甲是喜用，压得住。'));
  assert.ok(run('戊辰', '壬申').includes('大运戊克流年壬，书上叫「运伐岁」：受克的壬正是喜用，好处要打折。'));
  assert.ok(run('丙申', '壬辰').includes('流年壬克大运丙，书上叫「岁伐运」：占上风的壬是喜用，压得住。'));
  assert.ok(run('甲子', '丙午').includes('大运子与流年午相冲，书上叫「运冲岁」；占上风的子是喜用，算好的一头。'));
  assert.ok(run('丙午', '甲子').includes('大运午与流年子相冲，书上叫「岁冲运」'));
  assert.ok(run('戊辰', '戊戌').includes('大运辰与流年戌相冲，同是土，分不出谁占上风。'), '同类相冲没有谁冲谁');
  assert.ok(run('乙未', '庚辰').includes('大运乙与流年庚相合，合向金，金是喜用，这一合有利。'));
  assert.ok(run('壬申', '癸未').includes('大运、流年都有水，一气相连，顺的更顺。'));
  assert.ok(run('壬子', '壬子').includes('大运、流年同是壬子，好处加倍。'));
  assert.ok(run('丙午', '丙午').endsWith('大运、流年同是丙午，紧的加倍紧，大事缓一缓。'), '同干支的不再说一遍大运如何');
});

test('大运提要：先地支、后天干；截脚、盖头换成白话', () => {
  const sample = chartOf(1990, 5, 20, 6);
  const current = sample.chart.yun.dayun.find((item) => item.isCurrent);
  const summary = describeYunSummary(current, { chart: sample.chart, strength: sample.basis });
  assert.equal(current.ganZhi, '乙酉');
  assert.equal(summary.headline, '比较顺的一步运');
  assert.match(summary.text, /^地支酉金（七杀）是喜用：压力能变成动力，难办的事这时办得下来。天干乙木（比肩）也是喜用/);
  assert.equal(summary.how, '这十年大体省力，要办的大事排在这十年里');
  assert.equal(summary.hint, '压力能变成动力，难办的事这时办得下来');
  assert.equal(describeYunSummary({ ...current, isXiaoYun: true }, { chart: sample.chart, strength: sample.basis }), null, '小运不论');
  // 1985-11-03 丑时：丙火偏强，喜土金火、忌木水。辛亥运地支亥水泄天干辛金之喜……
  const strong = chartOf(1985, 11, 3, 2, 'female');
  const covered = describeYunSummary({ gan: '己', zhi: '卯', ganZhi: '己卯', ganShiShen: '伤官', hiddenShiShens: ['正印'] }, { chart: strong.chart, strength: strong.basis });
  assert.equal(covered.tone, 'bad');
  assert.ok(covered.text.includes('天干己土（伤官）是喜用，地支反过来克天干，天干的好处落不了地，整步按紧算。'), covered.text);
});

test('身旺身弱、从格用不同的说法和出处；没有喜忌可依时不写', () => {
  const weak = chartOf(1990, 5, 20, 6);
  const strong = chartOf(1985, 11, 3, 2, 'female');
  const special = chartOf(1975, 2, 26, 6);
  assert.deepEqual([weak, strong, special].map(({ basis }) => sideOf(basis)), ['weak', 'strong', 'special']);
  const zhengCai = (basis, chart, gan) => describeYearSummary({ gan, zhi: '辰', ganZhi: `${gan}辰`, ganShiShen: '正财', hiddenShiShens: [] }, { chart, strength: basis }).sentences[0];
  assert.match(zhengCai(weak.basis, weak.chart, '戊'), /是忌神：财多力不够，摊子别铺大/);
  assert.match(zhengCai(strong.basis, strong.chart, '辛'), /是喜用：该得的财得得到，也管得住/);
  // 从格：身旺身弱的话都用不上，说一般的。
  assert.match(zhengCai(special.basis, special.chart, '丙'), /是喜用：来的正是命里要的，顺着做就好/);
  assert.equal(describeYearSummary(null, {}), null);
  assert.equal(describeYearSummary({ gan: '甲', zhi: '子' }, { chart: weak.chart }), null);
});

test('四库的运支按方论五行的，十神跟着那一行走：不写成「未火（正印）」', () => {
  const GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const CONTROLS = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const groupOf = (day, element) => (element === day ? '比肩劫财' : GENERATES[day] === element ? '食神伤官' : CONTROLS[day] === element ? '正财偏财' : CONTROLS[element] === day ? '正官七杀' : '正印偏印');
  let checked = 0;
  let byFang = 0;
  for (let year = 1950; year < 2000; year += 3) {
    for (const [month, day, hour] of [[3, 9, 3], [9, 21, 8]]) {
      const { chart, basis } = chartOf(year, month, day, hour, year % 2 ? 'male' : 'female');
      for (const daYun of chart.yun.dayun.slice(0, 8)) {
        const summary = describeYunSummary(daYun, { chart, strength: basis });
        for (const [, zhi, element, god] of summary.text.matchAll(/(?:天干|地支)(.)([木火土金水])（(..)）/g)) {
          assert.ok(groupOf(chart.dayMaster.wuxing, element).includes(god), `${chart.dayMaster.gan}日 ${daYun.ganZhi}：${summary.text}`);
          checked += 1;
          if ((zhi === '未' && element === '火') || (zhi === '丑' && element === '水') || (zhi === '辰' && element === '木')) byFang += 1;
        }
      }
    }
  }
  assert.ok(checked > 300 && byFang > 10, `${checked} ${byFang}`);
});

test('小孩的盘不说夫妻、子女', () => {
  const child = chartOf(2016, 8, 15, 4);
  const texts = child.chart.yun.dayun.flatMap((daYun) => daYun.liuNian.map((item) => ({ age: item.age, text: describeYearSummary(item, { chart: child.chart, daYun, strength: child.basis })?.text ?? '' })));
  const young = texts.filter(({ age }) => age < 18);
  assert.ok(young.length > 5);
  assert.ok(young.every(({ text }) => !/夫妻|子女/.test(text)));
  assert.ok(texts.some(({ age, text }) => age >= 18 && /夫妻|子女/.test(text)));
});

test('没有出处的话都不再说：意外、官非、疾病、寿数、婚变、太岁吓人的话', () => {
  let checked = 0;
  for (let year = 1950; year < 2015; year += 5) {
    for (const [month, day, hour] of [[2, 11, 1], [5, 23, 4], [8, 6, 7], [11, 17, 10]]) {
      const { chart, basis } = chartOf(year, month, day, hour, year % 2 ? 'male' : 'female');
      for (const daYun of chart.yun.dayun.slice(0, 8)) {
        const texts = [describeYunSummary(daYun, { chart, strength: basis }), ...daYun.liuNian.map((item) => describeYearSummary(item, { chart, daYun, strength: basis }))];
        for (const { text, headline, how, hint, sources } of texts) {
          assert.doesNotMatch(`${headline}${how}${hint}${text}`, /意外|官非|官司|疾|病|健康|寿|死|凶|灾|祸|离婚|婚变|克妻|克夫|破产|有变动|undefined|null|NaN/);
          assert.ok(how && !/[。；，]$/.test(how) && !/[。；，]$/.test(hint), `${how}｜${hint}`);
          assert.ok(sources.length > 0);
          checked += 1;
        }
      }
    }
  }
  assert.ok(checked > 4000, String(checked));
});
