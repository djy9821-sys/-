/**
 * 八字表单 → buildBaziChart 的输入。单独成文件，避免首页为了读「上次命盘」而加载出生地经度表。
 */
import { getClockSolarDate } from './baziChart.js';
import { findBirthPlace } from './birthPlaces.js';
import { birthTimezoneOf, isDstInTimezone } from './birthZone.js';
import { parseClockTime } from './baziRecord.js';

/** 八字表单 → buildBaziChart 的输入（与排盘页的换算一致）。 */
export const baziFormToChartInput = (form) => {
  const base = {
    calendarType: form.calendarType,
    year: form.year,
    month: form.month,
    day: form.day,
    gender: form.gender,
    daySect: form.daySect,
    yearBoundary: form.yearBoundary === 'chunjie' ? 'chunjie' : 'lichun',
  };
  if (form.timeMode === 'unknown') return { ...base, timeMode: 'unknown' };
  const clock = form.timeMode === 'exact' ? parseClockTime(form.clockTime) : null;
  if (!clock) return { ...base, hourIndex: form.hourIndex };

  const rawLongitude = typeof form.longitude === 'string' ? form.longitude.trim() : form.longitude;
  const longitude = rawLongitude === '' || rawLongitude == null ? null : Number(rawLongitude);
  const longitudeValid = longitude !== null && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
  const place = findBirthPlace(form.placeProvince, form.placeCity);
  const cityLongitude = place?.longitude ?? null;
  const date = getClockSolarDate(form.calendarType, form.year, form.month, form.day);
  const moment = date ? { ...date, ...clock } : null;
  let placeName = longitudeValid ? '自定义经度' : '';
  if (form.placeCity) {
    placeName = cityLongitude !== null && longitudeValid && Math.abs(cityLongitude - longitude) < 0.005
      ? form.placeCity
      : `${form.placeCity}附近`;
  }
  return {
    ...base,
    timeMode: 'exact',
    clockHour: clock.hour,
    clockMinute: clock.minute,
    longitude: longitudeValid ? longitude : null,
    // 跟着城市自动填的时区，换成出生那年当地实际用的（早先存的记录里可能还是现在的时区）。
    timezone: birthTimezoneOf(form, place, moment),
    placeName,
    applyTrueSolar: form.applyTrueSolar !== false,
    applyDst: Boolean(form.applyDst) && !isDstInTimezone(form, place, moment),
  };
};
