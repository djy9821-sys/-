/**
 * 「先对一对过去」：挑几段过去的日子，请人先说那时是顺是紧，再翻开盘上怎么说，数对上几条。
 *
 * 旺弱两可、时辰记错、时辰不详的盘，光看盘定不下来，过去的事能定。拿《滴天髓阐微》任铁樵逐运断过的命试过
 * （scripts/bazi-past-check.mjs：轮流留一步运作考题，其余几步当作已经知道的过去，别的看法多对上两条以上、自己也过半才换），
 * 留下那一步说对的（只算判了顺或紧的）：时辰对的 78% → 81%；时辰错了一个的 57% → 74%；时辰不详的 64% → 76%。
 * 数字由 test/bazi-past-check.test.js 卡住。
 *
 * 只比「顺」「紧」两种答案，「说不清」不算。换不换看法由人点，程序只提议：条数少，碰巧对上的成分不小。
 */
import { BAZI_HOUR_OPTIONS, buildBaziChart } from './baziChart.js';
import { judgeBaziPattern } from './baziPattern.js';
import { describeReading, favorBasisFor } from './baziReading.js';
import { analyzeStrength, favorBasisOf } from './baziStrength.js';
import { getDaYunMarks, getLiuNianMarks } from './baziYearMarks.js';
import { describeYearSummary, describeYunSummary, YEAR_TONE_LABEL } from './baziYearText.js';
import { parsePastKey, pastRecordOf, readingOf, stepKey, yearKey } from './pastRecord.js';
import { shiftWallTime } from './trueSolarTime.js';

/** 至少说清几条才下结论；别的看法多对上几条才提议换。 */
export const PAST_MIN = 3;
export const PAST_LEAD = 2;
/** 上面文件头里试出来的数，写给人看（百分之几）。 */
export const PAST_EVIDENCE = Object.freeze({
  cases: 42,
  known: Object.freeze({ before: 78, after: 81 }),
  wrongHour: Object.freeze({ before: 57, after: 74 }),
  unknownHour: Object.freeze({ before: 64, after: 76 }),
});

/** 往回问几年；虚岁几岁以前的不问；大运从虚岁几岁起走的才问（再早还是孩子）。 */
const YEARS_BACK = 12;
const YEAR_FROM_AGE = 17;
const STEP_FROM_AGE = 15;
const MAX_ITEMS = 5;
const MAX_STEPS = 2;

const isClear = (tone) => tone === 'good' || tone === 'bad';

const overlapOf = (daYun, { startYear, endYear }) => Math.min(daYun.endYear, endYear) - Math.max(daYun.startYear, startYear) + 1;

/** 一条往事落在这张盘的哪一步运、哪一年。换了时辰的盘起运可能差一两年，大运按重合最多的那一步算。 */
const spotOf = (chart, key) => {
  const at = parsePastKey(key);
  const steps = chart?.yun?.dayun ?? [];
  if (!at) return null;
  if (at.kind === 'step') {
    const daYun = steps.reduce((best, item) => (overlapOf(item, at) > (best ? overlapOf(best, at) : 0) ? item : best), null);
    return daYun ? { ...at, key, daYun } : null;
  }
  for (const daYun of steps) {
    const liuNian = daYun.liuNian.find((item) => item.year === at.year);
    if (liuNian) return { ...at, key, daYun, liuNian };
  }
  const liuNian = chart?.yun?.xiaoYun?.years?.find((item) => item.year === at.year);
  return liuNian ? { ...at, key, daYun: null, liuNian } : null;
};

const toneOfSpot = (chart, spot, basis) => (spot.kind === 'step'
  ? getDaYunMarks(spot.daYun, { strength: basis, chart }).favor?.overall
  : getLiuNianMarks(spot.liuNian, { chart, daYun: spot.daYun, strength: basis }).favor?.overall) ?? 'neutral';

/**
 * 挑来问的几条：走完的大运最多两步，其余是近十二年里的年份，一共五条。
 * 只挑盘上说得清是顺是紧的。两种看法说法相反的最能分出对错，先挑；其次是另一种看法说不清的；两种看法一样的垫后。
 * 同一档里顺的、紧的轮着来，免得问来问去都是一头。
 */
