import { expect, test } from '@playwright/test';
import { pickCity, skipWelcomeCover } from './helpers.js';

// 海外出生：紫微和八字用同一套当年的钟点；早先算错的档案自动改好。例子都是造出来的时刻。

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
});

const openZiweiForm = async (page) => {
  await page.goto('/#/ziwei');
  const form = page.locator('form.birth-form');
  await expect(form).toBeVisible();
  await form.getByRole('button', { name: '精确到分钟' }).click();
  return form;
};

const fillDate = async (form, { year, month, day }) => {
  await form.getByLabel('出生年份').selectOption(String(year));
  await form.getByLabel('出生月份').selectOption(String(month).padStart(2, '0'));
  await form.getByLabel('出生日期选择').selectOption(String(day).padStart(2, '0'));
};

test('紫微：吉隆坡 1975 年出生按当年的 UTC+7:30 换算，和八字同一个时辰；改了时区还能改回', async ({ page }) => {
  const form = await openZiweiForm(page);
  await fillDate(form, { year: 1975, month: 6, day: 15 });
  await form.getByLabel('出生时间（钟表时间）').fill('07:45');
  await pickCity(form.getByRole('group', { name: '出生地' }), '出生地', 'KL', '吉隆坡');

  const notice = form.getByTestId('ziwei-historical-timezone');
  await expect(notice).toContainText('吉隆坡在 1975 年用 UTC+7:30，现在是 UTC+8。已按当年的时区换算。');
  await expect(form.getByLabel('出生地时区')).toHaveValue('7.5');
  await expect(form).toContainText('辰时');

  await form.getByLabel('出生地时区').selectOption('8');
  await expect(notice).toContainText('现在选的是 UTC+8。');
  await notice.getByRole('button', { name: '改用当年的时区' }).click();
  await expect(form.getByLabel('出生地时区')).toHaveValue('7.5');

  // 同一个人用八字排：时柱也是辰时。
  await page.goto('/#/bazi?cal=s&d=1975-06-15&g=m&c=07%3A45&lon=101.69&prov=%E9%A9%AC%E6%9D%A5%E8%A5%BF%E4%BA%9A&city=%E5%90%89%E9%9A%86%E5%9D%A1');
  await expect(page.getByTestId('bazi-plain')).toContainText('钟表 07:45，吉隆坡真太阳时 07:02，当地当年用 UTC+7:30，辰时');
});

test('香港 1970 年夏天出生：夏令时已经算在内，不用自己勾', async ({ page }) => {
  await page.goto('/#/bazi');
  await page.locator('.bazi-landing__start').click();
  const form = page.getByRole('region', { name: '八字出生信息输入' });
  await form.getByLabel('出生年份').selectOption('1970');
  await form.getByLabel('出生月份').selectOption('7');
  await form.getByLabel('出生日期').selectOption('1');
  await form.getByLabel('出生时间（钟表时间）').fill('12:00');
  await pickCity(form, '出生地', '香港', '香港');
  await expect(form.getByTestId('bazi-historical-timezone')).toContainText('香港那时正实行夏令时，钟表拨快一小时（UTC+9）。已按当时的钟点换算，不用再减一小时。');
  await expect(form.getByText('出生时正实行夏令时')).toHaveCount(0);
  await expect(form).toContainText('真太阳时 10:33');
  await expect(form).toContainText('巳时');
  // 冬天没有夏令时：提示收起，照旧可以自己勾。
  await form.getByLabel('出生月份').selectOption('1');
  await expect(form.getByTestId('bazi-historical-timezone')).toHaveCount(0);
  await expect(form.getByText('出生时正实行夏令时')).toBeVisible();
});

test('早先存的海外紫微档案：打开网站就改好时辰，并说明改了哪几张', async ({ page }) => {
  await page.addInitScript(() => {
    if (window.localStorage.getItem('ziwei_archives_v1')) return;
    const base = { type: 'ziwei', gender: 'male', calendarType: 'solar', isLeapMonth: false, group: 'customer', note: '', createdAt: 1, updatedAt: 1 };
    const place = { lateZi: 'next', timeMode: 'exact', placeProvince: '马来西亚', placeCity: '吉隆坡', longitude: 101.69, timezone: 8, applyTrueSolar: true };
    window.localStorage.setItem('ziwei_archives_v1', JSON.stringify([
      { ...base, id: 'a', name: '丙某', birthDate: '1975-06-15', solarDate: '1975-06-15', timeHour: 3, data: { ...place, clockTime: '07:45', applyDst: false } },
      { ...base, id: 'b', name: '丁某', birthDate: '1988-07-15', solarDate: '1988-07-15', timeHour: 3, data: { ...place, clockTime: '09:05', applyDst: true } },
      { ...base, id: 'c', name: '戊某', birthDate: '1998-01-02', solarDate: '1998-01-02', timeHour: 4, data: { lateZi: 'next' } },
    ]));
  });
  await page.goto('/');
  const notice = page.getByRole('status').filter({ hasText: '时辰原来算错了' });
  await expect(notice).toContainText('有 2 张命盘的时辰原来算错了，已经改好：「丙某」紫微 卯时→辰时，「丁某」紫微 卯时→辰时。');
  const hours = await page.evaluate(() => JSON.parse(window.localStorage.getItem('ziwei_archives_v1')).map(({ name, timeHour, data }) => [name, timeHour, data.timezoneAuto ?? null]));
  expect(hours).toEqual([['丙某', 4, true], ['丁某', 4, true], ['戊某', 4, null]]);

  // 提示不会自己消失，没看完就关了网页，下次打开还在；点了关闭才不再出现。
  await page.waitForTimeout(3600);
  await expect(notice).toBeVisible();
  await page.reload();
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: '关闭档案提示' }).click();
  await expect(notice).toHaveCount(0);
  await page.goto('/#/archive');
  await expect(page.getByRole('button', { name: '打开丙某的紫微斗数命盘' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '打开丙某的紫微斗数命盘' })).toBeVisible();
  await expect(notice).toHaveCount(0);
});
