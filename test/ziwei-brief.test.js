import test from 'node:test';
import assert from 'node:assert/strict';

import { loadDataFiles } from '../scripts/lib/dataFiles.mjs';
import { cite } from '../src/data/classics.js';
import { buildLibrary, matchEntries, ziweiDoujunIndex, ziweiNatalOf, ziweiPalaceContextOf } from '../src/data/classics/library.js';
import { buildCurrentFortuneContext } from '../src/utils/fortuneContext.js';
import { createHoroscopeFromRecord } from '../src/utils/homeFortune.js';
import {
  BRIEF_DOUJUN, BRIEF_FACT_LABELS, BRIEF_FIXED_QUOTES, BRIEF_RULES, BRIEF_STAR_LISTS, BRIEF_TAISUI, BRIEF_TONE_LABELS,
  buildZiweiBrief, describeStars, doujunBlockOf, judgePalace, taisuiBlockOf, taisuiClauseSourceOf, taisuiListSourceOf,
} from '../src/utils/ziweiBrief.js';

const files = loadDataFiles();
const entries = new Map(files.classics.flatMap(({ doc }) => (doc.entries ?? []).map((entry) => [entry.id, entry])));
const library = buildLibrary(files.classics);
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const list = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);
const sorted = (items) => [...items].sort();

/** 出处写的书名、篇名就是藏经阁那一条的；引文在原文里，白话在库里的白话里。 */
const checkQuote = ({ quote, plain, source }, label) => {
  const entry = entries.get(source.id);
  assert.ok(entry, `${label}：藏经阁里没有 ${source.id}`);
  assert.equal(source.title, cite('ziwei', entry.title), `${label}：出处写的篇名和 ${source.id} 对不上`);
  if (quote != null) assert.ok(entry.original.includes(quote), `${label}：${source.id} 原文里没有「${quote}」`);
  if (plain != null) assert.ok(entry.vernacular.includes(plain), `${label}：${source.id} 白话里没有「${plain}」`);
  return entry;
};
/** 几段引文按原文的先后都在。 */
const includesInOrder = (text, parts) => {
  let from = 0;
  return parts.every((part) => {
    const at = text.indexOf(part, from);
    if (at < 0) return false;
    from = at + part.length;
    return true;
  });
};

const palace = (name, branch, majors = [], minors = []) => ({
  name, earthlyBranch: branch,
  majorStars: majors.map(([star, brightness = '', mutagen = '']) => ({ name: star, brightness, mutagen })),
  minorStars: minors.map(([star, brightness = '', mutagen = '']) => ({ name: star, brightness, mutagen })),
});

// 生辰都是编出来的。
const recordOf = (birthDate, timeHour = 0, gender = 'male') => ({ id: 'brief', type: 'ziwei', name: '测试', calendarType: 'solar', birthDate, solarDate: birthDate, timeHour, gender });
const briefAt = (record, now) => {
  const horoscope = createHoroscopeFromRecord(record);
  const context = buildCurrentFortuneContext({ horoscope, basicInfo: { gender: record.gender }, type: 'hourly', now });
  return { horoscope, context, brief: buildZiweiBrief({ horoscope, fortune: context.fortune, gender: record.gender, lunarText: context.lunarDate, hourName: '午时' }) };
};

test('不分宫的几句引文、吉星凶星的出处：都在藏经阁里，一个字不差', () => {
  BRIEF_FIXED_QUOTES.forEach((quote) => checkQuote(quote, quote.quote));
  BRIEF_RULES.forEach((rule) => checkQuote({ quote: rule.quote, plain: null, source: rule.source }, rule.label));
  // 名单里的星，引的那几句原文里都点了名（昌曲、左右、魁钺、空劫这类合称照合称认）。
  const text = BRIEF_RULES.map((rule) => entries.get(rule.source.id).original).join('');
  const alias = { 文昌: '昌曲', 文曲: '昌曲', 左辅: '左右', 右弼: '左右', 天魁: '魁钺', 天钺: '魁钺', 火星: '火铃', 铃星: '火铃', 地空: '空劫', 地劫: '空劫' };
  [...BRIEF_STAR_LISTS.sha, ...BRIEF_STAR_LISTS.jiAux, ...BRIEF_STAR_LISTS.jiMajor].forEach((name) => {
    assert.ok(text.includes(name) || text.includes(alias[name]), `引的原文里没有点到${name}`);
  });
});

