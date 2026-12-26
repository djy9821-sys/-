/**
 * 日主旺衰与喜用的程序估算（仅供参考）
 *
 * 五行力量（显示用）：天干每字 1 分（日干本身不计）；地支按藏干计，本气 1、中气 0.5、余气 0.3；
 * 月令地支的藏干再乘 2。同党 = 比劫 + 印，异党 = 食伤 + 财 + 官杀。
 *
 * 旺衰按得令、得地、得势三项打分（STRENGTH_SCORE）：
 * - 得令：月令本气是比劫 1 分，是印 0.75 分；辰戌丑未月本气不帮身、所藏余气或墓库却是比劫的（丙丁生未、戌月，
 *   任注「火气有余」）0.3 分。旺相休囚死：月令本气是财（日主囚）减 0.4 分，是官杀（日主死）减 0.5 分，是食伤（休）不减；
 * - 得地：年、日、时三支藏干里的比劫按本气 1、中气 0.5、余气 0.3 计，印减半；日支乘 1.5，年支、时支乘 0.5
 *   （月支已算在得令里），合计最多 3 分。根所在的支被紧贴的一支冲克（子冲午、酉冲卯、申冲寅、亥冲巳，
 *   任注「卯酉紧冲日禄」「冲去禄神，其根已拔」），这一支的根打六折；二不冲一（午子午）不算；
 * - 得势：年、月、时干每见一个比劫或印 0.5 分；
 * - 会局：四支会成比劫的三合或三会局（亥卯未、寅卯辰之类）另加 0.5 分，会成印局的 0.25 分——局全的旺势不是逐支相加算得出的
 *   （任注「亥卯未全，木势旺盛」「支全寅卯辰，东方一气」）；
 * - 时辰不详时，时柱按平均 0.4 分估。
 * 合计 0.5 分及以下极弱、2 分及以下偏弱、2.5 分以下中和、4 分以下偏强，4 分及以上极强。
 *
 * 喜用按「扶抑」取用（子平与《滴天髓》通行取法），透干或在地支作本气、确实有力的五行排前。透干而地支无根的字不算有力
 * （任注「年月两干，土金无根，置之不用」「时上庚金无根为忌」），坐下本气生它的（庚坐辰，任注「辰土归垣，庚金得载」；
 * 未、戌是燥土，载不住金——「未乃南方燥土……非生金之土，故辛金之君无能为矣」，只有日主自己是土、通根在这一支的才算，
 * 「未土通根有余，足以用辛金制杀」）、
 * 生它的五行力量在 3 分以上的（有源，杀重透印之类）、身旺时的食伤（日主生它）除外：
 * - 身弱：看食伤、财、官杀哪一方最重（透干的字每个另加半分：元神透出，力量更显）——财重取比劫帮身；
 *   食伤重取印制伤生身；官杀重取印化杀，印无力而食伤有力时取食伤制杀（任注「庚金并透，通根砍伐……
 *   更妙丙火独透，制杀扶身」：地支土气虽略多，并透的庚金才是病），食伤也重（3 分以上）的是克泄交加，先取比劫帮身
 *   （「金寒水冷，过于泄气，全赖酉时扶身……用神必在酉金」「日主三面受敌……全赖午火旺刃当权为用」）；
 *   印无力而食伤会成三合、三会局的，不再用食伤制杀，「制之以威，不若化之以德」，仍取印化杀、比劫帮身，食伤反为病
 *   （「干透两庚，正当秋令，支会火局，虽制杀有功，而克泄并见……不喜会火局也，反以火为病矣」，庚戌 乙酉 甲寅 庚午，子运大魁）；
 *   食伤重而原局一点官杀也没有、印也无力（不透干，支里没有本气，或食伤会局把它化去）的是顺局（「从儿不管身强弱，只要吾儿又得儿」），
 *   不拿印去逆它，顺着食伤取用：财在地支有本气的用财，没有的用食伤（「谓金水二人同心，必须顺其金水之性」）；
 *   冬月庚辛要水会成局才算，不成局的「衰弱用土也」；
 * - 身旺：看印、比劫哪一方多——印多取财破印（财星有力，官星又透出有力、不比印重的，身旺足以用官；
 *   印在比劫两倍以上而财星、食伤都无力的是「母多灭子」，顺母之性，取比劫帮身）；
 *   比劫多取官杀制劫（官杀无力就取食伤泄秀；3.3 分以上「太旺」的，官杀逆其旺势，先取食伤泄秀）；
 *   官杀只藏在支里又不当令、合起来不到 2 分的，也算无力（「子水燥干，未土为用」「最喜寅时，疏其辰土之淤塞」），
 *   冬月、正月庚辛日支里的火除外；
 *   旺极（4 分及以上）先取食伤泄秀，食伤只藏支中也放第一位（「只可顺其势，不可逆其流」「木旺金缺，必要有火为佳」）；
 * - 中和：任注没有不取用神的，2.15 分及以上按偏旺取，以下按偏弱取（取用思路里写明「中和略偏旺／弱」）；
 *   官杀两透有力而食伤又透出的是「克泄交加」（「天干两杀通根辰支，年干乙木……正克泄交加」，取羊刃帮身），2.15 分以上也按偏弱取，
 *   只有官杀两透而无食伤的仍可「身旺用官」（「此以丁火为源头……身旺用官」）。
 * 调候按《穷通宝鉴》各月论的取用先后（src/data/tiaohou.js）查日干与月令：主用神的五行附在喜用末尾。
 * 寒暖调候为急的除外：冬月（亥子丑）与正月（寅）调候宜火、夏月（巳午未）调候宜水，而这一火、水在原局有力（透干或作本气）
 * 又在地支有根时，取为第一。任注《寒暖》：「寒虽甚，要暖有气也」（甲申 丙子 庚辰 戊寅，丙火以寅为根，用火）；
 * 「寒甚而暖无气，反以无暖为美」（己酉 丙子 庚辰 甲申，丙火无根，不用）。调候为急也有让位于扶抑的时候：身弱而调候的是官杀、
 * 官杀已在 3 分以上的，杀重身轻，火只是暖局（「天干丁火不过取其敌寒解冻，非用丁火也……凡冬金喜火，取其暖局之意，非作用神也」）；
 * 身弱而印又不到 2.5 分的，调候的官杀、冬月水日主的火财也只取其暖局（「凡金水伤官用火，必要身旺……衰弱用土也」「财杀太重，旺中变弱」）；
 * 身旺比劫多而官杀当令、扶抑正取官杀制劫的，调候的食伤不急（「午火真神得用」，庚申 壬午 辛酉 癸巳 用火，壬癸反嫌其「覆之」）。
 *
 * 喜忌按用神定（用、喜、忌、仇、闲）：取定用神（喜用第一位）后，用神与生用神者（喜神）为喜；克用神者（忌神）、
 * 用神所克者（仇神，即生忌神者）为忌；用神所生者为闲神，扶抑本就取它的仍列喜用。扶抑列作次选却因此转为忌神的
 * （身旺取官杀制劫时的食伤），另写一句 godsNote 说明；扶抑明指为病的一行（「反以火为病」）调候也不列喜用，并列进忌神。
 * 拿《滴天髓阐微》任注命造对照：按书上的用神看书上点名吉凶的大运、流年，同用神的九成吉、用神所生的八成多吉、
 * 生用神的七成吉，克用神的七成凶、用神所克的六成凶——任注论岁运就是看它与用神的生克。
 *
 * 权重、分界与上面几条按《滴天髓阐微》任铁樵命造校准（src/data/cases/bazi.json，脚本 scripts/bazi-cases.mjs）：
 * 写了用神的 259 造按编号尾数 0、4、7 固定留出 71 造只作验收（isUseGodHoldout），不拿来定规则；其余命造上五折交叉验证选参。
 * 与旧算法比：非留集用神第一位与书一致 118 → 124 造；非留集岁运（原书点名吉凶的大运、流年）一致 380 → 439、相反 202 → 178；
 * 留集岁运一致 57 → 67、相反 30 → 25，留集用神第一位一致 44 → 44（中和改为偏向一边取后，相反 8 → 12）。
 * 全部 510 造：岁运一致 437 → 506、相反 232 → 203；旺衰一致 141 → 139、相反 16 → 14。
 * 其后补「身旺印多，官星透出有力，足以用官」：非留集用神第一位一致 124 → 128，留集 44 → 45，岁运一致、相反的造数不变。
 * 再补「太旺宜泄」（《衰旺》原注「旺则宜泄宜伤」）与「母多灭子」（任注《反局》论母慈灭子「纵有财星无气，未可以财星破印也，只得顺母之性，助其子也」）：岁运一致 511 → 527、相反 198 → 190
 * （非留集 365 → 373、134 → 131；留集 146 → 154、64 → 59），用神第一位非留集不变、留集 45 → 46。
 * 再补会局加分、燥土不载金、克泄交加按偏弱取（与格局的「墓库支随旺极之势」同一批）：全部 510 造旺衰一致 139 → 144；
 * 用神第一位一致 175 → 176、相反 31 → 30、不中 20 → 18（留集相反 12 → 11）；岁运一致 553 → 560、相反 206 → 201。
 * 再补调候让位于扶抑的两条与克泄交加先取比劫：用神第一位一致 176 → 180、相反 30 → 26（留集 46 → 47、相反 11 → 10）；
 * 岁运一致 560 → 568、相反 201 → 195。
 * 2026-12 再补四条：官杀藏而不当令的不作用神、印不足时寒暖只取暖局、顺局，和从格放宽的两处（baziPattern.js）。现有 594 造（滴天髓 510、
 * 子平真诠 84）：岁运一致 621 → 649、相反 176 → 154，用神第一位一致 233 → 238、相反 25 → 24。这四条是照着非留集命造的原文找出来的，
 * 变动全在非留集（岁运一致 536 → 564、相反 148 → 126）；固定留集里只碰到 2 造，岁运 85 / 28 一步没动，用神第一位 63 → 64（甲申 癸酉 庚子 乙酉）。
 * 所以写给人看的把握仍按留集的数说（YUN_CONFIDENCE）。拿通用的学习模型（随机森林、岭回归）照五行力量、透藏、月令去猜用神，
 * 交叉验证只有六成三到七成，不如这里的规则：光看五行多少已经到头，再往上只能靠书上明说的细处和本人说的往事。
 * 不处理从格、化格等特殊格局（极端时只做提示）。
 */
