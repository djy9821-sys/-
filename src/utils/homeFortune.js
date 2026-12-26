import {
  FORTUNE_HOUR_OPTIONS,
  buildCurrentFortuneContext,
  formatFortuneTime,
} from './fortuneContext.js';
import { createZiweiHoroscope, normalizeLateZiMode } from './ziweiBirth.js';
import { BRIEF_RULES, buildZiweiBrief, describeStars } from './ziweiBrief.js';

export const HOME_FORTUNE_PERIODS = Object.freeze([
  Object.freeze({ key: 'hourly', label: '今时运势', icon: '⏰' }),
  Object.freeze({ key: 'daily', label: '今日运势', icon: '☀️' }),
  Object.freeze({ key: 'monthly', label: '今月运势', icon: '🌙' }),
  Object.freeze({ key: 'yearly', label: '今年运势', icon: '📅' }),
]);

const PERIOD_META = new Map(HOME_FORTUNE_PERIODS.map((item) => [item.key, item]));
const MUTAGEN_LABELS = ['禄', '权', '科', '忌'];

/** 紫微的流年、流月没有命例回归，简报里每一句都是书上的原话，这句话跟着一起显示。 */
export const HOME_FORTUNE_CAVEAT = '引的都是《紫微斗数全书》的原话，白话是古书派自己译的。紫微的流年、流月，还没有像八字那样拿古书里的命例验过，只当参考。';

const parseBirthDate = (value) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('紫微档案缺少出生日期');
  }

  const match = value.trim().match(/^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (!match) {
    throw new Error('出生日期格式无效：请使用 YYYY-MM-DD');
  }

  const [, rawYear, rawMonth, rawDay] = match;
  const year = Number(rawYear);
  const month = Number(rawMonth);
  const day = Number(rawDay);

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`出生日期数值无效：${value}`);
  }

  return {
    year,
    month,
    day,
    normalized: `${year}-${month}-${day}`,
  };
};

const assertSolarDate = ({ year, month, day, normalized }) => {
  const candidate = new Date(0);
  candidate.setUTCHours(0, 0, 0, 0);
  candidate.setUTCFullYear(year, month - 1, day);

  if (
    candidate.getUTCFullYear() !== year
    || candidate.getUTCMonth() !== month - 1
    || candidate.getUTCDate() !== day
  ) {
    throw new Error(`公历出生日期无效：${normalized}`);
  }
};

const validateRecord = (record) => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('紫微档案必须是一个对象');
  }
  if (record.type !== 'ziwei') {
    throw new Error(`不支持的档案类型：${record.type || '未填写'}`);
  }

  // 精确到分钟的档案：solarDate 是按真太阳时换算后的公历日期，和 timeHour 配套；生日那天零点前后出生的，
  // 换算后会差一天，用录入的日期就排成另一张盘了。
  const corrected = record.data?.timeMode === 'exact' && Boolean(record.solarDate);
  const calendarType = corrected ? 'solar' : record.calendarType || 'solar';
  if (!['solar', 'lunar'].includes(calendarType)) {
    throw new Error(`档案日历类型无效：${calendarType}`);
  }

  if (!['male', 'female'].includes(record.gender)) {
    throw new Error('档案性别无效：只支持 male 或 female');
  }

  if (record.timeHour == null || record.timeHour === '') {
    throw new Error('档案缺少出生时辰');
  }
  const rawTimeHour = record.timeHour;
  const timeHour = Number(rawTimeHour);
  if (!Number.isInteger(timeHour) || timeHour < 0 || timeHour > 12) {
    throw new Error('档案出生时辰无效：timeHour 必须为 0 至 12 的整数');
  }

  const parsedDate = parseBirthDate(
    (corrected ? record.solarDate : record.birthDate)
      || record.solarDate
      || record.data?.birthDate
      || record.data?.solarDate,
  );
  if (calendarType === 'solar') assertSolarDate(parsedDate);

  return {
    calendarType,
    birthDate: parsedDate,
    timeHour,
    gender: record.gender,
    genderLabel: record.gender === 'female' ? '女' : '男',
    isLeapMonth: !corrected && Boolean(record.isLeapMonth ?? record.isLeap),
    lateZiMode: normalizeLateZiMode(record.data?.lateZi),
  };
};

