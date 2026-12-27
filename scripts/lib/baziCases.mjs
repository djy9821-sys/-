/**
 * 八字命例回归用的小工具（只在 Node 里用）：按四柱找日子排盘，拿程序的旺衰、格局、喜用对照命例的 expected。
 *
 * 古籍命例大多只有四柱（birth.calendar 为 unknown）。旺衰、喜用只看四柱，找到哪一天排出来都一样，
 * 所以在 1600–2100 年里找一个四柱相同的日子即可；有公历或农历生日的照生日排。
 */
import { Solar } from 'lunar-javascript';

import { buildBaziChart } from '../../src/utils/baziChart.js';
import { analyzeStrength } from '../../src/utils/baziStrength.js';
import { judgeBaziPattern } from '../../src/utils/baziPattern.js';
import { analyzeLiuqin, liuqinOfYun } from '../../src/utils/baziLiuqin.js';
import { fitsBetter, neighborHoursOf, PAST_LEAD, PAST_MIN } from '../../src/utils/baziPastCheck.js';
import { favorBasisFor } from '../../src/utils/baziReading.js';
import { fangOfYunZhi, juOfZhi, tanHeOf } from '../../src/utils/baziYearMarks.js';
import { patternNamesOf } from '../../src/data/classics/patternNames.js';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const WUXING_OF_GAN = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const WUXING_OF_ZHI = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const invert = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key]));
const GENERATED_BY = invert(GENERATES);
const CONTROLLED_BY = invert(CONTROLS);

/** 六十甲子的序号（甲子 0 … 癸亥 59）；不是合法干支时为 -1。 */
const sexagenaryIndex = (ganZhi) => {
  const gan = GAN.indexOf(ganZhi?.[0]);
  const zhi = ZHI.indexOf(ganZhi?.[1]);
  if (gan < 0 || zhi < 0 || gan % 2 !== zhi % 2) return -1;
  for (let index = 0; index < 60; index += 1) if (index % 10 === gan && index % 12 === zhi) return index;
  return -1;
};

const DAY_MS = 86_400_000;
/** 1900-01-31 是甲辰日（序号 40），由此推任一公历日的日柱序号。 */
const dayIndexOf = (date) => {
  const days = Math.round((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(1900, 0, 31)) / DAY_MS);
  return (((40 + days) % 60) + 60) % 60;
};

/**
 * 在 [from, to] 年间找一个四柱（时柱可缺）相同的公历日子。
 * @param {string[]} pillars ['庚子','庚辰','甲寅','戊辰']，三柱时不看时辰
 * @returns {{ year: number, month: number, day: number, hourIndex: number|null }|null}
 */
export const findSolarDateByPillars = (pillars, { from = 1600, to = 2100 } = {}) => {
  const [yearGz, monthGz, dayGz, hourGz] = pillars ?? [];
  const target = sexagenaryIndex(dayGz);
  if (target < 0 || sexagenaryIndex(yearGz) < 0 || sexagenaryIndex(monthGz) < 0) return null;
  if (hourGz && sexagenaryIndex(hourGz) < 0) return null;
  const hourIndex = hourGz ? ZHI.indexOf(hourGz[1]) : null;
  const hour = hourIndex === null ? 12 : [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21][hourIndex];
  const yearOffset = sexagenaryIndex(yearGz);
  let date = new Date(Date.UTC(from, 0, 1));
  date = new Date(date.getTime() + (((target - dayIndexOf(date)) % 60) + 60) % 60 * DAY_MS);
  const end = Date.UTC(to, 11, 31);
  for (; date.getTime() <= end; date = new Date(date.getTime() + 60 * DAY_MS)) {
    const year = date.getUTCFullYear();
    // 年柱按立春换年：先用公历年粗筛（一、二月可能还算上一年），再用 lunar-javascript 精确核对
    const approx = (((year - 4) % 60) + 60) % 60;
    if (approx !== yearOffset && (((approx - 1) % 60) + 60) % 60 !== yearOffset) continue;
    const eightChar = Solar.fromYmdHms(year, date.getUTCMonth() + 1, date.getUTCDate(), hour, 30, 0).getLunar().getEightChar();
    if (eightChar.getYear() !== yearGz || eightChar.getMonth() !== monthGz || eightChar.getDay() !== dayGz) continue;
    if (hourGz && eightChar.getTime() !== hourGz) continue;
    return { year, month: date.getUTCMonth() + 1, day: date.getUTCDate(), hourIndex };
  }
  return null;
};

/**
 * 喜用的固定留集：写了用神的命造里编号尾数是 0、4、7 的（除早先已逐造讨论过的 120、344），只作验收、不拿来定规则。
 * 调旺衰、取用规则时只看非留集；改完再看留集有没有一起变好，防止只是凑合了眼前这些造。
 */