import { describeTiaoHouPresence, tiaoHouOf, tiaoHouPresenceOf } from '../data/tiaohou.js';

const GAN_WUXING = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const WUXING = ['木', '火', '土', '金', '水'];
const GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const HIDDEN_WEIGHTS = [1, 0.5, 0.3];
const HIDDEN_POSITIONS = ['本气', '中气', '余气'];
const MONTH_FACTOR = 2;
/** 四库月：所藏除本气外是上一季的余气与墓库。 */
const KU_MONTHS = new Set(['辰', '戌', '丑', '未']);
/** 身弱时找病，透干的字每个另加的分（见文件头）。 */
const TOU_WEIGHT = 0.5;
/** 身弱官杀重而印无力时，食伤的力量（含透干加的分）到这么多算「克泄交加」，先取比劫帮身而不取食伤制杀。 */
const XIE_HEAVY_SCORE = 3;
const PILLAR_ORDER = ['year', 'month', 'day', 'time'];
/** 六冲里五行相克的四对：键是被冲克的一支，值是冲它的一支（子水冲午火、酉金冲卯木、申金冲寅木、亥水冲巳火）。 */
const CHONG_BY = { 午: '子', 卯: '酉', 寅: '申', 巳: '亥' };

/** 旺衰三项打分的权重（按《滴天髓阐微》命例校准，见文件头）。 */
export const STRENGTH_SCORE = Object.freeze({
  lingSame: 1,
  lingYin: 0.75,
  lingYuqi: 0.3,
  /** 旺相休囚死：月令本气是财（囚）、官杀（死）时加的分（负数）。 */
  lingCai: -0.4,
  lingGuan: -0.5,
  branchWeight: Object.freeze({ year: 0.5, day: 1.5, time: 0.5 }),
  yinRoot: 0.5,
  diCap: 3,
  stem: 0.5,
  unknownHour: 0.4,
  /** 根所在的支被紧贴的一支冲克时打的折扣。 */
  chong: 0.6,
  /** 四支会成日主本气的三合、三会局（「亥卯未全，木势旺盛」「支全寅卯辰，东方一气」）另加的分；会成印局的减半。 */
  ju: 0.5,
});
/** 三合局与三会方：四支齐全时按局的五行另加一笔。 */
const SAN_HE_JU = [
  { zhis: ['亥', '卯', '未'], wuxing: '木', kind: '三合' }, { zhis: ['寅', '午', '戌'], wuxing: '火', kind: '三合' },
  { zhis: ['巳', '酉', '丑'], wuxing: '金', kind: '三合' }, { zhis: ['申', '子', '辰'], wuxing: '水', kind: '三合' },
  { zhis: ['寅', '卯', '辰'], wuxing: '木', kind: '三会' }, { zhis: ['巳', '午', '未'], wuxing: '火', kind: '三会' },
  { zhis: ['申', '酉', '戌'], wuxing: '金', kind: '三会' }, { zhis: ['亥', '子', '丑'], wuxing: '水', kind: '三会' },
];

/**
 * 旺衰分档的分界：合计 ≤ extremeWeak 极弱，≤ weak 偏弱，< strong 中和，< extremeStrong 偏强，其余极强；
 * 中和档 ≥ lean 按偏旺取用，以下按偏弱取用；偏强档 ≥ tooStrong 算「太旺」，比劫多而食伤有力的先取食伤泄秀。
 */
