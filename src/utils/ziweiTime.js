/**
 * 紫微录入的「精确到分钟」模式：复用八字的真太阳时换算，得到时辰与换算后的公历日期。
 * 单独成文件并按需加载，首页不会因此下载农历库。
 */
import { getClockSolarDate, resolveExactBirth } from './baziChart.js';
import { findBirthPlace, isBeforeZoneRecord } from './birthPlaces.js';
import { birthTimezoneOf, historicalZoneNote, isAutoTimezone, isDstInTimezone, isStrayChinaDst, suggestsChinaDst } from './birthZone.js';
import { parseClockTime } from './baziRecord.js';

const DATE_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

/** 生日（农历的先换成公历）加上钟表时间 → 出生地的钟表时刻。查当年的时区、夏令时都按它。日期无效时返回 null。 */
const birthMomentOf = ({ calendarType, birthDate, isLeapMonth }, clock) => {
  const match = DATE_PATTERN.exec(birthDate ?? '');
  if (!match || !clock) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const lunar = calendarType === 'lunar';
  const date = getClockSolarDate(lunar ? 'lunar' : 'solar', year, lunar && isLeapMonth ? -month : month, day);
  return date ? { ...date, hour: clock.hour, minute: clock.minute } : null;
};

const placeNameOf = (province, city, longitude) => {
  const cityLongitude = findBirthPlace(province, city)?.longitude ?? null;
  if (!city) return Number.isFinite(longitude) ? '自定义经度' : '';
  return cityLongitude !== null && Number.isFinite(longitude) && Math.abs(cityLongitude - longitude) < 0.005 ? city : `${city}附近`;
};

/**
 * @param {object} form
 * @param {'solar'|'lunar'} form.calendarType
 * @param {string} form.birthDate 'YYYY-MM-DD'（农历时为农历年月日）
 * @param {boolean} [form.isLeapMonth]
 * @param {string} form.clockTime 'HH:MM' 钟表时间
 * @param {string} [form.placeProvince]
 * @param {string} [form.placeCity]
 * @param {number|string|null} [form.longitude]
 * @param {number} [form.timezone]
 * @param {boolean} [form.timezoneAuto] 时区跟着城市走（按出生那年当地实际用的时区换算）；false 表示自己选定的
 * @param {boolean|null} [form.applyDst] null 表示按年份自动判断
 * @returns {{ hourIndex, hourName, solarDate, placeName, timezone, timezoneAuto, zoneNote, zoneRecordMissing,
 *   dstInTimezone, dstSuggested, applyDst, timeInfo }} timezone 是实际用来换算的时区；zoneNote 见 historicalZoneNote
 */
export const resolveZiweiExact = (form) => {
  const match = DATE_PATTERN.exec(form.birthDate ?? '');
  const clock = parseClockTime(form.clockTime);
  if (!match || !clock) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const rawLongitude = form.longitude === '' || form.longitude === null || form.longitude === undefined ? null : Number(form.longitude);
  const longitude = Number.isFinite(rawLongitude) && rawLongitude >= -180 && rawLongitude <= 180 ? rawLongitude : null;
  const moment = birthMomentOf(form, clock);
  const place = findBirthPlace(form.placeProvince, form.placeCity);
  const timezone = birthTimezoneOf(form, place, moment);
  const dstSuggested = suggestsChinaDst({ province: form.placeProvince, timezone, clock: moment });
  const dstInTimezone = isDstInTimezone(form, place, moment);
  const applyDst = dstInTimezone ? false : Boolean(form.applyDst ?? dstSuggested);
  const resolved = resolveExactBirth({
    calendarType: form.calendarType === 'lunar' ? 'lunar' : 'solar',
    year,
    month: form.calendarType === 'lunar' && form.isLeapMonth ? -month : month,
    day,
    clockHour: clock.hour,
    clockMinute: clock.minute,
    longitude,
    timezone,
    placeName: placeNameOf(form.placeProvince, form.placeCity, longitude),
    applyTrueSolar: longitude !== null,
    applyDst,
  });
  return {
    hourIndex: resolved.hourIndex,
    hourName: resolved.hourName,
    solarDate: resolved.timeInfo.correctedDate,
    placeName: resolved.timeInfo.placeName,
    timezone,
    timezoneAuto: isAutoTimezone(form, place, moment),
    zoneNote: historicalZoneNote({ city: form.placeCity, place, clock: moment, timezone }),
    zoneRecordMissing: isBeforeZoneRecord(place, moment),
    dstInTimezone,
    dstSuggested,
    applyDst,
    timeInfo: resolved.timeInfo,
  };
};

/** 紫微档案记录里的精确时间设置 → 换算所需的表单；记录不是精确模式时返回 null。 */
export const ziweiRecordToExactForm = (record) => {
  const data = record?.data;
  const clock = parseClockTime(data?.clockTime);
  if (!data || data.timeMode !== 'exact' || !clock) return null;
  const stray = isStrayChinaDst(data, birthMomentOf(record, clock));
  return {
    calendarType: record.calendarType === 'lunar' ? 'lunar' : 'solar',
    birthDate: record.birthDate,
    isLeapMonth: Boolean(record.isLeapMonth),
    clockTime: data.clockTime,
    placeProvince: data.placeProvince ?? '',
    placeCity: data.placeCity ?? '',
    longitude: data.longitude ?? null,
    timezone: data.timezone ?? 8,
    ...(typeof data.timezoneAuto === 'boolean' ? { timezoneAuto: data.timezoneAuto } : {}),
    applyDst: typeof data.applyDst === 'boolean' && !stray ? data.applyDst : null,
  };
};
