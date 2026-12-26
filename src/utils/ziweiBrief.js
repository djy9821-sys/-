/**
 * 首页紫微简报里「书上怎么说」的部分。
 *
 * 做法：看这一层运限落在本命哪一宫、宫里坐着什么星，把《紫微斗数全书》对这一宫的原话摆出来。
 *   - 今年：卷三「论太岁小限星辰庙陷遇十二宫中吉凶」，十二宫各有一张「太岁所值吉凶星」的名单，另有按生年干说的话；
 *     再看当年斗君（正月）落的宫。
 *   - 今月：卷二十二宫各篇末尾的「斗君」一条。斗君是流年正月起处，逐月顺行一宫（通行的排法），走到哪一宫就看那一宫的话。
 *   - 今日、今时：书上没有单独断一天、一个时辰的话，只说「加凑大小岁月日时五者参详」，所以只摆事实，不下断语。
 *
 * 只算本命的星和生年四化。书上说「太岁所值」，是太岁走到那一宫碰上的星：名单里寅宫的陀罗、卯酉两宫的擎羊，
 * 流年的羊陀在寅年、卯年、酉年根本到不了那里，只能是本命的。流曜、运限四化列在依据里，不算进吉凶。
 *
 * 书上断官非、孝服、疾病、死亡的字句不引（古书派不据命盘断这些），只引说人、说财的那半句；全文在藏经阁里点得开。
 * 紫微这一块没有命例回归，所以每一句都写成「书上这样说」。
 * 引文、白话、星名单由 test/ziwei-brief.test.js 逐条对回藏经阁。这个文件不引古籍库（一百多万字），首页用不着下载。
 */
import { cite } from '../data/classics.js';
import { ziweiDoujunIndex } from './ziweiDoujun.js';

