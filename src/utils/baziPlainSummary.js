/**
 * 结果页「白话」一屏要说的话：是什么样的日主、旺还是弱、要什么怕什么；现在这步大运、今年、往后十年、一生的大运。
 *
 * 这里只把程序已经算好的结论（baziStrength.js、baziPattern.js、baziYearText.js）换成大白话，不另下判断；
 * 每一段写明凭藏经阁里的哪一条，引文由 test/bazi-plain-summary.test.js 逐条对回原文。
 * 认出从、化、专旺一类的盘有两种看法，两种都说。《滴天髓》「从得真者只论从」，真不真，盘上看不准的时候只有往事能定：
 * 对往事的一节见 baziPastCheck.js；对过以后换了另一种看法的（favorBasis.reading 为 alt），这里照换过的说，并写明是怎么换的。
 */
import { cite } from '../data/classics.js';
import { isShunShi, ordinaryStrengthOf, SHUN_JU } from './baziReading.js';
import { favorConfidenceOf } from './baziStrength.js';
import { describeYearSummary, describeYunSummary, sideOf } from './baziYearText.js';
import { getLiuNianMarks } from './baziYearMarks.js';

const source = (book, section, id, quote) => Object.freeze({ id, title: cite(book, section), quote });
const SOURCES = Object.freeze({
  wangShuai: source('ditian', '衰旺', 'ditian.tongshen.050', '旺则宜泄宜伤，衰则喜帮喜助，子平之理也'),
  hanNuan: source('ditian', '寒暖', 'ditian.tongshen.062', '得气之寒，遇暖而发；得气之暖，逢寒而成'),
  zhiSha: source('yuanhai', '偏官论', 'yuanhai.shishen.008', '有制伏则为偏官，无制伏则为七杀'),
  poYin: source('ziping', '论印绶', 'ziping.bage.037', '印重身强，透财以抑太过'),
  muCi: source('ditian', '反局', 'ditian.liuqin.026', '母慈灭子关头异'),
  renCai: source('yuanhai', '正财论', 'yuanhai.shishen.011', '必精神康强，然后可以享用之'),
  zhongHe: source('ditian', '中和', 'ditian.tongshen.051', '既识中和之正理，而于五行之妙，有全能焉'),
  cong: source('ditian', '从象', 'ditian.liuqin.019', '从得真者只论从，从神又有吉和凶'),
  congEr: source('ditian', '顺局', 'ditian.liuqin.023', '从儿不管身强弱，只要吾儿又得儿'),
  hua: source('ditian', '化象', 'ditian.liuqin.020', '化得真者只论化，化神还有几般话'),
  jiaHua: source('ditian', '假化', 'ditian.liuqin.022', '至于岁运扶起合神，制伏忌神，虽为假化，亦可取富贵'),
  zhuanWang: source('ditian', '形象', 'ditian.tongshen.036', '独象喜行化地，而化神要昌'),
  congQiang: source('ditian', '众寡', 'ditian.tongshen.065', '强众而敌寡者，势在去其寡'),
  liangQi: source('ditian', '形象', 'ditian.tongshen.034', '两气合而成象，象不可破也'),
});
/** 全部引文（测试逐条对回藏经阁）。 */
export const PLAIN_SUMMARY_SOURCES = Object.freeze(Object.values(SOURCES));

const MONTHS = Object.freeze({
  寅: '初春，木气当令', 卯: '仲春，木最旺', 辰: '春末，土气当令', 巳: '初夏，火气当令', 午: '盛夏，火最旺', 未: '夏末，土气燥热',
  申: '初秋，金气当令', 酉: '仲秋，金最旺', 戌: '秋末，土气干燥', 亥: '初冬，水气当令', 子: '隆冬，水最旺', 丑: '冬末，土气寒湿',
});
const BANDS = Object.freeze({ 极弱: '很弱', 偏弱: '偏弱', 中和: '不强不弱', 偏强: '偏强', 极强: '很强' });
const GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GENERATED_BY = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const CONTROLS = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const WUXING_ORDER = ['木', '火', '土', '金', '水'];
const controllerOf = (element) => WUXING_ORDER.find((key) => CONTROLS[key] === element);

/** 八个字里最重的一两行：占到三成的都算，一行都不到三成时取最多的那一行。 */
const heaviestOf = (percents) => {
  const sorted = WUXING_ORDER.map((element) => [element, percents[element] ?? 0]).sort((a, b) => b[1] - a[1]);
  const heavy = sorted.filter(([, value]) => value >= 30).slice(0, 2);
  return (heavy.length ? heavy : sorted.slice(0, 1)).map(([element]) => element);
};

