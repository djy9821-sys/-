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
  // 最上面先写明：这张盘还没对过去，这一类盘大概几成；点一下跳到这一节。
  const trust = page.getByTestId('bazi-plain-trust');
  await expect(trust).toHaveAttribute('data-status', 'unchecked');
  await expect(trust).toContainText('还没对过去');
  await expect(trust).toContainText('古书的命例里，这一类盘程序的话十句里约对七句。对真人准几成还没有数，先对一对过去，才知道这一张准不准。');
  await trust.getByRole('button', { name: '去对一对过去' }).click();
  await expect(past.getByRole('heading', { name: '先对一对过去' })).toBeInViewport();
  // 顺、紧怎么算，写在五条前头：钱、事、人各是什么样。
  const guide = past.getByTestId('bazi-past-guide');
  await expect(guide.getByRole('row')).toHaveCount(4);
  await expect(guide.getByRole('row').nth(1)).toContainText('钱攒得下破财、欠债');
  await expect(guide.getByRole('row').nth(3)).toContainText('人家里平安有人生病、过世');
  await expect(guide).toContainText('哪边多就点哪边；有一件特别重的，按那一件算；分不出，点「说不清」。');

  await answer(past, ['紧']);
  await expect(rows.first()).toContainText('对上了：');
  await expect(rows.first()).toContainText('是忌神');
  await expect(past.getByTestId('bazi-past-result')).toHaveText('再说清 2 条，就看得出这张盘准不准。');
  await expect(rows.nth(1)).not.toContainText('对上');
  await answer(past, ['紧', '紧', '紧', '顺', '顺']);
  await expect(past.getByTestId('bazi-past-result')).toHaveText('说清的 5 条往事对上 5 条。古书的命例里，往事对得上的这一类盘，后面的话十句里约对八句。');
  await expect(past.getByTestId('bazi-past-suggestion')).toHaveCount(0);
  // 对上了：最上面、最下面的说明都跟着改口，不再催着去对。
  await expect(trust).toHaveAttribute('data-status', 'matched');
  await expect(trust).toContainText('往事对上 5/5');
  await expect(trust.getByRole('button')).toHaveCount(0);
  await expect(page.getByTestId('bazi-plain-confidence')).toHaveText('喜是对命局有利，忌是不利。说顺、说紧是倾向，不是定论；上面的几成是拿古书的命例考的，对真人准几成，还没有数。');
  await expect(page.getByTestId('bazi-plain-gate')).toHaveCount(0);

  // 改口、说不清都行；重新点就全清掉。
  await rows.nth(4).getByRole('button', { name: '说不清' }).click();
  await expect(past.getByTestId('bazi-past-result')).toContainText('说清的 4 条往事对上 4 条');
  await past.getByRole('button', { name: '重新点' }).click();
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(trust).toHaveAttribute('data-status', 'unchecked');

  await past.getByText('为什么要先对过去').click();
  await expect(past).toContainText('时辰不详的，从 64% 升到 76%');
  await expect(past.getByTestId('bazi-past-evidence')).toContainText('往事对上过半的，后面的话十句里约对九句（88%）；正好对一半的 67%；对上不到一半的只有 36%。');
});