export const createHoroscopeFromRecord = (record) => {
  const normalized = validateRecord(record);
  const {
    calendarType,
    birthDate,
    timeHour,
    genderLabel,
    isLeapMonth,
    lateZiMode,
  } = normalized;

  try {
    const horoscope = createZiweiHoroscope({
      calendarType,
      birthDate: birthDate.normalized,
      timeIndex: timeHour,
      gender: genderLabel,
      isLeapMonth,
      lateZiMode,
    });

    if (!horoscope || !Array.isArray(horoscope.palaces) || horoscope.palaces.length !== 12) {
      throw new Error('排盘结果缺少十二宫');
    }

    if (calendarType === 'lunar') {
      const actual = horoscope.rawDates?.lunarDate;
      if (
        actual?.lunarYear !== birthDate.year
        || Math.abs(actual?.lunarMonth) !== birthDate.month
        || actual?.lunarDay !== birthDate.day
        || Boolean(actual?.isLeap) !== isLeapMonth
      ) {
        throw new Error(`农历出生日期无效：${birthDate.normalized}`);
      }
    }

    return horoscope;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('农历出生日期无效')) {
      throw error;
    }
    const calendarLabel = calendarType === 'lunar' ? '农历' : '公历';
    const reason = error instanceof Error && error.message ? `：${error.message}` : '';
    throw new Error(`无法重建紫微命盘（${calendarLabel} ${birthDate.normalized}）${reason}`);
  }
};

const getPalaceAt = (horoscope, index, scopeLabel) => {
  if (!Number.isInteger(index) || index < 0 || !horoscope.palaces?.[index]) {
    throw new Error(`当前${scopeLabel}命宫落宫无效`);
  }
  return horoscope.palaces[index];
};

const getStemBranch = (scope) => (
  `${scope?.heavenlyStem || '干'}${scope?.earthlyBranch || '支'}`
);

const buildEvidence = ({
  period,
  periodLabel,
  targetScope,
  targetPalace,
  decadalScope,
  decadalPalace,
  mutagens,
  movingStars,
}) => [
  {
    id: 'decadal-palace',
    kind: 'palace',
    layer: 'decadal',
    label: '当前大限落宫',
    value: `${decadalPalace.name || '未知宫位'}（${getStemBranch(decadalScope)}）`,
    source: 'fortune.decadal',
  },
  {
    id: `${period}-palace`,
    kind: 'palace',
    layer: period,
    label: `${periodLabel}落宫`,
    value: `${targetPalace.name || '未知宫位'}（${getStemBranch(targetScope)}）`,
    source: `fortune.${period}`,
  },
  {
    id: `${period}-mutagens`,
    kind: 'mutagen',
    layer: period,
    label: `${periodLabel}四化`,
    value: mutagens.map(({ label, star }) => `${label}→${star}`).join(' · '),
    source: `fortune.${period}.mutagen`,
  },
  {
    id: `${period}-stars`,
    kind: 'stars',
    layer: period,
    label: '这一宫的星',
    value: describeStars(targetPalace),
    source: `palaces[${targetScope.index}]`,
  },
  {
    id: `${period}-moving-stars`,
    kind: 'moving-stars',
    layer: period,
    label: `${periodLabel}流耀`,
    value: movingStars.length ? movingStars.join('、') : '当前落宫未单独标注流耀',
    source: `fortune.${period}.stars[${targetScope.index}]`,
  },
];

/** 分享出去的几行字：这一层走到哪一宫、书上怎么说；不带姓名和生辰。 */
const buildPrivacySafeShareText = ({ periodMeta, stemBranch, blocks }) => {
  const [main] = blocks;
  const lines = [`${periodMeta.icon} ${periodMeta.label} · ${stemBranch}`];
  if (main?.fact) {
    // 流日、流时：书上不单断，只说走到哪一宫、宫里有什么星。
    lines.push(main.headline.replace(/你的/g, ''), main.basis, ...main.notes.slice(0, 1));
  } else if (main) {
    lines.push(`${main.headline.replace(/你的/g, '')}${main.toneLabel}。`);
    // 逢吉、逢凶各带一句书上的原话；两样都不沾的，只说宫里有什么星，不拿没应上的话充数。
    const said = main.quotes.filter((quote) => quote.quote && ['good', 'bad'].includes(quote.tone));
    const picked = [said.find((quote) => quote.tone === 'good'), said.find((quote) => quote.tone === 'bad')].filter(Boolean);
    if (picked.length) picked.forEach((quote) => lines.push(`书上说：「${quote.quote}」（${quote.source.title}）`));
    else lines.push(main.basis);
  }
  lines.push('古书的原话，仅供传统文化参考，不替代医疗、法律或财务专业意见。');
  return lines.join('\n');
};

