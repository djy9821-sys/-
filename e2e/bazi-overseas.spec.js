import { expect, test } from '@playwright/test';
import { pickCity, skipWelcomeCover } from './helpers.js';

// 海外出生的两处换算：历史时区、交节按绝对时刻。例子都是造出来的时刻。

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
});

const openForm = async (page) => {
  await page.goto('/#/bazi');
  await page.locator('.bazi-landing__start').click();
  const form = page.getByRole('region', { name: '八字出生信息输入' });
  await expect(form).toBeVisible();
  return form;
};

test('吉隆坡 1975 年出生：按当年的 UTC+7:30 换算，改了时区还能改回', async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel('出生年份').selectOption('1975');
  await form.getByLabel('出生月份').selectOption('6');
  await form.getByLabel('出生日期').selectOption('15');
  await form.getByLabel('出生时间（钟表时间）').fill('08:00');
  // 马来西亚的客户常打简称：KL 就是吉隆坡。
  const city = await pickCity(form, '出生地', 'KL', '吉隆坡');
  await expect(city).toHaveValue('吉隆坡（马来西亚）');

  const notice = form.getByTestId('bazi-historical-timezone');
  await expect(notice).toContainText('吉隆坡在 1975 年用 UTC+7:30，现在是 UTC+8。已按当年的时区换算。');
  await expect(form.getByLabel('出生地时区')).toHaveValue('7.5');
  await expect(form).toContainText('时柱 甲辰');

  // 手动选回 UTC+8：时柱变成卯时，提示里给出「改用当年的时区」。
  await form.getByLabel('出生地时区').selectOption('8');
  await expect(form).toContainText('时柱 癸卯');
  await expect(notice).toContainText('现在选的是 UTC+8。');
  await notice.getByRole('button', { name: '改用当年的时区' }).click();
  await expect(form.getByLabel('出生地时区')).toHaveValue('7.5');
  await expect(form).toContainText('时柱 甲辰');

  // 1982 年以后出生：当地已经是 UTC+8，不再提示。
  await form.getByLabel('出生年份').selectOption('1990');
  await expect(notice).toHaveCount(0);
  await expect(form.getByLabel('出生地时区')).toHaveValue('8');
});

test('出生地搜索框：没打字先列常用城市和按国家／省份找；汉字、拼音、首字母、英文都能搜，选了自动填经度和时区', async ({ page }) => {
  const form = await openForm(page);
  const box = form.getByRole('combobox', { name: '出生地', exact: true });
  const list = form.getByRole('listbox', { name: '出生地', exact: true });
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await box.click();
  await expect(box).toHaveAttribute('aria-expanded', 'true');

  // 还没打字：常用城市里马来西亚、印尼的在最前面，下面可以按国家、省份找。
  await expect(list.getByRole('option').first()).toHaveText('吉隆坡');
  await expect(list.getByRole('option', { name: '泗水' })).toBeVisible();
  await form.getByRole('button', { name: '印尼', exact: true }).click();
  await expect(box).toHaveValue('印度尼西亚');
  await expect(list.getByRole('option').first()).toContainText('雅加达');

  // 拼音、首字母、英文名、繁体、「省名＋城市」都能搜到。
  for (const [text, first] of [['xinyang', '信阳'], ['Johor Bahru', '新山'], ['檳城', '槟城'], ['河南省信阳市', '信阳']]) {
    await box.fill(text);
    await expect(list.getByRole('option').first(), text).toContainText(first);
  }
  await box.fill('xy');
  await expect(list.getByRole('option', { name: '信阳' })).toBeVisible();
  await expect(list.getByRole('option', { name: '咸阳' })).toBeVisible();
  await box.fill('zzzz');
  await expect(form.locator('.cp-note')).toContainText('没找到「zzzz」');

  // 键盘：打完直接回车选第一项；上下键可以换。
  await box.fill('surabaya');
  await box.press('Enter');
  await expect(box).toHaveValue('泗水（印度尼西亚）');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(form.getByLabel('出生地经度')).toHaveValue('112.75');
  await expect(form.getByLabel('出生地时区')).toHaveValue('7');
  await box.fill('xy');
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(box).not.toHaveValue('泗水（印度尼西亚）');

  // 打了没选就离开（列表开着会盖住下面的格子，这里直接让框失去焦点）：恢复原来的城市；打的正好是全名就直接选上。
  await box.fill('chang');
  await box.blur();
  await expect(box).not.toHaveValue('chang');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await box.fill('changsha');
  await box.blur();
  await expect(box).toHaveValue('长沙（湖南）');
  await expect(form.getByLabel('出生地经度')).toHaveValue('112.94');

  // 清除：城市、经度一起清掉，时区回到北京时间。
  await form.getByRole('button', { name: '清除已选的城市' }).click();
  await expect(box).toHaveValue('');
  await expect(form.getByLabel('出生地经度')).toHaveValue('');
  await expect(form.getByLabel('出生地时区')).toHaveValue('8');
});

test('窄屏（320 宽）：城市框和下拉列表都不伸出出生地这一块，页面不横向滚动', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const form = await openForm(page);
  const box = await pickCity(form, '出生地', '北干', '北干巴鲁');
  await expect(box).toHaveValue('北干巴鲁（印度尼西亚）');

  // 下拉列表和输入框一样宽，不出框；选项的字不被截掉。
  await box.click();
  await box.fill('印度尼西亚');
  const list = form.getByRole('listbox', { name: '出生地', exact: true });
  const [boxRect, listRect] = [await box.boundingBox(), await list.boundingBox()];
  expect(listRect.x).toBeGreaterThanOrEqual(boxRect.x - 1);
  expect(listRect.x + listRect.width).toBeLessThanOrEqual(boxRect.x + boxRect.width + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await box.press('Escape');
  await expect(box).toHaveValue('北干巴鲁（印度尼西亚）');

  // 时区框以前比所在的格子宽，窄屏上会伸到面板外面：每个下拉框都不许超出父元素。
  const overflowing = await form.evaluate((node) => [...node.querySelectorAll('select, input.cp-input')]
    .filter((field) => field.getBoundingClientRect().right > field.parentElement.getBoundingClientRect().right + 0.5)
    .map((field) => field.getAttribute('aria-label') || field.id));
  expect(overflowing).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('雅加达立春后十八分钟出生：年柱月柱按出生的绝对时刻排，并写明缘由', async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel('出生年份').selectOption('2024');
  await form.getByLabel('出生月份').selectOption('2');
  await form.getByLabel('出生日期').selectOption('4');
  await form.getByLabel('出生时间（钟表时间）').fill('15:45');
  await pickCity(form, '出生地', 'jakarta', '雅加达');

  await expect(form.getByLabel('出生地时区')).toHaveValue('7');
  const notice = form.getByTestId('bazi-jie-adjustment');
  await expect(notice).toContainText('北京时间 2024-02-04 16:45');
  await expect(notice).toContainText('年柱 甲辰、月柱 丙寅');
  await expect(notice).toContainText('癸卯 年 乙丑 月');

  await form.getByRole('button', { name: '男命' }).click();
  await form.getByRole('button', { name: '起命盘' }).click();
  const result = page.getByRole('region', { name: '八字排盘结果' });
  await expect(result).toBeVisible();
  await expect(result).toContainText('甲辰');
  await expect(result).toContainText('丙寅');
});