export const USE_GOD_HOLDOUT_SEEN = Object.freeze(['bazi.ditian.120', 'bazi.ditian.344']);
export const isUseGodHoldout = (entry) => Boolean(entry?.expected?.useGod) && /[047]$/.test(entry.id ?? '')
  && !USE_GOD_HOLDOUT_SEEN.includes(entry.id);

/** 程序的旺衰档归成命例的三类：旺 / 弱 / 中和。 */
const strengthClassOf = (band) => (band === '偏强' || band === '极强' ? '旺' : band === '偏弱' || band === '极弱' ? '弱' : '中和');
/** 从格、专旺格在旺衰上算哪一边（命例按「从强为旺、从弱为弱」填）。 */
const STRONG_SPECIALS = /从强|专旺|曲直|炎上|稼穑|从革|润下/;

/**
 * 程序认出的特殊格局与命例写的格局是否同一类：同名算；命例写「化气格」，程序的「某某化某格」都算；
 * 从强与专旺（曲直、炎上……）任注常互称（同一造「癸卯 乙卯 甲寅 乙亥」衰旺篇说旺极、从象篇说从强），算同一类。
 */
export const samePatternFamily = (special, expected) => {
  if (!special || !expected) return false;
  if (special === expected || special.includes(expected)) return true;
  if (expected === '化气格') return /化.格/.test(special);
  // 化气格两干的次序不论：程序写「壬丁化木格」（日干在前），原书写「丁壬化木格」
  const huaKey = (name) => { const m = name.match(/([甲乙丙丁戊己庚辛壬癸])([甲乙丙丁戊己庚辛壬癸])(化[木火土金水]格)/); return m ? [m[1], m[2]].sort().join('') + m[3] : null; };
  if (huaKey(special) && huaKey(special) === huaKey(expected)) return true;
  return STRONG_SPECIALS.test(expected) && STRONG_SPECIALS.test(special);
};

/** 命例写的是从、化、专旺、两气这类特殊格局（程序只给「疑似」），还是月令取的正格、禄刃？ */
const SPECIAL_EXPECTED = /从|专旺|曲直|炎上|稼穑|从革|润下|化.格|化气格|两气成象/;
/**
 * 月令取的格（正官格、财格、杂气正财格……）与命例写的格是否同一个：按 patternNamesOf 的同义展开比（财格也算正财格、偏财格，印格也算印绶格）。
 */
export const sameRegularPattern = (program, expected) => Boolean(program && expected)
  && (patternNamesOf(program).includes(expected) || patternNamesOf(expected).includes(program));
/**
 * 成败的对照：全同算 same；结局同向算 near——原书「败中有成」是破格得救终归于成（合煞留官、合财存食都在此例），
 * 「成中有败」是成格而有损终归于败（杂气正官财印相合「不上七品」）；成与败中有成、败与成中有败之外的都算 reversed；
 * 程序答「待详辨」的不比（null）。
 */
const CHENG_BAI_GOOD = new Set(['成', '败中有成']);
export const chengBaiCheck = (program, expected) => {
  if (!program || !expected || program === '待详辨') return null;
  if (program === expected) return 'same';
  return CHENG_BAI_GOOD.has(program) === CHENG_BAI_GOOD.has(expected) ? 'near' : 'reversed';
};

/** 相神的归类：正官、七杀各自一类，财、印、食伤、比劫按类；「官杀」通官、杀。 */
const XIANG_CLASS = { 正官: '正官', 七杀: '七杀', 官杀: '官杀', 正财: '财', 偏财: '财', 财: '财', 财星: '财', 正印: '印', 偏印: '印', 印: '印', 印绶: '印', 枭: '印', 食神: '食伤', 伤官: '食伤', 食伤: '食伤', 比肩: '比劫', 劫财: '比劫', 比劫: '比劫', 羊刃: '比劫', 阳刃: '比劫' };
const xiangMatches = (program, expected) => program === expected || (expected === '官杀' && (program === '正官' || program === '七杀')) || (program === '官杀' && (expected === '正官' || expected === '七杀'));
/**
 * 格局取用的对照：命例写的用（相神）与程序成败判给出的相神比——全部对上算 same，对上一部分算 near，一个都没对上算 miss；
 * 程序没给相神（败格、待详辨）也算 miss。
 */
