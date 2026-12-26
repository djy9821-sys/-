/**
 * 八字命例与档案记录之间的转换。
 * 档案沿用紫微的字段（calendarType、birthDate、timeHour、isLeapMonth），
 * 因此紫微档案也能直接带入八字排盘；八字特有的设置放在 data 中。
 */
import { findBirthPlace } from './birthPlaces.js';
import { isAutoTimezone, isStrayChinaDst } from './birthZone.js';

export const ARCHIVE_GROUP_OPTIONS = Object.freeze([
  ['self', '自己'], ['father', '父亲'], ['mother', '母亲'], ['son', '儿子'], ['daughter', '女儿'],
  ['girlfriend', '女友'], ['boyfriend', '男友'], ['family', '家人'], ['friend', '朋友'],
  ['customer', '客户'], ['other', '其他'],
].map(([value, label]) => Object.freeze({ value, label })));

const CLOCK_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})/;

export const parseClockTime = (value) => {
  const match = CLOCK_PATTERN.exec(value ?? '');
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
};

/**
 * @param form 八字输入表单（月份为负数表示农历闰月）
 * @param chart buildBaziChart 的结果，用于记录换算后的时辰与公历日期
 */
export const buildBaziRecord = (form, chart, { name, group = 'self', note = '' } = {}) => {
  const exact = form.timeMode === 'exact';
  const unknown = form.timeMode === 'unknown';
  return {
    name: name?.trim() || form.personName?.trim() || '未命名',
    gender: form.gender,
    type: 'bazi',
    calendarType: form.calendarType,
    birthDate: `${form.year}-${Math.abs(form.month)}-${form.day}`,
    solarDate: chart?.solarInfo?.ymd ?? '',
    // 时辰不详的记录不带 timeHour，紫微等需要时辰的功能会跳过它。
    timeHour: unknown ? null : (chart?.input?.hourIndex ?? form.hourIndex),
    isLeapMonth: form.calendarType === 'lunar' && form.month < 0,
    group,
    note: note.trim(),
    data: {
      daySect: form.daySect,
      yearBoundary: form.yearBoundary === 'chunjie' ? 'chunjie' : 'lichun',
      timeMode: exact ? 'exact' : unknown ? 'unknown' : 'shichen',
      clockTime: exact ? form.clockTime : '',
      placeProvince: exact ? form.placeProvince ?? '' : '',
      placeCity: exact ? form.placeCity ?? '' : '',
      longitude: exact && form.longitude !== '' ? Number(form.longitude) : null,
      timezone: exact ? Number(form.timezone ?? 8) : 8,
      // 时区是跟着城市自动换的，还是自己选定的：下次打开、带入紫微时照此处理（见 birthZone.js）。
      ...(exact && typeof form.timezoneAuto === 'boolean' ? { timezoneAuto: form.timezoneAuto } : {}),
      applyTrueSolar: exact ? form.applyTrueSolar !== false : false,
      applyDst: exact ? Boolean(form.applyDst) : false,
    },
  };
};

