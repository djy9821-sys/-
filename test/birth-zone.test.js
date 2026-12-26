import test from 'node:test';
import assert from 'node:assert/strict';

import { findBirthPlace } from '../src/utils/birthPlaces.js';
import { birthTimezoneOf, isAutoTimezone, isStrayChinaDst, needsTimeRefresh, suggestsChinaDst, zoneIncludesDst } from '../src/utils/birthZone.js';
import { buildBaziChart } from '../src/utils/baziChart.js';
import { baziFormToChartInput } from '../src/utils/baziInput.js';
import { baziFormSignature, buildBaziRecord, recordToBaziForm } from '../src/utils/baziRecord.js';
import { decodeBaziLink, decodeZiweiLink, encodeBaziLink, encodeZiweiLink } from '../src/utils/baziLink.js';
import { resolveZiweiExact, ziweiRecordToExactForm } from '../src/utils/ziweiTime.js';
import { describeTimeFixes, refreshRecordTime } from '../src/utils/recordTime.js';

const KL = findBirthPlace('马来西亚', '吉隆坡');
const at = (year, month, day, hour, minute) => ({ year, month, day, hour, minute });

const ziweiHour = (city, birthDate, clockTime, extra = {}) => {
  const [province, name] = city;
  const place = findBirthPlace(province, name);
  return resolveZiweiExact({
    calendarType: 'solar', birthDate, clockTime, placeProvince: province, placeCity: name,
    longitude: place.longitude, timezone: place.timezone, timezoneAuto: true, applyDst: null, ...extra,
  });
};
const baziHour = (city, birthDate, clockTime) => {
  const [province, name] = city;
  const place = findBirthPlace(province, name);
  const [year, month, day] = birthDate.split('-').map(Number);
  return buildBaziChart(baziFormToChartInput({
    calendarType: 'solar', year, month, day, gender: 'male', daySect: 2, timeMode: 'exact', clockTime,
    placeProvince: province, placeCity: name, longitude: String(place.longitude), timezone: place.timezone, timezoneAuto: true,
    applyTrueSolar: true, applyDst: false,
  })).input.hourIndex;
};

test('自动填的时区换成出生那年当地用的；自己选定的照选的', () => {
  const birth = at(1975, 6, 15, 7, 45);
  assert.equal(birthTimezoneOf({ timezone: 8, timezoneAuto: true }, KL, birth), 7.5);
  assert.equal(birthTimezoneOf({ timezone: 8, timezoneAuto: false }, KL, birth), 8);
  // 早先的记录没写自动还是自选：正好是现在的时区、或已经是当年的时区，都当作自动填的。
  assert.equal(isAutoTimezone({ timezone: 8 }, KL, birth), true);
  assert.equal(isAutoTimezone({ timezone: '7.5' }, KL, birth), true);
  assert.equal(isAutoTimezone({ timezone: 7 }, KL, birth), false);
  assert.equal(birthTimezoneOf({ timezone: 7 }, KL, birth), 7);
  // 1982 年以后与现在相同；没有历史资料的城市（内地、曼谷）记的是几就用几。
  assert.equal(birthTimezoneOf({ timezone: 8, timezoneAuto: true }, KL, at(1990, 1, 1, 8, 0)), 8);
  assert.equal(birthTimezoneOf({ timezone: 7, timezoneAuto: true }, findBirthPlace('海外（亚洲）', '曼谷'), birth), 7);
  assert.equal(birthTimezoneOf({}, null, null), 8);
});