test('十二宫的「斗君」：吉、凶两个半句都在那一宫的条目里；命宫一篇没有斗君的话', () => {
  assert.deepEqual(sorted(Object.keys(BRIEF_DOUJUN)), sorted(['兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '官禄', '田宅', '福德', '父母']));
  Object.entries(BRIEF_DOUJUN).forEach(([name, item]) => {
    const entry = checkQuote({ ...item.good, source: item.source }, `${name}宫·吉`);
    checkQuote({ ...item.bad, source: item.source }, `${name}宫·凶`);
    // 藏经阁给这一条编的条件，正是「斗君落在这一宫」。
    assert.ok(entry.applies.some((cond) => cond.limit === '流年' && cond.doujun === name), `${item.source.id} 的条件不是斗君在${name}宫`);
    // 吉的半句在凶的半句前面，是两句不同的话。
    assert.ok(includesInOrder(entry.original, [item.good.quote, item.bad.quote]), `${name}宫两个半句的先后不对`);
    // 原话说「其年」「其月」的，标得对。
    const halves = `${item.good.quote}${item.bad.quote}`;
    if (item.says === 'year') assert.match(halves, /其年|一年/);
    if (item.says === 'month') assert.match(halves, /其月/);
    if (item.says === 'both') assert.match(halves, /其年月/);
    if (item.says === null) assert.doesNotMatch(halves, /其年|其月|一年/);
  });
  // 命宫一篇里确实没有「斗君」两个字。
  const ming = files.classics.find(({ file }) => file.endsWith('quanshu-gong-ming.json')).doc.entries;
  assert.ok(ming.length > 20);
  assert.ok(ming.every((entry) => !entry.original.includes('斗君')));
});

test('「太岁所值吉凶星」：十二宫的星名单、引文、白话，逐条和藏经阁一样', () => {
  assert.deepEqual(Object.keys(BRIEF_TAISUI), ZHI);
  ZHI.forEach((zhi) => {
    const table = BRIEF_TAISUI[zhi];
    const source = taisuiListSourceOf(zhi);
    const entry = checkQuote({ quote: table.good.quote, plain: table.good.plain, source }, `${zhi}宫·吉`);
    assert.ok(entry.original.startsWith(`${zhi}年太岁所值吉凶星`));
    assert.ok(includesInOrder(entry.original, [table.good.quote, ...table.bad.quote]), `${zhi}宫引文的先后不对`);
    assert.ok(includesInOrder(entry.vernacular, [table.good.plain, ...table.bad.plain]), `${zhi}宫白话的先后不对`);
    assert.equal(table.bad.quote.length, table.bad.plain.length);
    // 星名单：藏经阁给这一条编的条件里，第一组是吉星、第二组是凶星，另有一条「忌」。
    const groups = entry.applies.filter((cond) => cond.limit === '流年');
    const stars = groups.filter((cond) => cond.stars).map((cond) => list(cond.stars));
    assert.equal(stars.length, 2);
    assert.deepEqual(table.good.stars, stars[0], `${zhi}宫吉星名单`);
    assert.deepEqual(table.bad.stars, stars[1], `${zhi}宫凶星名单`);
    assert.equal(table.bad.ji, groups.some((cond) => cond.mutagen === '忌'), `${zhi}宫有没有忌星`);
  });
});

test('按生年干说的话：哪几颗星、哪几个年干，和藏经阁编的条件一组不差；引文、白话都对得上', () => {
  const keyOf = (stars, stems, zhi) => `${sorted(stars).join('/')}|${sorted([...stems]).join('')}|${zhi ?? ''}`;
  ZHI.forEach((zhi, index) => {
    const table = BRIEF_TAISUI[zhi];
    // 这一宫的两条（入庙化吉、不入庙化凶），加上寅宫那句「甲子生人不喜寅申岁限」。
    const ids = [2 + index * 3, 3 + index * 3].map((number) => `ziwei.quanshu.xingxiange.${String(number).padStart(3, '0')}`);
    const expected = [...ids, 'ziwei.quanshu.xingxiange.009'].flatMap((id) => entries.get(id).applies
      .filter((cond) => cond.limit === '流年' && list(cond.branches).includes(zhi))
      .map((cond) => `${id.slice(-3)}:${keyOf(list(cond.star), list(cond.yearGan).join(''), list(cond.yearZhi).join('') || null)}`));
    const actual = table.clauses.map((clause) => `${clause.entry}:${keyOf(clause.stars, clause.stems, clause.zhi)}`);
    assert.deepEqual(sorted(actual), sorted([...new Set(expected)]), `${zhi}宫`);

    table.clauses.forEach((clause) => {
      const source = taisuiClauseSourceOf(clause.entry);
      const entry = checkQuote({ quote: clause.quote, plain: clause.plain, source }, `${zhi}宫 ${clause.stars.join('')}`);
      assert.ok(['good', 'bad', 'flat'].includes(clause.tone));
      if (clause.quote === null) {
        // 不引的只有断官非的那几句。
        assert.equal(clause.plain, null);
        assert.equal(clause.tone, 'bad');
        assert.ok(entry.original.includes(`${clause.stems}生人招官非`), `${source.id} 里没有「${clause.stems}生人招官非」`);
        return;
      }
      // 白话里点了这一组的每颗星、每个年干，免得引文和星对岔了。
      clause.stars.forEach((name) => assert.ok(clause.plain.includes(name), `${source.id}「${clause.plain}」里没有${name}`));
      [...clause.stems].forEach((gan) => assert.ok(clause.plain.includes(gan) && clause.quote.includes(gan), `${source.id}「${clause.quote}」里没有${gan}`));
    });
    // 小题说「入庙化吉」的条目里也有破财、平平的话，照话里的字分吉凶，不照小题。
    table.clauses.filter((clause) => clause.quote).forEach((clause) => {
      const good = /发福|发旺|遂心|双美|禄旺|顺遂|遂意|进财|吉庆|发财|吉美|吉利/.test(clause.quote);
      const bad = /悔吝|破财|灾|不宜|不喜|财破/.test(clause.quote);
      assert.equal(clause.tone, clause.quote.includes('平平') ? 'flat' : good && !bad ? 'good' : 'bad', `「${clause.quote}」的吉凶`);
    });
  });
  // 午宫「贪狼在丙午」那一句书上说不清，藏经阁没有编条件，这里也不收。
  assert.equal(entries.get('ziwei.quanshu.xingxiange.021').applies.filter((cond) => cond.limit === '流年').length, 0);
  assert.ok(BRIEF_TAISUI.午.clauses.every((clause) => clause.entry !== '021'));
});

test('引出来给人看的话里，没有官非、孝服、疾病、死亡', () => {
  const shown = [
    ...Object.values(BRIEF_DOUJUN).flatMap((item) => [item.good.quote, item.good.plain, item.bad.quote, item.bad.plain]),
    ...Object.values(BRIEF_TAISUI).flatMap((table) => [
      table.good.quote, table.good.plain, ...table.bad.quote, ...table.bad.plain,
      ...table.clauses.flatMap((clause) => [clause.quote, clause.plain]),
    ]),
    ...BRIEF_FIXED_QUOTES.flatMap((item) => [item.quote, item.plain]),
  ].filter(Boolean);
  assert.ok(shown.length > 250);
  shown.forEach((text) => assert.doesNotMatch(text, /官非|官灾|官司|孝服|病|死|丧|寿/, text));
});

test('一宫逢吉还是逢凶：数书上点名的吉星、凶星；化忌的星只算凶星', () => {
  const tone = (...args) => judgePalace(palace('官禄', '巳', ...args));
  assert.deepEqual(tone([['天相', '得']], [['禄存']]), { ji: ['禄存'], sha: [], tone: 'good' });
  assert.deepEqual(tone([['天相', '得']], [['陀罗', '陷']]), { ji: [], sha: ['陀罗'], tone: 'bad' });
  assert.deepEqual(tone([['紫微', '旺'], ['贪狼', '利', '权']], [['左辅'], ['火星', '利']]), { ji: ['紫微（旺）', '贪狼化权', '左辅'], sha: ['火星'], tone: 'mixed' });
  assert.deepEqual(tone([['七杀', '庙']]), { ji: [], sha: [], tone: 'none' });
  // 五颗主星要庙、旺、得地才算吉星；落陷的不算。
  assert.equal(tone([['太阳', '陷']]).tone, 'none');
  assert.deepEqual(tone([['太阳', '庙']]).ji, ['太阳（庙）']);
  assert.deepEqual(tone([['太阴', '陷', '权']]).ji, ['太阴化权']);
  // 文曲本是吉星，化了忌就只算凶星。
  assert.deepEqual(tone([['巨门', '陷']], [['文曲', '得', '忌']]), { ji: [], sha: ['文曲化忌'], tone: 'bad' });
  assert.deepEqual(tone([['天同', '庙', '忌']]), { ji: [], sha: ['天同化忌'], tone: 'bad' });
  assert.deepEqual(tone([], [['地空'], ['地劫'], ['天魁']]), { ji: ['天魁'], sha: ['地空', '地劫'], tone: 'mixed' });
  assert.deepEqual(judgePalace(null), { ji: [], sha: [], tone: 'none' });
  assert.equal(describeStars(palace('官禄', '巳', [['天相', '得']], [['陀罗', '陷']])), '主星 天相（得）；辅星 陀罗（陷）');
  assert.equal(describeStars(palace('财帛', '酉')), '没有主星');
});

test('斗君落的宫：逢吉引吉的半句，逢凶引凶的半句，都有就都引，都没有只列出来备查', () => {
  const at = (target, kind = 'month', gender = 'male') => doujunBlockOf(target, { kind, gender, headline: '这个月斗君走到这一宫。' });
  const good = at(palace('财帛', '午', [['天梁', '庙']], [['禄存']]));
  assert.equal(good.toneLabel, '逢吉');
  assert.deepEqual(good.quotes.map(({ tone, quote, plain }) => [tone, quote, plain]), [['good', '斗君遇吉其月发财', '斗君遇吉星，那一月发财']]);
  assert.equal(good.basis, '这一宫主星是天梁（庙）；吉星有禄存，没有凶星。');
  assert.deepEqual(good.notes, []);

  const bad = at(palace('财帛', '午', [], [['擎羊', '陷']]));
  assert.equal(bad.toneLabel, '逢凶');
  assert.deepEqual(bad.quotes.map(({ tone, quote }) => [tone, quote]), [['bad', '遇凶恶空劫耗忌星其月损财']]);
  assert.equal(bad.basis, '这一宫没有主星；凶星有擎羊，没有书上点名的吉星。');
  assert.deepEqual(bad.notes, ['原文后面还有口舌官非的话，古书派不据命盘断官司，这里没有引。']);

  const mixed = at(palace('官禄', '巳', [['紫微', '旺']], [['陀罗', '陷']]));
  assert.equal(mixed.toneLabel, '吉凶都有');
  assert.deepEqual(mixed.quotes.map(({ tone }) => tone), ['good', 'bad']);

  const none = at(palace('迁移', '申', [['七杀', '庙']]));
  assert.equal(none.toneLabel, '无吉无凶');
  assert.deepEqual(none.quotes.map(({ tone }) => tone), ['ref', 'ref']);
  assert.match(none.notes[0], /两样都不沾/);

  // 原话说「其年」的，放在这个月里看要说明；按当年的斗君看就不用说。
  const fude = palace('福德', '卯', [['天府', '庙']]);
  assert.match(at(fude).notes.join(''), /走到这一宫的月份也照这句看，是通行的看法，不是书上的原话/);
  assert.deepEqual(at(fude, 'year').notes, []);
  // 凶的半句「逢杀不宁」里没有说哪一年，就不用加这句说明。
  assert.deepEqual(at(palace('福德', '卯', [], [['火星']])).notes, []);
  // 财帛那一句说的是「其月」：按当年的斗君看时说明是正月。
  assert.match(at(palace('财帛', '午', [], [['禄存']]), 'year').notes.join(''), /也就是正月/);

  assert.match(at(palace('夫妻', '亥', [], [['右弼']]), 'month', 'female').notes.join(''), /照男命写的/);
  assert.equal(at(palace('夫妻', '亥', [], [['右弼']]), 'month', 'male').notes.length, 0);
  assert.match(at(palace('仆役', '午', [], [['禄存']])).notes.join(''), /仆役宫/);
  assert.match(at(palace('疾厄', '申', [], [['天钺']])).notes.join(''), /不是看病的话/);

  const ming = at(palace('命宫', '丑', [['天府', '庙']]));
  assert.deepEqual(ming.quotes, []);
  assert.match(ming.notes[0], /命宫一篇里没有专讲斗君的话/);
  assert.equal(doujunBlockOf(null, { kind: 'month', headline: '' }), null);
});

test('今年：太岁走到的宫，名单点到哪几颗就引哪半句；按生年干的话另列', () => {
  // 1990-01-01 子时（农历己巳年）：午宫是仆役宫，坐天梁（庙）化科、禄存。
  const { horoscope, context, brief } = briefAt(recordOf('1990-01-01', 0), new Date(2026, 11, 26, 12, 30));
  assert.equal(context.fortune.yearly.earthlyBranch, '午');
  const [taisui, doujun] = brief.yearly;
  assert.equal(taisui.headline, '今年丙午，太岁走到午宫，是你的仆役宫。');
  assert.equal(taisui.toneLabel, '逢吉');
  assert.equal(taisui.basis, '午宫里的天梁、禄存，书上列在吉星一边。');
  assert.deepEqual(taisui.quotes.map(({ tone, lead, quote, source }) => [tone, lead, quote, source.id]), [
    ['good', '午宫有天梁、禄存：', '便断其年人财兴旺，婚姻喜事重重', 'ziwei.quanshu.xingxiange.022'],
    ['good', '你是己年生人，午宫有天梁：', '紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心', 'ziwei.quanshu.xingxiange.020'],
  ]);
  assert.deepEqual(taisui.notes, []);
  // 当年的斗君（正月）在迁移宫，那里坐着擎羊。
  assert.equal(doujun.headline, '今年的斗君（正月）落在你的迁移宫。');
  assert.equal(horoscope.palaces[ziweiDoujunIndex(horoscope, context.fortune.yearly.index)].name, '迁移');
  assert.equal(doujun.toneLabel, '逢凶');
  assert.deepEqual(doujun.quotes.map(({ quote }) => quote), ['遇凶杀动中有口舌']);

  // 凶星一边：只引说财的半句，后面官非、孝服的字句不引，并且说明。
  const fake = {
    ...horoscope,
    palaces: horoscope.palaces.map((one) => (one.earthlyBranch === '午' ? { ...one, majorStars: [{ name: '太阴', brightness: '陷', mutagen: '' }], minorStars: [{ name: '擎羊', brightness: '陷' }, { name: '文昌', brightness: '陷', mutagen: '忌' }] } : one)),
  };
  const bad = taisuiBlockOf(fake, context.fortune);
  assert.equal(bad.toneLabel, '逢凶');
  assert.equal(bad.basis, '午宫里的太阴、擎羊、文昌化忌，书上列在凶星一边。');
  assert.deepEqual(bad.quotes.map(({ tone, lead, quote, plain }) => [tone, lead, quote, plain]), [['bad', '午宫有太阴、擎羊、文昌化忌：', '便断其年人财破败', '就断这一年人财破败']]);
  assert.match(bad.notes[0], /官非、孝服、疾病一类的话，古书派不据命盘断这些/);
});

test('今年：名单没点到的宫，照书上的话看三方对照；命宫、福德宫另有一句', () => {
  // 1988-07-15 巳时：未宫是仆役宫，坐天梁、天钺、火星，未年的名单一颗也没点到。
  const { horoscope, context, brief } = briefAt(recordOf('1988-07-15', 5, 'female'), new Date(2027, 2, 10, 9, 0));
  const [taisui] = brief.yearly;
  assert.equal(context.fortune.yearly.earthlyBranch, '未');
  assert.equal(taisui.toneLabel, '三方吉凶都有');
  assert.match(taisui.basis, /^未宫里是天梁、天钺、火星，书上「未年太岁所值吉凶星」没有点到。照书上的话再看三方对照：/);
  assert.deepEqual(taisui.quotes.map(({ tone, quote, source }) => [tone, quote, source.id]), [['fact', '凡太岁看三方对照星辰吉凶何如以定祸福', 'ziwei.quanshu.liuniantaisui.001']]);
  // 三方对照是对宫丑和三合的亥、卯。
  const around = ['丑', '亥', '卯'].map((zhi) => horoscope.palaces.find((one) => one.earthlyBranch === zhi).name);
  around.forEach((name) => assert.ok(taisui.basis.includes(`${name}宫`), name));

  // 太岁走到命宫、福德宫：各多一句。
  const withName = (name) => taisuiBlockOf({ ...horoscope, palaces: horoscope.palaces.map((one) => (one.earthlyBranch === '未' ? { ...one, name } : one)) }, context.fortune);
  assert.deepEqual(withName('命宫').quotes.at(-1).quote, '太岁在命宫行者祸福尤紧');
  assert.deepEqual(withName('福德').quotes.at(-1).quote, '岁君大小限过，逢吉则享福，逢凶则劳力辛苦');
});

test('今月、今日、今时与「几层一起看」', () => {
  const { horoscope, context, brief } = briefAt(recordOf('1990-01-01', 0), new Date(2026, 11, 26, 12, 30));
  const [month] = brief.monthly;
  assert.equal(month.headline, '这个月（农历冬月）斗君走到你的官禄宫。');
  assert.equal(month.toneLabel, '逢凶');
  assert.equal(month.basis, '这一宫主星是天相（得）；凶星有陀罗，没有书上点名的吉星。');
  assert.deepEqual(month.quotes.map(({ quote, plain, source }) => [quote, plain, source.id]), [['逢凶忌财官不显达，有劳禄奔波', '逢凶星、化忌，财官不显达，有劳碌奔波', 'ziwei.quanshu.gongguanlu.024']]);
  // 斗君逐月顺行一宫：正月在斗君，冬月（十一月）往后数十宫。
  assert.equal(context.fortune.monthly.index, (ziweiDoujunIndex(horoscope, context.fortune.yearly.index) + 10) % 12);

  // 流日、流时：书上不单断，标签只说有什么星，引「五者参详」一句。
  const [day] = brief.daily;
  assert.equal(day.headline, '今天（农历冬月十八）流日走到你的子女宫。');
  assert.equal(day.fact, true);
  assert.equal(day.toneLabel, '吉凶星都有');
  assert.deepEqual(day.quotes.map(({ tone, quote }) => [tone, quote]), [['fact', '更须看月值恶杀，日值恶杀，加凑大小岁月日时五者参详吉凶推断']]);
  assert.equal(day.notes[0], '书上没有单独断一天吉凶的话，只说要和大限、小限、流年、流月凑在一起看。');
  const [hour] = brief.hourly;
  assert.equal(hour.headline, '这个时辰（午时）流时走到你的田宅宫。');
  assert.equal(hour.toneLabel, '有凶星');
  assert.equal(hour.notes[0], '书上没有单独断一个时辰吉凶的话，只说要和大限、小限、流年、流月凑在一起看。');

  assert.deepEqual(brief.layers.map(({ key, label, palaceName, toneLabel }) => [key, label, palaceName, toneLabel]), [
    ['decadal', '大限', '子女', '吉凶都有'],
    ['age', '小限', '疾厄', '逢吉'],
    ['yearly', '流年', '仆役', '逢吉'],
    ['monthly', '流月', '官禄', '逢凶'],
    ['daily', '流日', '子女', '吉凶星都有'],
    ['hourly', '流时', '田宅', '有凶星'],
  ]);
  assert.equal(brief.wuzhe.source.id, 'ziwei.quanshu.lundaxian.004');
});

test('随便排一百八十张盘：今年引的条目，和藏经阁按同一宫、同一生年干找出来的条目一模一样', () => {
  // 伪随机数（mulberry32），固定种子，每次跑的是同一批盘；十二个流年地支轮着来。
  let seed = 20261226;
  const next = (n) => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
  const tones = { good: 0, bad: 0, mixed: 0, none: 0 };
  const years = new Set();
  let around = 0;
  let clauses = 0;
  for (let i = 0; i < 180; i += 1) {
    const record = recordOf(`${1940 + next(80)}-${1 + next(12)}-${1 + next(28)}`, next(13), next(2) ? 'male' : 'female');
    const now = new Date(2024 + (i % 12), 2 + next(10), 1 + next(28), next(24), 30);
    const { horoscope, context, brief } = briefAt(record, now);
    const { fortune } = context;
    const [taisui, doujun] = brief.yearly;
    const target = horoscope.palaces[fortune.yearly.index];
    assert.equal(target.earthlyBranch, fortune.yearly.earthlyBranch, '太岁宫就是地支和流年相同的那一宫');

    // 藏经阁：只拿本命的星去找「论太岁小限星辰庙陷遇十二宫中吉凶」里看流年的条目。
    const ctx = ziweiPalaceContextOf({ ...target, adjectiveStars: [] }, { gender: record.gender, limit: '流年', natal: ziweiNatalOf(horoscope) });
    const expected = matchEntries(library, ctx).map((hit) => hit.entry.id).filter((id) => /xingxiange\.0(0[2-9]|[1-3]\d)$/.test(id));
    const actual = taisui.quotes.map((quote) => quote.source.id).filter((id) => id.includes('xingxiange'));
    assert.deepEqual(sorted([...new Set(actual)]), sorted(expected), `${record.birthDate} ${record.timeHour} @ ${now.toISOString()}`);

    // 块里的每一句都有出处，吉凶标签是那几种。
    [...brief.yearly, ...brief.monthly, ...brief.daily, ...brief.hourly].forEach((block) => {
      assert.ok(block.headline && block.basis);
      assert.ok([...Object.values(BRIEF_TONE_LABELS), ...Object.values(BRIEF_FACT_LABELS), '三方逢吉', '三方逢凶', '三方吉凶都有'].includes(block.toneLabel), block.toneLabel);
      block.quotes.forEach((quote) => {
        assert.ok(entries.has(quote.source.id));
        assert.ok(quote.plain);
      });
    });
    assert.equal(brief.layers.length, 6);
    // 这个月斗君所在的宫，就是从当年斗君数过来的那一宫（闰月排盘库另有算法，不在这里比）。
    if (!context.rawLunarDate.isLeap) {
      assert.equal(fortune.monthly.index, (ziweiDoujunIndex(horoscope, fortune.yearly.index) + Math.abs(context.rawLunarDate.lunarMonth) - 1) % 12);
    }
    assert.equal(doujun.key, 'doujun');
    years.add(fortune.yearly.earthlyBranch);
    tones[taisui.tone] += 1;
    if (taisui.toneLabel.startsWith('三方') || taisui.quotes.some((quote) => quote.source.id.endsWith('liuniantaisui.001') && quote.quote.startsWith('凡太岁'))) around += 1;
    clauses += taisui.quotes.filter((quote) => /生人/.test(quote.lead ?? '')).length;
  }
  // 十二个地支的流年都跑到了；吉、凶、吉凶都有都出现过；改看三方对照的是少数；按生年干的话有一部分人能对上。
  assert.equal(years.size, 12);
  ['good', 'bad', 'mixed'].forEach((tone) => assert.ok(tones[tone] > 10, `${tone} 只出现 ${tones[tone]} 次`));
  assert.ok(around > 5 && around < 70, `改看三方对照的有 ${around} 张`);
  assert.ok(clauses > 20, `按生年干说的话只对上 ${clauses} 句`);
});