const GROUP_OWN = { 正官格: '正官', 七杀格: '七杀', 财格: '财', 印格: '印', 食神格: '食伤', 伤官格: '食伤', 羊刃格: '比劫', 建禄月劫: '比劫' };
export const xiangShenCheck = (program, expected, group = null, verdict = null) => {
  const want = [...new Set((expected ?? []).map((god) => XIANG_CLASS[god] ?? god))];
  // 原书「用正官」「用七杀」说的是格本身的用神（论用神「用神者，八字中所用之神」），格成了就算对上
  const got = [...new Set([...(program ?? []), ...(group && (verdict === '成' || verdict === '败中有成') ? [GROUP_OWN[group]] : [])].filter(Boolean).map((god) => XIANG_CLASS[god] ?? god))];
  if (!want.length) return null;
  const hit = want.filter((god) => got.some((item) => xiangMatches(item, god)));
  return hit.length === want.length ? 'same' : hit.length ? 'near' : 'miss';
};

/** 十神或十神类别 → 相对日主的五行。 */
export const useGodElement = (god, dayWuxing) => {
  if (Object.values(GENERATES).includes(god)) return god;
  if (/比|劫/.test(god)) return dayWuxing;
  if (/印/.test(god)) return GENERATED_BY[dayWuxing];
  if (/食|伤/.test(god)) return GENERATES[dayWuxing];
  if (/财/.test(god)) return CONTROLS[dayWuxing];
  if (/官|杀/.test(god)) return CONTROLLED_BY[dayWuxing];
  return null;
};

/**
 * 原书点名的一步大运或一个流年，按程序的喜忌归成吉、凶、平：干支各算一票，喜多为吉、忌多为凶，相抵或不分喜忌为平；
 * 原书只说「丑运」「辛运」的只看这一个字。地支与原局凑齐三会方、三合局的，按局的五行算（与结果页的大运流年喜忌同一口径，见 juOfZhi）。
 * 大运天干喜、地支忌的三种定论（与结果页 getDaYunMarks 同一口径，见 baziYearMarks.js 的 coverOf）：地支克天干是截脚
 * （任注「支不载干，则十年皆否」），按凶论；天干克地支是喜盖忌（「辛卯庚寅盖头，逢金不能生火坏印」），按吉论；
 * 天干生地支是喜泄于忌（「金不通根，木得长生」），按凶论。
 * @param {string[]} [natalZhis] 原局地支
 * @param {string} [kind] 大运或流年；盖头截脚只论大运
 */
export const yunVerdictOf = (ganZhi, favorable, unfavorable, natalZhis = [], kind = '大运', natalStems = []) => {
  const gan = WUXING_OF_GAN[ganZhi[0]] ? ganZhi[0] : null;
  // 四库运支按方论（未作火、癸丑作水、甲辰作木），只论大运（见 fangOfYunZhi）
  const elements = [...ganZhi].map((char) => WUXING_OF_GAN[char] ?? juOfZhi(char, natalZhis)?.element
    ?? (kind !== '流年' ? fangOfYunZhi(gan, char)?.element : null) ?? WUXING_OF_ZHI[char]);
  const tones = elements.map((element) => (favorable.includes(element) ? 1 : unfavorable.includes(element) ? -1 : 0));
  // 大运天干贪合助忌（与原局忌神相合、所化也是忌）的作平，与结果页同一口径（见 tanHeOf）。
  if (kind !== '流年' && gan && tanHeOf(gan, natalStems, (element) => (favorable.includes(element) ? 'good' : unfavorable.includes(element) ? 'bad' : 'neutral'))) tones[0] = 0;
  if (kind !== '流年' && ganZhi.length === 2 && tones[0] === 1 && tones[1] === -1) {
    if (CONTROLS[elements[1]] === elements[0]) return '凶';
    if (CONTROLS[elements[0]] === elements[1]) return '吉';
    if (GENERATES[elements[0]] === elements[1]) return '凶';
  }
  const sum = tones.reduce((total, tone) => total + tone, 0);
  return sum > 0 ? '吉' : sum < 0 ? '凶' : '平';
};

const LIUQIN_ITEM_OF_KIND = { 妻: 'spouse', 夫: 'spouse', 子女: 'children', 父: 'parents', 母: 'parents', 父母: 'parents', 兄弟: 'siblings' };
const TONE_VERDICT = { good: '吉', bad: '凶' };

/**
 * 原书说到的某一亲，程序「六亲宫星」（analyzeLiuqin）怎么看，归成吉、凶、平：看那一亲的总体倾向（按任注推的那一句）。
 * 任铁樵不以财为父、印为母，论父母只看年月，所以父、母、父母都看父母一项。
 * @param {object|null} liuqin analyzeLiuqin 的结果
 * @param {string} kind 妻、夫、子女、父、母、父母、兄弟
 */
