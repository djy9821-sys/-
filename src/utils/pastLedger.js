/**
 * 对账本：把档案里「先对一对过去」点过的盘合起来数，看程序对真人准几成、哪一类盘不准、哪几张该去核。
 *
 * 古书的命例是书上写好的吉凶，规则又是照着它们改的；真人的往事才说得出准不准。全在这台设备上算，不上传；
 * 每张盘照现在的规则重排一遍再数，规则改过以后，当时存下的条数就旧了。
 *
 * 怎么数才不骗自己：
 * - 只认头一回点的。点过一条，盘上的说法就翻开了，看过再改口的、重新点成别的，都不算（pastRecord.js 的 first）；
 * - 只拿程序原来的看法数。照往事换过看法的，换了自然对得上，仍按没换以前的数；照往事换过时辰的，整张不算；
 * - 一张盘里的几条是连着的（旺弱看反了就一起反），所以准头的范围按盘算，不当成一条条互不相干（rangeOf）；
 *   不够十张盘、三十条，只列条数，不说准几成；
 * - 旁边写上瞎蒙能对几成（chanceOf）：本人说顺的、程序说顺的各有多少照旧，随便配也能碰对的那一份。比它高不出多少的，不叫准。
 */
import { buildBaziChart } from './baziChart.js';
import { baziFormToChartInput } from './baziInput.js';
import { judgeBaziPattern } from './baziPattern.js';
import { buildPastItems, isPassedKey, pastRecordWith, pastToneOf, suggestPast } from './baziPastCheck.js';
import { claimOf, favorBasisFor } from './baziReading.js';
import { recordToBaziForm } from './baziRecord.js';
import { analyzeStrength, YUN_CONFIDENCE } from './baziStrength.js';
import { isFirstAnswer, parsePastKey, PAST_MIN, pastRecordOf, pastStandingOf, samePastCounts } from './pastRecord.js';

/** 至少几张盘、几条往事，才说准几成；分到每一类里，少一半。 */
export const LEDGER_MIN = Object.freeze({ charts: 10, items: 30 });
export const CLAIM_MIN = Object.freeze({ charts: 5, items: 15 });

/** 说法分几类（baziReading.js 的 claimOf），照这个次序列。 */
export const CLAIM_LABELS = Object.freeze([
  ['special', '特殊格局'], ['shunju', '顺着走'], ['season', '先调冷暖'], ['strong', '身强'], ['weak', '身弱'], ['even', '不强不弱'],
].map(([key, label]) => Object.freeze({ key, label })));

const isClear = (tone) => tone === 'good' || tone === 'bad';
const sum = (items, pick) => items.reduce((total, item) => total + pick(item), 0);

/** 一条八字档案照现在的规则排出来：盘、旺衰、两种看法。打不开的返回 null。 */
const readingsOfRecord = (record, now) => {
  const form = record?.type === 'bazi' ? recordToBaziForm(record) : null;
  if (!form) return null;
  try {
    const chart = buildBaziChart(baziFormToChartInput(form), now);
    const strength = analyzeStrength(chart);
    const { special } = judgeBaziPattern(chart, strength);
    const main = favorBasisFor(chart, strength, special, 'main');
    const alt = favorBasisFor(chart, strength, special, 'alt');
    return main && alt ? { chart, strength, special, readings: { main, alt } } : null;
  } catch {
    return null;
  }
};

/**
 * 对不上、一半一半的盘，往下该怎么办：反过来的看法、前后一个时辰，哪样合得多；都不合的先去核出生时间。
 * text 写在这台设备上看；outside 是抄出去的，不带是哪个时辰。
 */
const adviceOf = ({ chart, strength, special }, past, now) => {
  const [best] = suggestPast({ chart, strength, special, reading: past.reading, answers: past.answers, now });
  const say = (kind, text, outside = text) => ({ kind, text, outside });
  if (!best) return say('check', chart.timeUnknown ? '时辰不详，问到时辰再排一次' : '换什么都合不上，先核出生时间');
  const count = `能对上 ${best.hits}/${best.total}`;
  if (best.kind === 'reading') return say('reading', `换一种看法${count}`);
  const step = `${best.hour.step === 'before' ? '早' : '晚'}一个时辰`;
  return say('hour', `${step}（${best.hour.hourName}）${count}，先核时间`, `${step}${count}`);
};

/**
 * 一条档案对账要用的一份；不是八字、打不开、一条也没说清的返回 null。
 * items 是照程序原来的看法能拿来数的：头一回点的、说清了的；main、alt 是两种看法各说顺还是紧。
 * past 是照现在的规则重数过的那一份，和档案里存的不一样时拿去更新（stale）。
 */
