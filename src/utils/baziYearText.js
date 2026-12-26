/**
 * 大运、流年的白话提要：一句话讲一件事，每一句都写明凭藏经阁里的哪一条。
 *
 * 看法照《滴天髓·岁运》：「大运譬所莅之地，故重地支，未尝无天干；太岁譬所遇之人，故重天干，未尝无地支」——
 * 大运先说地支，流年先说天干。天干、地支各说它是什么十神、对命局是喜是忌（喜忌见 baziYearMarks.js 的 describeFavor），
 * 十神主什么照《渊海子平》各篇：喜的时候取那一段里好的一面，忌的时候取坏的一面。
 * 再看流年与大运（并临、冲、战、和、好）和流年冲命局哪一柱，最后把流年放回大运里看。
 *
 * 只写这些书里说到的事。以前的版本按近人的说法写过意外、官非、健康、婚变，没有出处，都撤掉了；
 * 值、刑、害、破太岁只作标注，不断吉凶：「支神只以冲为重，刑与穿兮动不动」（ditian.tongshen.020）。
 * 引文由 test/bazi-year-text.test.js 逐条对回藏经阁原文，一个字对不上就不过。
 */
import { cite } from '../data/classics.js';
import { getZhiPairKinds } from './baziRelations.js';
import { elementToneOf } from './baziStrength.js';
import { getDaYunMarks, getLiuNianMarks } from './baziYearMarks.js';

const source = (book, section, id, quote) => Object.freeze({ id, title: cite(book, section), quote });

/** 十神以外的几条依据。 */
const SOURCES = Object.freeze({
  /** 流年先看天干，再看地支 */
  yearGan: source('ditian', '岁运', 'ditian.liuqin.061', '太岁譬所遇之人，故重天干，未尝无地支'),
  /** 大运先看地支，再看天干 */
  yunZhi: source('ditian', '岁运', 'ditian.liuqin.061', '大运譬所莅之地，故重地支，未尝无天干'),
  /** 流年放在大运里看 */
  yunSui: source('ditian', '岁运', 'ditian.liuqin.061', '休囚系乎运，尤系乎岁'),
  xi: source('ziping', '论行运', 'ziping.xingyun.019', '命中所喜，我得而助之者是也'),
  ji: source('ziping', '论行运', 'ziping.xingyun.020', '命中所忌，我逆而施之者是也'),
  /** 运、年的地支与命局凑成一局，按局论 */
  ju: source('ziping', '论支中喜忌逢运透清', 'ziping.xingyun.039', '若命与运二支会局，亦作清论'),
  zhan: source('ditian', '岁运', 'ditian.liuqin.062', '如丙运庚年，谓之运伐岁'),
  chong: source('ditian', '岁运', 'ditian.liuqin.063', '如子运午年，谓之运冲岁'),
  he: source('ditian', '岁运', 'ditian.liuqin.064', '日主喜金则吉，日主喜木则不吉'),
  hao: source('ditian', '岁运', 'ditian.liuqin.065', '如庚运辛年，辛运庚年，申运酉年，酉运申年，则好'),
  binglin: source('sanming', '吉会凶会', 'sanming.juan6.124', '值大小运、岁君俱合会'),
  huanji: source('ziping', '论行运', 'ziping.xingyun.027', '冲年月则急，冲时日则缓也'),
  qingzhong: source('ziping', '论行运', 'ziping.xingyun.028', '运本美而逢冲则轻，运既忌而又冲则重也'),
  gong: source('ziping', '论宫分用神配六亲', 'ziping.xingyun.008', '年月日时，自上而下，祖父妻子，亦自上而下'),
});

const BANG = source('ditian', '衰旺', 'ditian.tongshen.050', '衰则喜帮喜助');

/**
 * 十神落在运、年上主什么。side 写了 strong、weak 的，只在这张盘按身旺、身弱取用时用它的原文和说法；
 * 对不上的（从、化、专旺，或旺弱相反的）改用下面 PLAIN 的一般说法。
 */