export const liuqinVerdictOf = (liuqin, kind) => {
  const item = liuqin?.items?.find((candidate) => candidate.key === LIUQIN_ITEM_OF_KIND[kind]);
  return TONE_VERDICT[item?.tone] ?? '平';
};

const GAN_CHARS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_CHARS = '子丑寅卯辰巳午未申酉戌亥';
const YUN_WORDS = new RegExp(`运|一交|交[${GAN_CHARS}${ZHI_CHARS}]|流年|[${GAN_CHARS}${ZHI_CHARS}]年|至[${GAN_CHARS}${ZHI_CHARS}]|[${GAN_CHARS}${ZHI_CHARS}]{1,2}岁`);
const GAN_ZHI_PAIR = new RegExp(`[${GAN_CHARS}][${ZHI_CHARS}]`, 'g');

/**
 * 原书这句六亲是不是应在某步运、某个流年（「一交丙运，刑妻克子」）：条目写了 yun 的照写的；没写的看原文里这句所在的一句话
 * （从句号或分号起到这句为止）有没有说到运、流年，或提到原局以外的干支。运中应事要看岁运，不全是原局六亲的事，回归里另计。
 * @returns {'natal'|'yun'}
 */
export const liuqinScopeOf = (entry, item) => {
  if (item?.yun) return 'yun';
  const text = (entry?.original ?? '').replace(/\n/g, '');
  const quote = (item?.quote ?? '').replace(/[，。；、]+$/, '');
  const at = quote ? text.indexOf(quote) : -1;
  if (at < 0) return 'natal';
  const start = Math.max(text.lastIndexOf('。', at - 1), text.lastIndexOf('；', at - 1)) + 1;
  const head = text.slice(start, at + quote.length);
  const natal = new Set(entry.pillars ?? []);
  const foreign = (head.match(GAN_ZHI_PAIR) ?? []).some((ganZhi) => !natal.has(ganZhi));
  return YUN_WORDS.test(head) || foreign ? 'yun' : 'natal';
};

/** 命例换成排盘的输入：有生日的照生日，只有四柱的找一个四柱相同的日子；找不到时返回 null。 */
const chartInputOf = (entry) => {
  const birth = entry.birth ?? {};
  if (birth.calendar === 'solar' || birth.calendar === 'lunar') {
    return { calendarType: birth.calendar, year: birth.year, month: birth.month, day: birth.day, hourIndex: birth.hourIndex ?? 6, isLeapMonth: birth.isLeapMonth, gender: birth.gender ?? 'male' };
  }
  const date = findSolarDateByPillars(entry.pillars ?? []);
  return date ? { calendarType: 'solar', year: date.year, month: date.month, day: date.day, hourIndex: date.hourIndex ?? 6, gender: birth.gender ?? 'male' } : null;
};

/**
 * 排盘并对照一条命例。
 * @returns {{ id, pillars, date, chartPillars, expected, program, checks }|{ id, error }}
 */
