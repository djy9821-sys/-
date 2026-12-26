/**
 * 流年斗君落在本命哪一宫。单放一个文件：首页简报要用它，又不必把古籍匹配引擎一起带进首页。
 */
const HOUR_BRANCHES = Object.freeze(['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']);

/**
 * 流年斗君所在的本命宫序（卷一安流年斗君诀：太岁宫中起正月，逆数至生月止，又从生月起子时，顺数至生时安斗君）。
 * 生月是闰月的按下一月算（《全书》「凡有闰月具要依此为例」，与安命同一口径，见 ziweiBirth.js）。
 * @param {object} horoscope iztro 排盘结果（rawDates.lunarDate、rawDates.chineseDate.hourly）
 * @param {number} yearlyIndex 流年命宫（太岁宫）的宫序（horoscope().yearly.index）
 * @returns {number|null}
 */
export const ziweiDoujunIndex = (horoscope, yearlyIndex) => {
  const lunar = horoscope?.rawDates?.lunarDate;
  const hourBranch = horoscope?.rawDates?.chineseDate?.hourly?.[1];
  const hour = HOUR_BRANCHES.indexOf(hourBranch);
  if (!Number.isInteger(yearlyIndex) || !Number.isInteger(lunar?.lunarMonth) || hour < 0) return null;
  const leapAddition = lunar.isLeap && lunar.lunarMonth < 12 ? 1 : 0;
  return (((yearlyIndex - (lunar.lunarMonth + leapAddition) + hour + 1) % 12) + 12) % 12;
};