export const auditRecord = (record, now = new Date()) => {
  const saved = pastRecordOf(record?.pastCheck);
  if (!Object.values(saved.answers).some(isClear)) return null;
  const built = readingsOfRecord(record, now);
  if (!built) return null;
  const { chart, readings } = built;
  const said = Object.keys(saved.answers).filter((key) => isClear(saved.answers[key]) && pastToneOf(chart, readings.main, key) !== null);
  if (said.length === 0) return null;
  const items = said.filter((key) => isFirstAnswer(saved, key)).map((key) => ({
    kind: parsePastKey(key).kind,
    passed: isPassedKey(key, saved.upTo),
    answer: saved.answers[key],
    main: pastToneOf(chart, readings.main, key),
    alt: pastToneOf(chart, readings.alt, key),
  }));
  const past = pastRecordWith(chart, readings, saved);
  const standing = pastStandingOf(past);
  return {
    id: record.id,
    name: typeof record.name === 'string' && record.name.trim() ? record.name.trim() : '未命名',
    claim: claimOf(readings.main),
    use: readings.main.favorable[0]?.role ?? '',
    band: readings.main.band ?? '',
    time: chart.timeUnknown ? 'unknown' : chart.timeInfo?.mode === 'exact' ? 'exact' : 'shichen',
    trial: saved.trial,
    reading: saved.reading,
    items,
    revised: said.length - items.length,
    total: past.total,
    hits: past.hits,
    standing,
    advice: standing === 'below' || standing === 'tie' ? adviceOf(built, saved, now) : null,
    past,
    stale: !samePastCounts(past, record.pastCheck),
  };
};

/**
 * 这张盘还有得问：没点过、说清的不到三条，或者对过以后又过完了一年。
 * @returns {{ said: number, passed: number }|null} said 说清了几条，passed 新过完、还没问的有几年；没得问的返回 null
 */
export const askableRecord = (record, now = new Date()) => {
  const saved = pastRecordOf(record?.pastCheck);
  const said = Object.values(saved.answers).filter(isClear).length;
  // 说够了三条、又没有新过完的年份，不用排盘就知道没得问。
  if (said >= PAST_MIN && !(saved.upTo < now.getFullYear() - 1)) return null;
  const built = readingsOfRecord(record, now);
  if (!built) return null;
  const open = buildPastItems(built.chart, built.readings, saved.answers, saved.upTo).filter((item) => !saved.answers[item.key]);
  const passed = open.filter((item) => item.passed).length;
  return (said >= PAST_MIN ? passed : open.length) > 0 ? { said, passed } : null;
};

/** 说对、说反、没说死各几条。main 按程序原来的看法，alt 按反过来的那种。 */
const countItems = (items, reading = 'main') => items.reduce((count, item) => {
  const key = !isClear(item[reading]) ? 'silent' : item[reading] === item.answer ? 'same' : 'reversed';
  return { ...count, [key]: count[key] + 1 };
}, { same: 0, reversed: 0, silent: 0 });

const rateOf = ({ same, reversed }) => (same + reversed > 0 ? Math.round((same / (same + reversed)) * 100) : null);

/** 同一张盘里的几条一起对、一起错的程度（组内相关）。古书命例里是 0.1 到 0.3，真人盘少时照大的算。 */
const TOGETHER = 0.3;

/**
 * 真正的准头大概在百分之几到几（九成五的把握）。按盘算：同一张盘里几条连着，等于条数打了折扣，折扣取
 * 「照组内相关算的」和「照这些盘自己离散的程度算的」当中大的一个，再套 Wilson 区间（全对、全错时也给得出范围）。
 * @param {Array<{ same: number, reversed: number }>} groups 每张盘说对、说反各几条
 * @returns {{ low: number, high: number }|null} 不到两张盘的返回 null
 */
export const rangeOf = (groups) => {
  const charts = groups.map(({ same, reversed }) => ({ same, size: same + reversed })).filter(({ size }) => size > 0);
  const count = charts.length;
  if (count < 2) return null;
  const total = sum(charts, ({ size }) => size);
  const rate = sum(charts, ({ same }) => same) / total;
  const single = (rate * (1 - rate)) / total;
  const spread = (count / (count - 1)) * sum(charts, ({ same, size }) => (same - rate * size) ** 2) / total ** 2;
  const perChart = sum(charts, ({ size }) => size ** 2) / total;
  const discount = Math.max(1, 1 + (perChart - 1) * TOGETHER, single > 0 ? spread / single : 0);
  const size = total / discount;
  // 盘数少，乘数比 1.96 大一些（t 分布的近似）。
  const z = 1.96 + 2.7 / (count - 1);
  const middle = (rate + z ** 2 / (2 * size)) / (1 + z ** 2 / size);
  const half = (z / (1 + z ** 2 / size)) * Math.sqrt((rate * (1 - rate)) / size + z ** 2 / (4 * size ** 2));
  return { low: Math.max(0, Math.round((middle - half) * 100)), high: Math.min(100, Math.round((middle + half) * 100)) };
};