test('对不上：提议换一种看法，换了以后大运流年都照换过的说，随时换得回来', async ({ page }) => {
  const past = await openPast(page);
  const conclusion = page.getByTestId('bazi-plain-conclusion');
  const before = await conclusion.innerText();
  await answer(past, ['顺', '顺', '顺', '紧', '紧']);
  await expect(past.getByTestId('bazi-past-result')).toContainText('说清的 5 条往事只对上 0 条。照现在的看法，后面的话靠不住');
  // 对不上：最上面红字写明，结论降成「先别信」，往后的几节收起来，要看得自己点开。
  const trust = page.getByTestId('bazi-plain-trust');
  await expect(trust).toHaveAttribute('data-status', 'mismatched');
  await expect(trust).toContainText('往事对不上');
  await expect(conclusion).toContainText('照程序现在的看法（先别信）');
  await expect(conclusion).toContainText(before);
  await expect(page.getByTestId('bazi-plain-favor-warning')).toHaveText('往事对不上，这里的喜、忌先别信。');
  const gate = page.getByTestId('bazi-plain-gate');
  await expect(gate).toContainText('往后的话先不批');
  await expect(gate).toContainText('上面列了合得更多的看法，先换过去，再往下看。');
  await expect(page.getByTestId('bazi-plain-yun')).toBeHidden();
  await expect(page.getByTestId('bazi-plain-years')).toBeHidden();
  await gate.getByText('仍要看程序怎么说（不要当真）').click();
  await expect(page.getByTestId('bazi-plain-yun')).toBeVisible();

  const suggestion = past.getByTestId('bazi-past-suggestion').first();
  await expect(suggestion).toContainText('反过来，不扶木，顺着旺的几行看（最要紧的是土），5 条能对上 5 条。');
  await suggestion.getByRole('button', { name: '按这个看' }).click();

  await expect(conclusion).toContainText('对过往事，顺势看，最要紧的是土。');
  await expect(conclusion).not.toContainText('先别信');
  await expect(past.getByTestId('bazi-past-result')).toContainText('照往事换过看法以后，说清的 5 条往事对上 5 条。');
  await expect(past.getByTestId('bazi-past-result')).toContainText('这是照着往事挑的，往后遇到事再接着对。');
  await expect(trust).toHaveAttribute('data-status', 'fitted');
  await expect(trust).toContainText('换过看法，对上 5/5');
  await expect(gate).toHaveCount(0);
  await expect(page.getByTestId('bazi-plain-yun')).toBeVisible();
  const banner = page.getByTestId('bazi-reading-banner');
  await expect(banner).toContainText('不扶木，顺着旺的几行看');
  // 切到细盘，照样写明，换得回来。
  await page.getByRole('group', { name: '命盘详细程度' }).getByRole('button', { name: '基本命盘' }).click();
  await expect(banner).toBeVisible();
  await expect(page.getByTestId('bazi-favor-confidence')).toContainText('改按另一种看法取喜忌');
  await expect(page.getByTestId('bazi-favor-trust')).toHaveText('对过往事：换过看法，对上 5/5，古书命例里，这样换过的十句里约对八句。');
  await expect(page.getByTestId('bazi-trust-warning')).toHaveCount(0);
  await banner.getByRole('button', { name: '换回原来的看法' }).click();
  await expect(banner).toHaveCount(0);
  // 换回去又是对不上的那一种：细盘最上面红字提醒，一点回到白话页。
  const warning = page.getByTestId('bazi-trust-warning');
  await expect(warning).toContainText('往事对不上：只对上 0/5，现在的看法靠不住。下面大运、流年的喜忌先不要信。');
  await expect(page.getByTestId('bazi-favor-trust')).toHaveText('对过往事：往事对不上，只对上 0/5，现在的看法靠不住。');
  await warning.getByRole('button', { name: '回白话页对过去' }).click();
  await expect(conclusion).toContainText(before);
  await expect(gate).toBeVisible();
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
  await expect(conclusion).not.toContainText(before);
  // 点过的跟着过去，不用再点一遍；这张盘对得上，写明是换过时辰对上的。
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(5);
  const trust = page.getByTestId('bazi-plain-trust');
  await expect(trust).toHaveAttribute('data-status', 'fitted');
  await expect(trust).toContainText('换过时辰，对上 5/5');
  await expect(trust).toContainText('照往事换过时辰以后，说清的 5 条往事对上 5 条。');

  await banner.getByRole('button', { name: '换回原来的时辰' }).click();
  await expect(conclusion).toContainText(before);
  await expect(trust).toHaveAttribute('data-status', 'mismatched');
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
  await expect(page.getByTestId('archive-past-totals')).toContainText('1 张盘对过往事，说清 5 条。');
  // 换过看法才对上的，对账本仍按没换以前的数。
  await page.getByRole('button', { name: '看账' }).click();
  await expect(page.getByTestId('ledger-verdict')).toHaveAttribute('data-verdict', 'few');
  await expect(page.getByTestId('ledger-verdict')).toContainText('5 条里对 0 条，还看不出准几成');
  await expect(page.getByTestId('ledger-troubled')).toHaveCount(0);
  await expect(page.getByTestId('archive-past-standing')).toHaveText('换过看法，往事对上 5/5');
  await expect(page.getByTestId('archive-past-standing')).toHaveAttribute('data-standing', 'matched');
  await page.getByRole('button', { name: /打开测试的八字命盘/ }).click();
  past = page.getByTestId('bazi-plain-past');
  await expect(past.locator('[aria-pressed="true"]')).toHaveCount(5);
  await expect(page.getByTestId('bazi-plain-conclusion')).toContainText('对过往事，顺势看');

  await page.getByRole('navigation', { name: '从白话跳到细盘' }).getByRole('button', { name: '导出给 AI' }).click();
  await page.getByRole('button', { name: /^复制.*提示词$/ }).click();
  const prompt = await lastCopiedText(page);
  expect(prompt).toContain('【对过的往事（本人自己说的）】');
  expect(prompt).toContain('- 1987—1996 年（丁未运那十年，虚岁 21–30）：本人说顺，程序说顺，对得上');
  expect(prompt).toContain('- 说清 5 条，对上 5 条。对上过半：古书命例里，这样的盘程序断运约 88% 与原书相同，程序标的喜忌可以参考。运限喜忌已照对过往事后换的看法：不扶木，顺着旺的几行看。');
});

