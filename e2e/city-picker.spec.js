import { expect, test } from '@playwright/test';
import { pickCity, skipWelcomeCover } from './helpers.js';

// 选城市的搜索框：「所在地」设置和九星气学页的常住城市、目的地。八字、紫微的出生地见 bazi-overseas、ziwei。

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
});

test('所在地：城市框打当地拼法就能选，经度、时区跟着填，保存后按那里的真太阳时', async ({ page }) => {
  await page.goto('/#/liuyao');
  const setup = page.getByRole('region', { name: '六爻起卦设置' });
  await expect(setup).toBeVisible();
  await setup.getByRole('button', { name: '手动设置' }).click();

  const box = await pickCity(setup, '所在城市', 'kuching', '古晋');
  await expect(box).toHaveValue('古晋（马来西亚）');
  await expect(setup.getByPlaceholder('例如 106.70')).toHaveValue('110.34');
  await setup.getByRole('button', { name: '保存' }).click();
  await expect(setup).toContainText('按古晋真太阳时');
});

test('九星气学：常住城市一个搜索框，马来西亚、印尼的城市也有；表里没有的可以自己填经纬度', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/#/jiuxing');
  await page.locator('#jx-birth').fill('1983-02-07');

  // 原来的下拉框藏起来了，值照旧放在里面。
  const home = page.getByRole('combobox', { name: '常住城市', exact: true });
  await expect(home).toHaveValue('北京');
  await expect(page.locator('#jx-home')).toBeHidden();

  // 打 JB 选新山（柔佛巴鲁）：吉方位页「从家往某方向有哪些地方」跟着换。
  await pickCity(page.locator('#jx-home-picker'), '常住城市', 'jb', '新山');
  await expect(home).toHaveValue('新山（马来西亚）');
  await expect(page.locator('#jx-home')).toHaveValue('新山');
  await page.getByRole('tab', { name: '吉方位' }).click();
  await page.locator('#jx-compass .cz').first().click();
  await expect(page.locator('#jx-places-title')).toContainText('从新山往');

  // 目的地也能搜；选「自己填经纬度」就出两个填经纬度的框。
  const dest = await pickCity(page.locator('#jx-dest-picker'), '目的地', '泗水', '泗水');
  await expect(dest).toHaveValue('泗水（印度尼西亚）');
  // 新山到泗水：往东南约一千四百公里。
  await expect(page.locator('#jx-bearing-out')).toContainText('目的地在家的 东南 方');
  await dest.click();
  await dest.fill('一个表里没有的地方');
  await page.locator('#jx-dest-picker').getByRole('option', { name: '自己填经纬度' }).click();
  await expect(page.locator('#jx-dest-lat')).toBeVisible();
  await expect(page.locator('#jx-dest-lon')).toBeVisible();
  expect(errors).toEqual([]);
});
