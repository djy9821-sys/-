/**
 * 「先对一对过去」：挑几段过去的日子，请人先说那时是顺是紧，再翻开盘上怎么说，数对上几条。
 *
 * 旺弱两可、时辰记错、时辰不详的盘，光看盘定不下来，过去的事能定。拿《滴天髓阐微》任铁樵逐运断过的命试过
 * （scripts/bazi-past-check.mjs：轮流留一步运作考题，其余几步当作已经知道的过去，别的看法多对上两条以上、自己也过半才换），
 * 留下那一步说对的（只算判了顺或紧的）：时辰对的 81% → 82%；时辰错了一个的 59% → 77%；时辰不详的 64% → 76%。
 * 数字由 test/bazi-past-check.test.js 卡住。
 *
 * 只比「顺」「紧」两种答案，「说不清」不算。换不换看法由人点，程序只提议：条数少，碰巧对上的成分不小。
 *
 * 对下来的结果就是这张盘的把握（pastTrustOf）。按扶抑取用、原书断了两步以上岁运的 169 个命里，程序把 21 个从根上看反了
 * （反的比对的多，八张里一张），这些盘后面的话十句只对一句多；光看盘认不出是哪一张（七个旺衰档里六个都有），只有往事认得出
 * （scripts/bazi-diagnose.mjs）。同一批命例照页面的规矩试
 * （只问程序说得清的往事，两条以上）：往事对上过半的，留下那一步说对 88%（按特殊格局的 97%，按扶抑的 79%）；正好一半的 67%；
 * 不到一半的 36%；不到一半、别的看法也不合的 30%；没过半而别的看法合得多的（时辰对的、错了一个的、不详的一起数），
 * 不换 36%，换过去 80%（PAST_TRUST）。
 * 所以页面上没对过的写明没对过，对不上的写明靠不住，换了也对不上的写明程序看不准，不硬批。
 * 说的几条全是一头的（全顺或全紧），随口一答也能对上过半，看不出盘准不准：按扶抑的盘里，这样的只说对 68%，有顺有紧的 84%。
 * 所以挑题的时候两头都问（pickKeys），答的全是一头的，把握照 68% 说（oneSided）。
 * 留一步作考题的试法对「对上过半」这一档偏严（一张盘里错的那一步留出来时，其余几步正好全对），实际只会更好，不会更差。
 */
import { BAZI_HOUR_OPTIONS, buildBaziChart } from './baziChart.js';
import { judgeBaziPattern } from './baziPattern.js';
import { describeReading, favorBasisFor } from './baziReading.js';
import { analyzeStrength, favorBasisOf } from './baziStrength.js';
import { getDaYunMarks, getLiuNianMarks } from './baziYearMarks.js';
import { describeYearSummary, describeYunSummary, YEAR_TONE_LABEL } from './baziYearText.js';
import { parsePastKey, PAST_ANSWERS, PAST_MIN, pastRecordOf, pastStandingOf, readingOf, stepKey, yearKey } from './pastRecord.js';
import { TONE_AREAS } from './toneMeaning.js';
import { shiftWallTime } from './trueSolarTime.js';

/** 至少说清几条才下结论（PAST_MIN，定在 pastRecord.js）；别的看法多对上几条才提议换。 */
export { PAST_MIN };
export const PAST_LEAD = 2;
/** 上面文件头里试出来的数，写给人看（百分之几）。 */
export const PAST_EVIDENCE = Object.freeze({
  cases: 42,
  known: Object.freeze({ before: 81, after: 82 }),
  wrongHour: Object.freeze({ before: 59, after: 77 }),
  unknownHour: Object.freeze({ before: 64, after: 76 }),
});

/**
 * 往事对得怎样，后面的话说对几成（百分之几；scripts/bazi-past-check.mjs 的「把握」一段，口径见 evaluatePastTrust）：
 * matched 往事对上过半（special 按特殊格局的盘、fuyi 按扶抑的盘）；oneSided 按扶抑的盘里对上过半、但往事全是一头的；
 * tie 正好一半；below 不到一半；
 * switched 没过半而别的看法合得多的，不换（before）与换过去（after），连时辰错了一个、时辰不详的一起数；
 * stuck 不到一半、别的看法也不合。
 */