const pickKeys = (chart, main, alt) => {
  const now = chart?.yun?.currentLiuNian?.year;
  if (!now || !main || !alt) return [];
  const withTone = (key) => {
    const spot = spotOf(chart, key);
    const tone = toneOfSpot(chart, spot, main);
    const other = toneOfSpot(chart, spot, alt);
    return { key, tone, rank: other === tone ? 0 : isClear(other) ? 2 : 1 };
  };
  const ready = (keys) => keys.map(withTone).filter((item) => isClear(item.tone));
  const steps = ready(chart.yun.dayun.filter((item) => item.endYear < now && item.startAge >= STEP_FROM_AGE).map(stepKey).reverse());
  const years = ready([...(chart.yun.xiaoYun?.years ?? []), ...chart.yun.dayun.flatMap((item) => item.liuNian)]
    .filter((item) => item.year < now && item.year >= now - YEARS_BACK && item.age >= YEAR_FROM_AGE)
    .map((item) => yearKey(item.year)).reverse());

  const picked = [];
  const count = { good: 0, bad: 0 };
  const take = (pool, limit) => {
    while (pool.length && picked.length < limit) {
      const rank = Math.max(...pool.map((item) => item.rank));
      const want = count.good <= count.bad ? 'good' : 'bad';
      const at = pool.findIndex((item) => item.rank === rank && item.tone === want);
      const [item] = pool.splice(at < 0 ? pool.findIndex((candidate) => candidate.rank === rank) : at, 1);
      picked.push(item.key);
      count[item.tone] += 1;
    }
  };
  take(steps, MAX_STEPS);
  take(years, MAX_ITEMS);
  return picked;
};

const startOf = (spot) => (spot.kind === 'step' ? spot.startYear : 10000 + spot.year);
/** 一条往事在页面上怎么写：title 是哪几年，note 是干支与虚岁。 */
const itemOf = (spot) => (spot.kind === 'step'
  ? { key: spot.key, kind: spot.kind, title: `${spot.startYear}—${spot.endYear} 年`, note: `${spot.daYun.ganZhi}运那十年，虚岁 ${spot.daYun.startAge}–${spot.daYun.endAge}` }
  : { key: spot.key, kind: spot.kind, title: `${spot.year} 年`, note: `${spot.liuNian.ganZhi}年，虚岁 ${spot.liuNian.age}` });

/**
 * 页面上要问的几条，大运在前、年份在后，由早到晚。说过的都留着，不因为过了年、换了看法就不见了。
 * @param {object} chart buildBaziChart 的结果
 * @param {{ main: object, alt: object }} readings 两种看法的喜忌（favorBasisFor 的结果）
 * @param {Record<string, string>} [answers] 已经说过的：编号 → good、bad、unsure
 */
export const buildPastItems = (chart, { main, alt }, answers = {}) => {
  const said = Object.keys(answers).filter((key) => spotOf(chart, key));
  const fresh = pickKeys(chart, main, alt).filter((key) => !said.includes(key));
  const spots = [...said, ...fresh.slice(0, Math.max(0, MAX_ITEMS - said.length))].map((key) => spotOf(chart, key));
  // 一共问不出三条的（年纪太小、近年都是有顺有紧），对了也看不出什么，不问。
  if (spots.length < PAST_MIN) return [];
  return spots.sort((a, b) => startOf(a) - startOf(b)).map(itemOf);
};

/** 翻开一条：盘上说那时是顺是紧，为什么。提要的头一句说得明白就只用头一句；头一句和定论相反的（盖头、截脚），连下一句一起说。 */
export const describePastItem = (chart, basis, key) => {
  const spot = spotOf(chart, key);
  if (!spot) return null;
  const summary = spot.kind === 'step'
    ? describeYunSummary(spot.daYun, { chart, strength: basis })
    : describeYearSummary(spot.liuNian, { chart, daYun: spot.daYun, strength: basis });
  const tone = summary?.tone ?? toneOfSpot(chart, spot, basis);
  const [first = '', second = ''] = summary?.sentences ?? [];
  const enough = (tone === 'good' && first.includes('喜用')) || (tone === 'bad' && first.includes('忌神'));
  return { tone, label: YEAR_TONE_LABEL[tone], text: enough ? first : first + second };
};

/** 按一种看法数对上几条：total 说清了的条数，hits 对上的。盘上说有顺有紧、平平的，说清了也不算对上。 */
export const tallyPast = (chart, basis, answers = {}) => Object.entries(answers).reduce((sum, [key, answer]) => {
  const spot = isClear(answer) ? spotOf(chart, key) : null;
  if (!spot) return sum;
  return { total: sum.total + 1, hits: sum.hits + (toneOfSpot(chart, spot, basis) === answer ? 1 : 0) };
}, { total: 0, hits: 0 });

