import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HOME_FORTUNE_PERIODS,
  buildHomeFortune,
  createHoroscopeFromRecord,
} from '../src/utils/homeFortune.js';
import { createZiweiHoroscope } from '../src/utils/ziweiBirth.js';
import { resolveZiweiExact } from '../src/utils/ziweiTime.js';

const SOLAR_RECORD = Object.freeze({
  id: 'solar-profile',
  type: 'ziwei',
  name: '测试档案',
  calendarType: 'solar',
  birthDate: '1990-01-01',
  solarDate: '1990-01-01',
  timeHour: 0,
  gender: 'male',
});

const CURRENT_TIME = new Date(2024, 1, 10, 12, 30);
const STEM_BRANCH_PATTERN = /^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/;

test('首页运势入口顺序稳定且包含展示元数据', () => {
  assert.deepEqual(
    HOME_FORTUNE_PERIODS.map(({ key, label }) => ({ key, label })),
    [
      { key: 'hourly', label: '今时运势' },
      { key: 'daily', label: '今日运势' },
      { key: 'monthly', label: '今月运势' },
      { key: 'yearly', label: '今年运势' },
    ],
  );
  assert.ok(HOME_FORTUNE_PERIODS.every(({ icon }) => typeof icon === 'string' && icon));
});

test('阳历档案可生成今时、今日、今月和今年摘要', () => {
  for (const { key, label, icon } of HOME_FORTUNE_PERIODS) {
    const result = buildHomeFortune(SOLAR_RECORD, key, CURRENT_TIME);

    assert.equal(result.period, key);
    assert.equal(result.periodLabel, label);
    assert.equal(result.periodIcon, icon);
    assert.equal(result.profileName, SOLAR_RECORD.name);
    assert.equal(result.record, SOLAR_RECORD);
    assert.match(result.dateLabel, /2024/);
    assert.match(result.stemBranch, STEM_BRANCH_PATTERN);
    assert.ok(result.palaceName);
    assert.match(result.palaceBranch, /^[子丑寅卯辰巳午未申酉戌亥]$/);
    assert.ok(result.decadalPalaceName);
    assert.ok(Number.isInteger(result.nominalAge) && result.nominalAge > 0);
    assert.deepEqual(result.mutagens.map(({ label: mutagenLabel }) => mutagenLabel), ['禄', '权', '科', '忌']);
    assert.ok(result.mutagens.every(({ star }) => typeof star === 'string' && star));
    assert.ok(Array.isArray(result.movingStars));
    assert.ok(result.movingStars.every((name) => typeof name === 'string' && name));
    // 没有出处的关键词、四个维度、宜与慎都拿掉了；每一层说的是「书上怎么说」。
    ['keywords', 'lifeDimensions', 'summary', 'action', 'caution'].forEach((field) => assert.equal(field in result, false, field));
    assert.equal(result.blocks.length, key === 'yearly' ? 2 : 1);
    assert.equal(result.tone, result.blocks[0].tone);
    assert.equal(result.toneLabel, result.blocks[0].toneLabel);
    result.blocks.forEach((block) => {
      assert.ok(block.headline.endsWith('。') && block.basis.endsWith('。'));
      assert.ok(['good', 'bad', 'mixed', 'none'].includes(block.tone) && block.toneLabel);
      assert.ok(block.palaceName && /^[子丑寅卯辰巳午未申酉戌亥]$/.test(block.palaceBranch));
      assert.equal('palace' in block, false, '整宫的星不必带出去');
      block.quotes.forEach((quote) => {
        assert.match(quote.source.id, /^ziwei\.quanshu\./);
        assert.match(quote.source.title, /^《紫微斗数全书》·/);
        assert.ok(quote.plain);
      });
    });
    // 这一层落的宫，就是第一块说的那一宫（今年第二块是斗君所在的宫，另算）。
    assert.equal(result.blocks[0].palaceName, result.palaceName);
    assert.deepEqual(result.layers.map(({ key: layer }) => layer), ['decadal', 'age', 'yearly', 'monthly', 'daily', 'hourly']);
    assert.equal(result.layers.find((layer) => layer.key === key).palaceName, result.palaceName);
    assert.equal(result.layersSource.source.id, 'ziwei.quanshu.lundaxian.004');
    assert.ok(result.rules.length >= 3 && result.rules.every((rule) => rule.quote && rule.source.id));
    assert.match(result.caveat, /还没有像八字那样拿古书里的命例验过/);
    assert.ok(result.evidence.length >= 5);
    assert.ok(result.evidence.every(({ id, kind, layer, label: evidenceLabel, value, source }) => (
      typeof id === 'string'
      && typeof kind === 'string'
      && typeof layer === 'string'
      && typeof evidenceLabel === 'string'
      && typeof value === 'string'
      && typeof source === 'string'
    )));
    assert.ok(result.evidence.some(({ layer, kind }) => layer === 'decadal' && kind === 'palace'));
    assert.ok(result.evidence.some(({ layer, kind }) => layer === key && kind === 'palace'));
    assert.ok(result.evidence.some(({ kind }) => kind === 'mutagen'));
    assert.ok(result.evidence.some(({ kind }) => kind === 'moving-stars'));
    assert.ok(result.evidence.some(({ layer, kind, value }) => layer === key && kind === 'stars' && /主星/.test(value)));
    assert.equal(typeof result.privacySafeShareText, 'string');
    assert.match(result.privacySafeShareText, new RegExp(label));
    assert.doesNotMatch(result.privacySafeShareText, /1990[-/.]0?1[-/.]0?1/);
    assert.doesNotMatch(result.privacySafeShareText, /测试档案/);
    assert.equal(typeof result.dayBoundaryNote, 'string');
  }
});