/** 旺弱怎么来的：月令帮不帮、地支有没有根、天干有没有帮手、有没有会成一局（与「五行与旺衰」一节的打分同一份）。 */
const whyBandOf = (strength, day) => {
  const { score } = strength;
  const roots = [...new Set(score.roots.map((root) => root.zhi))];
  const stems = [...new Set(score.stems.map((stem) => stem.gan))];
  const parts = [
    score.lingYuqi ? `月令里只有一点${day}的余气` : score.ling > 0 ? `月令帮着${day}` : `月令不帮${day}`,
    score.ju ? `地支${score.ju.zhis}会成${score.ju.element}局` : roots.length ? `地支有${roots.join('、')}撑着` : '地支没有根',
    stems.length ? `天干有${stems.join('、')}相帮` : '天干没有帮手',
  ];
  return `${parts.join('，')}，所以${day}${BANDS[strength.band] ?? ''}。`;
};

/** 生在大冷大热的月份，暖局、润局排在扶抑前头的（调候为急），说明是什么时节；其余返回空串。 */
const urgentSeasonOf = (strength, monthZhi) => {
  if (!/调候为急/.test(strength.tiaoHouNote ?? '')) return '';
  if (strength.favorable[0].element === '水') return '生在夏天';
  return monthZhi === '寅' ? '生在初春' : '生在冬天';
};
const SEASON_AIR = Object.freeze({ 生在夏天: '热气重，先要水来润', 生在冬天: '寒气重，先要火来暖', 生在初春: '余寒还没退，先要火来暖' });

/** 用神为什么是它：调候为急的说寒暖，顺局的说顺着食伤走，其余按身旺身弱、它是什么角色说。 */
const reasonOf = (strength, side, season) => {
  const { dayWuxing: day, favorable } = strength;
  const yong = favorable[0];
  if (season) return { text: `${season}，${SEASON_AIR[season]}`, source: SOURCES.hanNuan };
  if (strength.shunJu) {
    const child = GENERATES[day];
    const flow = yong.role === '财' ? `又多又顺，一路生到${yong.element}，没有东西拦着，就跟着这股气走` : '又多又顺，没有东西拦着，就跟着这股气走';
    return { text: `${day}不算强，可它生出来的${child}${flow}`, source: SOURCES.congEr };
  }
  const middle = strength.band === '中和';
  if (side === 'weak') {
    const lead = middle ? `略偏弱的一边，` : `${day}弱，`;
    if (yong.role === '印') return { text: `${lead}要靠${yong.element}来生`, source: SOURCES.wangShuai };
    if (yong.role === '比劫') return { text: `${lead}要靠同类的${yong.element}来帮`, source: SOURCES.wangShuai };
    if (yong.role === '食伤') return { text: `克${day}的${controllerOf(day)}太重，先用${yong.element}把它制住`, source: SOURCES.zhiSha };
    return { text: `${lead}先用${yong.element}`, source: SOURCES.wangShuai };
  }
  const lead = middle ? `略偏强的一边，` : `${day}旺，`;
  if (yong.role === '食伤') return { text: `${lead}宜往外泄，用${yong.element}`, source: SOURCES.wangShuai };
  if (yong.role === '官杀') return { text: `${lead}要有${yong.element}来管`, source: SOURCES.wangShuai };
  if (yong.role === '财') return { text: `生${day}的${GENERATED_BY[day]}太多，用${yong.element}来压一压`, source: SOURCES.poYin };
  if (yong.role === '比劫') return { text: `生${day}的${GENERATED_BY[day]}太多，又没有东西压得住，只能顺着来，靠同类的${yong.element}接住`, source: SOURCES.muCi };
  return { text: `${lead}用${yong.element}`, source: SOURCES.wangShuai };
};
/** 对过往事换了看法的，为什么这样取用：旺到头、弱到底的反过来是顺势，其余是当强、当弱看。 */
const altReasonOf = (basis, season) => {
  const { dayWuxing: day, favorable: [yong] } = basis;
  if (season) return { text: `${season}，${SEASON_AIR[season]}`, source: SOURCES.hanNuan };
  if (isShunShi(basis)) {
    return basis.side === 'strong'
      ? { text: `${day}弱到底，索性不去扶它，顺着旺的几行走`, source: SOURCES.cong }
      : { text: `${day}旺到头，索性不去压它，顺着这股旺势走`, source: SOURCES.congQiang };
  }
  if (basis.side === 'strong' && yong.role === '财') return { text: `${day}强，担得起${yong.element}，就用${yong.element}`, source: SOURCES.renCai };
  return reasonOf({ ...basis, band: '' }, basis.side, '');
};

