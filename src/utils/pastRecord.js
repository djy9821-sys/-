/**
 * 「先对一对过去」存在档案记录里的那一份（record.pastCheck）：
 * - answers：编号 → 顺（good）、紧（bad）、说不清（unsure）；编号 y2019 是某一年，s1999-2008 是某一步大运那十年；
 * - reading：选定的看法，main 是程序原来的，alt 是反过来的那一种（见 baziReading.js）；
 * - total、hits、mainHits：说清了几条、按选定的看法对上几条、按程序原来的看法对上几条，档案页直接拿来显示；
 * - counted：匿名统计已经记过一次，不重复记；
 * - first：头一回点的是什么。点过一条，盘上的说法就翻开了，看过再改口的、重新点过的，才在这里留一笔；对账本只认头一回的（pastLedger.js）；
 * - upTo：头一次对的时候，过完的最后一年。往后每过完一年，多问一条（baziPastCheck.js 的 buildPastItems）；
 * - trial：这张盘的时辰是照着往事换的。换了自然对得上，对账本不拿它算准头。
 * 后三样有才存。这里只管数据的样子，不排盘，档案页引用它不必带上排盘的代码。
 */

/** 至少说清几条才下结论。 */
export const PAST_MIN = 3;

/** 三种答案。 */
export const PAST_ANSWERS = Object.freeze([
  Object.freeze({ value: 'good', label: '顺' }),
  Object.freeze({ value: 'bad', label: '紧' }),
  Object.freeze({ value: 'unsure', label: '说不清' }),
]);

export const yearKey = (year) => `y${year}`;
export const stepKey = ({ startYear, endYear }) => `s${startYear}-${endYear}`;
/** 编号还原成某一年、某十年；不认识的返回 null。 */
export const parsePastKey = (key) => {
  const year = /^y(\d{4})$/.exec(key);
  if (year) return { kind: 'year', year: Number(year[1]) };
  const step = /^s(\d{4})-(\d{4})$/.exec(key);
  return step ? { kind: 'step', startYear: Number(step[1]), endYear: Number(step[2]) } : null;
};

/** 看法：没记过、记坏了的都按 main。 */
export const readingOf = (value) => (value === 'alt' ? 'alt' : 'main');

const isAnswer = (value) => PAST_ANSWERS.some((option) => option.value === value);
const answersOf = (value) => Object.fromEntries(Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {})
  .filter(([key, answer]) => parsePastKey(key) && isAnswer(answer)));

/** 「先对一对过去」上线那一年（丙午）以前过完的最后一年：那时存下的记录没写 upTo，都按它算。 */
const FIRST_UP_TO = 2025;

/** 存着的那一份整理一遍再用（档案可以从文件导入）：编号、答案不认识的丢掉。还没对过的 upTo 是 null，头一回存的时候再定（pastRecordWith）。 */
export const pastRecordOf = (value) => {
  const answers = answersOf(value?.answers);
  const first = answersOf(value?.first);
  const touched = Object.keys(answers).length > 0 || Object.keys(first).length > 0;
  return {
    answers,
    first,
    reading: readingOf(value?.reading),
    counted: value?.counted === true,
    trial: value?.trial === true,
    upTo: Number.isInteger(value?.upTo) ? value.upTo : touched && value.upTo === undefined ? FIRST_UP_TO : null,
  };
};

/** 点一条，或者改口。改口的，头一回点的是什么记进 first（只记头一回，再改也不动它）。 */
export const answerPastItem = (value, key, answer) => {
  const { answers, first } = pastRecordOf(value);
  const before = answers[key];
  return { answers: { ...answers, [key]: answer }, first: before && before !== answer && !first[key] ? { ...first, [key]: before } : first };
};

/** 全部重新点：答案清掉，看法换回程序原来的，头一回点过的都留着底。 */
export const resetPastAnswers = (value) => {
  const { answers, first } = pastRecordOf(value);
  return { answers: {}, first: { ...answers, ...first }, reading: 'main' };
};

/** 这一条现在的答案，是不是头一回就这么点的（那时还没看见盘上怎么说）。 */
export const isFirstAnswer = ({ answers, first = {} }, key) => !first[key] || first[key] === answers[key];

/** 一条档案记录说清了几条、对上几条；没对过的返回 null。 */
export const pastCountsOf = (record) => {
  const { total, hits, mainHits } = record?.pastCheck ?? {};
  const valid = [total, hits, mainHits].every((item) => Number.isInteger(item) && item >= 0) && total > 0 && hits <= total && mainHits <= total;
  return valid ? { total, hits, mainHits } : null;
};

/** 两份里说清几条、对上几条是不是一样。规则改过以后，拿现在排出来的和当时存下的比。 */
export const samePastCounts = (a, b) => ['total', 'hits', 'mainHits'].every((key) => a?.[key] === b?.[key]);

/**
 * 说清几条、对上几条，算哪一种：few 说清的不到三条，下不了结论；matched 对上过半；tie 正好一半；below 不到一半。
 * 各是几成把握见 baziPastCheck.js 的 PAST_TRUST。
 * @returns {'few'|'matched'|'tie'|'below'}
 */
export const pastStandingOf = ({ total = 0, hits = 0 } = {}) => (total < PAST_MIN ? 'few' : hits * 2 > total ? 'matched' : hits * 2 === total ? 'tie' : 'below');

/**
 * 档案页、首页卡片上的一句：只凭存着的条数，不排盘。没对过的返回 null。
 * @returns {{ standing: 'few'|'matched'|'tie'|'below', tone: 'neutral'|'good'|'mixed'|'bad', text: string }|null}
 */
export const describePastStanding = (record) => {
  const counts = pastCountsOf(record);
  if (!counts) return null;
  const { total, hits } = counts;
  const standing = pastStandingOf(counts);
  if (standing === 'few') return { standing, tone: 'neutral', text: `往事只说清 ${total} 条，还看不出准不准` };
  if (standing === 'matched') return { standing, tone: 'good', text: `${readingOf(record.pastCheck.reading) === 'alt' ? '换过看法，' : ''}往事对上 ${hits}/${total}` };
  if (standing === 'tie') return { standing, tone: 'mixed', text: `往事对上 ${hits}/${total}，一半对一半` };
  return { standing, tone: 'bad', text: `往事只对上 ${hits}/${total}，现在的看法靠不住` };
};