/** 瞎蒙能对百分之几：本人说顺的、程序说顺的各有多少条照旧，谁配谁全凭运气，碰对的那一份。 */
export const chanceOf = (items) => {
  const clear = items.filter((item) => isClear(item.main));
  if (clear.length === 0) return null;
  const share = (pick) => clear.filter(pick).length / clear.length;
  const program = share((item) => item.main === 'good');
  const person = share((item) => item.answer === 'good');
  return Math.round((program * person + (1 - program) * (1 - person)) * 100);
};

/** 页面上写给人看的把握（百分之几）：特殊格局约九成，其余约七成。 */
const promisedOf = (claim) => Math.round((claim === 'special' ? YUN_CONFIDENCE.special : YUN_CONFIDENCE.fuyi) * 100);

/**
 * 几张盘合起来：说对、说反、没说死各几条，够不够数，准头的范围，瞎蒙能对几成，页面上写的合起来该是几成，反过来看能对几条。
 * short：够了数，准头的范围连上头也够不着页面上写的——写高了，不是碰巧。
 */
const groupOf = (audits, min) => {
  const items = audits.flatMap((audit) => audit.items);
  const count = countItems(items);
  const clear = count.same + count.reversed;
  const enough = audits.length >= min.charts && clear >= min.items;
  const range = rangeOf(audits.map((audit) => countItems(audit.items)));
  const promised = clear > 0
    ? Math.round(sum(audits, (audit) => audit.items.filter((item) => isClear(item.main)).length * promisedOf(audit.claim)) / clear)
    : null;
  return {
    charts: audits.length, ...count, clear, rate: rateOf(count), enough, range, chance: chanceOf(items), promised,
    altSame: countItems(items, 'alt').same, short: Boolean(enough && range && range.high < promised),
  };
};

/**
 * 几张盘合成一本账。
 * @param {Array<object>} audits auditRecord 的结果（null 先去掉）
 */
export const summarizeLedger = (audits) => {
  // 照往事换过时辰的不算准头；头一回点的一条都不剩的，也没得数。
  const counted = audits.filter((audit) => !audit.trial && audit.items.length > 0);
  const items = counted.flatMap((audit) => audit.items);
  const all = groupOf(counted, LEDGER_MIN);
  const { range, chance, clear } = all;
  const split = (pick) => { const count = countItems(items.filter(pick)); return { ...count, rate: rateOf(count) }; };
  return {
    ...all,
    need: { charts: Math.max(0, LEDGER_MIN.charts - counted.length), items: Math.max(0, LEDGER_MIN.items - clear) },
    // 够数的才下断语：范围的下头也比瞎蒙高，才算真有准头；上头还够不着页面上写的，是写高了；上头比瞎蒙还低，是看反了。
    verdict: !all.enough || !range ? 'few' : range.high < chance ? 'worse' : range.low <= chance ? 'chance' : all.short ? 'overstated' : 'good',
    claims: CLAIM_LABELS.map((claim) => ({ ...claim, ...groupOf(counted.filter((audit) => audit.claim === claim.key), CLAIM_MIN) })).filter((claim) => claim.charts > 0),
    kinds: { step: split((item) => item.kind === 'step'), year: split((item) => item.kind === 'year') },
    said: { good: split((item) => item.main === 'good'), bad: split((item) => item.main === 'bad') },
    passed: split((item) => item.passed),
    // 按张数：和上面同一种数法（头一回点的、程序原来的看法），不是列表里换过看法以后的。
    standings: counted.reduce((count, audit) => {
      const standing = pastStandingOf({ total: audit.items.length, hits: countItems(audit.items).same });
      return { ...count, [standing]: count[standing] + 1 };
    }, { matched: 0, tie: 0, below: 0, few: 0 }),
    // 对不上的在前，一半一半的在后；同一种里对上得少的在前。换过看法、换过时辰已经对上的不列。
    troubled: audits.filter((audit) => audit.advice).sort((a, b) => (a.standing === b.standing ? a.hits / a.total - b.hits / b.total : a.standing === 'below' ? -1 : 1)),
    left: { trial: audits.filter((audit) => audit.trial).length, revised: sum(audits.filter((audit) => !audit.trial), (audit) => audit.revised) },
  };
};

/** 百分之几说成几成：76 → 七成半，80 → 八成，23 → 两成半。 */
export const tenthsOf = (rate) => {
  const words = '零一两三四五六七八九十';
  const half = Math.round(rate / 5);
  if (half >= 20) return '十成';
  if (half <= 1) return '不到一成';
  return `${words[Math.floor(half / 2)]}成${half % 2 ? '半' : ''}`;
};