/** 要存进档案的一份：答案、看法照给的，另数好对上几条（见 pastRecord.js）。 */
export const pastRecordWith = (chart, readings, value) => {
  const { answers, reading, counted } = pastRecordOf(value);
  const main = tallyPast(chart, readings.main, answers);
  return { answers, reading, counted, total: main.total, hits: tallyPast(chart, readings[reading], answers).hits, mainHits: main.hits };
};

/** 各时段当中的一刻（分钟，从当天零点起）；早子、晚子各半个时辰。 */
const middleOf = (index) => (index === 0 ? 30 : index === 12 ? 23 * 60 + 30 : index * 120);

/**
 * 前一个、后一个时辰各排一张要用的资料：input 直接给 buildBaziChart；form 写进录入表单。
 * 精确到分钟的把钟表时间挪到那个时辰当中，出生地、时区、夏令时照旧；时辰不详的没有前后。
 * 子时的前后是亥时、丑时（跨过零点的换一天），不把早子、晚子当成两个时辰。
 */
export const neighborHoursOf = (chart) => {
  const { input, timeInfo, solarInfo } = chart ?? {};
  if (!input || chart.timeUnknown || !Number.isInteger(input.hourIndex)) return [];
  const { hourIndex } = input;
  const base = { calendarType: 'solar', gender: input.gender, daySect: input.daySect, yearBoundary: input.yearBoundary };
  return [
    { step: 'before', index: hourIndex === 0 ? 11 : hourIndex - 1, day: hourIndex === 0 ? -1 : 0 },
    { step: 'after', index: hourIndex === 12 ? 1 : hourIndex + 1, day: hourIndex === 12 ? 1 : 0 },
  ].map(({ step, index, day }) => {
    const option = BAZI_HOUR_OPTIONS.find((item) => item.index === index);
    const common = { step, hourIndex: index, hourName: option.name.replace(/^[早晚]/, ''), range: option.branch === '子' ? '23:00-01:00' : option.range };
    const target = middleOf(index) + day * 1440;
    if (input.timeMode === 'exact') {
      const [year, month, date] = timeInfo.clockDate.split('-').map(Number);
      const correctedDays = Math.round((Date.UTC(solarInfo.year, solarInfo.month - 1, solarInfo.day) - Date.UTC(year, month - 1, date)) / 86_400_000);
      const clockMinutes = input.exact.clockHour * 60 + input.exact.clockMinute;
      const correctedMinutes = correctedDays * 1440 + solarInfo.hour * 60 + solarInfo.minute;
      const clock = shiftWallTime({ year, month, day: date, hour: input.exact.clockHour, minute: input.exact.clockMinute },
        target + correctedDays * 1440 - correctedMinutes);
      const clockTime = `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}`;
      return {
        ...common,
        shiftMinutes: target + correctedDays * 1440 - correctedMinutes,
        clockMinutes,
        input: { ...base, ...input.exact, timeMode: 'exact', year: clock.year, month: clock.month, day: clock.day, clockHour: clock.hour, clockMinute: clock.minute },
        form: { calendarType: 'solar', year: clock.year, month: clock.month, day: clock.day, clockTime },
      };
    }
    const moved = shiftWallTime({ year: solarInfo.year, month: solarInfo.month, day: solarInfo.day, hour: 12, minute: 0 }, day * 1440);
    const date = { year: moved.year, month: moved.month, day: moved.day };
    return { ...common, input: { ...base, ...date, timeMode: 'shichen', hourIndex: index }, form: { calendarType: 'solar', ...date, hourIndex: index } };
  });
};

/** 别的看法合得多到值得提：比现在的多对上两条以上，自己也对上过半。 */
export const fitsBetter = (other, current, lead = PAST_LEAD) => other.hits - current.hits >= lead && other.hits * 2 > other.total;

/** 最多提议几样，多了反而不知道听哪个。 */
const MAX_SUGGESTIONS = 2;

/**
 * 对下来，别的看法是不是合得多：反过来的那种看法、前一个时辰、后一个时辰。合得多的才列，对得多的在前，一样多的先说看法。
 * @returns {Array<{ kind: 'reading'|'hour', hits: number, total: number, reading?: string, basis?: object, hour?: object }>}
 */