const ZHI = Object.freeze(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']);
const words = (text) => (text ? text.split(' ') : []);
const sourceOf = (id, section) => Object.freeze({ id: `ziwei.quanshu.${id}`, title: cite('ziwei', section) });

/** 吉星、凶星照哪一条点的名（《论大限》《诸星问答》），界面的依据里列出来。 */
export const BRIEF_STAR_LISTS = Object.freeze({
  // 「擎羊陀罗火铃空劫忌星」：书上的天空与地劫并举，就是排盘里的地空。
  sha: Object.freeze(['擎羊', '陀罗', '火星', '铃星', '地空', '地劫']),
  // 「昌曲禄存」「左右昌曲」「魁钺、左右」。
  jiAux: Object.freeze(['禄存', '左辅', '右弼', '文昌', '文曲', '天魁', '天钺']),
  // 「紫微天府天同太阳太阴……吉星」，要「庙旺得地」才算。
  jiMajor: Object.freeze(['紫微', '天府', '天同', '太阳', '太阴']),
  bright: Object.freeze(['庙', '旺', '得']),
});

export const BRIEF_RULES = Object.freeze([
  Object.freeze({ label: '凶星', text: '擎羊、陀罗、火星、铃星、地空、地劫，和化忌的星', quote: '若限内有擎羊陀罗火铃空劫忌星为伴，成败不一', source: sourceOf('lundaxian.001', '论大限·限逢吉凶庙陷总论') }),
  Object.freeze({ label: '吉星', text: '紫微、天府、天同、太阳、太阴，文昌、文曲、禄存，和化禄的星', quote: '遇紫微天府天同太阳太阴昌曲禄存禄主吉星', source: sourceOf('lundaxian.002', '论大限·行诸宫吉凶星辰') }),
  Object.freeze({ label: '吉星', text: '天魁、天钺、左辅、右弼，和化科、化权的星', quote: '小限太岁逢魁钺、左右、台座、日月、科权禄马三方拱照', source: sourceOf('zhuxing.037', '流年昌曲') }),
  Object.freeze({ label: '庙旺', text: '紫微、天府、天同、太阳、太阴要庙、旺、得地才算吉星', quote: '如宫分星缠全吉庙旺得地', source: sourceOf('lundaxian.001', '论大限·限逢吉凶庙陷总论') }),
]);

const WUZHE = Object.freeze({
  quote: '更须看月值恶杀，日值恶杀，加凑大小岁月日时五者参详吉凶推断',
  plain: '还须看流月是否值恶杀、流日是否值恶杀，再把大限、小限、太岁、月、日、时五者合起来参详，推断吉凶',
  source: sourceOf('lundaxian.004', '论大限·五者参详与太岁所行星曜'),
});
const TAISUI_SOURCE = sourceOf('liuniantaisui.001', '论流年太岁吉凶星杀·太岁命宫三方对照');
const TAISUI_MING = Object.freeze({ quote: '太岁在命宫行者祸福尤紧', plain: '太岁行到命宫的那一年，祸福尤其要紧', source: TAISUI_SOURCE });
const TAISUI_AROUND = Object.freeze({ quote: '凡太岁看三方对照星辰吉凶何如以定祸福', plain: '凡看太岁，要看它三方对照的星辰吉凶如何，来定祸福', source: TAISUI_SOURCE });
const TAISUI_FUDE = Object.freeze({
  quote: '岁君大小限过，逢吉则享福，逢凶则劳力辛苦',
  plain: '太岁、大限、小限行过福德宫，逢吉星就享福，逢凶星就劳力辛苦',
  source: sourceOf('gongfude.024', '论福德·大小限岁君'),
});
/** 上面几句不分宫的引文，测试拿去逐条对回藏经阁。 */
export const BRIEF_FIXED_QUOTES = Object.freeze([WUZHE, TAISUI_MING, TAISUI_AROUND, TAISUI_FUDE]);

/**
 * 十二宫的「斗君」一条。says：原话说的是「其年」「其月」还是两样都说；吉、凶各取半句。
 * 命宫一篇没有专讲斗君的话。
 */
const doujunOf = (id, section, says, good, bad, extra = {}) => Object.freeze({
  source: sourceOf(id, section), says,
  good: Object.freeze({ quote: good[0], plain: good[1] }),
  bad: Object.freeze({ quote: bad[0], plain: bad[1] }),
  ...extra,
});
export const BRIEF_DOUJUN = Object.freeze({
  兄弟: doujunOf('gongxiongdi.022', '论兄弟·斗君', 'year', ['逢吉星兄弟一年和睦', '逢吉星，兄弟一年和睦'], ['逢凶杀有刑者不见刑主有兄弟争斗', '逢凶杀，有刑克；不见刑克的，也主兄弟争斗']),
  夫妻: doujunOf('gongfuqi.022', '论妻妾·斗君过度', null, ['逢吉星妻妾美无灾克', '逢吉星，妻妾美好，没有灾克'], ['逢恶星妻妾有灾厄', '逢恶星，妻妾有灾厄'], { badLeft: '原文后面还有按本命夫妻宫再分轻重的话，这里没有引。' }),
  子女: doujunOf('gongzinv.024', '论子女·斗君', null, ['逢吉子女昌盛', '逢吉星，子女昌盛'], ['逢凶刑克或子破家', '逢凶星，有刑克，或者儿子破家']),
  财帛: doujunOf('gongcaibo.023', '论财帛·斗君', 'month', ['斗君遇吉其月发财', '斗君遇吉星，那一月发财'], ['遇凶恶空劫耗忌星其月损财', '遇凶恶之星和地空、地劫、耗星、化忌，那一月损财'], { badLeft: '原文后面还有口舌官非的话，古书派不据命盘断官司，这里没有引。' }),
  疾厄: doujunOf('gongjie.021', '论疾厄·斗君', 'year', ['斗君遇吉身心安宁其年无灾', '斗君遇吉星，身心安宁，这一年无灾'], ['遇凶杀本生人有畏忌其年多灾', '遇凶杀之星，本命生人有所畏忌，这一年多灾']),
  迁移: doujunOf('gongqianyi.024', '论迁移·斗君', null, ['斗君过度遇吉动中吉', '遇吉星，动中吉'], ['遇凶杀动中有口舌', '遇凶杀之星，动中有口舌']),
  仆役: doujunOf('gongnupu.024', '论奴仆·斗君', null, ['斗君过度逢吉星则奴仆归顺', '逢吉星，奴仆归顺'], ['逢凶忌耗杀或恨主而走，或凶奴仆而招是非', '逢凶星、化忌、耗星、杀星，奴仆或者恨主而逃，或者凶恶，招来是非']),
  官禄: doujunOf('gongguanlu.024', '论官禄·斗君', 'both', ['斗君遇吉其年月财官旺', '斗君遇吉星，那一年那一月财官都旺'], ['逢凶忌财官不显达，有劳禄奔波', '逢凶星、化忌，财官不显达，有劳碌奔波']),
  田宅: doujunOf('gongtianzhai.022', '论田宅·斗君', 'year', ['斗君过度遇吉星其年田产倍进', '遇吉星，那一年田产倍进'], ['逢凶杀忌耗退败', '逢凶杀之星和化忌、耗星，退败']),
  福德: doujunOf('gongfude.023', '论福德·斗君', 'year', ['斗君遇吉其年安静', '斗君遇吉星，这一年安静'], ['逢杀不宁', '逢杀星，不宁']),
  父母: doujunOf('gongfumu.024', '论父母·魁钺与斗君', null, ['斗君过度逢吉父母吉利无灾伤，得安逸内外有喜', '逢吉星，父母吉利，没有灾伤，得安逸，内外都有喜事'], ['遇凶则父母不利', '遇凶星，就对父母不利']),
});

/**
 * 「太岁所值吉凶星」与按生年干说的话，一宫一份。
 * good / bad：[星名单, 引文, 白话]；凶的一边引文、白话各是几段（中间省了官非、孝服一类的字句），ji：名单里有没有「忌星」。
 * clauses：[条目尾号, 吉凶, 星, 生年干, 引文, 白话, { zhi }?]；引文为 null 的是书上断官非的一句，不引。
 */
const taisuiOf = (good, bad, clauses) => Object.freeze({
  good: Object.freeze({ stars: Object.freeze(words(good[0])), quote: good[1], plain: good[2] }),
  bad: Object.freeze({ stars: Object.freeze(words(bad[0])), ji: bad[1], quote: Object.freeze(bad[2]), plain: Object.freeze(bad[3]) }),
  clauses: Object.freeze(clauses.map(([entry, tone, stars, stems, quote, plain, more = {}]) => Object.freeze({ entry, tone, stars: Object.freeze(words(stars)), stems, quote, plain, zhi: more.zhi ?? null }))),
});
const JIAZI = ['009', 'bad', '', '甲', '甲子生人不喜寅申岁限', '甲子年生人，不喜岁限走到寅、申', { zhi: '子' }];
export const BRIEF_TAISUI = Object.freeze({
  子: taisuiOf(
    ['禄存 天机 天同 太阴 文昌 文曲 左辅 右弼 破军 天相 廉贞 武曲 天府 巨门 七杀', '可断其年人财两美事事遂心', '可断这一年人财两美，事事称心'],
    ['贪狼 紫微 天梁 太阳 擎羊', true, ['便断人财耗散', '减半论之'], ['就断人财耗散', '减半来论']],
    [
      ['002', 'good', '七杀 破军', '癸庚己', '七杀破军在子宫守岁限癸庚己生人发福', '七杀、破军在子宫守岁限，癸、庚、己年生人发福'],
      ['002', 'good', '巨门 天机', '乙癸', '巨门天机乙癸生人发福', '巨门、天机，乙、癸年生人发福'],
      ['002', 'good', '天府 天相 天梁', '丁己庚', '天府天相天梁丁己庚人财旺遂心', '天府、天相、天梁，丁、己、庚年生人人财兴旺、称心如意'],
      ['002', 'good', '天同', '丙丁', '天同丙丁生人财官双美', '天同，丙、丁年生人财官双美'],
      ['003', 'bad', '紫微', '丙戊', '紫微在子宫守命及岁限丙戊生人悔吝，破财灾殃', '紫微在子宫守命或守岁限，丙、戊年生人有悔吝，破财，有灾殃'],
    ],
  ),
  丑: taisuiOf(
    ['紫微 天相 天梁 太阴 天府 禄存 廉贞 破军 文昌 文曲 天机 左辅 右弼', '可断其年事事遂心', '可断这一年事事称心'],
    ['天同 巨门 武曲 贪狼 太阳 擎羊', true, ['便断其年人财耗散', '减半论之'], ['就断这一年人财耗散', '减半来论']],
    [
      ['005', 'good', '天机', '丙辛', '天机在丑守命丙辛生人发旺', '天机在丑守命，丙、辛年生人发旺'],
      ['005', 'good', '天相', '戊', '天相戊生人发旺', '天相，戊年生人发旺'],
      ['005', 'good', '太阴 武曲', '丙戊', '太阴武曲丙戊生人发旺', '太阴、武曲，丙、戊年生人发旺'],
      ['005', 'good', '天府 廉贞', '戊', '天府廉贞戊生人发旺', '天府、廉贞，戊年生人发旺'],
      ['005', 'good', '天梁', '丙戊辛', '天梁丙戊辛生人发旺', '天梁，丙、戊、辛年生人发旺'],
      ['006', 'bad', '太阴', '戊', '太阴在丑宫守命戊生人悔吝', '太阴在丑宫守命，戊年生人有悔吝'],
      ['006', 'bad', '太阳', '甲乙', '太阳星甲乙生人悔吝', '太阳星，甲、乙年生人有悔吝'],
      ['006', 'bad', '天机', '丙辛癸', '天机丙辛癸生人悔吝', '天机，丙、辛、癸年生人有悔吝'],
      ['006', 'bad', '天同 廉贞', '丁庚', null, null],
    ],
  ),
  寅: taisuiOf(
    ['紫微 天府 天机 太阴 武曲 七杀 天同 天相 太阳 巨门 天梁', '便断其年人财进益作事遂心', '就断这一年人财进益，作事称心'],
    ['贪狼 陀罗', true, ['便断其年人财破散', '减半论之'], ['就断这一年人财破散', '减半来论']],
    [
      ['008', 'good', '紫微 太阳 武曲 天梁 七杀', '甲庚丁己', '紫微太阳武曲天梁七杀，甲庚丁己生人财官双美', '紫微、太阳、武曲、天梁、七杀，甲、庚、丁、己年生人财官双美'],
      ['009', 'bad', '廉贞 贪狼 破军', '丙戊', null, null],
      JIAZI,
    ],
  ),
  卯: taisuiOf(
    ['太阴 天梁 紫微 天机 天同 天府 贪狼 巨门 七杀', '即断其年人财兴旺，婚姻喜事重重，诸事称心', '就断这一年人财兴旺，婚姻喜事重重，诸事称心'],
    ['廉贞 破军 太阴 天相 擎羊', true, ['其年破财', '减半论之'], ['这一年破财', '减半来论']],
    [
      ['011', 'good', '紫微 天机 太阳 天相 天府 天同 武曲', '乙辛', '紫微天机太阳天相天府天同武曲在命乙辛生人发旺', '紫微、天机、太阳、天相、天府、天同、武曲在命，乙、辛年生人发旺'],
      ['012', 'bad', '廉贞', '甲丙', '廉贞甲丙生人横破财', '廉贞，甲、丙年生人意外破财'],
      ['012', 'bad', '太阴', '甲乙庚', '太阴甲乙生人财破灾害，庚生人亦不宜主灾害', '太阴，甲、乙年生人破财、有灾害，庚年生人也不宜，主灾害'],
    ],
  ),
  辰: taisuiOf(
    ['太阳 天机 天梁 七杀 贪狼 文昌 左辅 右弼', '便断其年财禄大进益，家道更兴隆，添丁进口，婚姻喜庆重重', '就断这一年财禄大有进益，家道更加兴隆，添丁进口，婚姻喜庆重重'],
    ['紫微 天同 廉贞 天府 太阴 巨门 天相 破军', true, ['便断其年破财'], ['就断这一年破财']],
    [
      ['014', 'good', '紫微 贪狼 七杀', '癸甲', '紫微贪狼七杀在辰宫守命限癸甲生人财官禄旺', '紫微、贪狼、七杀在辰宫守命、守限，癸、甲年生人财官禄旺'],
      ['014', 'good', '天机 太阳', '丁庚癸', '天机太阳丁庚癸生人财禄发旺', '天机、太阳，丁、庚、癸年生人财禄发旺'],
      ['014', 'good', '天同', '戊庚癸', '天同戊庚癸生人顺遂', '天同，戊、庚、癸年生人顺遂'],
      ['014', 'good', '巨门', '丙辛', '巨门丙辛生人遂意', '巨门，丙、辛年生人遂意'],
      ['015', 'bad', '贪狼 武曲', '壬癸', '贪狼武曲在辰壬癸生人灾晦', '贪狼、武曲在辰，壬、癸年生人有灾晦'],
      ['015', 'bad', '天同 巨门', '丁庚', '天同巨门丁庚生人灾晦', '天同、巨门，丁、庚年生人有灾晦'],
      ['015', 'bad', '廉贞', '壬癸', '廉贞壬癸生人主灾晦至重', '廉贞，壬、癸年生人主灾晦极重'],
      ['015', 'bad', '太阴 太阳 天机', '甲乙戊己', '太阴太阳天机甲乙戊己生人灾晦', '太阴、太阳、天机，甲、乙、戊、己年生人有灾晦'],
    ],
  ),
  巳: taisuiOf(
    ['紫微 太阳 天同 天府 天梁 禄存', '便断其年人财称意，喜事重重', '就断这一年人财称意，喜事重重'],
    ['武曲 廉贞 太阴 贪狼 巨门 天相 破军', true, ['便断其年人财损失', '减半论之'], ['就断这一年人财损失', '减半来论']],
    [
      ['017', 'good', '紫微 天府 天同 巨门 天相 天梁 破军', '丙戊辛', '紫微天府天同巨门天相天梁破军丙戊辛人发福', '紫微、天府、天同、巨门、天相、天梁、破军，丙、戊、辛年生人发福'],
      ['017', 'bad', '太阴 天机', '丁壬辛丙', '太阴天机丁壬辛丙生人破财', '太阴、天机，丁、壬、辛、丙年生人破财'],
      ['017', 'flat', '贪狼', '甲戊', '贪狼甲戊生人平平', '贪狼，甲、戊年生人平平'],
      ['018', 'bad', '巨门 贪狼', '癸丙', '巨门贪狼癸丙生人口舌灾晦', '巨门、贪狼，癸、丙年生人有口舌灾晦'],
      ['018', 'bad', '太阴 破军', '', '太阴破军灾晦多端', '太阴、破军，灾晦多端'],
    ],
  ),
  午: taisuiOf(
    ['紫微 天府 天机 太阳 武曲 廉贞 天相 巨门 天梁 破军 禄存', '便断其年人财兴旺，婚姻喜事重重', '就断这一年人财兴旺，婚姻喜事重重'],
    ['太阴 贪狼 天同 擎羊 陀罗', true, ['便断其年人财破败'], ['就断这一年人财破败']],
    [
      ['020', 'good', '紫微 太阳 武曲 天同 天梁 廉贞 七杀 破军', '丁己甲癸', '紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心', '紫微、太阳、武曲、天同、天梁、廉贞、七杀、破军，丁、己、甲、癸年生人进财，称心如意'],
    ],
  ),
  未: taisuiOf(
    ['紫微 天府 廉贞 天机 破军 天相', '便断其年人财增益，作事如意，婚姻产育之喜', '就断这一年人财增益，作事如意，有婚姻、生育之喜'],
    ['太阴 太阳 武曲 天同 贪狼 巨门 擎羊 陀罗', true, ['便断其年人财耗散'], ['就断这一年人财耗散']],
    [
      ['023', 'good', '紫微 天机 天府 天相 天梁', '壬乙', '紫微天机天府天相天梁壬乙生人发福', '紫微、天机、天府、天相、天梁，壬、乙年生人发福'],
      ['023', 'good', '太阴', '庚壬', '太阴庚壬生人发福生财', '太阴，庚、壬年生人发福生财'],
      ['024', 'bad', '太阳', '甲乙', '太阳甲乙生人多灾晦', '太阳，甲、乙年生人多灾晦'],
      ['024', 'bad', '天同', '丁庚', '天同丁庚生人多灾', '天同，丁、庚年生人多灾'],
      ['024', 'bad', '武曲', '壬癸', '武曲壬癸生人生灾', '武曲，壬、癸年生人生灾'],
    ],
  ),
  申: taisuiOf(
    ['紫微 太阳 廉贞 天府 巨门 七杀 文昌 武曲 禄存', '便断其年人财利益，喜事重重', '就断这一年人财有利益，喜事重重'],
    ['天机 天同 天梁 天相 太阴 破军', true, ['便断其年人财散失'], ['就断这一年人财散失']],
    [
      ['026', 'good', '廉贞 破军 紫微', '甲庚癸', '廉侦破军紫微甲庚癸生人发福', '廉贞、破军、紫微，甲、庚、癸年生人发福'],
      ['026', 'good', '巨门', '甲庚癸', '巨门甲庚癸生人发福', '巨门，甲、庚、癸年生人发福'],
      ['026', 'good', '天机', '丁甲癸庚', '天机丁甲癸生人发福，庚生人亦发财发福', '天机，丁、甲、癸年生人发福，庚年生人也发财发福'],
      ['027', 'bad', '天机', '乙戊', '天机乙戊生人灾晦', '天机，乙、戊年生人有灾晦'],
      ['027', 'bad', '巨门', '丁', '巨门丁生人不宜', '巨门，丁年生人不宜'],
      ['027', 'bad', '廉贞', '丙壬', '廉贞丙壬生人有灾', '廉贞，丙、壬年生人有灾'],
      ['027', 'bad', '天同', '甲庚', '天同甲庚生人灾祸', '天同，甲、庚年生人有灾祸'],
      ['027', 'bad', '贪狼', '癸丙', '贪狼癸丙生人有灾祸', '贪狼，癸、丙年生人有灾祸'],
      JIAZI,
    ],
  ),
  酉: taisuiOf(
    ['禄存 太阴 紫微 天府 文昌 文曲 左辅 右弼', '便断其年人财兴旺，作事遂心', '就断这一年人财兴旺，作事称心'],
    ['天机 巨门 武曲 廉贞 擎羊 陀罗', true, ['便断其年人离财散'], ['就断这一年人离财散']],
    [
      ['029', 'good', '紫微 天机 太阴', '丙戊乙辛', '紫微天机太阴酉宫守命丙戊乙辛生人进财吉利', '紫微、天机、太阴在酉宫守命，丙、戊、乙、辛年生人进财吉利'],
      ['030', 'bad', '太阳 天同', '甲乙', '太阳天同甲乙生人不宜', '太阳、天同，甲、乙年生人不宜'],
      ['030', 'bad', '武曲', '庚壬', '武曲庚壬生人不宜', '武曲，庚、壬年生人不宜'],
      ['030', 'bad', '天相', '甲庚', '天相甲庚生人不宜', '天相，甲、庚年生人不宜'],
      ['030', 'bad', '廉贞', '甲庚丙辛', '廉贞甲庚丙辛生人不宜', '廉贞，甲、庚、丙、辛年生人不宜'],
      ['030', 'bad', '天府', '甲庚壬', '天府甲庚壬生人不宜', '天府，甲、庚、壬年生人不宜'],
    ],
  ),
  戌: taisuiOf(
    ['天机 太阴 天梁 天府 武曲 七杀 贪狼 左辅 右弼 天同', '便断其年人财利益，作事遂心，家道兴隆', '就断这一年人财有利益，作事称心，家道兴隆'],
    ['巨门 太阳 破军 紫微 天相', true, ['便断其年人财退失', '减半论之'], ['就断这一年人财退失', '减半来论']],
    [
      ['032', 'good', '紫微', '壬甲丁己', '紫微壬甲丁己生人进财', '紫微，壬、甲、丁、己年生人进财'],
      ['032', 'good', '太阴', '丁己', '太阴丁己生人吉庆', '太阴，丁、己年生人吉庆'],
      ['032', 'good', '武曲', '丁己甲庚', '武曲丁己甲庚生人吉庆', '武曲，丁、己、甲、庚年生人吉庆'],
      ['032', 'good', '天机', '甲乙丁己', '天机甲乙丁己生人发福', '天机，甲、乙、丁、己年生人发福'],
      ['032', 'good', '巨门', '己辛癸', '巨门己辛癸生人发福', '巨门，己、辛、癸年生人发福'],
      ['032', 'good', '天同 廉贞 破军 七杀', '丁己甲', '天同廉贞破军七杀丁己甲生人发财', '天同、廉贞、破军、七杀，丁、己、甲年生人发财'],
      ['033', 'bad', '贪狼', '癸', '贪狼癸生人不宜', '贪狼，癸年生人不宜'],
      ['033', 'bad', '天同', '庚', '天同庚生人不宜', '天同，庚年生人不宜'],
      ['033', 'bad', '天机', '戊', '天机戊生人不宜', '天机，戊年生人不宜'],
      ['033', 'bad', '巨门', '丁', '巨门丁生人不宜', '巨门，丁年生人不宜'],
      ['033', 'bad', '太阳', '甲', '太阳甲生人不宜', '太阳，甲年生人不宜'],
      ['033', 'bad', '廉贞', '丙', '廉贞丙生人不宜', '廉贞，丙年生人不宜'],
      ['033', 'bad', '武曲', '壬', '武曲壬生人不宜', '武曲，壬年生人不宜'],
    ],
  ),
  亥: taisuiOf(
    ['天同 太阴 天梁 紫微 天府 文昌 文曲 禄存', '便断其年人财进益，喜气重重，谋事俱称心怀', '就断这一年人财进益，喜气重重，谋事都称心'],
    ['廉贞 破军 七杀', false, ['便断其年人财耗散'], ['就断这一年人财耗散']],
    [
      ['035', 'good', '紫微 天同 巨门 天梁', '壬癸戊', '紫微天同巨门天梁壬癸戊生人吉庆', '紫微、天同、巨门、天梁，壬、癸、戊年生人吉庆'],
      ['035', 'good', '天机', '壬', '天机壬生人吉美', '天机，壬年生人吉美'],
      ['035', 'good', '天相', '丁己丙戊', '天相丁己生人及丙戊生人发福', '天相，丁、己年生人以及丙、戊年生人发福'],
      ['035', 'good', '太阴', '戊己', '太阴戊己生人财官双美', '太阴，戊、己年生人财官双美'],
      ['036', 'bad', '廉贞', '丙壬癸', '廉贞丙壬癸生人不宜', '廉贞，丙、壬、癸年生人不宜'],
      ['036', 'bad', '武曲', '壬丙', '武曲壬丙生人不宜', '武曲，壬、丙年生人不宜'],
      ['036', 'bad', '太阳', '甲', '太阳甲生人不宜', '太阳，甲年生人不宜'],
    ],
  ),
});

const TAISUI_SECTION = '论太岁小限星辰庙陷遇十二宫中吉凶';
const pad3 = (number) => String(number).padStart(3, '0');
/** 「某宫所值吉凶星」那一条的出处：子宫 004，往后每宫加三。 */
export const taisuiListSourceOf = (zhi) => sourceOf(`xingxiange.${pad3(4 + ZHI.indexOf(zhi) * 3)}`, `${TAISUI_SECTION}·${zhi}宫所值吉凶星`);
/** 按生年干说的那一条的出处（条目尾号 → 入庙化吉 / 不入庙化凶）。 */
export const taisuiClauseSourceOf = (entry) => {
  const offset = Number(entry) - 2;
  const zhi = ZHI[Math.floor(offset / 3)];
  return sourceOf(`xingxiange.${entry}`, `${TAISUI_SECTION}·${zhi}宫${offset % 3 === 0 ? '入庙化吉' : '不入庙化凶'}`);
};

export const BRIEF_TONE_LABELS = Object.freeze({ good: '逢吉', bad: '逢凶', mixed: '吉凶都有', none: '无吉无凶' });
/** 本宫没有书上点到的星、改看三方对照时用的标签。 */
const AROUND_TONE_LABELS = Object.freeze({ good: '三方逢吉', bad: '三方逢凶', mixed: '三方吉凶都有', none: '无吉无凶' });
/** 流日、流时：书上不单断，只说宫里有什么星。 */
export const BRIEF_FACT_LABELS = Object.freeze({ good: '有吉星', bad: '有凶星', mixed: '吉凶星都有', none: '无吉凶星' });
const toneOf = (good, bad) => (good && bad ? 'mixed' : good ? 'good' : bad ? 'bad' : 'none');
const join = (items) => items.join('、');
export const palaceLabelOf = (name) => (!name ? '未知宫位' : name.endsWith('宫') ? name : `${name}宫`);

const starOf = (star) => ({ name: star?.name ?? '', brightness: star?.brightness ?? '', mutagen: String(star?.mutagen ?? '').replace(/^化/, '') });
/** 一宫里的主星、辅星（杂曜不算）：{ name, brightness, mutagen }。 */
export const starsOfPalace = (palace) => {
  const pick = (list) => (Array.isArray(list) ? list : []).map(starOf).filter((star) => star.name);
  const majors = pick(palace?.majorStars);
  const minors = pick(palace?.minorStars);
  return { majors, minors, all: [...majors, ...minors] };
};
const starText = (star) => `${star.name}${star.brightness ? `（${star.brightness}）` : ''}${star.mutagen ? `化${star.mutagen}` : ''}`;
/** 这一宫的星写成一行：主星 紫微（旺）、贪狼（利）化权；辅星 左辅、火星（利）。 */
export const describeStars = (palace) => {
  const { majors, minors } = starsOfPalace(palace);
  const parts = [];
  parts.push(majors.length ? `主星 ${join(majors.map(starText))}` : '没有主星');
  if (minors.length) parts.push(`辅星 ${join(minors.map(starText))}`);
  return parts.join('；');
};

/**
 * 一宫逢吉还是逢凶：数宫里的吉星、凶星（名单见 BRIEF_STAR_LISTS，只算本命的星和生年四化）。
 * 化忌的星只算凶星，不再算吉星。
 * @returns {{ ji: string[], sha: string[], tone: 'good'|'bad'|'mixed'|'none' }}
 */
export const judgePalace = (palace) => {
  const { sha: shaNames, jiAux, jiMajor, bright } = BRIEF_STAR_LISTS;
  const ji = [];
  const sha = [];
  starsOfPalace(palace).all.forEach((star) => {
    if (star.mutagen === '忌') {
      sha.push(`${star.name}化忌`);
      return;
    }
    if (shaNames.includes(star.name)) {
      sha.push(star.name);
      return;
    }
    const major = jiMajor.includes(star.name) && bright.includes(star.brightness);
    const hua = ['禄', '权', '科'].includes(star.mutagen) ? `化${star.mutagen}` : '';
    if (major || hua || jiAux.includes(star.name)) ji.push(`${star.name}${major ? `（${star.brightness}）` : ''}${hua}`);
  });
  return { ji, sha, tone: toneOf(ji.length > 0, sha.length > 0) };
};

/** 这一宫凭什么说逢吉、逢凶：先说主星，再说数到的吉星、凶星。 */
const basisOf = (palace, { ji, sha, tone }) => {
  const { majors } = starsOfPalace(palace);
  const lead = majors.length ? `这一宫主星是${join(majors.map(starText))}` : '这一宫没有主星';
  if (tone === 'good') return `${lead}；吉星有${join(ji)}，没有凶星。`;
  if (tone === 'bad') return `${lead}；凶星有${join(sha)}，没有书上点名的吉星。`;
  if (tone === 'mixed') return `${lead}；吉星有${join(ji)}，凶星有${join(sha)}。`;
  return `${lead}；没有书上点名的吉星，也没有凶星。`;
};

const palaceAt = (horoscope, index) => {
  const palaces = Array.isArray(horoscope?.palaces) ? horoscope.palaces : [];
  return palaces.find((palace) => palace?.index === index) ?? palaces[index] ?? null;
};
const TRIADS = [['申', '子', '辰'], ['亥', '卯', '未'], ['寅', '午', '戌'], ['巳', '酉', '丑']];
/** 三方对照：对宫与两个三合宫。 */
const aroundOf = (horoscope, palace) => {
  const branch = palace?.earthlyBranch;
  const triad = TRIADS.find((item) => item.includes(branch));
  if (!triad) return [];
  const opposite = ZHI[(ZHI.indexOf(branch) + 6) % 12];
  return [opposite, ...triad.filter((item) => item !== branch)]
    .map((item) => (horoscope?.palaces ?? []).find((other) => other?.earthlyBranch === item) ?? null)
    .filter(Boolean);
};

const item = (tone, { quote, plain, source }, more = {}) => ({ tone, quote, plain, source, ...more });
const natalOf = (horoscope) => {
  const yearly = horoscope?.rawDates?.chineseDate?.yearly;
  const ganzhi = Array.isArray(yearly) && yearly.length === 2
    ? yearly.join('')
    : (typeof horoscope?.chineseDate === 'string' ? horoscope.chineseDate.trim().split(/\s+/)[0] : '') || '';
  return { yearGan: ganzhi[0] ?? null, yearZhi: ganzhi[1] ?? null };
};

const LAWSUIT = '书上这一句断的是官非。古书派不据命盘断官司，这里不引。';
const BAD_LEFT = '凶的那一句，原文后面还有官非、孝服、疾病一类的话，古书派不据命盘断这些，这里没有引；全文点书名可以看。';

/**
 * 今年：太岁走到的那一宫，书上「所值吉凶星」的名单点到了哪几颗，按生年干又怎么说。
 * @returns {object|null} 一块：{ key, headline, tone, toneLabel, basis, quotes, notes, palace }
 */
export const taisuiBlockOf = (horoscope, fortune) => {
  const scope = fortune?.yearly;
  const palace = palaceAt(horoscope, scope?.index);
  const zhi = palace?.earthlyBranch;
  const table = BRIEF_TAISUI[zhi];
  if (!palace || !table) return null;
  const { all } = starsOfPalace(palace);
  const names = all.map((star) => star.name);
  const natal = natalOf(horoscope);
  const goodHits = names.filter((name) => table.good.stars.includes(name));
  const badHits = [
    ...names.filter((name) => table.bad.stars.includes(name)),
    ...(table.bad.ji ? all.filter((star) => star.mutagen === '忌').map((star) => `${star.name}化忌`) : []),
  ];
  const clauses = table.clauses.filter((clause) => (
    (clause.stars.length === 0 || clause.stars.some((name) => names.includes(name)))
    && (clause.stems === '' || (natal.yearGan && clause.stems.includes(natal.yearGan)))
    && (!clause.zhi || clause.zhi === natal.yearZhi)
  ));
  const listSource = taisuiListSourceOf(zhi);
  const quotes = [];
  const notes = [];
  if (goodHits.length) quotes.push(item('good', { ...table.good, source: listSource }, { lead: `${zhi}宫有${join(goodHits)}：` }));
  if (badHits.length) {
    quotes.push(item('bad', { quote: table.bad.quote.join('……'), plain: table.bad.plain.join('……'), source: listSource }, { lead: `${zhi}宫有${join(badHits)}：` }));
    notes.push(BAD_LEFT);
  }
  const order = { good: 0, bad: 1, flat: 2 };
  [...clauses].sort((a, b) => order[a.tone] - order[b.tone]).forEach((clause) => {
    const stars = clause.stars.filter((name) => names.includes(name));
    const who = clause.stems === '' ? '' : `你是${natal.yearGan}${clause.zhi ? natal.yearZhi : ''}年生人`;
    const lead = `${[who, stars.length ? `${zhi}宫有${join(stars)}` : ''].filter(Boolean).join('，')}：`;
    quotes.push(item(clause.tone, {
      quote: clause.quote,
      plain: clause.quote ? clause.plain : LAWSUIT,
      source: taisuiClauseSourceOf(clause.entry),
    }, { lead }));
  });
  const both = names.filter((name) => (
    (table.good.stars.includes(name) && table.bad.stars.includes(name))
    || (clauses.some((clause) => clause.tone === 'good' && clause.stars.includes(name)) && clauses.some((clause) => clause.tone === 'bad' && clause.stars.includes(name)))
  ));
  if (both.length) notes.push(`${join(both)}，书上吉凶两边都说了，照录。`);

  const hasGood = goodHits.length > 0 || clauses.some((clause) => clause.tone === 'good');
  const hasBad = badHits.length > 0 || clauses.some((clause) => clause.tone === 'bad');
  let tone = toneOf(hasGood, hasBad);
  let toneLabel = BRIEF_TONE_LABELS[tone];
  let basis;
  if (tone === 'none' && !quotes.length) {
    // 本宫没有书上点到的星：照「凡太岁看三方对照星辰吉凶」看对宫与三合宫。
    const around = aroundOf(horoscope, palace);
    const merged = around.map(judgePalace).reduce((sum, one) => ({ ji: [...sum.ji, ...one.ji], sha: [...sum.sha, ...one.sha] }), { ji: [], sha: [] });
    tone = toneOf(merged.ji.length > 0, merged.sha.length > 0);
    toneLabel = AROUND_TONE_LABELS[tone];
    basis = `${zhi}宫里${names.length ? `是${join(names)}，` : '没有主星，'}书上「${zhi}年太岁所值吉凶星」没有点到。照书上的话再看三方对照：${join(around.map((one) => palaceLabelOf(one.name)))}里，${merged.ji.length ? `吉星有${join(merged.ji)}` : '没有吉星'}，${merged.sha.length ? `凶星有${join(merged.sha)}` : '没有凶星'}。`;
    quotes.push(item('fact', TAISUI_AROUND));
  } else {
    const parts = [];
    if (goodHits.length) parts.push(`${join(goodHits)}，书上列在吉星一边`);
    if (badHits.length) parts.push(`${join(badHits)}，${goodHits.length ? '' : '书上'}列在凶星一边`);
    basis = parts.length ? `${zhi}宫里的${parts.join('；')}。` : `${zhi}宫里${names.length ? `是${join(names)}` : '没有主星'}，「所值吉凶星」的名单没有点到，只有按生年干说的话。`;
  }
  if (palace.name === '命宫') quotes.push(item('fact', TAISUI_MING, { lead: '今年太岁正走在你的命宫：' }));
  if (palace.name === '福德') quotes.push(item('fact', TAISUI_FUDE, { lead: '太岁走到福德宫：' }));

  return {
    key: 'taisui',
    headline: `今年${scope.heavenlyStem ?? ''}${scope.earthlyBranch ?? ''}，太岁走到${zhi}宫，是你的${palaceLabelOf(palace.name)}。`,
    tone,
    toneLabel,
    basis,
    quotes,
    notes,
    palace,
  };
};

const DOUJUN_YEAR_NOTE = '书上这句说的是斗君落在这一宫的那一年。斗君每月顺行一宫，走到这一宫的月份也照这句看，是通行的看法，不是书上的原话。';
const DOUJUN_MONTH_NOTE = '书上这句说的是「其月」，照字面就是斗君在这一宫的那个月，也就是正月。';

/**
 * 斗君落的那一宫：书上这一宫「斗君」条的吉、凶各半句，逢吉引吉的半句，逢凶引凶的半句。
 * @param {object} palace 斗君所在的本命宫
 * @param {{ kind: 'year'|'month', headline: string, gender?: string }} options kind：按当年的斗君（正月）看，还是按这个月走到的宫看
 */
export const doujunBlockOf = (palace, { kind, headline, gender = null }) => {
  if (!palace) return null;
  const judged = judgePalace(palace);
  const entry = BRIEF_DOUJUN[palace.name];
  const quotes = [];
  const notes = [];
  if (!entry) {
    notes.push(`${palaceLabelOf(palace.name)}一篇里没有专讲斗君的话，只列出这一宫的吉星、凶星。`);
  } else {
    const half = (side, tone) => item(tone, { ...entry[side], source: entry.source });
    if (judged.tone === 'good') quotes.push(half('good', 'good'));
    else if (judged.tone === 'bad') quotes.push(half('bad', 'bad'));
    else if (judged.tone === 'mixed') quotes.push(half('good', 'good'), half('bad', 'bad'));
    else {
      quotes.push(half('good', 'ref'), half('bad', 'ref'));
      notes.push('书上的话要逢吉、逢凶才应。这一宫两样都不沾，这两句只列出来备查。');
    }
    const showsBad = judged.tone !== 'good';
    if (showsBad && entry.badLeft) notes.push(entry.badLeft);
    if (kind === 'month' && entry.says === 'year' && quotes.some((one) => one.plain.includes('一年'))) notes.push(DOUJUN_YEAR_NOTE);
    if (kind === 'year' && entry.says === 'month') notes.push(DOUJUN_MONTH_NOTE);
    if (palace.name === '夫妻' && gender === 'female') notes.push('书上这一篇叫「论妻妾」，是照男命写的；女命这一宫看的是丈夫。');
    if (palace.name === '仆役') notes.push('书上的奴仆宫，就是现在排盘说的仆役宫（也叫交友宫）。');
    if (palace.name === '疾厄') notes.push('这是古书论运限的话，不是看病的话；身体不舒服请找医生。');
  }
  return {
    key: kind === 'year' ? 'doujun' : 'monthly',
    headline,
    tone: judged.tone,
    toneLabel: BRIEF_TONE_LABELS[judged.tone],
    basis: basisOf(palace, judged),
    quotes,
    notes,
    palace,
  };
};

/** 流日、流时：书上没有单独的断语，只摆这一宫的吉星、凶星，引「五者参详」一句。 */
const factBlockOf = (palace, { key, headline, unit }) => {
  if (!palace) return null;
  const judged = judgePalace(palace);
  return {
    key,
    headline,
    tone: judged.tone,
    toneLabel: BRIEF_FACT_LABELS[judged.tone],
    basis: basisOf(palace, judged),
    fact: true,
    quotes: [item('fact', WUZHE)],
    notes: [`书上没有单独断${unit}吉凶的话，只说要和大限、小限、流年、流月凑在一起看。`, '下面「几层一起看」就是照这句排的。'],
    palace,
  };
};

/** 「几层一起看」里的一行。block：这一层已经另算过的那一块（流年用太岁那一块的吉凶）；fact：流日、流时只说有什么星。 */
const layerOf = (key, label, horoscope, scope, { block = null, fact = false } = {}) => {
  const palace = palaceAt(horoscope, scope?.index);
  if (!palace) return null;
  const tone = block?.tone ?? judgePalace(palace).tone;
  const toneLabel = block?.toneLabel ?? (fact ? BRIEF_FACT_LABELS : BRIEF_TONE_LABELS)[tone];
  return { key, label, palaceName: palace.name, palaceBranch: palace.earthlyBranch, tone, toneLabel };
};

/** 农历日期（排盘库给的「二〇二六年冬月十八」）拆成月、日。 */
const lunarPartsOf = (lunarText) => {
  const match = String(lunarText ?? '').match(/年(闰?[^月]+月)(.*)$/);
  return match ? { month: match[1], day: match[2] } : { month: '', day: '' };
};

/**
 * 四个时间层各自要说的话，连同「几层一起看」。
 * @param {{ horoscope: object, fortune: object, gender?: string, lunarText?: string, hourName?: string }} input
 *   fortune：getZiweiFortune 的结果（decadal、age、yearly、monthly、daily、hourly 各带 index）；lunarText：这一刻的农历日期；hourName：时辰名
 * @returns {{ yearly: object[], monthly: object[], daily: object[], hourly: object[], layers: object[] }} 每一层是一组「块」
 */
export const buildZiweiBrief = ({ horoscope, fortune, gender = null, lunarText = '', hourName = '' }) => {
  const { month, day } = lunarPartsOf(lunarText);
  const taisui = taisuiBlockOf(horoscope, fortune);
  const yearDoujun = palaceAt(horoscope, ziweiDoujunIndex(horoscope, fortune?.yearly?.index));
  const monthPalace = palaceAt(horoscope, fortune?.monthly?.index);
  const dayPalace = palaceAt(horoscope, fortune?.daily?.index);
  const hourPalace = palaceAt(horoscope, fortune?.hourly?.index);
  const blocks = (...list) => list.filter(Boolean);
  return {
    yearly: blocks(
      taisui,
      doujunBlockOf(yearDoujun, { kind: 'year', gender, headline: `今年的斗君（正月）落在你的${palaceLabelOf(yearDoujun?.name)}。` }),
    ),
    monthly: blocks(doujunBlockOf(monthPalace, { kind: 'month', gender, headline: `这个月${month ? `（农历${month}）` : ''}斗君走到你的${palaceLabelOf(monthPalace?.name)}。` })),
    daily: blocks(factBlockOf(dayPalace, { key: 'daily', unit: '一天', headline: `今天${month ? `（农历${month}${day}）` : ''}流日走到你的${palaceLabelOf(dayPalace?.name)}。` })),
    hourly: blocks(factBlockOf(hourPalace, { key: 'hourly', unit: '一个时辰', headline: `这个时辰${hourName ? `（${hourName}）` : ''}流时走到你的${palaceLabelOf(hourPalace?.name)}。` })),
    layers: [
      layerOf('decadal', '大限', horoscope, fortune?.decadal),
      layerOf('age', '小限', horoscope, fortune?.age),
      layerOf('yearly', '流年', horoscope, fortune?.yearly, { block: taisui }),
      layerOf('monthly', '流月', horoscope, fortune?.monthly),
      layerOf('daily', '流日', horoscope, fortune?.daily, { fact: true }),
      layerOf('hourly', '流时', horoscope, fortune?.hourly, { fact: true }),
    ].filter(Boolean),
    wuzhe: WUZHE,
  };
};