test('换什么都对不上：老实说程序看不准，往后的话收起来，长图上也不印；改口成一半一半就不拦了', async ({ page }) => {
  const past = await openPast(page);
  await answer(past, ['紧', '紧', '顺', '紧', '紧']);
  const trust = page.getByTestId('bazi-plain-trust');
  await expect(trust).toHaveAttribute('data-status', 'unreadable');
  await expect(trust).toContainText('程序看不准这张盘');
  await expect(trust).toContainText('说清的 5 条往事只对上 2 条，换一种看法、换前后的时辰也好不了多少。这张盘程序看不准：古书的命例里，这样的十句里只对三句左右。下面说顺、说紧的话不要当真。');
  await expect(trust).toContainText('最常见的是出生时间不准。');
  await expect(past.getByTestId('bazi-past-suggestion')).toHaveCount(0);
  await expect(past.getByTestId('bazi-past-advice')).toContainText('最常见的是出生时间不准。问问家里长辈，或者看看出生证，再排一次。');
  const gate = page.getByTestId('bazi-plain-gate');
  await expect(gate).toContainText('程序看不准这张盘，往后的顺、紧不硬批。');
  await expect(page.getByTestId('bazi-plain-yun')).toBeHidden();
  await expect(page.getByTestId('bazi-plain-year')).toBeHidden();
  await expect(page.getByTestId('bazi-plain-steps')).toBeHidden();
  await expect(page.getByTestId('bazi-plain-confidence')).toContainText('往事对不上，上面说顺、说紧的话先不要信。');

  // 长图上只有四柱和一句实话。
  await page.getByRole('button', { name: '分享图片' }).click();
  const dialog = page.getByRole('dialog', { name: '白话长图' });
  const image = dialog.getByTestId('bazi-share-card-image');
  await expect(image).toHaveAttribute('alt', /往事对不上，图上只有四柱和一句说明/);
  const size = await image.evaluate((element) => ({ width: element.naturalWidth, height: element.naturalHeight }));
  expect(size.height / size.width).toBeLessThan(1.8);
  await expect(dialog).toContainText('往事对不上的盘，图上只印四柱和一句实话，不印喜忌和往后的顺、紧。');
  await dialog.getByRole('button', { name: '关闭分享图' }).last().click();
  // 细盘的四柱卡照出，但不印靠不住的旺衰喜忌；页面最上面红字提醒。
  await page.getByRole('group', { name: '命盘详细程度' }).getByRole('button', { name: '基本命盘' }).click();
  await expect(page.getByTestId('bazi-trust-warning')).toContainText('程序看不准这张盘：往事只对上 2/5，换看法也好不了多少。下面大运、流年的喜忌先不要信。');
  await page.getByTestId('bazi-trust-warning').getByRole('button', { name: '回白话页对过去' }).click();

  // 第五条改成说不清：四条对上两条，一半一半，只当参考，不拦。
  await past.getByTestId('bazi-past-item').nth(4).getByRole('button', { name: '说不清' }).click();
  await expect(trust).toHaveAttribute('data-status', 'tie');
  await expect(trust).toContainText('往事一半对一半');
  await expect(trust).toContainText('说清的 4 条往事对上 2 条，一半对一半。古书的命例里，这样的盘后面的话十句里约对七句，先当参考。');
  await expect(gate).toHaveCount(0);
  await expect(page.getByTestId('bazi-plain-yun')).toBeVisible();
  await expect(page.getByTestId('bazi-plain-conclusion')).not.toContainText('先别信');
});