export const suggestPast = ({ chart, strength, special = null, reading = 'main', answers = {}, now = new Date() }) => {
  const current = tallyPast(chart, favorBasisFor(chart, strength, special, reading), answers);
  if (current.total < PAST_MIN || current.total - current.hits < PAST_LEAD) return [];
  const other = readingOf(reading) === 'alt' ? 'main' : 'alt';
  const otherBasis = favorBasisFor(chart, strength, special, other);
  const options = [{ kind: 'reading', reading: other, basis: otherBasis, ...tallyPast(chart, otherBasis, answers) }];
  neighborHoursOf(chart).forEach((hour) => {
    const neighbor = buildBaziChart(hour.input, now);
    const neighborStrength = analyzeStrength(neighbor);
    const basis = favorBasisOf(neighborStrength, judgeBaziPattern(neighbor, neighborStrength).special);
    options.push({ kind: 'hour', hour, basis, ...tallyPast(neighbor, basis, answers) });
  });
  return options.filter((item) => fitsBetter(item, current)).sort((a, b) => b.hits - a.hits).slice(0, MAX_SUGGESTIONS);
};

/**
 * 数完以后的一句话。对上七成半以上算合得来；一半上下和碰巧差不多；不到一半先别信往后的话。
 * fitted：现在的看法（或时辰）是照往事挑的，对得上是应该的，不拿来当准不准的凭据。
 */
export const describePastResult = ({ total, hits }, { fitted = false } = {}) => {
  if (total < PAST_MIN) return { level: 'few', text: total ? `再说清 ${PAST_MIN - total} 条，就看得出这张盘准不准。` : '' };
  const rate = hits / total;
  const level = rate >= 0.75 ? 'good' : rate >= 0.5 ? 'half' : 'poor';
  if (fitted) return { level, text: `照现在这样看，说清的 ${total} 条对上 ${hits} 条。这是照着往事挑的，往后遇到事再接着对，才算数。` };
  const head = `你说清了 ${total} 条，盘上对上 ${hits} 条`;
  if (level === 'good') return { level, text: `${head}，${hits === total ? '条条都对' : '大体合得来'}。往后的可以照着看，留一点余地。` };
  if (level === 'half') return { level, text: `${head}，一半一半，和碰巧差不多。往后的只当参考。` };
  return { level, text: `${head}，对不上的多，先别急着信往后的话。` };
};

/** 对不上、又没有别的看法合得更多时，该先去核什么。 */
export const pastAdviceOf = (chart) => {
  if (chart?.timeUnknown) return '时辰不详，准头本来就差一些。能问到时辰，再排一次。';
  if (chart?.timeInfo?.mode === 'exact' && !chart.timeInfo.trueSolarApplied) return '出生地没有填，时辰可能差一个。补上出生地，再排一次。';
  return '最常见的是出生时间不准。问问家里长辈，或者看看出生证，再排一次。';
};

/** 提议换看法、换时辰的一句话，和按钮上的字。 */
export const describeSuggestion = (item, wuxing) => {
  const count = `${item.total} 条能对上 ${item.hits} 条`;
  if (item.kind === 'reading') {
    return { text: `${item.basis.side ? '反过来，' : ''}${describeReading(item.basis, wuxing)}（最要紧的是${item.basis.favorable[0].element}），${count}。`, action: '按这个看' };
  }
  const { step, hourName, range, form } = item.hour;
  const when = form.clockTime ? `钟表 ${form.clockTime} 前后` : range.replace('-', '—');
  return { text: `要是${step === 'before' ? '早' : '晚'}一个时辰出生（${hourName}，${when}），${count}。先把出生时间问清楚，别只凭这个改。`, action: `看${hourName}的盘` };
};

/**
 * 导出给 AI 的几行：说清了的每一条，本人怎么说、盘上怎么说；末一行写对上几条、运限喜忌现在按哪一种看法。没有说清的返回空数组。
 */
export const describePastLines = (chart, readings, value) => {
  const { answers, reading } = pastRecordOf(value);
  const basis = readings[reading];
  const spots = Object.keys(answers).filter((key) => isClear(answers[key])).map((key) => spotOf(chart, key)).filter(Boolean);
  if (!spots.length) return [];
  const { total, hits } = tallyPast(chart, basis, answers);
  return [
    ...spots.sort((a, b) => startOf(a) - startOf(b)).map((spot) => {
      const { title, note } = itemOf(spot);
      const verdict = describePastItem(chart, basis, spot.key);
      return `- ${title}（${note}）：本人说${YEAR_TONE_LABEL[answers[spot.key]]}，程序说${verdict.label}${verdict.tone === answers[spot.key] ? '，对得上' : '，对不上'}`;
    }),
    `- 说清 ${total} 条，对上 ${hits} 条。${reading === 'alt'
      ? `运限喜忌已照对过往事后换的看法：${describeReading(basis, chart.dayMaster.wuxing)}。`
      : '程序的旺衰、喜忌若与往事不合，请以往事为准，先复核旺衰与出生时辰。'}`,
  ];
};