export const STRENGTH_BOUNDS = Object.freeze({ extremeWeak: 0.5, weak: 2, strong: 2.5, extremeStrong: 4, lean: 2.15, tooStrong: 3.3 });
/** 印的分数在比劫两倍以上，算「母多」。 */
const MOTHER_HEAVY = 2;

const invert = (map) => Object.fromEntries(Object.entries(map).map(([key, value]) => [value, key]));
const GENERATED_BY = invert(GENERATES);
const CONTROLLED_BY = invert(CONTROLS);

/** 各五行相对日主的十神类别。 */
export const getElementRoles = (dayWuxing) => ({
  [dayWuxing]: '比劫',
  [GENERATED_BY[dayWuxing]]: '印',
  [GENERATES[dayWuxing]]: '食伤',
  [CONTROLS[dayWuxing]]: '财',
  [CONTROLLED_BY[dayWuxing]]: '官杀',
});

const round1 = (value) => Math.round(value * 10) / 10;
const round2 = (value) => Math.round(value * 100) / 100;

/**
 * 运限（大运、流年、流月、流日、择日）喜忌的依据：认出疑似从、化、专旺等特殊格局时按此格论，否则按扶抑。
 * 《滴天髓·从象》「从得真者只论从，从神又有吉和凶」：成了从、化、专旺，顺其气势为吉，不再扶抑日主。
 * 拿《滴天髓阐微》命造对照：程序认出特殊格局的造，原书点名吉凶的运、年，按此格论与原书一致 125 处、相反 11 处；
 * 按扶抑一致 15 处、相反 88 处。
 * @param {object} strength analyzeStrength 的结果
 * @param {object|null} special judgeBaziPattern(...).special（favorable、unfavorable 为 [{ element, label }]）
 * @returns {object} 与 strength 同形（favorable、unfavorable、roles 可直接给 elementToneOf），另带 source：'special' | 'fuyi'
 */
export const favorBasisOf = (strength, special = null) => {
  if (!strength) return strength;
  if (!special?.favorable?.length) return { ...strength, source: 'fuyi' };
  const asRoles = (items = []) => items.map((item) => ({ element: item.element, role: item.label ?? item.role }));
  return { ...strength, favorable: asRoles(special.favorable), unfavorable: asRoles(special.unfavorable), source: 'special', specialName: special.name, specialKind: special.kind ?? null };
};

/**
 * 岁运喜忌的把握（约几成与原书相合）。拿《滴天髓阐微》任铁樵点名吉凶的大运、流年对照（scripts/bazi-cases.mjs 的岁运一栏），
 * 只算程序判了吉或凶的，判参半、平的不计：
 * - 认出特殊格局、按此格论的命造：194 步里 182 步与原书相合（九成四）。
 * - 按扶抑取喜忌的命造：609 步里 467 步相合（七成七）、142 步相反；固定留出、没拿来定规则的命造 105 步里 77 步（七成三）。
 * 说「约几成」照没拿来定规则的命造说，别的命造是照着它们改规则的，数字偏高（特殊格局的留出命造判了吉凶的不到十步，只好用全部的数）。
 * 两类相差近两成，所以结果页与导出给 AI 的大运一节照实注明，不让两类命造的喜忌看起来一样可信。
 * 这是与任注一部书对照的数字，不是应验率；数字随命例与算法变动，test/bazi-cases.test.js 卡住这两个「约几成」。
 */
export const YUN_CONFIDENCE = Object.freeze({ special: 0.9, fuyi: 0.7 });

/**
 * @param {object|null} favorBasis favorBasisOf 的结果
 * @returns {{ level: 'high'|'normal', rate: number|null, text: string }|null} 对过往事换了看法的（reading 为 alt）没有可比的数，rate 为 null
 */
export const favorConfidenceOf = (favorBasis) => {
  if (!favorBasis) return null;
  if (favorBasis.reading === 'alt') {
    return {
      level: 'normal',
      rate: null,
      text: `把握：这张盘对过往事，改按另一种看法取喜忌（${favorBasis.side ? `反过来当身${favorBasis.side === 'strong' ? '强' : '弱'}看` : `不按${(favorBasis.dropped ?? '特殊格局').replace(/^疑似/, '')}论，照扶抑看`}）。准不准以往事对得上多少为凭，请留有余地。`,
    };
  }
  if (favorBasis.source === 'special') {
    return {
      level: 'high',
      rate: YUN_CONFIDENCE.special,
      text: '把握：程序认出特殊格局（从、化、专旺之类）并按此格论的命造，凡判了喜或忌的大运、流年，对照《滴天髓阐微》任铁樵点名吉凶的岁运，近九成相合。',
    };
  }
  return {
    level: 'normal',
    rate: YUN_CONFIDENCE.fuyi,
    text: '把握：此盘按扶抑取喜忌。这一类命造，凡程序判了喜或忌的大运、流年，对照《滴天髓阐微》任铁樵点名吉凶的岁运，约七成相合、近三成相反，请留有余地；判参半、平的不在此数。',
  };
};

/**
 * 喜用之首的把握：对照《滴天髓阐微》《子平真诠》写明用神的 316 造（scripts/bazi-cases.mjs 的喜用一栏），按扶抑取用的：
 * - 程序判中和的 51 造，喜用之首与原书用神一致 33 造（六成五）、取反 8 造（一成六）；留出的 17 造只一致 8 造、取反 5 造。
 *   中和的命造偏向哪一边取用最易两可，所以单独说。
 * - 其余（偏强、偏弱、极强、极弱）241 造一致 188 造（七成八）、取反 15 造（不到一成）。
 * 认出特殊格局的命造另按此格论，旺衰一节已提示见格局，这里不给。数字由 test/bazi-cases.test.js 卡住。
 */
export const YONG_SHEN_CONFIDENCE = Object.freeze({
  balanced: Object.freeze({ same: 0.6, reversed: 0.15 }),
  other: Object.freeze({ same: 0.75, reversed: 0.07 }),
});

/**
 * @param {object|null} strength analyzeStrength 的结果
 * @returns {{ level: 'low'|'normal', text: string }|null} 没有列出喜用时为 null
 */
export const yongShenConfidenceOf = (strength) => {
  if (!strength?.favorable?.length) return null;
  if (strength.band === '中和') {
    return {
      level: 'low',
      text: '把握：中和的命造偏向哪一边取用，最容易两可。对照《滴天髓阐微》《子平真诠》写明用神的命造，程序判中和的，喜用之首与原书一致约六成、取反约一成半，请两边参看。',
    };
  }
  return {
    level: 'normal',
    text: '把握：对照《滴天髓阐微》《子平真诠》写明用神的命造，旺衰分明、按扶抑取用的，喜用之首与原书一致约七成半、取反不到一成。',
  };
};