export const PAST_TRUST = Object.freeze({
  cases: 118,
  tests: 352,
  matched: Object.freeze({ all: 88, special: 97, fuyi: 79 }),
  oneSided: 68,
  tie: 67,
  below: 36,
  switched: Object.freeze({ tests: 156, before: 36, after: 80 }),
  stuck: 30,
});

/** 往回问几年；虚岁几岁以前的不问；大运从虚岁几岁起走的才问（再早还是孩子）。 */
const YEARS_BACK = 12;
const YEAR_FROM_AGE = 17;
const STEP_FROM_AGE = 15;
const MAX_ITEMS = 5;
const MAX_STEPS = 2;
/** 对过以后又过完的年份，一回最多添几条。 */
const MAX_PASSED = 3;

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

/** 一条往事，按一种看法盘上说是顺（good）、紧（bad）还是说不死（mixed、neutral）；编号不在这张盘上的返回 null。 */
export const pastToneOf = (chart, basis, key) => {
  const spot = spotOf(chart, key);
  return spot ? toneOfSpot(chart, spot, basis) : null;
};

const yearsOf = (chart) => [...(chart.yun.xiaoYun?.years ?? []), ...chart.yun.dayun.flatMap((item) => item.liuNian)];

/**
 * 挑来问的几条：走完的大运最多两步，其余是近十二年里的年份，一共五条。
 * 只挑盘上说得清是顺是紧的。两种看法说法相反的最能分出对错，先挑；其次是另一种看法说不清的；两种看法一样的垫后。
 * 同一档里顺的、紧的轮着来，免得问来问去都是一头。挑完了还是一头的，换进一条另一头的（近十二年里有就换年份，没有再看大运）：
 * 题全是一头，随口全答一样也能全对上。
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
  const years = ready(yearsOf(chart)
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
      picked.push(item);
      count[item.tone] += 1;
    }
  };
  take(steps, MAX_STEPS);
  const stepCount = picked.length;
  take(years, MAX_ITEMS);
  const missing = count.bad === 0 ? 'bad' : count.good === 0 ? 'good' : null;
  const spareOf = (pool) => pool.filter((item) => item.tone === missing).sort((a, b) => b.rank - a.rank)[0];
  const [spareYear, spareStep] = missing ? [spareOf(years), spareOf(steps)] : [];
  // 池子里还剩着的，说明那一类已经挑满了：换掉那一类里最后挑的一条，条数不变。
  if (spareYear) picked[picked.length - 1] = spareYear;
  else if (spareStep) picked[stepCount - 1] = spareStep;
  return picked.map((item) => item.key);
};

/**
 * 头一次对的时候还没过完、现在过完了的年份（upTo 以后、今年以前，近的先取）：那时盘上说的是往后，现在本人能说了。
 * 事先说好、事后来对，比翻旧账更算数，所以不占五条的数，每过完一年添一条。盘上说不清顺紧的不问。
 */
const passedKeys = (chart, main, upTo) => {
  const now = chart?.yun?.currentLiuNian?.year;
  if (!now || !main || !upTo) return [];
  return yearsOf(chart).filter((item) => item.year > upTo && item.year < now && item.age >= YEAR_FROM_AGE)
    .map((item) => yearKey(item.year)).filter((key) => isClear(pastToneOf(chart, main, key))).reverse().slice(0, MAX_PASSED);
};

/** 这一条是不是头一次对过以后才过完的那一年。 */
export const isPassedKey = (key, upTo) => {
  const at = parsePastKey(key);
  return Boolean(upTo) && at?.kind === 'year' && at.year > upTo;
};