test('紫微和八字对同一个海外生辰给出同一个时辰', () => {
  const cases = [
    [['马来西亚', '吉隆坡'], '1975-06-15', '07:45', 4],
    [['马来西亚', '槟城'], '1960-01-10', '13:20', 6],
    [['海外（亚洲）', '新加坡'], '1970-11-02', '05:20', 3],
    [['印度尼西亚', '雅加达'], '1958-03-08', '09:10', 4],
    [['马来西亚', '吉隆坡'], '1990-06-15', '07:45', 3],
  ];
  for (const [city, date, clock, expected] of cases) {
    const ziwei = ziweiHour(city, date, clock);
    assert.equal(ziwei.hourIndex, expected, `${city[1]} ${date} ${clock}`);
    assert.equal(baziHour(city, date, clock), expected, `八字 ${city[1]} ${date} ${clock}`);
  }
  const old = ziweiHour(['马来西亚', '吉隆坡'], '1975-06-15', '07:45');
  assert.equal(old.timezone, 7.5);
  assert.equal(old.timezoneAuto, true);
  assert.deepEqual(old.zoneNote, { matched: true, text: '吉隆坡在 1975 年用 UTC+7:30，现在是 UTC+8。已按当年的时区换算。' });
  // 自己把时区改成 UTC+8：照选的算，同时把当年的时区告诉界面。
  const manual = ziweiHour(['马来西亚', '吉隆坡'], '1975-06-15', '07:45', { timezone: 8, timezoneAuto: false });
  assert.equal(manual.hourIndex, 3);
  assert.equal(manual.timezoneAuto, false);
  assert.deepEqual(manual.zoneNote, { matched: false, text: '吉隆坡在 1975 年用 UTC+7:30，现在是 UTC+8。现在选的是 UTC+8。' });
  assert.equal(ziweiHour(['马来西亚', '吉隆坡'], '1990-06-15', '07:45').zoneNote, null);
});

test('大陆 1986–1991 年夏令时不套到海外、港澳台出生的人身上', () => {
  const summer = at(1988, 7, 15, 9, 5);
  assert.equal(suggestsChinaDst({ province: '河南', timezone: 8, clock: summer }), true);
  assert.equal(suggestsChinaDst({ province: '', timezone: 8, clock: summer }), true, '没选出生地按北京时间');
  assert.equal(suggestsChinaDst({ province: '河南', timezone: 8, clock: null }), false);
  for (const province of ['马来西亚', '印度尼西亚', '海外（亚洲）', '香港', '澳门', '台湾']) {
    assert.equal(suggestsChinaDst({ province, timezone: 8, clock: summer }), false, province);
  }
  const kl = ziweiHour(['马来西亚', '吉隆坡'], '1988-07-15', '09:05');
  assert.equal(kl.applyDst, false);
  assert.equal(kl.hourName, '辰时');
  const hk = ziweiHour(['香港', '香港'], '1988-07-15', '09:05');
  assert.equal(hk.applyDst, false);
  assert.equal(ziweiHour(['河南', '信阳'], '1988-07-15', '09:05').applyDst, true);
});

test('早先误套的大陆夏令时撤掉；自己勾的、别的日期的照旧', () => {
  const summer = at(1988, 7, 15, 9, 5);
  const stray = { placeProvince: '马来西亚', applyDst: true };
  assert.equal(isStrayChinaDst(stray, summer), true);
  assert.equal(isStrayChinaDst({ ...stray, timezoneAuto: true }, summer), false, '新口径的记录是自己勾的');
  assert.equal(isStrayChinaDst({ ...stray, placeProvince: '河南' }, summer), false);
  assert.equal(isStrayChinaDst({ placeProvince: '香港', applyDst: true }, at(1976, 7, 15, 9, 5)), false, '香港 1979 年以前真有夏令时');
  assert.equal(isStrayChinaDst({ ...stray, applyDst: false }, summer), false);
});

const OLD_KL = Object.freeze({
  id: 'kl', type: 'ziwei', name: '张三', gender: 'male', calendarType: 'solar', birthDate: '1975-06-15', solarDate: '1975-06-15', timeHour: 3,
  data: { lateZi: 'next', timeMode: 'exact', clockTime: '07:45', placeProvince: '马来西亚', placeCity: '吉隆坡', longitude: 101.69, timezone: 8, applyTrueSolar: true, applyDst: false },
});
const OLD_DST = Object.freeze({
  ...OLD_KL, id: 'dst', name: '李四', birthDate: '1988-07-15', solarDate: '1988-07-15', timeHour: 3,
  data: { ...OLD_KL.data, clockTime: '09:05', applyDst: true },
});

const OLD_HK = Object.freeze({
  id: 'hk', type: 'bazi', name: '王五', gender: 'female', calendarType: 'solar', birthDate: '1970-7-1', solarDate: '1970-07-01', timeHour: 6,
  data: { daySect: 2, yearBoundary: 'lichun', timeMode: 'exact', clockTime: '12:00', placeProvince: '香港', placeCity: '香港', longitude: 114.17, timezone: 8, applyTrueSolar: true, applyDst: false },
});

