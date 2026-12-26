import { expect, test } from '@playwright/test';
import { captureClipboard, lastCopiedText, skipWelcomeCover } from './helpers.js';

// 八字白话页「先对一对过去」。生辰是编出来的；今天定在 2026 年 12 月 26 日，挑到的年份才对得上。
const WEAK = '/#/bazi?cal=s&d=1967-10-8&g=m&h=11&n=%E6%B5%8B%E8%AF%95';

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00+08:00'));
});

const openPast = async (page, link = WEAK) => {
  await page.goto(link);
  const past = page.getByTestId('bazi-plain-past');
  await expect(past).toBeVisible();
  return past;
};
const answer = async (past, answers) => {
  const rows = past.getByTestId('bazi-past-item');
  for (const [index, value] of answers.entries()) await rows.nth(index).getByRole('button', { name: value, exact: true }).click();
};

test('先不说盘上怎么看；点过一条才翻开，数出对上几条', async ({ page }) => {
  const past = await openPast(page);
  const rows = past.getByTestId('bazi-past-item');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('1987—1996 年');
  await expect(rows.first()).toContainText('丁未运那十年，虚岁 21–30');
  await expect(past).not.toContainText('对上了');
  await expect(past).not.toContainText('忌神');

  await answer(past, ['紧']);
  await expect(rows.first()).toContainText('对上了：');
  await expect(rows.first()).toContainText('是忌神');
  await expect(past.getByTestId('bazi-past-result')).toHaveText('再说清 2 条，就看得出这张盘准不准。');
  await expect(rows.nth(1)).not.toContainText('对上');
  await answer(past, ['紧', '紧', '紧', '顺', '顺']);
  await expect(past.getByTestId('bazi-past-result')).toHaveText('你说清了 5 条，盘上对上 5 条，条条都对。往后的可以照着看，留一点余地。');
  await expect(past.getByTestId('bazi-past-suggestion')).toHaveCount(0);

  // 改口、说不清都行；重新点就全清掉。
  await rows.nth(4).getByRole('button', { name: '说不清' }).click();
  await expect(past.getByTestId('bazi-past-result')).toContainText('你说清了 4 条，盘上对上 4 条');
  await past.getByRole('button', { name: '重新点' }).click();
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(0);

  await past.getByText('为什么要先对过去').click();
  await expect(past).toContainText('时辰不详的，从 64% 升到 76%');
});

test('对不上：提议换一种看法，换了以后大运流年都照换过的说，随时换得回来', async ({ page }) => {
  const past = await openPast(page);
  const conclusion = page.getByTestId('bazi-plain-conclusion');
  const before = await conclusion.innerText();
  await answer(past, ['顺', '顺', '顺', '紧', '紧']);
  await expect(past.getByTestId('bazi-past-result')).toContainText('盘上对上 0 条，对不上的多');
  const suggestion = past.getByTestId('bazi-past-suggestion').first();
  await expect(suggestion).toContainText('反过来，不扶木，顺着旺的几行看（最要紧的是土），5 条能对上 5 条。');
  await suggestion.getByRole('button', { name: '按这个看' }).click();

  await expect(conclusion).toContainText('对过往事，顺势看，最要紧的是土。');
  await expect(past.getByTestId('bazi-past-result')).toContainText('这是照着往事挑的，往后遇到事再接着对，才算数。');
  const banner = page.getByTestId('bazi-reading-banner');
  await expect(banner).toContainText('不扶木，顺着旺的几行看');
  // 切到细盘，照样写明，换得回来。
  await page.getByRole('group', { name: '命盘详细程度' }).getByRole('button', { name: '基本命盘' }).click();
  await expect(banner).toBeVisible();
  await expect(page.getByTestId('bazi-favor-confidence')).toContainText('改按另一种看法取喜忌');
  await banner.getByRole('button', { name: '换回原来的看法' }).click();
  await expect(banner).toHaveCount(0);
  await page.getByRole('group', { name: '命盘详细程度' }).getByRole('button', { name: '白话' }).click();
  await expect(conclusion).toHaveText(before);
});

test('时辰可能差一个：试看邻近时辰的盘，录入的时间不动；存进档案才留下', async ({ page }) => {
  const past = await openPast(page);
  const conclusion = page.getByTestId('bazi-plain-conclusion');
  const before = await conclusion.innerText();
  await answer(past, ['顺', '顺', '顺', '紧', '紧']);
  await past.getByTestId('bazi-past-suggestion').filter({ hasText: '戌时' }).getByRole('button', { name: '看戌时的盘' }).click();
  const banner = page.getByTestId('bazi-reading-banner');
  await expect(banner).toContainText('现在看的是戌时的盘，假定早一个时辰出生。你填的出生时间没有改');
  await expect(banner).toBeInViewport();
  await expect(conclusion).not.toHaveText(before);
  // 点过的跟着过去，不用再点一遍。
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(5);

  await banner.getByRole('button', { name: '换回原来的时辰' }).click();
  await expect(conclusion).toHaveText(before);
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(5);
  // 回到录入页，还是原来填的亥时。
  await page.getByRole('button', { name: '返回八字输入' }).click();
  await expect(page.getByRole('region', { name: '八字出生信息输入' })).toContainText('亥时');
});

test('记进档案：点过的、换过的看法下次打开还在，档案页写着对上几条，AI 提示词也带上', async ({ page }) => {
  await captureClipboard(page);
  let past = await openPast(page);
  await page.getByRole('button', { name: '存入档案' }).first().click();
  await page.getByRole('button', { name: /^(确认|保存|存入)/ }).last().click();
  await answer(past, ['顺', '顺', '顺', '紧', '紧']);
  await expect(past).toContainText('点过的只记在这台设备的档案里。');
  await past.getByRole('button', { name: '按这个看' }).click();

  await page.goto('/#/archive');
  await expect(page.getByTestId('archive-past-totals')).toContainText('1 张盘一共说清 5 条，程序头一遍对上 0 条（0%）');
  await expect(page.getByText('往事对上 5/5')).toBeVisible();
  await page.getByRole('button', { name: /打开测试的八字命盘/ }).click();
  past = page.getByTestId('bazi-plain-past');
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(5);
  await expect(page.getByTestId('bazi-plain-conclusion')).toContainText('对过往事，顺势看');

  await page.getByRole('navigation', { name: '从白话跳到细盘' }).getByRole('button', { name: '导出给 AI' }).click();
  await page.getByRole('button', { name: /^复制.*提示词$/ }).click();
  const prompt = await lastCopiedText(page);
  expect(prompt).toContain('【对过的往事（本人自己说的）】');
  expect(prompt).toContain('- 1987—1996 年（丁未运那十年，虚岁 21–30）：本人说顺，程序说顺，对得上');
  expect(prompt).toContain('运限喜忌已照对过往事后换的看法：不扶木，顺着旺的几行看。');
});

test('太小的孩子不问；疑似从格的盘写明有两种看法，往下对一对就知道', async ({ page }) => {
  await page.goto('/#/bazi?cal=s&d=2015-6-1&g=f&h=5');
  await expect(page.getByTestId('bazi-plain')).toBeVisible();
  await expect(page.getByTestId('bazi-plain-past')).toHaveCount(0);
  await page.goto('/#/bazi?cal=s&d=1975-2-26&g=m&h=6');
  await expect(page.getByTestId('bazi-plain-special')).toContainText('哪一种对，往下对一对过去的事就知道。');
  await expect(page.getByTestId('bazi-plain-past')).toBeVisible();
});