export const evaluateBaziCase = (entry) => {
  const pillars = entry.pillars ?? [];
  const input = chartInputOf(entry);
  if (!input) return { id: entry.id, pillars, error: '1600–2100 年间找不到四柱相同的日子' };
  const chart = buildBaziChart(input);
  const chartPillars = chart.pillars.filter((pillar) => pillar.gan).map((pillar) => `${pillar.gan}${pillar.zhi}`);
  const strength = analyzeStrength(chart);
  const judge = judgeBaziPattern(chart, strength);
  const special = judge.special?.name ?? null;
  // 两气成象只定喜忌，旺衰照打分；从、化、专旺按格论旺弱。
  const programClass = special && judge.special?.kind !== 'liangqi' ? (STRONG_SPECIALS.test(special) ? '旺' : '弱') : strengthClassOf(strength.band);
  const expected = entry.expected ?? {};
  const checks = {};
  // 化气格的旺衰说的是化神，不比日主旺衰。
  if (expected.strength && expected.pattern !== '化气格') {
    checks.strength = expected.strength === programClass ? 'same'
      : (expected.strength === '中和' || programClass === '中和') ? 'near' : 'reversed';
  }
  // 格局：命例写从、化、专旺的，比程序的特殊格局；写月令取的正格、禄刃的（《子平真诠》命造），比程序的月令格，程序另认出特殊格局时算不同。
  if (expected.pattern && SPECIAL_EXPECTED.test(expected.pattern)) checks.pattern = samePatternFamily(special, expected.pattern) ? 'same' : 'miss';
  else if (expected.pattern) checks.pattern = !special && sameRegularPattern(judge.pattern?.name, expected.pattern) ? 'same' : 'miss';
  else if (special) checks.pattern = 'extra';
  // 成败：命例写了按《论用神成败救应》的成、败，比程序的成败判（月令格相同时才比，格都取错了成败无从谈起）。
  if (expected.chengBai && checks.pattern === 'same' && !special) checks.chengBai = chengBaiCheck(judge.chengBai?.verdict, expected.chengBai);
  const dayWuxing = strength.dayWuxing;
  const favorable = strength.favorable.map((item) => item.element);
  const unfavorable = strength.unfavorable.map((item) => item.element);
  // 认出特殊格局时，程序给的是「按此格论」的喜忌，喜用就拿它比；否则拿扶抑喜忌比。
  const specialFavorable = judge.special?.favorable?.map((item) => item.element) ?? null;
  const specialUnfavorable = judge.special?.unfavorable?.map((item) => item.element) ?? null;
  const useGodSource = specialFavorable?.length ? 'special' : 'fuyi';
  if (expected.useGod) {
    const godList = Array.isArray(expected.useGod) ? expected.useGod : [expected.useGod];
    // 《子平真诠》命造按格局取的「用」是相神（论相神紧要「官逢财生，则官为用，财为相」），拿程序成败判里的相神比，不拿扶抑喜忌比；
    // 任注说「格局」时多指五行取用（「金水伤官喜火……取水为用」），仍按喜忌比
    if (entry.source?.classic === 'ziping' && expected.useGodWhy?.kind === '格局' && judge.chengBai && !special) checks.useGod = xiangShenCheck(judge.chengBai.xiangShen, godList, judge.chengBai.group, judge.chengBai.verdict);
    else {
      const gods = godList.map((god) => useGodElement(god, dayWuxing)).filter(Boolean);
      const fav = useGodSource === 'special' ? specialFavorable : favorable;
      const unfav = useGodSource === 'special' ? specialUnfavorable : unfavorable;
      checks.useGod = fav[0] && gods.includes(fav[0]) ? 'same'
        : fav.slice(0, 2).some((element) => gods.includes(element)) ? 'near'
          : gods[0] && unfav.includes(gods[0]) ? 'reversed' : 'miss';
    }
  }
  // 岁运：原书说吉、凶的那几步运（年），程序按同一套喜忌（认出特殊格局就按此格论）判；原书说「平」的不比。
  const yun = (expected.yun ?? []).map((item) => {
    const natalStems = chart.pillars.filter((pillar) => pillar.key !== 'day' && pillar.gan).map((pillar) => ({ key: pillar.key, gan: pillar.gan }));
    const program = yunVerdictOf(item.ganZhi, useGodSource === 'special' ? specialFavorable : favorable, useGodSource === 'special' ? specialUnfavorable : unfavorable, chart.pillars.map((pillar) => pillar.zhi), item.kind, natalStems);
    const check = item.verdict === '平' ? null : program === item.verdict ? 'same' : program === '平' ? 'near' : 'reversed';
    return { ...item, program, check };
  });
  if (yun.some((item) => item.check)) checks.yun = yun.map((item) => item.check).filter(Boolean);
  // 六亲：原书说到某一亲吉凶的，拿结果页「六亲宫星」那一亲的倾向比；原书说「平」的不比。
  // 应在某步运、某个流年的（运中应事）另记在 liuqinYun：写明哪步运的，按结果页「此运六亲」（liuqinOfYun）比，没写的看原局倾向。
  const liuqinResult = expected.liuqin?.length ? analyzeLiuqin(chart, strength, { special: judge.special }) : null;
  const liuqin = (expected.liuqin ?? []).map((item) => {
    const scope = liuqinScopeOf(entry, item);
    const yunItem = scope === 'yun' && item.yun
      ? liuqinOfYun(chart, strength, item.yun, { special: judge.special, liuqin: liuqinResult })?.items.find((candidate) => candidate.key === LIUQIN_ITEM_OF_KIND[item.kind])
      : null;
    const program = yunItem ? (TONE_VERDICT[yunItem.tone] ?? '平') : liuqinVerdictOf(liuqinResult, item.kind);
    const check = item.verdict === '平' ? null : program === item.verdict ? 'same' : program === '平' ? 'near' : 'reversed';
    return { ...item, scope, program, check };
  });
  const liuqinChecks = (scope) => liuqin.filter((item) => item.check && item.scope === scope).map((item) => item.check);
  if (liuqinChecks('natal').length) checks.liuqin = liuqinChecks('natal');
  if (liuqinChecks('yun').length) checks.liuqinYun = liuqinChecks('yun');
  return {
    id: entry.id,
    pillars,
    date: input,
    chartPillars,
    pillarsMatch: pillars.every((gz, index) => gz === chartPillars[index]),
    expected,
    program: { band: strength.band, score: strength.score.total, ratio: Math.round(strength.ratio * 100) / 100, class: programClass, special, favorable, unfavorable, specialFavorable, specialUnfavorable, useGodSource, basis: strength.basis, deLing: strength.deLing, pattern: judge.pattern?.name ?? null, chengBai: judge.chengBai?.verdict ?? null },
    checks,
    yun,
    liuqin,
  };
};