/** 某个五行对日主是喜用（good）、忌神（bad）还是平（neutral）。 */
export const elementToneOf = (element, strength) => {
  const favorable = strength.favorable.find((item) => item.element === element);
  if (favorable) return { element, role: favorable.role, tone: 'good' };
  const unfavorable = strength.unfavorable.find((item) => item.element === element);
  if (unfavorable) return { element, role: unfavorable.role, tone: 'bad' };
  return { element, role: strength.roles[element], tone: 'neutral' };
};

const bandOf = (total) => {
  if (total <= STRENGTH_BOUNDS.extremeWeak) return { band: '极弱', hint: '帮身的力量极少，可能需要考虑从格，请人工判断' };
  if (total <= STRENGTH_BOUNDS.weak) return { band: '偏弱', hint: '' };
  if (total < STRENGTH_BOUNDS.strong) return { band: '中和', hint: '' };
  if (total < STRENGTH_BOUNDS.extremeStrong) return { band: '偏强', hint: '' };
  return { band: '极强', hint: '帮身的力量极多，可能需要考虑专旺格，请人工判断' };
};

const neighborsOf = (key) => {
  const at = PILLAR_ORDER.indexOf(key);
  return [PILLAR_ORDER[at - 1], PILLAR_ORDER[at + 1]].filter(Boolean);
};

/**
 * 某柱地支被紧贴的一支冲克时，返回冲它的那一支（如「子」），否则 null。
 * 二不冲一：冲它的那一支两边都是这个字（午子午），不作冲论。
 */
const chongAttackerOf = (byKey, pillar) => {
  const attacker = CHONG_BY[pillar.zhi];
  if (!attacker) return null;
  return neighborsOf(pillar.key).some((key) => byKey[key]?.zhi === attacker
    && neighborsOf(key).filter((other) => byKey[other]?.zhi === pillar.zhi).length < 2) ? attacker : null;
};

/**
 * 得令、得地、得势三项打分。
 * @returns {{ total: number, ling: number, lingYuqi: { zhi: string, gan: string }|null, xiuQiu: { state: string, points: number }|null,
 *   di: number, shi: number, hourEstimate: number,
 *   roots: { key: string, name: string, zhi: string, gan: string, role: string, position: string, points: number, chong: string|null }[],
 *   stems: { key: string, name: string, gan: string, role: string, points: number }[] }}
 */
const scoreOf = (chart, dayWuxing) => {
  const yin = GENERATED_BY[dayWuxing];
  const supportRole = (element) => (element === dayWuxing ? '比劫' : element === yin ? '印' : null);
  const byKey = Object.fromEntries(chart.pillars.map((pillar) => [pillar.key, pillar]));
  const month = byKey.month;
  const monthMain = month?.hiddenGanDetails?.[0];
  const monthElement = monthMain ? GAN_WUXING[monthMain.gan] : null;
  const monthRole = monthElement ? supportRole(monthElement) : null;
  let ling = monthRole === '比劫' ? STRENGTH_SCORE.lingSame : monthRole === '印' ? STRENGTH_SCORE.lingYin : 0;
  // 辰戌丑未月：本气不帮身，所藏上一季的余气或墓库却是比劫，记一点得令。
  const yuqi = !ling && KU_MONTHS.has(month?.zhi)
    ? (month.hiddenGanDetails ?? []).slice(1).find((detail) => GAN_WUXING[detail.gan] === dayWuxing) ?? null
    : null;
  if (yuqi) ling = STRENGTH_SCORE.lingYuqi;
  // 旺相休囚死：月令是财，日主囚；是官杀，日主死。
  const xiuQiu = monthElement === CONTROLS[dayWuxing] ? { state: '囚', role: '财', points: STRENGTH_SCORE.lingCai }
    : monthElement === CONTROLLED_BY[dayWuxing] ? { state: '死', role: '官杀', points: STRENGTH_SCORE.lingGuan } : null;

  const roots = [];
  chart.pillars.forEach((pillar) => {
    const weight = STRENGTH_SCORE.branchWeight[pillar.key];
    if (!weight || !pillar.zhi) return;
    const chong = chongAttackerOf(byKey, pillar);
    pillar.hiddenGanDetails.forEach((detail, index) => {
      const role = supportRole(GAN_WUXING[detail.gan]);
      if (!role) return;
      const points = weight * (HIDDEN_WEIGHTS[index] ?? 0.3) * (role === '印' ? STRENGTH_SCORE.yinRoot : 1) * (chong ? STRENGTH_SCORE.chong : 1);
      roots.push({ key: pillar.key, name: pillar.name, zhi: pillar.zhi, gan: detail.gan, role, position: HIDDEN_POSITIONS[index] ?? '余气', points, chong });
    });
  });
  const di = Math.min(roots.reduce((sum, item) => sum + item.points, 0), STRENGTH_SCORE.diCap);
  // 会局：四支会成日主本气的三合、三会局，旺势不是逐支相加算得出的（任注「亥卯未全，木势旺盛」「支全寅卯辰，东方一气」），另加一笔；印局减半。
  const zhis = chart.pillars.map((pillar) => pillar.zhi).filter(Boolean);
  const juMatch = SAN_HE_JU.find((item) => supportRole(item.wuxing) && item.zhis.every((zhi) => zhis.includes(zhi)));
  const ju = juMatch
    ? { zhis: juMatch.zhis.join(''), kind: juMatch.kind, element: juMatch.wuxing, role: supportRole(juMatch.wuxing), points: STRENGTH_SCORE.ju * (supportRole(juMatch.wuxing) === '印' ? STRENGTH_SCORE.yinRoot : 1) }
    : null;

  const stems = chart.pillars
    .filter((pillar) => pillar.key !== 'day' && pillar.gan && supportRole(pillar.ganWuxing))
    .map((pillar) => ({ key: pillar.key, name: pillar.name, gan: pillar.gan, role: supportRole(pillar.ganWuxing), points: STRENGTH_SCORE.stem }));
  const shi = stems.length * STRENGTH_SCORE.stem;
  const hourEstimate = chart.pillars.some((pillar) => pillar.key === 'time' && !pillar.gan) ? STRENGTH_SCORE.unknownHour : 0;

  return {
    total: round2(ling + (xiuQiu?.points ?? 0) + di + (ju?.points ?? 0) + shi + hourEstimate),
    ling,
    lingYuqi: yuqi ? { zhi: month.zhi, gan: yuqi.gan } : null,
    xiuQiu,
    di: round2(di),
    ju,
    shi: round2(shi),
    hourEstimate,
    roots: roots.map((item) => ({ ...item, points: round2(item.points) })),
    stems,
  };
};