const startOf = (spot) => (spot.kind === 'step' ? spot.startYear : 10000 + spot.year);
/** 一条往事在页面上怎么写：title 是哪几年，note 是干支与虚岁；ages 只写虚岁，抄给本人时用。 */
const itemOf = (spot) => {
  const { key, kind } = spot;
  if (kind === 'step') {
    const ages = `虚岁 ${spot.daYun.startAge}–${spot.daYun.endAge}`;
    return { key, kind, title: `${spot.startYear}—${spot.endYear} 年`, note: `${spot.daYun.ganZhi}运那十年，${ages}`, ages };
  }
  const ages = `虚岁 ${spot.liuNian.age}`;
  return { key, kind, title: `${spot.year} 年`, note: `${spot.liuNian.ganZhi}年，${ages}`, ages };
};

/**
 * 页面上要问的几条，大运在前、年份在后，由早到晚。说过的都留着，不因为过了年、换了看法就不见了。
 * @param {object} chart buildBaziChart 的结果
 * @param {{ main: object, alt: object }} readings 两种看法的喜忌（favorBasisFor 的结果）
 * @param {Record<string, string>} [answers] 已经说过的：编号 → good、bad、unsure
 * @param {number|null} [upTo] 头一次对的时候过完的最后一年（pastRecordOf 的 upTo）；以后过完的年份另添，带 passed: true
 */
export const buildPastItems = (chart, { main, alt }, answers = {}, upTo = null) => {
  const said = Object.keys(answers).filter((key) => spotOf(chart, key));
  const passed = said.length ? passedKeys(chart, main, upTo).filter((key) => !said.includes(key)) : [];
  const fresh = pickKeys(chart, main, alt).filter((key) => !said.includes(key) && !passed.includes(key));
  const early = said.filter((key) => !isPassedKey(key, upTo));
  const spots = [...said, ...passed, ...fresh.slice(0, Math.max(0, MAX_ITEMS - early.length))].map((key) => spotOf(chart, key));
  // 一共问不出三条的（年纪太小、近年都是有顺有紧），对了也看不出什么，不问。
  if (spots.length < PAST_MIN) return [];
  return spots.sort((a, b) => startOf(a) - startOf(b)).map((spot) => (isPassedKey(spot.key, upTo) ? { ...itemOf(spot), passed: true } : itemOf(spot)));
};

/**
 * 抄给本人去答的几句（替别人看盘时用）：先说清顺、紧怎么算（toneMeaning.js 的三样），再问哪几年、虚岁多少。
 * 不写干支，更不写盘上怎么说，免得先入为主。
 * @param {Array<{ no: number, title: string, ages: string }>} items 还没说过的几条；no 是页面上的第几条，回信照着点
 */
export const pastQuestionText = (items) => [
  '请你回想一下下面这几段日子，是「顺」还是「紧」。看三样：',
  ...TONE_AREAS.map(({ label, good, bad }) => `${label}：${good}是顺；${bad}是紧`),
  '哪边多就算哪边；有一件特别重的，按那一件算；分不出，说「说不清」。照实说就好。',
  ...items.map(({ no, title, ages }) => `${no}. ${title}（${ages}）`),
  `回我「${items.slice(0, PAST_ANSWERS.length).map(({ no }, index) => `${no}${PAST_ANSWERS[index].label}`).join('，')}」这样就行。`,
].join('\n');

/**
 * 翻开一条：盘上说那时是顺是紧，凭哪个字。只说喜忌，不带十神主什么——「容易得罪人」一类的话谁都像，摆在这里会让人把没对上的也当成对上了。
 * 头一句说得明白就只用头一句；头一句和定论相反的（盖头、截脚），连下一句一起说。
 */
export const describePastItem = (chart, basis, key) => {
  const spot = spotOf(chart, key);
  if (!spot) return null;
  const summary = spot.kind === 'step'
    ? describeYunSummary(spot.daYun, { chart, strength: basis })
    : describeYearSummary(spot.liuNian, { chart, daYun: spot.daYun, strength: basis });
  const tone = summary?.tone ?? toneOfSpot(chart, spot, basis);
  const [first = '', second = ''] = summary?.briefs ?? [];
  const enough = (tone === 'good' && first.includes('喜用')) || (tone === 'bad' && first.includes('忌神'));
  return { tone, label: YEAR_TONE_LABEL[tone], text: enough ? first : first + second };
};