const GODS = Object.freeze({
  正官: {
    good: [{ text: '名位、职责上的事能有着落，照规矩办就顺', source: source('yuanhai', '正官论', 'yuanhai.shishen.002', '正官乃贵气之物') }],
    bad: [{ text: '管束多、担子重，凡事照规矩来', source: source('ziping', '论宫分用神配六亲', 'ziping.xingyun.009', '官煞则克制于我') }],
  },
  七杀: {
    good: [{ text: '压力能变成动力，难办的事这时办得下来', source: source('yuanhai', '偏官论', 'yuanhai.shishen.008', '御之得其道则可使') }],
    bad: [{ text: '压力大、对手强，先求稳，别硬碰', source: source('yuanhai', '偏官论', 'yuanhai.shishen.008', '失其道则难敌') }],
  },
  正财: {
    good: [{ side: 'strong', text: '该得的财得得到，也管得住', source: source('yuanhai', '正财论', 'yuanhai.shishen.011', '必精神康强，然后可以享用之') }],
    bad: [
      { side: 'weak', text: '财多力不够，摊子别铺大，先守住手里的', source: source('yuanhai', '正财论', 'yuanhai.shishen.013', '财多盗气，本自身柔') },
      { text: '钱上容易起争，账要分清', source: source('yuanhai', '正财论', 'yuanhai.shishen.012', '盖财者，起争之端也') },
    ],
  },
  偏财: {
    good: [{ text: '外头的财、往来的人能带来机会', source: source('yuanhai', '偏财论', 'yuanhai.shishen.018', '运行旺相，福禄俱臻') }],
    bad: [{ text: '财从众人手里过，容易被分走，也容易招闲话', source: source('yuanhai', '偏财论', 'yuanhai.shishen.016', '偏财者，乃众人之财也，只恐兄弟姊妹有夺之') }],
  },
  食神: {
    good: [{ text: '衣食宽裕，心里舒展，做拿手的事有收获', source: source('yuanhai', '食神论', 'yuanhai.shishen.026', '主人财厚食丰、腹量宽洪') }],
    bad: [{ text: '力气往外泄，人容易松劲，事情少而精才好', source: source('yuanhai', '食神论', 'yuanhai.shishen.026', '甲属木，丙属火，名盗气') }],
  },
  伤官: {
    good: [{ text: '才艺使得出来，有想法就去做', source: source('yuanhai', '伤官论', 'yuanhai.shishen.030', '伤官主人多才艺') }],
    bad: [{ text: '心气高、话说得直，容易得罪人，先想后说', source: source('yuanhai', '伤官论', 'yuanhai.shishen.030', '傲物气高，常以天下之人不如己') }],
  },
  正印: {
    good: [{ text: '有人帮、有依靠，学东西也进得去', source: source('yuanhai', '印绶论', 'yuanhai.shishen.020', '大抵人生得物以相助相生相养') }],
    bad: [{ side: 'strong', text: '帮扶太多反成负担，靠别人不如自己动手', source: source('ziping', '论印绶', 'ziping.bage.034', '身强印旺，恐其太过') }],
  },
  偏印: {
    good: [{ text: '是来生扶的，静下心钻研有所得', source: source('yuanhai', '印绶论', 'yuanhai.shishen.021', '生我之谓也，亦名生气') }],
    bad: [{ text: '做事容易反复、有头无尾，定了就做完', source: source('yuanhai', '印绶论', 'yuanhai.shishen.025', '作事进退悔懒、有始无终') }],
  },
  比肩: {
    good: [{ side: 'weak', text: '自己站得住，同辈、朋友帮得上手', source: BANG }],
    bad: [{ side: 'strong', text: '同辈来分，钱和事先说清楚', source: source('yuanhai', '比劫论', 'yuanhai.shishen.037', '财者，人之所欲，方令弟兄见之，多有争竞') }],
  },
  劫财: {
    good: [{ side: 'weak', text: '有人并肩出力，撑得住场面', source: BANG }],
    bad: [{ side: 'strong', text: '花销大、防小人，钱财往来写清楚', source: source('yuanhai', '比劫论', 'yuanhai.shishen.036', '主破耗、防小人') }],
  },
});