const elementsOf = (items) => items.map((item) => item.element);
/** 一张盘按一种看法，判原书的一条岁运（同一句话管着的几步合起来算）：对 1、反 -1、平 0。 */
const readerOf = (chart, reading) => {
  const strength = analyzeStrength(chart);
  const basis = favorBasisFor(chart, strength, judgeBaziPattern(chart, strength).special, reading);
  const [favorable, unfavorable] = [elementsOf(basis.favorable), elementsOf(basis.unfavorable)];
  const zhis = chart.pillars.map((pillar) => pillar.zhi).filter(Boolean);
  const stems = chart.pillars.filter((pillar) => pillar.key !== 'day' && pillar.gan).map((pillar) => ({ key: pillar.key, gan: pillar.gan }));
  return (steps) => Math.sign(steps.reduce((sum, step) => {
    const verdict = yunVerdictOf(step.ganZhi, favorable, unfavorable, zhis, step.kind, stems);
    return sum + (verdict === '平' ? 0 : verdict === step.verdict ? 1 : -1);
  }, 0));
};

/**
 * 「先对一对过去」（src/utils/baziPastCheck.js）顶不顶用，拿命例试：一条命例里原书断过吉凶的几步运，轮流留一步作考题，
 * 其余几步当作本人说过的往事；别的看法合得多到值得提（fitsBetter：比原来的多对上 lead 条以上，自己也过半）才换，再看留下的那一步说对没有。
 * 同一句话管着的几步（「庚辛两运……」）只算一条，免得拿同一句话既当往事又当考题。
 * - known：时辰是对的，候选是另一种看法和前后两个时辰；
 * - wrongHour：故意错一个时辰，候选同上（真时辰在里面）；
 * - unknownHour：只给三柱，候选只有另一种看法。
 * @returns {Record<string, { tests: number, switched: number, before: object, after: object }>}
 */
export const evaluatePastCheck = (entries, { minPast = PAST_MIN, lead = PAST_LEAD } = {}) => {
  const slot = () => ({ tests: 0, switched: 0, before: { same: 0, near: 0, reversed: 0 }, after: { same: 0, near: 0, reversed: 0 } });
  const result = { cases: 0, known: slot(), wrongHour: slot(), unknownHour: slot() };
  const mark = (counts, value) => { counts[value > 0 ? 'same' : value < 0 ? 'reversed' : 'near'] += 1; };
  entries.forEach((entry) => {
    const groups = new Map();
    (entry.expected?.yun ?? []).filter((step) => step.verdict === '吉' || step.verdict === '凶').forEach((step) => {
      const key = `${step.quote}|${step.verdict}`;
      groups.set(key, [...(groups.get(key) ?? []), step]);
    });
    const units = [...groups.values()];
    const input = units.length > minPast && entry.pillars?.length === 4 ? chartInputOf(entry) : null;
    if (!input) return;
    result.cases += 1;
    const right = buildBaziChart(input);
    const neighbors = neighborHoursOf(right).map((hour) => buildBaziChart(hour.input));
    const three = buildBaziChart({ ...input, hourIndex: undefined, timeMode: 'unknown' });
    const rightMain = readerOf(right, 'main');
    const nearMains = neighbors.map((chart) => readerOf(chart, 'main'));
    const runs = [
      ['known', rightMain, [readerOf(right, 'alt'), ...nearMains]],
      ...neighbors.map((chart, index) => ['wrongHour', nearMains[index], [readerOf(chart, 'alt'), rightMain]]),
      ['unknownHour', readerOf(three, 'main'), [readerOf(three, 'alt')]],
    ];
    units.forEach((unit, index) => {
      const past = units.filter((_, at) => at !== index);
      runs.forEach(([key, current, others]) => {
        const hitsOf = (reader) => past.filter((steps) => reader(steps) > 0).length;
        const base = { hits: hitsOf(current), total: past.length };
        const best = others.map((reader) => ({ reader, hits: hitsOf(reader), total: past.length })).filter((item) => fitsBetter(item, base, lead))
          .sort((a, b) => b.hits - a.hits)[0];
        result[key].tests += 1;
        if (best) result[key].switched += 1;
        mark(result[key].before, current(unit));
        mark(result[key].after, (best?.reader ?? current)(unit));
      });
    });
  });
  return result;
};