/** 账上头一句和底下的说明：够数的说准几成、比瞎蒙强不强；不够数的只说条数，不说几成。 */
export const describeLedger = (ledger) => {
  const { charts, clear, same, rate, range, chance, promised, need, verdict } = ledger;
  if (clear === 0) return { title: '还没有能数的往事', text: '打开一张八字，先对一对过去，这里就数得出来。' };
  const count = `${charts} 张盘，头一回说清 ${clear} 条，程序说对 ${same} 条`;
  const tally = `${clear} 条里对 ${same} 条`;
  if (verdict === 'few') {
    const more = need.charts > 0 ? `再对 ${need.charts} 张` : `再说清 ${need.items} 条`;
    return { title: `${tally}，还看不出准几成`, text: `${count}。条数太少，碰巧的成分大；${more}，才说得上准几成。` };
  }
  const base = `${count}（${rate}%）。照这个条数，真正的准头大概在 ${range.low}%～${range.high}% 之间；瞎蒙也能对 ${chance}%。`;
  if (verdict === 'worse') return { title: `还不如瞎蒙：${tally}`, text: `${base}这些盘多半看反了，先别照着说。` };
  if (verdict === 'chance') {
    return rate > chance
      ? { title: `${tally}，盘数还不够作准`, text: `${base}比瞎蒙高一些，可盘数还少，再对几张看看。` }
      : { title: `${tally}，和瞎蒙差不多`, text: `${base}先别拿它当准。` };
  }
  const title = `程序对真人约准${tenthsOf(rate)}`;
  if (verdict === 'overstated') return { title: `${title}，没有页面上写的高`, text: `${base}比瞎蒙强，可够不着页面上写的约 ${promised}%，话别说满。` };
  return { title, text: `${base}${range.low > promised ? `比页面上写的约 ${promised}% 还高。` : `页面上写的是约 ${promised}%，和真人对得上。`}` };
};

/** 某一类盘底下提醒的一句；没有要提醒的返回空串。 */
export const describeClaim = ({ short, same, altSame, promised }) => {
  if (!short) return '';
  return altSame > same
    ? `反过来看能对 ${altSame} 条，比照程序说的多。这一类先别照着说。`
    : `页面上写约${tenthsOf(promised)}，真人够不着。这一类话别说满。`;
};

const countText = ({ same, reversed, rate }) => (same + reversed > 0 ? `${same}/${same + reversed}（${rate}%）` : '没有');

/**
 * 抄出去给人调规则用的一份账：只有合计的数，和对不上的盘各是哪一类、差多少；没有姓名、生辰、四柱、哪一年。
 */
export const ledgerText = (ledger, { date = '', build = '' } = {}) => {
  const { charts, clear, same, reversed, silent, rate, range, chance, promised, claims, kinds, said, passed, standings, troubled, left } = ledger;
  const lines = [
    `【古书派·对账本】${[date, build].filter(Boolean).join('　')}`,
    `${charts} 张盘，头一回说清 ${clear + silent} 条：程序说对 ${same}，说反 ${reversed}${silent ? `，没说死 ${silent}` : ''}${clear ? `（${rate}%${range ? `，范围 ${range.low}%～${range.high}%` : ''}；瞎蒙 ${chance}%，页面上写的 ${promised}%）` : ''}。反过来看能对 ${ledger.altSame}。`,
    ...claims.map((claim) => `- ${claim.label}：${claim.charts} 张，${countText(claim)}，反过来看能对 ${claim.altSame}`),
    `大运 ${countText(kinds.step)}；流年 ${countText(kinds.year)}。程序说顺的 ${countText(said.good)}；说紧的 ${countText(said.bad)}。`,
    ...(passed.same + passed.reversed > 0 ? [`事先说过、过完再来对的 ${countText(passed)}。`] : []),
    `按张数：对上过半 ${standings.matched}，一半 ${standings.tie}，不到一半 ${standings.below}，没说够三条 ${standings.few}。`,
    ...(left.trial || left.revised ? [`没算在内：照往事换过时辰的 ${left.trial} 张，看过再改口的 ${left.revised} 条。`] : []),
    ...(troubled.length ? ['对不上的（只写类别）：', ...troubled.map((audit, index) => {
      const claim = CLAIM_LABELS.find((item) => item.key === audit.claim)?.label ?? '';
      return `${index + 1}. ${claim}${audit.band && audit.claim !== 'special' ? `·${audit.band}` : ''}·用${audit.use}${audit.time === 'unknown' ? '·时辰不详' : ''}${audit.reading === 'alt' ? '·换过看法' : ''}：对上 ${audit.hits}/${audit.total}；${audit.advice.outside}`;
    })] : []),
    '只有合计的数，没有姓名、生辰、四柱、哪一年。',
  ];
  return lines.join('\n');
};