/** 喜忌一句：「最要紧的是水；金能生水，也是喜用；木也用得上。怕土（克水）、火（耗水）。」 */
const favorText = ({ favorable, unfavorable }) => {
  const [yong, ...rest] = favorable.map((item) => item.element);
  const xi = rest.filter((element) => GENERATES[element] === yong);
  const useful = rest.filter((element) => GENERATES[element] !== yong);
  const others = [...xi.map((element) => `${element}能生${yong}，也是喜用`), ...(useful.length ? [`${useful.join('、')}也用得上`] : [])];
  const bad = unfavorable.map(({ element }) => (CONTROLS[element] === yong ? `${element}（克${yong}）` : CONTROLS[yong] === element ? `${element}（耗${yong}）` : element));
  return `最要紧的是${[yong, ...others].join('；')}。${bad.length ? `怕${bad.join('、')}。` : ''}`;
};

/** 从、化、专旺、两气成象：这种盘为什么不按强弱论。 */
const SPECIAL_WHY = Object.freeze({
  cong: { text: (day) => `${day}没有根，帮手也靠不住，索性顺着最旺的那股气走`, source: SOURCES.cong },
  congqiang: { text: (day) => `帮${day}的太多，旺到了头，只能顺着这股旺势走`, source: SOURCES.congQiang },
  zhuanwang: { text: (day) => `满盘几乎都是${day}一家，只能顺着它走`, source: SOURCES.zhuanWang },
  hua: { text: (day) => `${day}和旁边的字合成了另一行，要跟着合出来的那一行走`, source: SOURCES.hua },
  jiahua: { text: (day) => `${day}和旁边的字相合，像是要化成另一行，又没有化透`, source: SOURCES.jiaHua },
  liangqi: { text: () => '八个字只有两行，各占一半，要保住这两行的平衡', source: SOURCES.liangQi },
});

const plainNameOf = (name) => (name ?? '').replace(/^疑似/, '').replace(/（.*）$/, '');

const selfOf = (chart, strength, favorBasis) => {
  const { gan, wuxing } = chart.dayMaster;
  const monthZhi = chart.pillars.find((pillar) => pillar.key === 'month').zhi;
  const tops = heaviestOf(strength.percents);
  const intro = `你是${gan}${wuxing}，生在${MONTHS[monthZhi].replace('，', `（${monthZhi}月），`)}。`
    + `八个字里${tops.join('、')}最重。${whyBandOf(strength, wuxing)}`;
  const middle = strength.band === '中和' ? [SOURCES.zhongHe] : [];

  // 对过往事，反过来看的。
  if (favorBasis.reading === 'alt' && favorBasis.side) {
    const season = urgentSeasonOf(favorBasis, monthZhi);
    const reason = altReasonOf(favorBasis, season);
    const short = isShunShi(favorBasis) ? '顺势看' : `当${wuxing}${favorBasis.side === 'strong' ? '强' : '弱'}看`;
    return {
      heading: `${gan}${wuxing} · ${short}`,
      intro,
      body: `对过往事，反过来看合得更多：${reason.text}。${favorText(favorBasis)}`,
      sources: [reason.source, ...middle],
      season,
      lead: `对过往事，${short}`,
      special: null,
    };
  }

  // 「平常的看法」：顺局也是一种另论，换了看法的、另认出特殊格局的，平常的看法都是照身弱扶身。
  const usual = favorBasis.reading === 'alt' || favorBasis.source === 'special' ? ordinaryStrengthOf(chart, strength) : strength;
  const side = sideOf({ ...usual, source: 'fuyi' });
  const season = urgentSeasonOf(usual, monthZhi);
  const reason = reasonOf(usual, side, season);
  const plain = { text: `${reason.text}。${favorText(usual)}`, sources: [reason.source, ...middle] };

  if (favorBasis.source !== 'special') {
    const dropped = favorBasis.reading === 'alt' ? plainNameOf(favorBasis.dropped) : '';
    const how = dropped === SHUN_JU ? `不顺着走、照平常来扶${wuxing}，合得更多` : `不当${dropped}看，照平常的看法合得更多`;
    return {
      heading: `${gan}${wuxing} · ${BANDS[strength.band] ?? ''}`,
      intro,
      body: dropped ? `对过往事，${how}：${plain.text}` : plain.text,
      sources: plain.sources,
      season,
      lead: dropped === SHUN_JU ? `对过往事，照平常来扶${wuxing}`
        : dropped ? `对过往事，不当${dropped}看，${wuxing}${BANDS[strength.band] ?? ''}`
          : usual.shunJu ? `${wuxing}${BANDS[strength.band] ?? ''}，顺势看` : '',
      special: null,
    };
  }
  const name = plainNameOf(favorBasis.specialName);
  const why = SPECIAL_WHY[favorBasis.specialKind] ?? SPECIAL_WHY.cong;
  return {
    heading: `${gan}${wuxing} · 像${name}`,
    intro,
    body: `程序认出这张盘像「${name}」：${why.text(wuxing)}。这样看，${favorText(favorBasis)}`,
    sources: [/从儿/.test(name) ? SOURCES.congEr : why.source],
    lead: `这张盘像${name}`,
    special: {
      name,
      /** 不成格时的看法 */
      other: `要是不算${name}，就按平常的看法：${plain.text}`,
      sources: plain.sources,
    },
  };
};