test('香港、台湾、首尔从前的夏令时，西贡 1960–1975 年的时区，都按当年的钟点', () => {
  const offset = (province, city, year, month, day) => {
    const place = findBirthPlace(province, city);
    return birthTimezoneOf({ timezone: place.timezone, timezoneAuto: true }, place, at(year, month, day, 12, 0));
  };
  // 香港天文台「歷年夏令時間」：1970 年 4 月 19 日—10 月 18 日；1973 年 12 月 30 日—1974 年 10 月 20 日；1977、1978 年没有。
  assert.deepEqual([[1970, 4, 18], [1970, 4, 20], [1970, 10, 17], [1970, 10, 19]].map((date) => offset('香港', '香港', ...date)), [8, 9, 9, 8]);
  assert.deepEqual([[1973, 12, 29], [1974, 1, 15], [1974, 10, 21], [1977, 7, 1], [1978, 7, 1], [1979, 7, 1]].map((date) => offset('香港', '香港', ...date)), [8, 9, 8, 8, 8, 9]);
  // 台湾日光节约时间：1952 年 3 月 1 日—10 月 31 日；1961 年 6 月 1 日—9 月 30 日；1962–1973 年停办；1979 年 7 月 1 日—9 月 30 日。
  assert.deepEqual([[1952, 2, 28], [1952, 3, 2], [1952, 10, 30], [1961, 5, 31], [1961, 6, 2], [1965, 7, 1], [1979, 6, 30], [1979, 7, 2], [1979, 10, 2]].map((date) => offset('台湾', '台北', ...date)), [8, 9, 9, 8, 9, 8, 8, 9, 8]);
  // 首尔 1988 年 5 月 8 日—10 月 9 日（奥运那年）；1954–1961 年标准时是 UTC+8:30。
  assert.deepEqual([[1988, 5, 7], [1988, 7, 1], [1988, 10, 10], [1958, 1, 1]].map((date) => offset('海外（亚洲）', '首尔', ...date)), [9, 10, 9, 8.5]);
  // 南越 1960 年起用 UTC+8，1975 年 6 月 13 日起全国 UTC+7。
  assert.deepEqual([[1959, 6, 1], [1968, 6, 1], [1975, 6, 1], [1975, 7, 1]].map((date) => offset('海外（亚洲）', '胡志明市', ...date)), [7, 8, 8, 7]);

  assert.equal(zoneIncludesDst(findBirthPlace('香港', '香港'), at(1970, 7, 1, 12, 0)), true);
  assert.equal(zoneIncludesDst(findBirthPlace('香港', '香港'), at(1970, 1, 1, 12, 0)), false);
  assert.equal(zoneIncludesDst(findBirthPlace('海外（亚洲）', '首尔'), at(1958, 1, 1, 12, 0)), false);
  assert.equal(zoneIncludesDst(findBirthPlace('海外（亚洲）', '胡志明市'), at(1968, 1, 1, 12, 0)), false, '西贡那是改了标准时区');
  assert.equal(zoneIncludesDst(KL, at(1970, 7, 1, 12, 0)), false);
});

test('香港夏令时出生：紫微、八字都换成当时的钟点，自己又勾了夏令时也不多减一次', () => {
  const summer = ['香港', '香港'];
  const ziwei = ziweiHour(summer, '1970-07-01', '12:00');
  assert.equal(ziwei.hourName, '巳时');
  assert.equal(ziwei.timeInfo.correctedTime, '10:33');
  assert.equal(ziwei.dstInTimezone, true);
  assert.equal(ziwei.zoneNote.text, '香港那时正实行夏令时，钟表拨快一小时（UTC+9）。已按当时的钟点换算，不用再减一小时。');
  assert.equal(baziHour(summer, '1970-07-01', '12:00'), 5);
  const ticked = ziweiHour(summer, '1970-07-01', '12:00', { applyDst: true });
  assert.equal(ticked.applyDst, false);
  assert.equal(ticked.timeInfo.correctedTime, '10:33');
  // 早先的八字记录自己勾过夏令时：结果不变，仍只减一次。
  const old = recordToBaziForm({ ...OLD_HK, timeHour: 5, data: { ...OLD_HK.data, applyDst: true } });
  const input = baziFormToChartInput(old);
  assert.deepEqual([input.timezone, input.applyDst], [9, false]);
  assert.equal(buildBaziChart(input).timeInfo.correctedTime, '10:33');
  // 自己把时区定成 UTC+8 的，照旧由那一项决定减不减。
  const manual = baziFormToChartInput({ ...old, timezone: 8, timezoneAuto: false });
  assert.deepEqual([manual.timezone, manual.applyDst], [8, true]);
  assert.equal(ziweiHour(summer, '1970-01-15', '12:00').zoneNote, null, '冬天没有夏令时');
});