/** 按一种看法数对上几条：total 说清了的条数，hits 对上的。盘上说有顺有紧、平平的，说清了也不算对上。 */
export const tallyPast = (chart, basis, answers = {}) => Object.entries(answers).reduce((sum, [key, answer]) => {
  const spot = isClear(answer) ? spotOf(chart, key) : null;
  if (!spot) return sum;
  return { total: sum.total + 1, hits: sum.hits + (toneOfSpot(chart, spot, basis) === answer ? 1 : 0) };
}, { total: 0, hits: 0 });

/** 说清的几条全是一头（全顺或全紧）的，返回是哪一头；有顺有紧、或者不到三条的，返回 null。 */
export const oneSidedOf = (answers = {}) => {
  const said = Object.values(answers).filter(isClear);
  return said.length >= PAST_MIN && said.every((answer) => answer === said[0]) ? said[0] : null;
};

/** 要存进档案的一份：答案、看法照给的，另数好对上几条；头一回对的，记下那时过完的最后一年（见 pastRecord.js）。 */
export const pastRecordWith = (chart, readings, value) => {
  const { answers, first, reading, counted, trial, upTo } = pastRecordOf(value);
  const main = tallyPast(chart, readings.main, answers);
  const now = chart?.yun?.currentLiuNian?.year;
  const since = upTo ?? (now && Object.keys(answers).length ? now - 1 : null);
  return {
    answers, reading, counted, total: main.total, hits: tallyPast(chart, readings[reading], answers).hits, mainHits: main.hits,
    ...(Object.keys(first).length ? { first } : {}),
    ...(trial ? { trial } : {}),
    ...(since ? { upTo: since } : {}),
  };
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

const COUNT_WORDS = '零一二三四五六七八九十';
/** 百分之几说成「十句里约对八句」：九成三以上说「对九句以上」，正在两个整数当中的（七成六）说「七八句」。 */
export const describeRate = (rate) => {
  if (rate >= 93) return '十句里对九句以上';
  const tenths = rate / 10;
  const low = Math.floor(tenths);
  const between = tenths - low >= 0.35 && tenths - low <= 0.65;
  return `十句里约对${between ? COUNT_WORDS[low] + COUNT_WORDS[low + 1] : COUNT_WORDS[Math.round(tenths)]}句`;
};
/** 不到七成的那几种，说成「十句里只对四句左右」。 */
const describeLowRate = (rate) => `十句里只对${COUNT_WORDS[Math.round(rate / 10)]}句左右`;

/** 几成都是拿古书的命例考的，对真人准几成还没有数。小牌子、长图、细盘上只摆半句，也带上这几个字，免得看成对真人的准头。 */
const IN_BOOKS = '古书命例里';

/**
 * 这张盘现在的看法有几成把握：看往事对得怎样。问不出三条往事的盘（年纪太小、近年都是有顺有紧）没有这一道，返回 null。
 * - unchecked 还没对过（说清的不到三条）：只有这一类盘笼统的数（base）；
 * - matched 对上过半；fitted 是换过看法、换过时辰以后对上的，照着往事挑的，把握另算；
 * - tie 正好一半；mismatched 不到一半，但别的看法合得多（canSwitch），先换；unreadable 不到一半、别的看法也没有多对上两条的，程序看不准。
 * blocked：mismatched、unreadable 两种，页面上往后的话要收起来，标明先不要信。
 * fact 是照实说的一两句（对上几条、古书命例里这样的盘说对几成）；text 是 fact 再加一句在页面上该往哪儿点
 * （「往下有合得更多的看法」），白话页最上面和「先对一对过去」数完以后用 text，长图、页脚这些没有「往下」的地方用 fact；
 * label 是小牌子上的几个字，claim 是跟在后面的半句，short 是两样连起来的一行；hint 只在还没对够时有：再说清几条。
 * @param {{ total: number, hits: number }} tally tallyPast 按现在的看法数出来的
 * @param {{ asked?: boolean, fitted?: boolean, trial?: boolean, canSwitch?: boolean, special?: boolean, hours?: boolean, base?: number|null }} [options]
 *   asked：这张盘问得出往事；fitted：现在的看法（或时辰）是对过往事后换的；trial：换的是时辰；canSwitch：suggestPast 有提议；
 *   special：现在按特殊格局论；oneSided：说清的几条全是一头（oneSidedOf 的结果 good、bad）；hours：前后两个时辰也试过（时辰不详的没有）；base：这一类盘没对过去时的把握（百分之几）
 * @returns {{ status: string, tone: 'good'|'mixed'|'bad'|'neutral', blocked: boolean, label: string, claim: string, short: string, rate: number|null, fact: string, text: string, hint: string, total: number, hits: number }|null}
 */
export const pastTrustOf = ({ total = 0, hits = 0 } = {}, { asked = true, fitted = false, trial = false, canSwitch = false, special = false, oneSided = null, hours = true, base = null } = {}) => {
  if (!asked) return null;
  const make = (status, tone, label, claim, rate, fact, { direction = '', hint = '' } = {}) => ({
    status, tone, blocked: status === 'mismatched' || status === 'unreadable', label, claim, short: `${label}，${claim}`, rate, fact, text: `${fact}${direction}`, hint, total, hits,
  });
  const standing = pastStandingOf({ total, hits });
  const matchedRate = special ? PAST_TRUST.matched.special : PAST_TRUST.matched.fuyi;
  if (standing === 'few') {
    return make('unchecked', 'neutral', '还没对过去', base ? `${IN_BOOKS}，这一类盘${describeRate(base)}` : '对过才知道准不准', base,
      base
        ? `古书的命例里，这一类盘程序的话${describeRate(base)}。`
        : `古书的命例里，往事对得上的${describeRate(matchedRate)}，对不上的${describeLowRate(PAST_TRUST.below).replace('十句里', '')}。`,
      { direction: '对真人准几成还没有数，先对一对过去，才知道这一张准不准。', hint: total ? `再说清 ${PAST_MIN - total} 条，就看得出这张盘准不准。` : '' });
  }
  const count = `说清的 ${total} 条往事对上 ${hits} 条`;
  if (standing === 'matched') {
    if (fitted) {
      const how = trial ? '时辰' : '看法';
      return make('fitted', 'good', `换过${how}，对上 ${hits}/${total}`, `${IN_BOOKS}，这样换过的${describeRate(PAST_TRUST.switched.after)}`, PAST_TRUST.switched.after,
        `照往事换过${how}以后，${count}。古书的命例里，这样换过的，后面的话${describeRate(PAST_TRUST.switched.after)}；不换，${describeLowRate(PAST_TRUST.switched.before)}。这是照着往事挑的，往后遇到事再接着对。`);
    }
    if (oneSided && !special) {
      return make('matched', 'good', `往事对上 ${hits}/${total}`, `${IN_BOOKS}，全是一头的${describeRate(PAST_TRUST.oneSided)}`, PAST_TRUST.oneSided,
        `${count}。不过说的几条全是「${YEAR_TONE_LABEL[oneSided]}」，随口一答也对得上，把握要打个折：古书的命例里，这样的盘，后面的话${describeRate(PAST_TRUST.oneSided)}。`,
        { direction: `再想想有没有「${YEAR_TONE_LABEL[oneSided === 'good' ? 'bad' : 'good']}」的那一段，有就改过来。` });
    }
    return make('matched', 'good', `往事对上 ${hits}/${total}`, `${IN_BOOKS}，这样的盘${describeRate(matchedRate)}`, matchedRate,
      `${count}。古书的命例里，往事对得上的这一类盘，后面的话${describeRate(matchedRate)}。`);
  }
  if (standing === 'tie') {
    return make('tie', 'mixed', '往事一半对一半', `对上 ${hits}/${total}，后面的话只当参考`, PAST_TRUST.tie,
      `${count}，一半对一半。古书的命例里，这样的盘后面的话${describeRate(PAST_TRUST.tie)}，先当参考。`,
      { direction: canSwitch ? '往下有合得更多的看法，可以换过去看。' : '' });
  }
  const only = `说清的 ${total} 条往事只对上 ${hits} 条`;
  if (canSwitch) {
    return make('mismatched', 'bad', '往事对不上', `只对上 ${hits}/${total}，现在的看法靠不住`, PAST_TRUST.below,
      `${only}。照现在的看法，后面的话靠不住：古书的命例里，这样的${describeLowRate(PAST_TRUST.below)}。`,
      { direction: '往下有合得更多的看法，先换过去再看。' });
  }
  return make('unreadable', 'bad', '程序看不准这张盘', `往事只对上 ${hits}/${total}，换看法也好不了多少`, PAST_TRUST.stuck,
    `${only}，换一种看法${hours ? '、换前后的时辰' : ''}也好不了多少。这张盘程序看不准：古书的命例里，这样的${describeLowRate(PAST_TRUST.stuck)}。`,
    { direction: '下面说顺、说紧的话不要当真。' });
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

/** 导出给 AI 的末一行里，对上几条算哪一种、程序的喜忌信得过几成。 */
const PAST_LINE = {
  few: '条数少，不足为凭；程序的旺衰、喜忌若与往事不合，请以往事为准，先复核旺衰与出生时辰。',
  matched: `对上过半：古书命例里，这样的盘程序断运约 ${PAST_TRUST.matched.all}% 与原书相同，程序标的喜忌可以参考。`,
  tie: `一半对一半：古书命例里，这样的盘程序断运只有约 ${PAST_TRUST.tie}% 与原书相同，程序标的喜忌只作参考，请以往事为准复核旺衰。`,
  below: `对上的不到一半：古书命例里，这样的盘程序断运只有约 ${PAST_TRUST.below}% 与原书相同。下文程序标的喜忌、顺紧请勿采信，以往事为准，先复核旺衰、取用与出生时辰。`,
};

/**
 * 导出给 AI 的几行：说清了的每一条，本人怎么说、盘上怎么说；末一行写对上几条、这样的盘程序的话信得过几成、运限喜忌现在按哪一种看法。
 * 对上不到一半的，写明程序标的喜忌不要采信。没有说清的返回空数组。
 */
export const describePastLines = (chart, readings, value) => {
  const { answers, reading } = pastRecordOf(value);
  const basis = readings[reading];
  const spots = Object.keys(answers).filter((key) => isClear(answers[key])).map((key) => spotOf(chart, key)).filter(Boolean);
  if (!spots.length) return [];
  const { total, hits } = tallyPast(chart, basis, answers);
  const standing = pastStandingOf({ total, hits });
  const oneSided = standing === 'matched' && basis.source !== 'special' ? oneSidedOf(answers) : null;
  return [
    ...spots.sort((a, b) => startOf(a) - startOf(b)).map((spot) => {
      const { title, note } = itemOf(spot);
      const verdict = describePastItem(chart, basis, spot.key);
      return `- ${title}（${note}）：本人说${YEAR_TONE_LABEL[answers[spot.key]]}，程序说${verdict.label}${verdict.tone === answers[spot.key] ? '，对得上' : '，对不上'}`;
    }),
    `- 说清 ${total} 条，对上 ${hits} 条。${PAST_LINE[standing]}${oneSided ? `不过本人说的全是「${YEAR_TONE_LABEL[oneSided]}」，随口一答也对得上，把握要打折（古书命例里约 ${PAST_TRUST.oneSided}%）。` : ''}${reading === 'alt'
      ? `运限喜忌已照对过往事后换的看法：${describeReading(basis, chart.dayMaster.wuxing)}。`
      : ''}`,
  ];
};