/** 档案记录 → 八字表单；资料不完整或类型不支持时返回 null。 */
export const recordToBaziForm = (record) => {
  if (!record || !['bazi', 'ziwei'].includes(record.type)) return null;
  if (!['male', 'female'].includes(record.gender)) return null;

  const calendarType = record.calendarType === 'lunar' ? 'lunar' : 'solar';
  const rawDate = record.birthDate || record.solarDate || record.data?.birthDate || record.data?.solarDate;
  const match = DATE_PATTERN.exec(rawDate ?? '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  // 八字与紫微的档案都可能带精确时间设置（紫微录入页也支持精确到分钟）。
  const data = record.data && typeof record.data === 'object' ? record.data : {};
  // 时辰不详的八字记录没有 timeHour。
  const unknown = record.type === 'bazi' && data.timeMode === 'unknown';
  const hourIndex = unknown || record.timeHour == null || record.timeHour === '' ? null : Number(record.timeHour);
  if (!unknown && (!Number.isInteger(hourIndex) || hourIndex < 0 || hourIndex > 12)) return null;

  const clock = parseClockTime(data.clockTime);
  const exact = !unknown && data.timeMode === 'exact' && clock !== null;
  const longitude = Number(data.longitude);
  const isLeapMonth = calendarType === 'lunar' && Boolean(record.isLeapMonth ?? record.isLeap);
  // 出生地的钟表时刻（公历）：农历生日用记录里存的公历日期，只用来认时区是不是自动填的、有没有误套大陆夏令时。
  const solar = calendarType === 'solar' ? match : DATE_PATTERN.exec(record.solarDate ?? '');
  const moment = exact && solar ? { year: Number(solar[1]), month: Number(solar[2]), day: Number(solar[3]), ...clock } : null;
  const place = exact ? findBirthPlace(data.placeProvince, data.placeCity) : null;

  return {
    personName: typeof record.name === 'string' ? record.name : '',
    calendarType,
    year,
    month: isLeapMonth ? -month : month,
    day,
    hourIndex,
    gender: record.gender,
    daySect: data.daySect === 1 ? 1 : 2,
    yearBoundary: data.yearBoundary === 'chunjie' ? 'chunjie' : 'lichun',
    timeMode: unknown ? 'unknown' : exact ? 'exact' : 'shichen',
    clockTime: exact ? data.clockTime : '',
    placeProvince: exact && typeof data.placeProvince === 'string' ? data.placeProvince : '',
    placeCity: exact && typeof data.placeCity === 'string' ? data.placeCity : '',
    longitude: exact && Number.isFinite(longitude) && data.longitude !== null ? String(longitude) : '',
    timezone: exact && Number.isFinite(Number(data.timezone)) ? Number(data.timezone) : 8,
    // 只有查得到历史时区的城市才分「自动」和「自己选定」。
    ...(place?.zone ? { timezoneAuto: isAutoTimezone(data, place, moment) } : {}),
    applyTrueSolar: exact ? data.applyTrueSolar !== false : true,
    applyDst: exact ? Boolean(data.applyDst) && !(record.type === 'ziwei' && isStrayChinaDst(data, moment)) : false,
  };
};

/** 时区在标识里怎么写：跟着城市自动换的写 auto，早先按现在的时区存的那条和按当年时区存的新条才认得出是同一张盘。 */
const timezoneKeyOf = (form) => (form.timezoneAuto && findBirthPlace(form.placeProvince, form.placeCity)?.zone ? 'auto' : form.timezone);

/**
 * 同一张八字盘的标识：出生资料、性别、子时流派、时间与地点设置都相同。传入的是八字表单。
 * 精确到分钟的不看时辰：时辰是从钟表时间和出生地换算出来的，换算口径改过，旧记录里存的可能还是老时辰。
 */
export const baziFormSignature = (form) => (form ? [
  form.calendarType, form.year, form.month, form.day, form.timeMode === 'exact' ? '' : form.hourIndex, form.gender, form.daySect, form.yearBoundary,
  form.timeMode, form.clockTime, form.longitude, timezoneKeyOf(form), form.applyTrueSolar, form.applyDst,
].join('|') : '');

/** 同上，传入的是档案记录；资料不完整时返回空串。 */
export const baziChartSignature = (record) => baziFormSignature(recordToBaziForm(record));

// 上一次排的八字只存在本机浏览器里：八字页可直接打开，首页据此显示「八字 · 今日」。
export const LAST_BAZI_CHART_KEY = 'bazi-last-chart';

export const readLastBaziRecord = () => {
  try {
    const raw = globalThis.localStorage?.getItem(LAST_BAZI_CHART_KEY);
    const record = raw ? JSON.parse(raw) : null;
    return recordToBaziForm(record) ? record : null;
  } catch {
    return null;
  }
};

export const saveLastBaziRecord = (record) => {
  try {
    globalThis.localStorage?.setItem(LAST_BAZI_CHART_KEY, JSON.stringify(record));
    globalThis.dispatchEvent?.(new Event('bazi-last-chart-updated'));
    return true;
  } catch {
    return false;
  }
};

export const clearLastBaziRecord = () => {
  try {
    globalThis.localStorage?.removeItem(LAST_BAZI_CHART_KEY);
    globalThis.dispatchEvent?.(new Event('bazi-last-chart-updated'));
  } catch {
    // 忽略：存储不可用时本来也没有记录。
  }
};