/** 调候用神，连同调候诸神在原局透、藏、无（presence、presenceText）。 */
const tiaoHouOfChart = (chart, monthZhi) => {
  const base = tiaoHouOf(chart.dayMaster.gan, monthZhi);
  if (!base) return null;
  const presence = tiaoHouPresenceOf(chart.pillars, base.stems);
  return { ...base, presence, presenceText: describeTiaoHouPresence(presence) };
};

/** 身弱时调候的官杀力量到这么多，算杀重身轻，调候让位于扶抑（见 analyzeStrength 里的注）。 */
const URGENT_SHA_SCORE = 3;
/** 身弱而印不到这么多分的，寒暖之神若是克我、耗我的，只取其暖局、解燥，不作用神（见 analyzeStrength 里的注）。 */
const WARM_YIN_SCORE = 2.5;
const WINTER_MONTHS = new Set(['亥', '子', '丑']);
/** 官杀只藏在支里又不当令的，力量不到这么多分（差不多只有一支本气）就算无力（见 analyzeStrength 里的注）。 */
const HIDDEN_SHA_SCORE = 2;
/** 寒暖调候为急的月令：冬月与正月寒，宜火；夏月燥，宜水。 */
const URGENT_TIAOHOU = Object.freeze({
  亥: { element: '火', label: '冬月寒冷' }, 子: { element: '火', label: '冬月寒冷' }, 丑: { element: '火', label: '冬月寒冷' },
  寅: { element: '火', label: '正月余寒' },
  巳: { element: '水', label: '夏月炎燥' }, 午: { element: '水', label: '夏月炎燥' }, 未: { element: '水', label: '夏月炎燥' },
});

/** 有根：在某一支的藏干里（本气、中气、余气都算）。 */
const rootedElementsOf = (chart) => new Set(chart.pillars.flatMap((pillar) => (pillar.hiddenGanDetails ?? []).map((detail) => GAN_WUXING[detail.gan])));

/** 透干的字地支无根，但生它的五行在原局力量这么多以上（有源，如杀重透印、杀印相生），仍算有力。 */
const SOURCE_SCORE = 3;
/** 燥土：未、戌。土生金只认辰、丑湿土（任注「未戌燥土」不能生金）。 */
const DRY_EARTH = new Set(['未', '戌']);

/**
 * 有力：某一支的本气；或透在年、月、时干而有根——在地支藏干里，或坐下本气生它（「庚金得载」），
 * 或生它的五行力量足（有源），或身旺时是食伤（日主生它）。透干而无根无源的不算（任注「土金无根，置之不用」）。
 */
const usableElementsOf = (chart, { strong = false, scores = {} } = {}) => {
  const rooted = rootedElementsOf(chart);
  const dayWuxing = chart.dayMaster.wuxing;
  // 坐下本气生它：庚坐辰「辰土归垣，庚金得载」。但未、戌是燥土，载不住金（任注「未乃南方燥土，木之库根，非生金之土，
  // 故辛金之君无能为矣」「亥卯未全……金气虚脱」）；只有日主自己是土、通根在这一支的（「未土通根有余，足以用辛金制杀」），辛金才算有载。
  const carried = (pillar) => {
    const main = pillar.hiddenGanDetails?.[0];
    if (!main || GENERATES[GAN_WUXING[main.gan]] !== pillar.ganWuxing) return false;
    return pillar.ganWuxing !== '金' || !DRY_EARTH.has(pillar.zhi) || dayWuxing === '土';
  };
  return new Set(chart.pillars.flatMap((pillar) => [
    pillar.key !== 'day' && pillar.gan && (rooted.has(pillar.ganWuxing) || carried(pillar) || (scores[GENERATED_BY[pillar.ganWuxing]] ?? 0) >= SOURCE_SCORE
      || (strong && pillar.ganWuxing === GENERATES[dayWuxing]))
      ? pillar.ganWuxing : null,
    pillar.hiddenGanDetails?.[0] ? GAN_WUXING[pillar.hiddenGanDetails[0].gan] : null,
  ]).filter(Boolean));
};

/**
 * 扶抑取用：按旺衰与病因排出喜用、忌神的五行，并给一句取用思路。
 * 有力（见 usableElementsOf）的排前，同样有力的保持原先的先后。中和按 lean 分界偏向一边取。
 */
/**
 * juElements：四支会成的三合、三会局的五行；mainElements：四支本气的五行；canShunJu：可不可以看顺局（见 analyzeStrength）。
 */
