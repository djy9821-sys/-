/**
 * 早先存的精确时间档案，按现在的换算口径重算一次时辰。
 *
 * 以前有三处算错：紫微一律按城市现在的时区换算（吉隆坡、新加坡 1982 年以前用 UTC+7:30，差半小时）；
 * 海外 1986–1991 年夏天出生的，紫微误减了一小时大陆夏令时；香港、澳门、台湾、首尔从前的夏令时，
 * 紫微、八字都没有自动算进去。档案里存的时辰因此可能是错的，列表、首页都直接用它，
 * 所以要改到档案里，而不是只在打开时重算。
 * 按需加载：档案里有这样的记录才下载。
 */
import { buildBaziChart } from './baziChart.js';
import { findBirthPlace, formatUtcOffset } from './birthPlaces.js';
import { baziFormToChartInput } from './baziInput.js';
import { recordToBaziForm } from './baziRecord.js';
import { zoneIncludesDst } from './birthZone.js';
import { resolveZiweiExact, ziweiRecordToExactForm } from './ziweiTime.js';

const HOUR_NAMES = ['早子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时', '晚子时'];

/** 重算一条：新的时辰、换算后的公历日期、实际用的时区和夏令时。不是精确时间的返回 null。 */
const resolveRecord = (record) => {
  if (record.type === 'ziwei') {
    const form = ziweiRecordToExactForm(record);
    const exact = form && resolveZiweiExact(form);
    return exact ? { timeHour: exact.hourIndex, solarDate: exact.solarDate, timezone: exact.timezone, timezoneAuto: exact.timezoneAuto, applyDst: exact.applyDst, timeInfo: exact.timeInfo } : null;
  }
  const form = recordToBaziForm(record);
  if (form?.timeMode !== 'exact') return null;
  const input = baziFormToChartInput(form);
  const chart = buildBaziChart(input);
  return { timeHour: chart.input.hourIndex, solarDate: chart.solarInfo.ymd, timezone: input.timezone, timezoneAuto: Boolean(form.timezoneAuto), applyDst: input.applyDst, timeInfo: chart.timeInfo };
};

/** 原来为什么算错，写给用户看。 */
const reasonOf = (data, place, { timezone, applyDst, timeInfo }) => {
  const [year, month, day] = timeInfo.clockDate.split('-').map(Number);
  const [hour, minute] = timeInfo.clockTime.split(':').map(Number);
  if (zoneIncludesDst(place, { year, month, day, hour, minute })) return `${data.placeCity}那时正实行夏令时，钟表拨快一小时`;
  if (data.applyDst && !applyDst) return `${data.placeCity}那年没有夏令时，原来误减了一小时`;
  return `${data.placeCity}在 ${year} 年用 ${formatUtcOffset(timezone)}`;
};

/**
 * 一条档案重算后的改动；算不出来返回 null。
 * @returns {{ updates: object, before: number, after: number, reason: string }|null}
 *   before、after 是时辰序号，不同就是原来算错了，reason 说明缘故
 */
export const refreshRecordTime = (record) => {
  try {
    const next = resolveRecord(record);
    if (!next) return null;
    const place = findBirthPlace(record.data.placeProvince, record.data.placeCity);
    // 没有历史时区资料的城市不分自动和自选，记 true：换算时用存下的时区。
    const timezoneAuto = place?.zone ? next.timezoneAuto : true;
    return {
      updates: { timeHour: next.timeHour, solarDate: next.solarDate, data: { ...record.data, timezone: next.timezone, timezoneAuto, applyDst: next.applyDst } },
      before: Number(record.timeHour),
      after: next.timeHour,
      reason: reasonOf(record.data, place, next),
    };
  } catch (error) {
    console.warn('重算档案时辰失败:', error);
    return null;
  }
};

const nameOf = (record) => (record.name && record.name !== '未命名' ? `「${record.name}」` : '没写名字的一张');
const describeFix = ({ record, before, after }) => (
  `${nameOf(record)}${record.type === 'ziwei' ? '紫微' : '八字'} ${HOUR_NAMES[before] ?? '时辰不对'}→${HOUR_NAMES[after]}`
);

/** 改过时辰的几条，说给用户听；一条都没改返回空串。 */
export const describeTimeFixes = (fixes) => {
  const wrong = fixes.filter(({ before, after }) => before !== after);
  if (wrong.length === 0) return '';
  if (wrong.length === 1) return `有一张命盘的时辰原来算错了，已经改好：${describeFix(wrong[0])}（${wrong[0].reason}）。请重新打开看一次。`;
  return `有 ${wrong.length} 张命盘的时辰原来算错了，已经改好：${wrong.slice(0, 4).map(describeFix).join('，')}${wrong.length > 4 ? ' 等' : ''}。请重新打开看一次。`;
};