/**
 * 往事对得怎样，后面的话就有几成把握（src/utils/baziPastCheck.js 的 pastTrustOf 写给人看的那几个数）。
 * 一条命例里原书断过吉凶的几步运，轮流留一步作考题，其余几步当往事；照页面的规矩，只问程序说得清的（判平的不问）。
 * 往事按程序原来的看法数：对上的过半（matched）、正好一半（tie）、不到一半（mismatched），再看留下那一步说对没有。
 * - bySource：往事对上过半的，按特殊格局的和按扶抑的分开数；
 * - oneSided：按扶抑的、往事对上过半、但那几条全是吉或全是凶的（随口答一样也能对上，看不出盘准不准）；
 * - stuck：对上的不到一半、别的看法也不合——程序看不准的盘。
 * 以上几样都按命例原来的时辰数。
 * - switched：没过半、别的看法（反过来的那种、前后两个时辰）又合得多到值得提的（fitsBetter），不换与换了各说对多少。
 *   真人往事对不上，多半是时辰记错或者不详，所以这一样把时辰拨错一个、去掉时辰的盘也一起数；单数时辰对的盘，取用规则越准它越少，
 *   第 35 轮以后只剩 8 步，说不了几成。
 * 页面上要说清三条才下结论；这里默认两条以上就算（三条以上的命例只有三十几个，数太少），三条以上的结果相近。
 * 留一步作考题对「对上过半」这一档偏严：一张盘里错的那一步留出来时，其余几步正好全对。
 * @returns {{ cases: number, tests: number, matched: object, tie: object, mismatched: object, bySource: object, switched: object, stuck: object }}
 */
export const evaluatePastTrust = (entries, { minPast = 2, lead = PAST_LEAD } = {}) => {
  const slot = () => ({ same: 0, reversed: 0, near: 0 });
  const result = {
    cases: 0, tests: 0, matched: slot(), tie: slot(), mismatched: slot(),
    bySource: { special: slot(), fuyi: slot() },
    oneSided: slot(),
    switched: { tests: 0, before: slot(), after: slot() },
    stuck: slot(),
  };
  const mark = (counts, value) => { counts[value > 0 ? 'same' : value < 0 ? 'reversed' : 'near'] += 1; };
  entries.forEach((entry) => {
    const groups = new Map();
    (entry.expected?.yun ?? []).filter((step) => step.verdict === '吉' || step.verdict === '凶').forEach((step) => {
      const key = `${step.quote}|${step.verdict}`;
      groups.set(key, [...(groups.get(key) ?? []), step]);
    });
    const units = [...groups.values()];
    const input = units.length > minPast && entry.pillars?.length === 4 ? chartInputOf(entry) : null;
    if (!input) return;
    const chart = buildBaziChart(input);
    const strength = analyzeStrength(chart);
    const source = judgeBaziPattern(chart, strength).special?.favorable?.length ? 'special' : 'fuyi';
    const neighbors = neighborHoursOf(chart).map((hour) => buildBaziChart(hour.input));
    const three = buildBaziChart({ ...input, hourIndex: undefined, timeMode: 'unknown' });
    const main = readerOf(chart, 'main');
    const nearMains = neighbors.map((neighbor) => readerOf(neighbor, 'main'));
    const runs = [
      { current: main, others: [readerOf(chart, 'alt'), ...nearMains], known: true },
      ...neighbors.map((neighbor, at) => ({ current: nearMains[at], others: [readerOf(neighbor, 'alt'), main] })),
      { current: readerOf(three, 'main'), others: [readerOf(three, 'alt')] },
    ];
    let used = false;
    units.forEach((unit, index) => runs.forEach(({ current, others, known = false }) => {
      const past = units.filter((other, at) => at !== index && current(other) !== 0);
      if (past.length < minPast) return;
      const hitsOf = (reader) => past.filter((steps) => reader(steps) > 0).length;
      const base = { hits: hitsOf(current), total: past.length };
      const status = base.hits * 2 > base.total ? 'matched' : base.hits * 2 === base.total ? 'tie' : 'mismatched';
      if (known) {
        used = true;
        result.tests += 1;
        mark(result[status], current(unit));
        if (status === 'matched') {
          mark(result.bySource[source], current(unit));
          if (source === 'fuyi' && past.every((steps) => steps[0].verdict === past[0][0].verdict)) mark(result.oneSided, current(unit));
        }
      }
      if (status === 'matched') return;
      const best = others.map((reader) => ({ reader, hits: hitsOf(reader), total: past.length })).filter((item) => fitsBetter(item, base, lead))
        .sort((x, y) => y.hits - x.hits)[0];
      if (best) {
        result.switched.tests += 1;
        mark(result.switched.before, current(unit));
        mark(result.switched.after, best.reader(unit));
      } else if (known && status === 'mismatched') mark(result.stuck, current(unit));
    }));
    if (used) result.cases += 1;
  });
  return result;
};