test('每日运势的话可追溯到确定性运限事实，不说满话', () => {
  const result = buildHomeFortune(SOLAR_RECORD, 'daily', CURRENT_TIME);
  const allGuidance = [
    ...result.blocks.flatMap((block) => [block.headline, block.basis, ...block.notes]),
    result.caveat,
    result.privacySafeShareText,
  ].join('\n');
  const dailyPalaceEvidence = result.evidence.find(({ id }) => id === 'daily-palace');
  const mutagenEvidence = result.evidence.find(({ id }) => id === 'daily-mutagens');

  assert.equal(dailyPalaceEvidence.source, 'fortune.daily');
  assert.match(dailyPalaceEvidence.value, new RegExp(result.palaceName));
  assert.match(dailyPalaceEvidence.value, new RegExp(result.stemBranch));
  assert.equal(mutagenEvidence.value, result.mutagens
    .map(({ label, star }) => `${label}→${star}`)
    .join(' · '));
  assert.doesNotMatch(allGuidance, /一定|必然|保证|稳赚|治愈|包治|翻倍/);
  assert.match(result.privacySafeShareText, /不替代医疗、法律或财务专业意见/);
  // 流日：书上不单断，分享的话只说走到哪一宫、宫里有什么星。
  assert.equal(result.blocks[0].fact, true);
  assert.deepEqual(result.privacySafeShareText.split('\n'), [
    `☀️ 今日运势 · ${result.stemBranch}`,
    result.blocks[0].headline.replace('你的', ''),
    result.blocks[0].basis,
    '书上没有单独断一天吉凶的话，只说要和大限、小限、流年、流月凑在一起看。',
    '古书的原话，仅供传统文化参考，不替代医疗、法律或财务专业意见。',
  ]);
});

test('分享的话：逢吉逢凶各带一句书上的原话和出处；两样都不沾的不拿没应上的话充数', () => {
  // 1990-01-01 子时、2026 年底：太岁在仆役宫逢吉，这个月斗君在官禄宫逢凶。
  const now = new Date(2026, 11, 26, 12, 30);
  assert.deepEqual(buildHomeFortune(SOLAR_RECORD, 'yearly', now).privacySafeShareText.split('\n'), [
    '📅 今年运势 · 丙午',
    '今年丙午，太岁走到午宫，是仆役宫。逢吉。',
    '书上说：「便断其年人财兴旺，婚姻喜事重重」（《紫微斗数全书》·论太岁小限星辰庙陷遇十二宫中吉凶·午宫所值吉凶星）',
    '古书的原话，仅供传统文化参考，不替代医疗、法律或财务专业意见。',
  ]);
  assert.deepEqual(buildHomeFortune(SOLAR_RECORD, 'monthly', now).privacySafeShareText.split('\n'), [
    '🌙 今月运势 · 庚子',
    '这个月（农历冬月）斗君走到官禄宫。逢凶。',
    '书上说：「逢凶忌财官不显达，有劳禄奔波」（《紫微斗数全书》·论官禄·斗君）',
    '古书的原话，仅供传统文化参考，不替代医疗、法律或财务专业意见。',
  ]);
  // 1988-07-15 巳时、2027 年二月：斗君走到迁移宫，只有七杀，吉星凶星都没有。
  const other = { ...SOLAR_RECORD, birthDate: '1988-07-15', solarDate: '1988-07-15', timeHour: 5, gender: 'female', name: '另一位' };
  const quiet = buildHomeFortune(other, 'monthly', new Date(2027, 2, 10, 9, 0));
  assert.equal(quiet.toneLabel, '无吉无凶');
  assert.deepEqual(quiet.privacySafeShareText.split('\n'), [
    '🌙 今月运势 · 癸卯',
    '这个月（农历二月）斗君走到迁移宫。无吉无凶。',
    '这一宫主星是七杀（庙）；没有书上点名的吉星，也没有凶星。',
    '古书的原话，仅供传统文化参考，不替代医疗、法律或财务专业意见。',
  ]);
  assert.doesNotMatch(quiet.privacySafeShareText, /另一位|1988/);
});