const supportAndRestrain = ({ band, total, scores, dayWuxing, usable, touCounts = {}, juElements = new Set(), mainElements = new Set(), monthZhi = '', canShunJu = false }) => {
  const yin = GENERATED_BY[dayWuxing];
  const output = GENERATES[dayWuxing];
  const wealth = CONTROLS[dayWuxing];
  const officer = CONTROLLED_BY[dayWuxing];
  const usableFirst = (elements) => [...elements.filter((element) => usable.has(element)), ...elements.filter((element) => !usable.has(element))];
  const byScoreDesc = (elements) => [...elements].sort((a, b) => scores[b] - scores[a]);

  if (band === '中和') {
    // 中和而官杀两透有力、食伤又透出的（「天干两杀通根辰支，年干乙木……正克泄交加」），克泄交加，按偏弱一边取（任注取羊刃帮身）；
    // 只有官杀两透而无食伤泄身的，仍可「身旺用官」（「此以丁火为源头……身旺用官」）。
    const shaHeavy = (touCounts[officer] ?? 0) >= 2 && usable.has(officer) && (touCounts[output] ?? 0) >= 1;
    const leanStrong = total >= STRENGTH_BOUNDS.lean && !shaHeavy;
    const leaned = supportAndRestrain({ band: leanStrong ? '偏强' : '偏弱', total, scores, dayWuxing, usable, touCounts, juElements, mainElements, monthZhi, canShunJu });
    return { ...leaned, basis: `日主中和略偏${leanStrong ? '旺' : '弱'}，${leaned.basis}` };
  }

  if (band === '偏弱' || band === '极弱') {
    const weightOf = (element) => scores[element] + TOU_WEIGHT * (touCounts[element] ?? 0);
    const heaviest = [output, wealth, officer].sort((a, b) => weightOf(b) - weightOf(a))[0];
    let favorable;
    let basis;
    /** 扶抑明指为病的一行（「反以火为病」），调候也不再把它列进喜用。 */
    let sick = null;
    if (heaviest === wealth) {
      favorable = [dayWuxing, yin];
      basis = '身弱财重，取比劫帮身，印次之';
    } else if (heaviest === officer) {
      if (!usable.has(yin) && juElements.has(output)) {
        // 印无力而食伤会成局：食伤制杀虽有功，日主受克又受泄，「制之以威，不若化之以德」，仍取印化杀，食伤反为病
        // （任注「干透两庚，正当秋令，支会火局，虽制杀有功，而克泄并见……不喜会火局也，反以火为病矣。故子运辰年，大魁天下」）。
        favorable = [yin, dayWuxing];
        basis = '身弱官杀重，印星无力而食伤又会成局，制之以威不若化之以德，取印化杀生身，比劫帮身，食伤反为病';
        sick = output;
      } else if (!usable.has(yin) && usable.has(output) && weightOf(output) >= XIE_HEAVY_SCORE) {
        // 官杀重、印无力而食伤也重：克泄交加，再取食伤制杀便泄得更狠，先以比劫帮身（任注「金寒水冷，过于泄气，全赖酉时扶身……
        // 天干丁火不过取其敌寒解冻，非用丁火也。用神必在酉金」；「月时两透壬水，日主三面受敌……全赖午火旺刃当权为用，更喜戌之燥土，制水会火」）。
        favorable = [dayWuxing, output, yin];
        basis = '身弱官杀重，印星无力，食伤又重，克泄交加，取比劫帮身，食伤制杀次之';
      } else if (!usable.has(yin) && usable.has(output)) {
        favorable = [output, yin, dayWuxing];
        basis = '身弱官杀重，印星无力，取食伤制杀';
      } else {
        favorable = [yin, dayWuxing];
        basis = '身弱官杀重，取印化杀生身，比劫次之';
      }
    } else if (canShunJu && scores[officer] === 0 && !(touCounts[yin] ?? 0)
      && (juElements.has(output) || (!mainElements.has(yin) && (dayWuxing !== '金' || !WINTER_MONTHS.has(monthZhi))))) {
      // 顺局：食伤最重，原局一点官杀也没有，印不透干、地支也没有本气，食伤顺流而下没有东西拦着，便不拿印去逆它，顺其生化之势——
      // 「从儿不管身强弱，只要吾儿又得儿。原注：……不论日主强弱，而又看金能生水气，转成生育之意」；任注「谓金水二人同心，必须顺其金水之性」
      // （癸酉 甲子 庚辰 甲申，火土运「家业破尽」）、「辛金并透……壬水旺而逢生，纯粹可观」（辛丑 辛丑 戊申 壬子，戊戌运「夺去壬水」、丙寅年不禄）。
      // 财在地支有本气的用财（儿又得儿），没有的用食伤。食伤会成局的，支里的印随局化去，也算；没有会局的，支里有印的本气就用印
      // （甲子 丙子 庚辰 庚辰「用神不在丙火，而在辰土」），冬月庚辛更是「衰弱用土也」。
      const cai = mainElements.has(wealth);
      return {
        favorable: cai ? [wealth, output] : [output, dayWuxing],
        unfavorable: byScoreDesc(cai ? [yin, dayWuxing] : [yin, officer]),
        basis: `身弱食伤重，而官杀全无、印星无力，食伤顺流无阻，顺其势取${cai ? '财星为用，食伤次之' : '食伤为用，比劫次之'}（《滴天髓·顺局》「从儿不管身强弱，只要吾儿又得儿」）`,
        sick: null,
        shunJu: true,
      };
    } else {
      favorable = [yin, dayWuxing];
      basis = '身弱食伤重，取印制伤生身，比劫次之';
    }
    favorable = usableFirst(favorable);
    const unfavorable = byScoreDesc([output, wealth, officer].filter((element) => !favorable.includes(element)));
    return { favorable, unfavorable, basis, sick };
  }

  let favorable;
  let basis;
  // 母多灭子：印在比劫两倍以上，财星、食伤都无力，破不了印、也泄不动，只得顺母之性，以比劫帮身为用，
  // 财星犯母、官杀生印为忌（任注「土重金埋，母多灭子……一交庚申，助起日元，顺母之性，大得际遇」
  // 「一交壬运，水木齐来，犯母之性」「春初嫩木……子申拱水，乃母多灭子也」）。
  if (scores[yin] > scores[dayWuxing] && !usable.has(wealth) && !usable.has(output) && scores[yin] >= MOTHER_HEAVY * scores[dayWuxing]) {
    return { favorable: [dayWuxing, yin], unfavorable: byScoreDesc([wealth, officer, output]), basis: '印多灭子，财星、食伤无力，顺母之性，取比劫帮身' };
  }
  if (scores[yin] > scores[dayWuxing] && !usable.has(wealth)) {
    // 印多身旺而财星无力：官杀生印、印又生身，官杀不作喜用，列为忌神（有财破印、滋杀的，官杀照旧可用）。
    // 拿《滴天髓阐微》命造的岁运对照：身旺印多的造，官杀运原书判凶的多（前后两半命造都是如此）。
    favorable = [wealth, output];
    basis = '身旺印多，取财破印，食伤次之；官杀生印，为忌';
    favorable = usableFirst(favorable);
    if (total >= STRENGTH_BOUNDS.extremeStrong) {
      favorable = [output, wealth];
      basis = '旺极宜泄，先取食伤泄秀；官杀生印，为忌';
    }
    return { favorable, unfavorable: byScoreDesc([yin, dayWuxing, officer]), basis };
  }
  if (scores[yin] > scores[dayWuxing]) {
    favorable = [wealth, output, officer];
    basis = '身旺印多，取财破印，食伤、官杀次之';
    // 财星有力，官星又透出有力（有根、坐下生它或有源，见 usableElementsOf）、不比印重的，身旺足以用官
    // （任注「日元生旺，足以用官」「身旺用官」；庚午 己卯 壬申 己酉「喜其官印通根，年支逢财……日元生旺，足以用官」）。
    // 官杀比印还重的，官杀本身就是病，仍取财破印。
    if (usable.has(officer) && (touCounts[officer] ?? 0) > 0 && scores[officer] < scores[yin]) {
      favorable = [officer, wealth, output];
      basis = '身旺印多，官星透出有力，足以用官，财、食伤次之';
    }
  } else if (total >= STRENGTH_BOUNDS.tooStrong && usable.has(output)) {
    // 太旺（3.3 分以上、未到旺极）：官杀逆其旺势反激，宜食伤泄秀（任注《衰旺》「木太旺者，似金也，以丁火为用」
    // （甲辰 丁卯 甲子 戊辰）、「水太旺者，似土也，喜其寅木吐秀」（壬寅 辛亥 壬子 辛丑）；戊辰 乙丑 戊戌 辛酉「重重厚土……伤官又旺，其势足以敌官星之寡。
    // 故初交丙寅丁卯，官星得地，刑耗多端」）。
    favorable = [output, wealth, officer];
    basis = '身旺太过，官杀逆其旺势，取食伤泄秀，财次之';
  } else {
    favorable = [officer, output, wealth];
    basis = usable.has(officer) ? '身旺比劫多，取官杀制劫，食伤、财次之' : '身旺比劫多，官杀无力，取食伤泄秀';
  }
  if (total >= STRENGTH_BOUNDS.extremeStrong) {
    // 旺极只可顺其势而泄（「只可顺其势，不可逆其流」），食伤哪怕只藏在支中（寅中丙火）也放第一位，不因无力退后
    // （任注「木旺金缺，必要有火为佳」，壬寅 壬寅 甲寅 壬申；癸未 癸亥 壬子 戊申「所嫌未戊两字激水之性」，壬戌、己未土运皆凶）。
    return { favorable: [output, ...usableFirst(favorable.filter((element) => element !== output))], unfavorable: byScoreDesc([yin, dayWuxing]), basis: '旺极宜泄，先取食伤泄秀' };
  }
  favorable = usableFirst(favorable);
  return { favorable, unfavorable: byScoreDesc([yin, dayWuxing]), basis };
};