const NUMERALS = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
const YUN_WORD = Object.freeze({ good: '是顺的', bad: '偏紧', mixed: '有顺有紧', neutral: '平平' });
const YEAR_WORD = Object.freeze({ good: '是顺的', bad: '紧一些', mixed: '有顺有紧', neutral: '平平' });
const SAME_WORD = Object.freeze({ good: '也顺', bad: '也紧', mixed: '也是有顺有紧', neutral: '也平平' });

/** 往后十年：先说眼下的顺（紧）还接着几年，再说头一段接连两年以上、和今年不一样的顺年或紧年。 */
const outlookOf = (years, tone) => {
  if (!years.length) return '';
  const runs = years.reduce((list, item) => {
    const last = list[list.length - 1];
    if (last?.tone === item.tone) last.count += 1;
    else list.push({ tone: item.tone, start: item.year, count: 1 });
    return list;
  }, []);
  const clear = (item) => item.count >= 2 && (item.tone === 'good' || item.tone === 'bad');
  const word = tone === 'good' ? '顺' : '紧';
  const goesOn = runs[0].tone === tone && clear(runs[0]);
  if (goesOn && runs.length === 1) return `往后十年都${word}`;
  const lead = goesOn ? `一直到 ${runs[0].start + runs[0].count - 1} 年都${word}，` : '';
  const run = runs.find((item) => clear(item) && item.tone !== tone);
  if (!run) return goesOn ? `${lead}之后顺紧交错` : '往后十年顺紧交错，一年一年看';
  // 这一段一直接到第十年的，后面可能还有，说「至少」。
  const toEnd = run.start + run.count > years[years.length - 1].year;
  const span = `${run.start} 年起接连${toEnd ? '至少' : ''}${NUMERALS[run.count]}年`;
  return lead + (run.tone === 'good' ? `${span}都顺${tone === 'bad' ? '，会松下来' : ''}` : `${span}偏紧，先留好余地`);
};

/** 一句话结论，放在最上面：旺弱与最要紧的一行、现在的大运、今年、往后。 */
const conclusionOf = ({ self, wuxing, band, yong, yun, year, years }) => {
  const lead = self.lead || [`${wuxing}${BANDS[band] ?? ''}`, self.season].filter(Boolean).join('，');
  const now = [
    yun ? `现在走的${yun.ganZhi}运${YUN_WORD[yun.tone]}` : '还没有起运',
    year ? `今年${year.ganZhi}${yun?.tone === year.tone ? SAME_WORD[year.tone] : YEAR_WORD[year.tone]}` : '',
  ].filter(Boolean).join('，');
  const outlook = year ? outlookOf(years, year.tone) : '';
  // 用神就是日主同类的：「水偏弱，最要紧的是水」读着像绕口令，说清是要同类来帮。
  const need = yong === wuxing ? `同类的${yong}来帮` : yong;
  return `${lead}，最要紧的是${need}。${now}${outlook ? `；${outlook}` : ''}。`;
};

/** 把握：程序说顺、说紧的，和古书里断过的命合不合。数字与 favorConfidenceOf 同一份。 */
const confidenceTextOf = (favorBasis) => {
  const rate = favorConfidenceOf(favorBasis)?.rate;
  return rate
    ? `程序说顺、说紧的，拿《滴天髓阐微》里任铁樵断过的命对过：这一类盘十次里约${rate >= 0.85 ? '九' : '七'}次和书上一样。是倾向，不是定论。`
    : '是倾向，不是定论。';
};