test('农历档案能重建十二宫并生成中性运势摘要', () => {
  const lunarRecord = {
    ...SOLAR_RECORD,
    id: 'lunar-profile',
    name: '',
    calendarType: 'lunar',
    birthDate: '1989-12-5',
  };

  const horoscope = createHoroscopeFromRecord(lunarRecord);
  assert.equal(horoscope.palaces.length, 12);
  assert.equal(horoscope.rawDates.lunarDate.lunarYear, 1989);

  const result = buildHomeFortune(lunarRecord, 'daily', CURRENT_TIME);
  assert.equal(result.profileName, '未命名档案');
  assert.equal(result.period, 'daily');
  assert.match(result.stemBranch, STEM_BRANCH_PATTERN);
  assert.ok(result.blocks[0].headline && result.blocks[0].basis);
});

test('旧档案的嵌套日期可读，但缺失时辰不会默认成早子时', () => {
  const nestedDateRecord = {
    ...SOLAR_RECORD,
    birthDate: undefined,
    solarDate: undefined,
    data: { solarDate: '1990-01-01' },
  };

  assert.equal(createHoroscopeFromRecord(nestedDateRecord).palaces.length, 12);
  assert.throws(
    () => createHoroscopeFromRecord({ ...SOLAR_RECORD, timeHour: undefined }),
    /缺少出生时辰/,
  );
});

test('晚子时保留换日提示', () => {
  const result = buildHomeFortune(
    SOLAR_RECORD,
    'hourly',
    new Date(2024, 1, 10, 23, 30),
  );

  assert.match(result.dateLabel, /晚子时/);
  assert.match(result.dayBoundaryNote, /晚子时换次日/);
});

test('坏日期和无效类型抛出明确错误', () => {
  assert.throws(
    () => createHoroscopeFromRecord({ ...SOLAR_RECORD, birthDate: '2024-02-31' }),
    /公历出生日期无效/,
  );
  assert.throws(
    () => createHoroscopeFromRecord({ ...SOLAR_RECORD, type: 'money' }),
    /不支持的档案类型/,
  );
  assert.throws(
    () => buildHomeFortune(SOLAR_RECORD, 'weekly', CURRENT_TIME),
    /不支持的首页运势类型/,
  );
});

test('精确到分钟的档案：零点前后出生、换算后差一天的，首页按换算后的日期排，和命盘页是同一张盘', () => {
  // 成都 1995-05-20 00:30：真太阳时是前一天 23 点多，晚子时。
  const exact = resolveZiweiExact({ calendarType: 'solar', birthDate: '1995-05-20', clockTime: '00:30', placeProvince: '四川', placeCity: '成都', longitude: 104.07, timezone: 8, applyDst: null });
  assert.deepEqual([exact.solarDate, exact.hourIndex], ['1995-05-19', 12]);
  const record = {
    ...SOLAR_RECORD, birthDate: '1995-05-20', solarDate: exact.solarDate, timeHour: exact.hourIndex,
    data: { lateZi: 'next', timeMode: 'exact', clockTime: '00:30', placeProvince: '四川', placeCity: '成都', longitude: 104.07, timezone: 8, applyTrueSolar: true, applyDst: false },
  };
  const home = createHoroscopeFromRecord(record);
  const chart = createZiweiHoroscope({ calendarType: 'solar', birthDate: exact.solarDate, timeIndex: exact.hourIndex, gender: 'male', isLeapMonth: false, lateZiMode: 'next' });
  assert.deepEqual(home.solarDate.split('-').map(Number), chart.solarDate.split('-').map(Number));
  assert.equal(home.chineseDate, chart.chineseDate);
  assert.equal(home.earthlyBranchOfSoulPalace, chart.earthlyBranchOfSoulPalace);
  // 农历录入的也一样：按换算后的公历日期排，不当农历日期再换一次。
  const lunar = createHoroscopeFromRecord({ ...record, calendarType: 'lunar', birthDate: '1995-04-21', isLeapMonth: false });
  assert.equal(lunar.chineseDate, chart.chineseDate);
});
