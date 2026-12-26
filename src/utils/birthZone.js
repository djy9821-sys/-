/**
 * 出生那一刻当地用的是哪个时区，该不该按大陆夏令时减一小时。
 * 八字、紫微、首页都从这里取，免得同一个人在两处排出两个时辰。
 */
import { findBirthPlace, formatUtcOffset, historicalTimezoneOf, NON_MAINLAND_PROVINCES } from './birthPlaces.js';
import { isChinaDst } from './trueSolarTime.js';

/** 1946 年以后实行过夏令时的地方。别处当年的时区比现在大，是改过标准时区（雅加达、西贡），不是夏令时。 */
const DST_ZONES = new Set(['Asia/Hong_Kong', 'Asia/Macau', 'Asia/Taipei', 'Asia/Seoul', 'Asia/Tokyo']);

/** 出生那一刻当地正拨快一小时：当年的时区里已经含了这一小时（香港 1976 年夏天是 UTC+9）。 */
export const zoneIncludesDst = (place, clock) => (
  DST_ZONES.has(place?.zone) && (historicalTimezoneOf(place, clock) ?? place.timezone) > place.timezone
);

/**
 * 时区是不是「跟着城市自动填」的（自动填的才换成出生那年当地实际用的时区）。
 * 新的记录写明了 timezoneAuto，照它。早先的记录、链接没写：时区正好是这座城市现在的时区，或已经是当年的时区，
 * 都当作自动填的——早先紫微一律填城市现在的时区，1982 年以前生在吉隆坡、新加坡的人因此差半小时。
 * @param {{ timezone?: number|string, timezoneAuto?: boolean }} form
 * @param {object|null} place findBirthPlace 的结果
 * @param {{year:number, month:number, day:number, hour?:number, minute?:number}|null} clock 出生地钟表时间（公历）
 */
export const isAutoTimezone = ({ timezone, timezoneAuto } = {}, place, clock) => {
  if (!place?.zone) return false; // 没有历史时区资料的城市：记的是几就用几
  if (typeof timezoneAuto === 'boolean') return timezoneAuto;
  const value = Number(timezone);
  return value === place.timezone || value === historicalTimezoneOf(place, clock);
};

/** 出生那一刻实际该用的时区（相对 UTC 的小时数）：自动填的按出生那年，自己选过的照选的。 */
export const birthTimezoneOf = (form, place, clock) => {
  const historical = isAutoTimezone(form, place, clock) ? historicalTimezoneOf(place, clock) : null;
  const saved = Number(form?.timezone ?? 8);
  return historical ?? (Number.isFinite(saved) ? saved : 8);
};

/** 夏令时已经算在自动换的时区里：不能再减一小时，勾了也不减。 */
export const isDstInTimezone = (form, place, clock) => isAutoTimezone(form, place, clock) && zoneIncludesDst(place, clock);

/**
 * 当年的钟点和现在不同时的说明（八字、紫微录入页共用），没有不同返回 null。
 * matched 为 false 表示现在选的不是当年的时区，界面上给一个「改用当年的时区」。
 */
export const historicalZoneNote = ({ city, place, clock, timezone }) => {
  const historical = historicalTimezoneOf(place, clock);
  if (historical === null || historical === place.timezone) return null;
  const dst = zoneIncludesDst(place, clock);
  const fact = dst
    ? `${city}那时正实行夏令时，钟表拨快一小时（${formatUtcOffset(historical)}）。`
    : `${city}在 ${clock.year} 年用 ${formatUtcOffset(historical)}，现在是 ${formatUtcOffset(place.timezone)}。`;
  const matched = timezone === historical;
  if (!matched) return { matched, text: `${fact}现在选的是 ${formatUtcOffset(timezone)}。` };
  return { matched, text: `${fact}${dst ? '已按当时的钟点换算，不用再减一小时。' : '已按当年的时区换算。'}` };
};

/** 要不要建议按大陆 1986–1991 年夏令时减一小时：只对按北京时间记时的内地出生。海外、港澳台那几年没有跟着拨钟。 */
export const suggestsChinaDst = ({ province, timezone, clock }) => (
  Boolean(clock) && timezone === 8 && !NON_MAINLAND_PROVINCES.has(province) && isChinaDst(clock)
);

/**
 * 早先的紫微记录：海外、港澳台出生的也套了大陆夏令时，存成 applyDst: true。那一项当时只在大陆夏令时期间才出现，
 * 所以早先的记录（没写 timezoneAuto 的）落在这段日期里的都是自动勾上的，撤掉；别的日期、新的记录是自己勾的，照旧。
 * @param {{ placeProvince?: string, applyDst?: boolean, timezoneAuto?: boolean }} data 紫微档案记录的 data
 */
export const isStrayChinaDst = (data, clock) => (
  data?.applyDst === true && typeof data.timezoneAuto !== 'boolean'
  && NON_MAINLAND_PROVINCES.has(data.placeProvince) && Boolean(clock) && isChinaDst(clock)
);

/**
 * 换算口径改过之前存的精确时间档案（没写 timezoneAuto），又生在改过时区、或可能误套了大陆夏令时的地方：
 * 存的时辰不一定对，要重算一次（见 recordTime.js）。重算过的会写上 timezoneAuto，不再算在内。
 */
export const needsTimeRefresh = (record) => {
  const data = record?.data;
  if (!['bazi', 'ziwei'].includes(record?.type) || data?.timeMode !== 'exact' || typeof data.timezoneAuto === 'boolean') return false;
  return Boolean(findBirthPlace(data.placeProvince, data.placeCity)?.zone)
    || (record.type === 'ziwei' && data.applyDst === true && NON_MAINLAND_PROVINCES.has(data.placeProvince));
};