/** 十神没有合适的原文时的一般说法。 */
const PLAIN = Object.freeze({
  good: { text: '来的正是命里要的，顺着做就好', source: SOURCES.xi },
  bad: { text: '来的正是命里忌的，先守后动', source: SOURCES.ji },
});

const FAVOR_WORD = Object.freeze({ good: '喜用', bad: '忌神', neutral: '不喜不忌' });

/** 一年、一步运总的顺逆，界面上的短标签。 */
export const YEAR_TONE_LABEL = Object.freeze({ good: '顺', bad: '紧', mixed: '有顺有紧', neutral: '平' });
const YEAR_HEADLINE = Object.freeze({ good: '比较顺的一年', bad: '比较紧的一年', mixed: '有顺有紧的一年', neutral: '平平的一年' });
const YUN_HEADLINE = Object.freeze({ good: '比较顺的一步运', bad: '比较紧的一步运', mixed: '有顺有紧的一步运', neutral: '平平的一步运' });

/** 冲到哪一柱：年、月来得急，日、时来得缓；祖、父、妻、子自上而下。young：虚岁十八以前怎么说，时支管子女，小孩不说。 */
const PALACES = Object.freeze([
  { key: 'month', label: '月支', people: '父母、长辈', young: '父母、长辈', pace: '来得急' },
  { key: 'year', label: '年支', people: '祖上、老家', young: '祖上、老家', pace: '来得急' },
  { key: 'day', label: '日支', people: '夫妻、自己家里', young: '家里', pace: '来得缓' },
  { key: 'time', label: '时支', people: '子女、晚辈', young: null, pace: '来得缓' },
]);
const YOUNG_AGE = 18;

const WUXING = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水', 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const CONTROLS = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const GAN_HE = Object.freeze({ 甲己: '土', 乙庚: '金', 丙辛: '水', 丁壬: '木', 戊癸: '火' });
const heOf = (a, b) => GAN_HE[`${a}${b}`] ?? GAN_HE[`${b}${a}`] ?? null;

/** 这张盘按身旺还是身弱取用；认出从、化、专旺的，和按顺局取用的（不扶身也不抑身）另论。中和的看喜用之首是帮身的还是泄身的（调候的不算）。 */
export const sideOf = (strength) => {
  if (!strength) return null;
  if (strength.source === 'special' || strength.shunJu) return 'special';
  // 「另一种看法」写明了按哪一边取用（见 baziReading.js）。
  if (strength.side) return strength.side;
  if (/弱/.test(strength.band ?? '')) return 'weak';
  if (/强/.test(strength.band ?? '')) return 'strong';
  const first = strength.favorable?.find((item) => !item.tiaoHou) ?? strength.favorable?.[0];
  if (!first) return null;
  return ['印', '比劫'].includes(first.role) ? 'weak' : 'strong';
};

const godLineOf = (shiShen, tone, side) => (
  GODS[shiShen]?.[tone]?.find((line) => !line.side || line.side === side) ?? PLAIN[tone]
);

/** 天干或地支一句：「天干丙火（伤官）是忌神：心气高……」。lead 为真时说清十神主什么，否则只说喜忌、与前一句是否一致。 */
const leadSentence = (part, char, element, shiShen, tone, side, base) => {
  const subject = `${part}${char}${element}${shiShen ? `（${shiShen}）` : ''}`;
  if (tone === 'neutral') return { text: `${subject}${FAVOR_WORD.neutral}，平平常常。`, sources: [base] };
  const line = godLineOf(shiShen, tone, side);
  return { text: `${subject}是${FAVOR_WORD[tone]}：${line.text}。`, sources: [base, line.source] };
};