test('首页「八字 · 今日」和档案页也照实说：没对过的提醒去对，对不上的写明喜忌先别信', async ({ page }) => {
  const past = await openPast(page);
  await page.getByRole('button', { name: '存入档案' }).first().click();
  await page.getByRole('button', { name: /^(确认|保存|存入)/ }).last().click();

  await page.goto('/#/');
  const note = page.getByTestId('home-bazi-past');
  await expect(note).toHaveAttribute('data-standing', 'unchecked');
  await expect(note).toContainText('这张盘还没对过去，喜忌准不准还不知道。');
  await note.getByRole('button', { name: '去对一对 →' }).click();
  await expect(past).toBeVisible();
  await expect(page.getByTestId('bazi-plain-trust')).toHaveAttribute('data-status', 'unchecked');

  await answer(past, ['紧', '紧', '紧', '顺', '顺']);
  await page.goto('/#/');
  await expect(note).toHaveAttribute('data-standing', 'matched');
  await expect(note).toHaveText('往事对上 5/5，喜忌可以照着看。');

  await page.goto('/#/archive');
  await page.getByRole('button', { name: /打开测试的八字命盘/ }).click();
  await answer(past, ['顺', '顺', '顺', '紧', '紧']);
  await expect(page.getByTestId('bazi-plain-trust')).toHaveAttribute('data-status', 'mismatched');
  await page.goto('/#/');
  await expect(note).toHaveAttribute('data-standing', 'below');
  await expect(note).toContainText('往事只对上 0/5，现在的看法靠不住，今天的喜忌先别信。');
  await expect(note.getByRole('button', { name: '去核一核 →' })).toBeVisible();
  await page.goto('/#/archive');
  await expect(page.getByTestId('archive-past-standing')).toHaveText('往事只对上 0/5，现在的看法靠不住');
  await expect(page.getByTestId('archive-past-standing')).toHaveAttribute('data-standing', 'below');
});

test('太小的孩子不问；疑似从格的盘写明有两种看法，往下对一对就知道', async ({ page }) => {
  await page.goto('/#/bazi?cal=s&d=2015-6-1&g=f&h=5');
  await expect(page.getByTestId('bazi-plain')).toBeVisible();
  await expect(page.getByTestId('bazi-plain-past')).toHaveCount(0);
  await page.goto('/#/bazi?cal=s&d=1975-2-26&g=m&h=6');
  await expect(page.getByTestId('bazi-plain-special')).toContainText('哪一种对，往下对一对过去的事就知道。');
  await expect(page.getByTestId('bazi-plain-past')).toBeVisible();
});