test('早先存的紫微档案：打开、带入八字都按当年的时区算', () => {
  assert.equal(resolveZiweiExact(ziweiRecordToExactForm(OLD_KL)).hourName, '辰时');
  const dst = resolveZiweiExact(ziweiRecordToExactForm(OLD_DST));
  assert.equal(dst.hourName, '辰时');
  assert.equal(dst.applyDst, false);

  const form = recordToBaziForm(OLD_KL);
  assert.equal(form.timezoneAuto, true);
  assert.equal(buildBaziChart(baziFormToChartInput(form)).input.hourIndex, 4);
  assert.equal(recordToBaziForm(OLD_DST).applyDst, false);
  // 八字记录里的夏令时是自己勾的，不动。
  assert.equal(recordToBaziForm({ ...OLD_DST, type: 'bazi' }).applyDst, true);
});

test('同一张盘：旧记录存 UTC+8、旧时辰，和新算出来的仍认作同一张', () => {
  const form = recordToBaziForm(OLD_KL);
  const chart = buildBaziChart(baziFormToChartInput(form));
  const saved = buildBaziRecord({ ...form, timezone: 7.5, timezoneAuto: true }, chart);
  assert.equal(saved.timeHour, 4);
  assert.equal(saved.data.timezoneAuto, true);
  assert.equal(baziFormSignature(recordToBaziForm({ ...saved, type: 'bazi' })), baziFormSignature(form));
  const manual = buildBaziRecord({ ...form, timezone: 8, timezoneAuto: false }, chart);
  assert.notEqual(baziFormSignature(recordToBaziForm(manual)), baziFormSignature(form), '自己选定 UTC+8 的是另一张');
});

test('分享链接带上时区是不是自己选的、夏令时是不是自己勾的', () => {
  const form = { ...recordToBaziForm(OLD_KL), timezone: 7.5 };
  const auto = recordToBaziForm(decodeBaziLink(encodeBaziLink(form)));
  assert.equal(auto.timezoneAuto, true);
  assert.equal(auto.timezone, 7.5);
  const manualQuery = encodeBaziLink({ ...form, timezone: 8, timezoneAuto: false });
  assert.match(manualQuery, /tzm=1/);
  const manual = recordToBaziForm(decodeBaziLink(manualQuery));
  assert.equal(manual.timezoneAuto, false);
  assert.equal(buildBaziChart(baziFormToChartInput(manual)).input.hourIndex, 3);
  // 早先发出去的链接没写时区：吉隆坡 1975 年按 UTC+7:30。
  const oldLink = decodeBaziLink('cal=s&d=1975-06-15&g=m&c=07:45&lon=101.69&prov=马来西亚&city=吉隆坡');
  assert.equal(buildBaziChart(baziFormToChartInput(recordToBaziForm(oldLink))).input.hourIndex, 4);

  const ziweiForm = { calendarType: 'solar', birthDate: '1988-07-15', gender: 'male', timeMode: 'exact', clockTime: '09:05', placeProvince: '马来西亚', placeCity: '吉隆坡', longitude: 101.69, timezone: 8, timezoneAuto: true };
  const open = (query) => resolveZiweiExact(ziweiRecordToExactForm(decodeZiweiLink(query)));
  assert.equal(open(encodeZiweiLink({ ...ziweiForm, applyDst: null })).applyDst, false);
  assert.equal(open(encodeZiweiLink({ ...ziweiForm, applyDst: true })).applyDst, true, '自己勾的夏令时照用');
  assert.equal(open(encodeZiweiLink({ ...ziweiForm, timezone: 7, timezoneAuto: false, applyDst: null })).timezone, 7);
  assert.equal(open('cal=s&d=1988-07-15&g=m&c=09:05&lon=101.69&prov=马来西亚&city=吉隆坡&dst=1').applyDst, false, '早先误套的撤掉');
  assert.equal(open('cal=s&d=1975-06-15&g=m&c=07:45&lon=101.69&prov=马来西亚&city=吉隆坡').hourIndex, 4);
});