export const buildHomeFortune = (record, period, now = new Date()) => {
  const periodMeta = PERIOD_META.get(period);
  if (!periodMeta) {
    throw new Error(`不支持的首页运势类型：${period || '未填写'}`);
  }
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new Error('首页运势日期无效');
  }

  const horoscope = createHoroscopeFromRecord(record);
  const context = buildCurrentFortuneContext({
    horoscope,
    basicInfo: { gender: record.gender },
    type: period,
    now,
  });
  const targetScope = context.fortune?.[period];

  if (!targetScope || typeof targetScope !== 'object') {
    throw new Error(`当前${periodMeta.label}缺少运限数据`);
  }

  const targetPalace = getPalaceAt(horoscope, targetScope.index, periodMeta.label);
  const decadalScope = context.fortune?.decadal;
  if (!decadalScope || typeof decadalScope !== 'object') {
    throw new Error('当前大限缺少运限数据');
  }
  const decadalPalace = getPalaceAt(horoscope, decadalScope.index, '大限');
  const targetStars = Array.isArray(targetScope.stars?.[targetScope.index])
    ? targetScope.stars[targetScope.index]
    : [];
  const movingStars = [...new Set(
    targetStars
      .map((star) => star?.name)
      .filter((name) => typeof name === 'string' && name.trim()),
  )];
  const nominalAge = Number(context.fortune?.age?.nominalAge);
  const mutagens = MUTAGEN_LABELS.map((label, index) => ({
    label,
    star: targetScope.mutagen?.[index] || '未标注',
  }));
  const hourName = FORTUNE_HOUR_OPTIONS.find((item) => item.index === context.timeIndex)?.name ?? '';
  const brief = buildZiweiBrief({ horoscope, fortune: context.fortune, gender: record.gender, lunarText: context.lunarDate, hourName });
  const blocks = brief[period] ?? [];
  const evidence = buildEvidence({
    period,
    periodLabel: periodMeta.label,
    targetScope,
    targetPalace,
    decadalScope,
    decadalPalace,
    mutagens,
    movingStars,
  });
  const privacySafeShareText = buildPrivacySafeShareText({ periodMeta, stemBranch: getStemBranch(targetScope), blocks });

  return {
    period,
    periodLabel: periodMeta.label,
    periodIcon: periodMeta.icon,
    profileName: typeof record.name === 'string' && record.name.trim()
      ? record.name.trim()
      : '未命名档案',
    dateLabel: formatFortuneTime(period, context),
    stemBranch: getStemBranch(targetScope),
    palaceName: targetPalace.name || '未知宫位',
    palaceBranch: targetPalace.earthlyBranch || '未知地支',
    decadalPalaceName: decadalPalace.name || '未知宫位',
    nominalAge: Number.isFinite(nominalAge) ? nominalAge : '未知',
    mutagens,
    movingStars,
    // 书上怎么说：这一层的几块（今年是太岁、斗君两块，其余一块），第一块的吉凶就是这一层的吉凶。
    tone: blocks[0]?.tone ?? 'none',
    toneLabel: blocks[0]?.toneLabel ?? '',
    blocks: blocks.map(({ palace, ...block }) => ({ ...block, palaceName: palace?.name ?? '', palaceBranch: palace?.earthlyBranch ?? '' })),
    // 「加凑大小岁月日时五者参详」：大限、小限、流年、流月、流日、流时各落哪一宫、逢吉逢凶。
    layers: brief.layers,
    layersSource: brief.wuzhe,
    rules: BRIEF_RULES,
    caveat: HOME_FORTUNE_CAVEAT,
    evidence,
    privacySafeShareText,
    dayBoundaryNote: context.dayBoundaryNote || '',
    record,
  };
};