/**
 * 程序断岁运错在哪：按盘数，不按句数（scripts/bazi-diagnose.mjs）。
 * 每张盘把原书断过吉凶的大运、流年照 evaluateBaziCase 的口径数一遍（程序判平的不计）：
 * - clean：没有一步看反；mixed：有对有反，反的不比对的多；upsideDown：反的比对的多——旺弱或取用从根上看反了的盘；
 *   silent：程序都判平。每一类另记 single：书上只断了一步（程序判了吉凶）的盘数，只凭一步说不上「从根上」。
 * 按特殊格局论的盘（special）与按扶抑论的盘（fuyi）分开数；upsideDown 的另算换成反过来的看法（favorBasisFor 的 alt）以后说对多少，
 * fixed、still、unclear 是换了以后对的多、反的多、一样多的盘数。byBand：扶抑的盘按旺衰档、得令不得令分列，各有几张看反。
 * @returns {{ cases: number, special: object, fuyi: object, byBand: Record<string, { charts: number, upsideDown: number }> }}
 */
export const evaluateReversedCharts = (entries) => {
  const group = () => ({ charts: 0, single: 0, same: 0, reversed: 0, near: 0 });
  const kinds = () => ({ all: group(), clean: group(), mixed: group(), upsideDown: group(), silent: group() });
  const result = {
    cases: 0, special: kinds(), fuyi: kinds(), byBand: {},
    alt: { same: 0, reversed: 0, near: 0, fixed: 0, still: 0, unclear: 0 },
  };
  const add = (slot, counts) => {
    slot.charts += 1;
    if (counts.same + counts.reversed === 1) slot.single += 1;
    ['same', 'reversed', 'near'].forEach((key) => { slot[key] += counts[key]; });
  };
  entries.forEach((entry) => {
    const evaluated = evaluateBaziCase(entry);
    const checks = evaluated.checks?.yun;
    if (!checks) return;
    result.cases += 1;
    const counts = { same: 0, reversed: 0, near: 0 };
    checks.forEach((check) => { counts[check] += 1; });
    const source = evaluated.program.useGodSource;
    const kind = counts.same + counts.reversed === 0 ? 'silent' : counts.reversed === 0 ? 'clean' : counts.reversed > counts.same ? 'upsideDown' : 'mixed';
    add(result[source].all, counts);
    add(result[source][kind], counts);
    if (source !== 'fuyi') return;
    const band = `${evaluated.program.band}·${evaluated.program.deLing ? '得令' : '不得令'}`;
    const slot = (result.byBand[band] ??= { charts: 0, upsideDown: 0 });
    slot.charts += 1;
    if (kind !== 'upsideDown') return;
    slot.upsideDown += 1;
    // 看反了的盘，换成反过来的那种看法再数一遍。
    const chart = buildBaziChart(chartInputOf(entry));
    const strength = analyzeStrength(chart);
    const basis = favorBasisFor(chart, strength, judgeBaziPattern(chart, strength).special, 'alt');
    if (!basis) {
      result.alt.unclear += 1;
      return;
    }
    const [favorable, unfavorable] = [elementsOf(basis.favorable), elementsOf(basis.unfavorable)];
    const zhis = chart.pillars.map((pillar) => pillar.zhi);
    const stems = chart.pillars.filter((pillar) => pillar.key !== 'day' && pillar.gan).map((pillar) => ({ key: pillar.key, gan: pillar.gan }));
    const alt = { same: 0, reversed: 0, near: 0 };
    evaluated.yun.filter((item) => item.check).forEach((item) => {
      const verdict = yunVerdictOf(item.ganZhi, favorable, unfavorable, zhis, item.kind, stems);
      alt[verdict === item.verdict ? 'same' : verdict === '平' ? 'near' : 'reversed'] += 1;
    });
    ['same', 'reversed', 'near'].forEach((key) => { result.alt[key] += alt[key]; });
    result.alt[alt.same > alt.reversed ? 'fixed' : alt.reversed > alt.same ? 'still' : 'unclear'] += 1;
  });
  return result;
};

/** 判了吉或凶的里头说对的占几成（百分数，取整）；判平的不计。 */
export const agreementOf = ({ same, reversed }) => Math.round((100 * same) / (same + reversed));