/**
 * 用、喜、忌、仇、闲：取定用神后，用神与生用神者为喜；克用神者（忌神）、用神所克者（仇神）为忌；
 * 用神所生者为闲神，扶抑本就取它的仍列喜用。
 */
const godsAroundYong = (favorable) => {
  const yong = favorable[0];
  if (!yong) return { favorable, unfavorable: [] };
  const xi = GENERATED_BY[yong];
  const xian = GENERATES[yong];
  const kept = favorable.filter((element) => element === yong || element === xi || element === xian);
  return {
    favorable: kept.includes(xi) ? kept : [...kept, xi],
    unfavorable: [CONTROLLED_BY[yong], CONTROLS[yong]],
  };
};

/**
 * @param {object} chart buildBaziChart 的结果
 * @param {{ side?: 'strong'|'weak'|null }} [options] side 不给时按打分定身旺身弱；给了就不管打分、硬按这一边取用
 *   （「另一种看法」用，见 baziReading.js），band、score 仍是打分的结果
 */
export const analyzeStrength = (chart, { side = null } = {}) => {
  const dayWuxing = chart.dayMaster.wuxing;
  const roles = getElementRoles(dayWuxing);
  const support = new Set([dayWuxing, GENERATED_BY[dayWuxing]]);
  const scores = Object.fromEntries(WUXING.map((element) => [element, 0]));
  const byKey = Object.fromEntries(chart.pillars.map((pillar) => [pillar.key, pillar]));

  chart.pillars.forEach((pillar) => {
    if (!pillar.gan) return; // 时辰不详时没有时柱
    if (pillar.key !== 'day') scores[pillar.ganWuxing] += 1;
    const factor = pillar.key === 'month' ? MONTH_FACTOR : 1;
    pillar.hiddenGanDetails.forEach((detail, index) => {
      scores[GAN_WUXING[detail.gan]] += (HIDDEN_WEIGHTS[index] ?? 0.3) * factor;
    });
  });

  const total = WUXING.reduce((sum, element) => sum + scores[element], 0);
  const supportScore = [...support].reduce((sum, element) => sum + scores[element], 0);
  const ratio = total ? supportScore / total : 0;
  const score = scoreOf(chart, dayWuxing);
  const { band, hint } = bandOf(score.total);

  const monthMain = byKey.month?.hiddenGanDetails?.[0];
  const monthElement = monthMain ? GAN_WUXING[monthMain.gan] : null;
  const deLing = Boolean(monthMain && support.has(monthElement));
  const deDi = chart.pillars
    .filter((pillar) => pillar.hiddenGanDetails.some((detail) => support.has(GAN_WUXING[detail.gan])))
    .map((pillar) => ({
      name: pillar.name,
      zhi: pillar.zhi,
      tongGen: pillar.hiddenGanDetails.some((detail) => GAN_WUXING[detail.gan] === dayWuxing),
    }));
  const deShi = chart.pillars
    .filter((pillar) => pillar.key !== 'day' && support.has(pillar.ganWuxing))
    .map((pillar) => ({ name: pillar.name, gan: pillar.gan, role: roles[pillar.ganWuxing] }));

  const tiaoHou = tiaoHouOfChart(chart, byKey.month?.zhi ?? '');
  const leansStrong = side ? side === 'strong' : band === '偏强' || band === '极强' || (band === '中和' && score.total >= STRENGTH_BOUNDS.lean);
  const usable = usableElementsOf(chart, { strong: leansStrong, scores });
  const touCounts = {};
  chart.pillars.forEach((pillar) => {
    if (pillar.key !== 'day' && pillar.gan) touCounts[pillar.ganWuxing] = (touCounts[pillar.ganWuxing] ?? 0) + 1;
  });
  // 身旺而官杀只藏在支里、又不当令，合起来不到 2 分的，制不住旺神，也润不了局，不算有力——任注「四柱无金，子水燥干，未土为用」
  // （丙子 乙未 丙辰 乙未）、「最喜寅时，疏其辰土之淤塞，纳其壬水之旺神」（壬寅 壬子 壬辰 壬寅，用木不用辰土）。
  // 藏在两三支里、到了 2 分的不在此列；当令的照旧（「午火真神得用」，庚申 壬午 辛酉 癸巳）；
  // 冬月、正月庚辛日支里的火照旧算暖（《穷通宝鉴》十月庚金「支藏丙火，桃浪之仙」）。
  const officer = CONTROLLED_BY[dayWuxing];
  const wealth = CONTROLS[dayWuxing];
  const yin = GENERATED_BY[dayWuxing];
  const warmingOfficer = officer === '火' && URGENT_TIAOHOU[byKey.month?.zhi]?.element === '火';
  if (leansStrong && !touCounts[officer] && monthElement !== officer && !warmingOfficer && scores[officer] < HIDDEN_SHA_SCORE) usable.delete(officer);
  // 四支会成的三合、三会局（不论帮身还是他党），取用时「支会火局」一类条件用。
  const juElements = new Set(SAN_HE_JU.filter((item) => item.zhis.every((zhi) => chart.pillars.some((pillar) => pillar.zhi === zhi))).map((item) => item.wuxing));
  const mainElements = new Set(chart.pillars.map((pillar) => GAN_WUXING[pillar.hiddenGanDetails?.[0]?.gan]).filter(Boolean));
  const fuYi = supportAndRestrain({
    band: side ? (side === 'strong' ? '偏强' : '偏弱') : band, total: score.total, scores, dayWuxing, usable, touCounts, juElements, mainElements,
    monthZhi: byKey.month?.zhi ?? '',
    // 「官杀全无」要四柱齐全才说得准；硬按一边取用的（另一种看法）不看顺局。
    canShunJu: !side && !score.hourEstimate,
  });
  let { favorable } = fuYi;
  let urgent = null;
  /** 寒暖本该为急、却让位于扶抑的缘由（任注），写进调候说明。 */
  let yielded = '';
  if (tiaoHou) {
    const element = tiaoHou.element;
    // 调候为急也有让位于扶抑的时候（任注）：身弱而调候的那一行是官杀、官杀力量已在 3 分以上的，杀重身轻，火只是暖局——
    // 「天干丁火不过取其敌寒解冻，非用丁火也……凡冬金喜火，取其暖局之意，非作用神也」（丁巳 壬子 辛巳 丁酉，用酉金）、
    // 「月时两透壬水，日主三面受敌……全赖午火旺刃当权为用」（庚戌 壬午 丙子 壬辰）；身旺比劫多而官杀当令、扶抑正取官杀制劫的，
    // 调候的食伤不急，「午火真神得用」（庚申 壬午 辛酉 癸巳，用火不用壬癸）。
    // 身弱而印又不足的，调候的官杀、冬月水日主的火财也只取其暖局：「凡金水伤官用火，必要身旺……衰弱用土也」（甲戌 丙子 庚子 丙戌）、
    // 「用神在土，不在火也。柱中之火，不过取其暖局耳」（丁亥 壬子 庚子 辛巳）、「木疏厚土……生扶日元」（癸亥 己未 丙午 己丑）、
    // 「财杀太重，旺中变弱」（己酉 丙子 癸未 戊午，未运不能免祸）。印够的（2.5 分以上）火生土、土生金，照旧先取火。
    // 夏月戊己日的水是财，《穷通宝鉴》「取癸为要」，又没有命例可对，不在此列。
    const shaHeavyWeak = element === officer && !leansStrong && scores[officer] >= URGENT_SHA_SCORE;
    const yinThinWeak = !leansStrong && !shaHeavyWeak && scores[yin] < WARM_YIN_SCORE && (element === officer || (element === wealth && element === '火'));
    const zhenShenDeYong = element === GENERATES[dayWuxing] && leansStrong && fuYi.favorable[0] === officer && monthElement === officer;
    const couldUrge = URGENT_TIAOHOU[byKey.month?.zhi]?.element === element && usable.has(element) && rootedElementsOf(chart).has(element);
    urgent = couldUrge && !shaHeavyWeak && !yinThinWeak && !zhenShenDeYong ? URGENT_TIAOHOU[byKey.month.zhi] : null;
    if (couldUrge && shaHeavyWeak) {
      yielded = `${URGENT_TIAOHOU[byKey.month.zhi].label}本宜${element}，但身弱而${element}是官杀、已重，${element === '火'
        ? '火只取其暖局之意（任注「凡冬金喜火，取其暖局之意，非作用神也」）' : '水只能解燥（任注「日主三面受敌……全赖午火旺刃当权为用」）'}，不作用神`;
    }
    else if (couldUrge && yinThinWeak) {
      yielded = `${URGENT_TIAOHOU[byKey.month.zhi].label}本宜${element}，但身弱、印又不足，${element}是${roles[element]}，${element === wealth
        ? '身弱担不起，只取其暖局之意（任注「财杀太重，旺中变弱」）'
        : element === '火' ? '只取其暖局之意（任注「凡金水伤官用火，必要身旺……衰弱用土也」）' : '只能解燥（任注「木疏厚土……生扶日元」）'}，不作用神`;
      // 克我的官杀正好生印（「火能生土，亦是元机暗里存也」，巳中藏戊），印哪怕只藏在支里也先取印。
      if (element === officer) favorable = [yin, ...favorable.filter((item) => item !== yin)];
    }
    else if (couldUrge && zhenShenDeYong) yielded = `${URGENT_TIAOHOU[byKey.month.zhi].label}本宜${element}，但比劫多而官杀当令，扶抑正取官杀制劫（任注「真神得用」），${element}泄身不急`;
    if (urgent) favorable = [element, ...favorable.filter((item) => item !== element)];
    else if (!favorable.includes(element) && fuYi.sick !== element) favorable = [...favorable, element];
  }
  const gods = godsAroundYong(favorable);
  favorable = gods.favorable;
  // 扶抑明指为病的一行（「反以火为病」）也列进忌神。
  const unfavorable = fuYi.sick && !gods.unfavorable.includes(fuYi.sick) ? [...gods.unfavorable, fuYi.sick] : gods.unfavorable;
  const yong = favorable[0];
  // 扶抑列作次选、却克用神或为用神所克而转为忌神的（身旺取官杀制劫时的食伤、用食伤制杀时的印），另写一句说明，免得「次之」与忌神相左；
  // 调候那一行的去留调候说明里已经讲了，不重复。
  const demoted = fuYi.favorable.filter((element) => !favorable.includes(element) && unfavorable.includes(element) && element !== tiaoHou?.element);
  const godsNote = demoted.length ? `${demoted.map((element) => `${roles[element]}${CONTROLS[element] === yong ? '克用神' : '为用神所克'}`).join('、')}，不列喜用` : '';

  let tiaoHouNote = '';
  if (tiaoHou) {
    const element = tiaoHou.element;
    if (urgent) tiaoHouNote = `${urgent.label}，调候为急：${element}有力有根，${fuYi.unfavorable.includes(element) ? `扶抑虽嫌${element}，仍` : ''}取${element}为先`;
    else if (yielded) tiaoHouNote = `${yielded}${unfavorable.includes(element) ? '，列为忌神' : favorable.includes(element) ? '，只同列喜用' : ''}`;
    else if (fuYi.sick === element) tiaoHouNote = `调候宜${element}，但扶抑以${element}为病，不作喜用`;
    else if (yong === element || fuYi.favorable[0] === element) tiaoHouNote = `调候宜${element}，与扶抑取用一致`;
    else if (favorable.includes(element)) tiaoHouNote = `调候宜${element}，${element}${GENERATES[element] === yong ? '生用神' : '与用神相生'}，同列喜用`;
    else if (unfavorable.includes(element)) tiaoHouNote = `调候宜${element}，但${element}${CONTROLS[element] === yong ? '克用神' : '为用神所克'}，以用神为重，不作喜用`;
    else tiaoHouNote = `调候宜${element}，${element}为用神所生（闲神），可作参考`;
  }
  const describe = (element) => ({
    element,
    role: roles[element],
    tiaoHou: tiaoHou?.element === element,
    usable: usable.has(element),
  });

  return {
    dayWuxing,
    scores: Object.fromEntries(WUXING.map((element) => [element, round1(scores[element])])),
    percents: Object.fromEntries(WUXING.map((element) => [element, total ? Math.round((scores[element] / total) * 100) : 0])),
    roles,
    supportScore: round1(supportScore),
    total: round1(total),
    ratio,
    score,
    band,
    hint,
    deLing,
    monthMain: monthMain ? { gan: monthMain.gan, role: roles[GAN_WUXING[monthMain.gan]] } : null,
    deDi,
    deShi,
    tiaoHou,
    basis: fuYi.basis,
    tiaoHouNote,
    godsNote,
    favorable: favorable.map(describe),
    unfavorable: unfavorable.map(describe),
    ...(side ? { side } : {}),
    // 按顺局取用的（食伤顺流，不扶身），白话页、另一种看法要分开说
    ...(fuYi.shunJu && !urgent ? { shunJu: true } : {}),
  };
};