/**
 * 最末一句说明（白话页、长图同一句）：喜、忌是什么意思，说顺、说紧是倾向；几成是拿古书的命例考的，不是对真人的准头。
 * 最上面已经写了这张盘信得过几成的（trust），这里不再报一遍数；问不出往事的盘上面没有那一块，数写在这里。
 */
export const plainFootnoteOf = (summary, trust = null) => `喜是对命局有利，忌是不利。${trust ? '说顺、说紧是倾向，不是定论；上面的几成是拿古书的命例考的，' : summary?.confidence ?? ''}对真人准几成，还没有数。`;

/**
 * @param {object} chart buildBaziChart 的结果
 * @param {{ strength: object, favorBasis: object }} context analyzeStrength 与 favorBasisFor 的结果（favorBasis 照选定的看法）
 * @returns {object|null} conclusion（一句话结论）、self（日主、旺弱、喜忌）、yun（现在的大运）、year（今年）、years（往后十年）、steps（一生的大运）、confidence
 */
export const buildPlainSummary = (chart, { strength, favorBasis } = {}) => {
  if (!chart?.yun || !strength?.favorable?.length || !favorBasis?.favorable?.length) return null;
  const { yun } = chart;
  const context = { chart, strength: favorBasis };
  // 每个流年和它所在的那步大运；起运以前行小运，不算大运。
  const years = [
    ...(yun.xiaoYun?.years ?? []).map((item) => ({ item, daYun: null })),
    ...yun.dayun.flatMap((daYun) => daYun.liuNian.map((item) => ({ item, daYun }))),
  ].sort((a, b) => a.item.year - b.item.year);

  const yearCardOf = ({ item, daYun }) => {
    const { favor } = getLiuNianMarks(item, { chart, daYun, strength: favorBasis });
    return {
      year: item.year,
      age: item.age,
      ganZhi: item.ganZhi,
      gan: { char: item.gan, element: favor.gan.element, tone: favor.gan.tone },
      zhi: { char: item.zhi, element: favor.zhi.element, tone: favor.zhi.tone, ju: Boolean(favor.zhi.ju) },
      ...describeYearSummary(item, { ...context, daYun }),
    };
  };
  const stepCardOf = (daYun) => ({
    index: daYun.index,
    ganZhi: daYun.ganZhi,
    startAge: daYun.startAge,
    endAge: daYun.endAge,
    startYear: daYun.startYear,
    endYear: daYun.endYear,
    isCurrent: Boolean(daYun.isCurrent),
    ...describeYunSummary(daYun, context),
  });

  const current = yun.currentLiuNian;
  // 今年放在此刻真正走着的那步大运里看（交运那一年，名义上的十年和实际交运的日子会错开）。
  const currentDaYun = yun.dayun.find((item) => item.isCurrent) ?? null;
  const currentYear = current?.year ?? null;
  const first = yun.dayun[0] ?? null;

  const self = selfOf(chart, strength, favorBasis);
  const yunCard = currentDaYun ? stepCardOf(currentDaYun) : null;
  const yearCard = current ? yearCardOf({ item: current, daYun: currentDaYun }) : null;
  const nextYears = currentYear === null ? [] : years.filter(({ item }) => item.year > currentYear && item.year <= currentYear + 10).map(yearCardOf);

  return {
    conclusion: conclusionOf({
      self, wuxing: strength.dayWuxing, band: strength.band, yong: favorBasis.favorable[0].element, yun: yunCard, year: yearCard, years: nextYears,
    }),
    pillars: chart.pillars.map((pillar) => ({
      key: pillar.key,
      name: pillar.name,
      gan: pillar.gan ? { char: pillar.gan, element: pillar.ganWuxing } : null,
      zhi: pillar.zhi ? { char: pillar.zhi, element: pillar.zhiWuxing } : null,
    })),
    self,
    favorable: favorBasis.favorable.map(({ element }) => element),
    unfavorable: favorBasis.unfavorable.map(({ element }) => element),
    yun: yunCard,
    /** 还没起运：说清几岁起 */
    beforeYun: !currentDaYun && current && first && currentYear < first.startYear
      ? `还没有起运：${first.startYear} 年（虚岁 ${first.startAge}）起走第一步大运${first.ganZhi}，在这之前只看流年。` : '',
    year: yearCard,
    years: nextYears,
    steps: yun.dayun.filter((item) => item.index <= 8 || item.isCurrent).map(stepCardOf),
    confidence: confidenceTextOf(favorBasis),
  };
};