const secondSentence = (part, char, element, shiShen, tone, firstTone, base) => {
  if (tone === 'neutral') return null;
  const same = tone === firstTone;
  const subject = `${part}${char}${element}${shiShen ? `（${shiShen}）` : ''}`;
  const tail = same
    ? (tone === 'good' ? '上下都顺，放得开手' : '上下都逆，守住为上')
    : firstTone === 'neutral' ? (tone === 'good' ? '底下有托' : '底下费力')
      : (tone === 'good' ? '一头紧，一头有托' : '一头顺，一头费力');
  return { text: `${subject}${same ? '也' : firstTone === 'neutral' ? '' : '却'}是${FAVOR_WORD[tone]}，${tail}。`, sources: [base] };
};

/** 地支与命局凑成会局：按局论。 */
const juSentence = (zhi, ju, tone) => ({
  text: `地支${zhi}把${ju.name}凑齐了，按${ju.element}论，${tone === 'neutral' ? FAVOR_WORD.neutral : `是${FAVOR_WORD[tone]}`}。`,
  sources: [SOURCES.ju],
});

/** 流年与大运：并临、冲、战、和、好，只取最要紧的一样。只有一方是喜用、另一方是忌神时才说谁占上风（原注只说到这一层）。 */
const relationSentence = (daYun, liuNian, toneOf, overall) => {
  if (!daYun?.gan || !daYun?.zhi) return null;
  if (daYun.gan === liuNian.gan && daYun.zhi === liuNian.zhi) {
    const tail = overall === 'good' ? '好处加倍' : overall === 'bad' ? '紧的加倍紧，大事缓一缓' : '这一年的分量比别的年重';
    return { text: `大运、流年同是${liuNian.gan}${liuNian.zhi}，${tail}。`, sources: [SOURCES.binglin] };
  }
  const chong = getZhiPairKinds(daYun.zhi, liuNian.zhi).includes('冲');
  if (chong) {
    const [yunEl, suiEl] = [WUXING[daYun.zhi], WUXING[liuNian.zhi]];
    const name = CONTROLS[yunEl] === suiEl ? '，书上叫「运冲岁」' : CONTROLS[suiEl] === yunEl ? '，书上叫「岁冲运」' : '';
    const [winner, loser] = CONTROLS[yunEl] === suiEl ? [daYun.zhi, liuNian.zhi] : CONTROLS[suiEl] === yunEl ? [liuNian.zhi, daYun.zhi] : [];
    const verdict = !winner ? '' : toneOf(WUXING[winner]) === 'good' && toneOf(WUXING[loser]) === 'bad' ? `；占上风的${winner}是喜用，变里有得`
      : toneOf(WUXING[loser]) === 'good' && toneOf(WUXING[winner]) === 'bad' ? `；受冲的${loser}正是喜用，好处留不住` : '';
    return { text: `大运${daYun.zhi}与流年${liuNian.zhi}相冲${name}，变动比平常多${verdict}。`, sources: [SOURCES.chong] };
  }
  const [yunEl, suiEl] = [WUXING[daYun.gan], WUXING[liuNian.gan]];
  const hua = heOf(daYun.gan, liuNian.gan);
  if (hua) {
    const tone = toneOf(hua);
    return tone === 'neutral' ? null
      : { text: `大运${daYun.gan}与流年${liuNian.gan}相合，合向${hua}，${hua}是${FAVOR_WORD[tone]}，这一合${tone === 'good' ? '有利' : '不利'}。`, sources: [SOURCES.he] };
  }
  if (CONTROLS[yunEl] === suiEl || CONTROLS[suiEl] === yunEl) {
    const yunWins = CONTROLS[yunEl] === suiEl;
    const [winner, loser] = yunWins ? [daYun.gan, liuNian.gan] : [liuNian.gan, daYun.gan];
    const verdict = toneOf(WUXING[winner]) === 'good' && toneOf(WUXING[loser]) === 'bad' ? `占上风的${winner}是喜用，压得住`
      : toneOf(WUXING[loser]) === 'good' && toneOf(WUXING[winner]) === 'bad' ? `受克的${loser}正是喜用，好处要打折` : null;
    return verdict ? { text: `${yunWins ? `大运${daYun.gan}克流年${liuNian.gan}，书上叫「运伐岁」` : `流年${liuNian.gan}克大运${daYun.gan}，书上叫「岁伐运」`}：${verdict}。`, sources: [SOURCES.zhan] } : null;
  }
  const same = yunEl === suiEl ? yunEl : WUXING[daYun.zhi] === WUXING[liuNian.zhi] && WUXING[daYun.zhi] !== '土' ? WUXING[daYun.zhi] : null;
  const tone = same ? toneOf(same) : 'neutral';
  return tone === 'neutral' ? null
    : { text: `大运、流年都有${same}，一气相连，${tone === 'good' ? '顺的更顺' : '紧的更紧'}。`, sources: [SOURCES.hao] };
};