test('旧档案重算一次：改对时辰，写上 timezoneAuto，之后不再重算', () => {
  assert.equal(needsTimeRefresh(OLD_KL), true);
  assert.equal(needsTimeRefresh(OLD_DST), true);
  const kl = refreshRecordTime(OLD_KL);
  assert.deepEqual([kl.before, kl.after], [3, 4]);
  assert.equal(kl.updates.timeHour, 4);
  assert.equal(kl.updates.data.timezone, 7.5);
  assert.equal(kl.updates.data.timezoneAuto, true);
  assert.equal(kl.updates.data.lateZi, 'next', '其余设置不动');
  assert.equal(needsTimeRefresh({ ...OLD_KL, ...kl.updates }), false);
  const dst = refreshRecordTime(OLD_DST);
  assert.deepEqual([dst.before, dst.after, dst.updates.data.applyDst], [3, 4, false]);

  // 八字早先已按当年的时区算过：只补记号，时辰不变。
  const bazi = { ...OLD_KL, type: 'bazi', timeHour: 4, data: { ...OLD_KL.data, timezone: 7.5, daySect: 2 } };
  const refreshed = refreshRecordTime(bazi);
  assert.deepEqual([refreshed.before, refreshed.after, refreshed.updates.data.timezoneAuto], [4, 4, true]);

  // 用不着重算的：内地出生、只选时辰、已经写过记号、不是命盘。
  assert.equal(needsTimeRefresh({ ...OLD_KL, data: { ...OLD_KL.data, placeProvince: '河南', placeCity: '信阳' } }), false);
  assert.equal(needsTimeRefresh({ ...OLD_KL, data: { lateZi: 'next' } }), false);
  assert.equal(needsTimeRefresh({ type: 'liuyao', data: {} }), false);
  assert.equal(needsTimeRefresh(null), false);
  // 曼谷没有历史时区资料，但误套的夏令时也要改。
  const bangkok = { ...OLD_DST, data: { ...OLD_DST.data, placeProvince: '海外（亚洲）', placeCity: '曼谷', longitude: 100.5, timezone: 8 } };
  assert.equal(needsTimeRefresh(bangkok), true);
  const fixed = refreshRecordTime(bangkok);
  assert.equal(fixed.updates.data.applyDst, false);
  assert.equal(fixed.updates.data.timezoneAuto, true);
  assert.equal(needsTimeRefresh({ ...bangkok, ...fixed.updates }), false);
});

test('改了哪几张说给用户听；没有改动就不说', () => {
  const fixOf = (record) => ({ record, ...refreshRecordTime(record) });
  assert.equal(describeTimeFixes([fixOf(OLD_KL)]), '有一张命盘的时辰原来算错了，已经改好：「张三」紫微 卯时→辰时（吉隆坡在 1975 年用 UTC+7:30）。请重新打开看一次。');
  assert.match(describeTimeFixes([fixOf(OLD_DST)]), /「李四」紫微 卯时→辰时（吉隆坡那年没有夏令时，原来误减了一小时）/);
  assert.match(describeTimeFixes([fixOf(OLD_HK)]), /「王五」八字 午时→巳时（香港那时正实行夏令时，钟表拨快一小时）/);
  assert.equal(describeTimeFixes([OLD_KL, OLD_DST].map(fixOf)), '有 2 张命盘的时辰原来算错了，已经改好：「张三」紫微 卯时→辰时，「李四」紫微 卯时→辰时。请重新打开看一次。');
  assert.equal(describeTimeFixes([{ record: OLD_KL, updates: {}, before: 4, after: 4, reason: '' }]), '');
});