/** 运、年的地支冲命局哪一柱：取最急的一柱说。地支与命局会成局的不算冲（会合解冲）。 */
const clashOf = (zhi, chart, favor, age) => {
  if (!zhi || favor?.zhi?.ju) return null;
  const young = Number.isFinite(age) && age < YOUNG_AGE;
  const found = PALACES.find(({ key, young: youngPeople }) => {
    const natal = chart?.pillars?.find((pillar) => pillar.key === key)?.zhi;
    return natal && (!young || youngPeople) && getZhiPairKinds(zhi, natal).includes('冲');
  });
  return found ? { ...found, people: young ? found.young : found.people } : null;
};
const clashSentence = (label, zhi, chart, palace, overall) => {
  const natal = chart.pillars.find((pillar) => pillar.key === palace.key).zhi;
  const tail = overall === 'good' ? '；本来是顺的，逢冲就轻一些' : overall === 'bad' ? '；本来就紧，逢冲更要留余地' : '';
  return {
    text: `${label}${zhi}冲${palace.label}${natal}：${palace.people}那一头的事会有变动，${palace.pace}${tail}。`,
    sources: [SOURCES.huanji, SOURCES.gong, ...(tail ? [SOURCES.qingzhong] : [])],
  };
};

/** 流年放回大运里看。 */
const TOGETHER = Object.freeze({
  good: { good: '大运、流年都顺，该做的事放手去做', bad: '大运是顺的，这一年紧一些，撑一撑就过去', mixed: '大运是顺的，这一年挑顺的事做', neutral: '大运是顺的，这一年照常推进' },
  bad: { good: '大运偏紧，难得这一年松一口气，要紧的事趁这时办', bad: '大运、流年都紧，守住手里的，大事缓一缓', mixed: '大运偏紧，这一年别贪多', neutral: '大运偏紧，这一年先稳住' },
  mixed: { good: '大运有顺有紧，这一年是顺的那一头，抓住机会', bad: '大运有顺有紧，这一年是紧的那一头，先稳住', mixed: '大运、流年都是有顺有紧，挑把握大的事做', neutral: '大运有顺有紧，这一年平稳' },
});

const uniqueSources = (sentences) => {
  const seen = new Set();
  return sentences.flatMap((item) => item.sources).filter((item) => {
    const key = `${item.id}|${item.quote}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const summaryOf = (tone, headline, sentences) => ({
  tone,
  label: YEAR_TONE_LABEL[tone],
  headline,
  sentences: sentences.map((item) => item.text),
  sources: uniqueSources(sentences),
  text: sentences.map((item) => item.text).join(''),
});

/**
 * 流年提要。
 * @param {object} liuNian 流年（gan、zhi、ganShiShen、hiddenShiShens）
 * @param {{ chart?: object, daYun?: object|null, strength?: object|null, marks?: object|null }} context strength 是运限喜忌的依据（favorBasisOf 的结果）
 * @returns {{ tone: 'good'|'bad'|'mixed'|'neutral', label: string, headline: string, sentences: string[],
 *   sources: Array<{ id: string, title: string, quote: string }>, text: string }|null} 没有喜忌可依时返回 null
 */
export const describeYearSummary = (liuNian, { chart = null, daYun = null, strength = null, marks = null } = {}) => {
  if (!liuNian?.gan || !liuNian?.zhi || !strength?.favorable?.length) return null;
  const { favor } = marks ?? getLiuNianMarks(liuNian, { chart, daYun, strength });
  if (!favor) return null;
  const side = sideOf(strength);
  const tone = favor.overall;
  const toneOf = (element) => elementToneOf(element, strength).tone;
  const sentences = [leadSentence('天干', liuNian.gan, favor.gan.element, liuNian.ganShiShen, favor.gan.tone, side, SOURCES.yearGan)];
  if (favor.zhi.ju) sentences.push(juSentence(liuNian.zhi, favor.zhi.ju, favor.zhi.tone));
  else {
    const second = secondSentence('地支', liuNian.zhi, favor.zhi.element, liuNian.hiddenShiShens?.[0], favor.zhi.tone, favor.gan.tone, SOURCES.yearGan);
    if (second) sentences.push(second);
  }

  const relation = relationSentence(daYun, liuNian, toneOf, tone);
  if (relation) sentences.push(relation);
  const palace = clashOf(liuNian.zhi, chart, favor, liuNian.age);
  if (palace) sentences.push(clashSentence('流年', liuNian.zhi, chart, palace, tone));

  // 大运、流年同干支的，上面已经合起来说过了。
  const binglin = daYun?.gan === liuNian.gan && daYun?.zhi === liuNian.zhi;
  const yunTone = daYun?.gan && !binglin ? getDaYunMarks(daYun, { strength, chart }).favor?.overall : null;
  const together = TOGETHER[yunTone]?.[tone];
  if (together) sentences.push({ text: `${together}。`, sources: [SOURCES.yunSui] });

  return summaryOf(tone, `${YEAR_HEADLINE[tone]}${palace ? '，有变动' : ''}`, sentences);
};

/** 大运天干、地支一喜一忌时的定论（baziYearMarks.js 的 coverOf），换成白话。 */
const COVER_TEXT = Object.freeze({
  截脚: '地支反过来克天干，天干的好处落不了地，整步按紧算',
  喜盖忌: '天干压住了地支的忌，整步按顺算',
  喜泄于忌: '天干的好处流到地支的忌神那边去了，整步按紧算',
  盖头: '天干压着地支，好处要打折',
});

/**
 * 大运提要：先地支、后天干。
 * @param {object} daYun 大运（小运不论）
 * @param {{ chart?: object, strength?: object|null }} context
 * @returns 与 describeYearSummary 相同；小运、没有喜忌可依时返回 null
 */
export const describeYunSummary = (daYun, { chart = null, strength = null } = {}) => {
  if (!daYun?.gan || !daYun?.zhi || daYun.isXiaoYun || !strength?.favorable?.length) return null;
  const { favor } = getDaYunMarks(daYun, { strength, chart });
  if (!favor) return null;
  const side = sideOf(strength);
  const tone = favor.overall;
  const sentences = [favor.zhi.ju
    ? juSentence(daYun.zhi, favor.zhi.ju, favor.zhi.tone)
    : leadSentence('地支', daYun.zhi, favor.zhi.element, daYun.hiddenShiShens?.[0], favor.zhi.tone, side, SOURCES.yunZhi)];
  const second = secondSentence('天干', daYun.gan, favor.gan.element, daYun.ganShiShen, favor.gan.tone, favor.zhi.tone, SOURCES.yunZhi);
  if (favor.cover) {
    sentences.push({ text: `天干${daYun.gan}${favor.gan.element}（${daYun.ganShiShen}）是${FAVOR_WORD[favor.gan.tone]}，${COVER_TEXT[favor.cover.kind]}。`, sources: [SOURCES.yunZhi] });
  } else if (second) sentences.push(second);
  const palace = clashOf(daYun.zhi, chart, favor, daYun.endAge);
  if (palace) sentences.push(clashSentence('大运', daYun.zhi, chart, palace, tone));
  return summaryOf(tone, `${YUN_HEADLINE[tone]}${palace ? '，有变动' : ''}`, sentences);
};

/** 全部引文（测试逐条对回藏经阁）。 */
export const YEAR_TEXT_SOURCES = Object.freeze([
  ...Object.values(SOURCES),
  ...Object.values(GODS).flatMap(({ good, bad }) => [...good, ...bad].map((line) => line.source)),
]);
