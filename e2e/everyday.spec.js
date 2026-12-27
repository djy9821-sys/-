import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { captureClipboard, lastCopiedText, skipWelcomeCover } from './helpers.js';

// 天天要用的几样：字看得清、命盘丢不了、找得到人。姓名、生辰都是编出来的。
const PLAIN = '/#/bazi?cal=s&d=1990-5-20&g=m&h=6&n=%E6%B5%8B%E8%AF%95';
const NOW = new Date('2026-12-27T12:00:00+08:00');
const DAY = 86_400_000;

const makeRecords = (count, group, at) => Array.from({ length: count }, (_, index) => ({
  id: `${group}-${at}-${index}`, name: `试盘${index + 1}`, gender: 'male', type: 'bazi', calendarType: 'solar', birthDate: `19${70 + index}-3-9`, solarDate: `19${70 + index}-3-9`,
  timeHour: 4, group, note: '', data: { timeMode: 'shichen', daySect: 2, yearBoundary: 'lichun' }, createdAt: at + index, updatedAt: at + index,
}));
const seed = (page, records, settings = {}) => page.addInitScript(([data, extra]) => {
  if (window.localStorage.getItem('ziwei_archives_v1')) return;
  window.localStorage.setItem('ziwei_archives_v1', data);
  Object.entries(extra).forEach(([key, value]) => window.localStorage.setItem(key, value));
}, [JSON.stringify(records), settings]);

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
  await page.clock.setFixedTime(NOW);
});

test('各页的字不小于 12 像素，手机上不左右滑', async ({ page, isMobile }) => {
  await seed(page, makeRecords(4, 'customer', NOW.getTime() - DAY));
  for (const [name, link, ready] of [
    ['首页', '/#/', () => page.getByRole('button', { name: /八字/ }).first()],
    ['八字卷首', '/#/bazi', () => page.getByRole('button', { name: /录入生辰/ })],
    ['白话', PLAIN, () => page.getByTestId('bazi-plain')],
    ['六爻', '/#/liuyao', () => page.getByRole('button', { name: /开始摇铜钱/ })],
    ['藏经阁', '/#/cangjing', () => page.getByText('三命通会').first()],
    ['档案', '/#/archive', () => page.getByTestId('archive-backup-reminder')],
    ['关于', '/#/about', () => page.getByRole('heading', { name: '关于与隐私' })],
  ]) {
    await page.goto('about:blank');
    await page.goto(link);
    await expect(ready(), name).toBeVisible();
    const { small, overflow } = await page.evaluate(() => {
      const found = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent.trim();
        const element = walker.currentNode.parentElement;
        if (!text || element.closest('script, style, noscript')) continue;
        const box = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        if (box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && Number.parseFloat(style.fontSize) < 12) found.push(`${text.slice(0, 12)} ${style.fontSize}`);
      }
      return { small: found, overflow: document.documentElement.scrollWidth - window.innerWidth };
    });
    expect(small, name).toEqual([]);
    if (isMobile) expect(overflow, name).toBeLessThanOrEqual(0);
  }
});

test('命盘该备份了：档案页提醒，底部「档案」上有个点；备份过就收起来，文件里一条不少', async ({ page, isMobile }) => {
  await seed(page, [...makeRecords(5, 'customer', NOW.getTime() - 40 * DAY), ...makeRecords(6, 'auto', NOW.getTime() - DAY)]);
  await page.goto('/#/');
  const nav = page.getByRole('navigation', { name: '手机主导航' });
  if (isMobile) await expect(nav.getByRole('button', { name: /^档案\s*有命盘该备份了$/ })).toBeVisible();
  await page.goto('/#/archive');
  const reminder = page.getByTestId('archive-backup-reminder');
  // 自动记的六条不算，只说归到分组里的五条。
  await expect(reminder).toContainText('该备份了。5 条命盘只存在这台设备的浏览器里。换手机、清浏览器数据，就没了。下载一份备份，存到网盘，或者发给自己。');
  const download = page.waitForEvent('download');
  await reminder.getByRole('button', { name: '现在备份' }).click();
  const file = await (await download).path();
  expect(JSON.parse(await readFile(file, 'utf8'))).toHaveLength(11);
  await expect(reminder).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: '已下载 11 条档案的 JSON 备份' })).toBeVisible();
  if (isMobile) await expect(nav.getByRole('button', { name: '档案', exact: true })).toBeVisible();
  // 关掉再来，记得已经备份过。
  await page.reload();
  await expect(page.getByRole('heading', { name: '共 11 条命盘' })).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test('过几天再说：歇一个星期再提醒；备份以后又添了十条，说清上回是哪天', async ({ page }) => {
  await seed(page, makeRecords(5, 'friend', NOW.getTime() - 40 * DAY));
  await page.goto('/#/archive');
  const reminder = page.getByTestId('archive-backup-reminder');
  await reminder.getByRole('button', { name: '过几天再说' }).click();
  await expect(reminder).toHaveCount(0);
  await page.clock.setFixedTime(new Date(NOW.getTime() + 8 * DAY));
  await page.reload();
  await expect(reminder).toBeVisible();
  await page.evaluate(([extra, last]) => {
    const records = JSON.parse(window.localStorage.getItem('ziwei_archives_v1'));
    window.localStorage.setItem('ziwei_archives_v1', JSON.stringify([...extra, ...records]));
    window.localStorage.setItem('gushupai-last-backup', String(last));
  }, [makeRecords(10, 'customer', NOW.getTime()), NOW.getTime() - DAY]);
  await page.reload();
  await expect(reminder).toContainText('上回备份是 12 月 26 日，之后又添了 10 条');
});

test('联系我们：关于页、首页、白话页都找得到，点开是同一个号码，先打好的话里没有生辰；号码能抄走', async ({ page, isMobile }) => {
  await captureClipboard(page);
  const HREF = /^https:\/\/wa\.me\/8618921391097\?text=/;
  const check = async (link) => {
    await expect(link).toHaveAttribute('href', HREF);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(decodeURIComponent((await link.getAttribute('href')).split('text=')[1])).toBe('你好，我在古书派看到的，想请教一下。');
  };
  await page.goto('/#/about');
  const about = page.getByTestId('contact-line');
  await check(about.getByRole('link', { name: 'WhatsApp 问我们' }));
  await about.getByRole('button', { name: '复制 WhatsApp 号码 +86 189 2139 1097' }).click();
  expect(await lastCopiedText(page)).toBe('+86 189 2139 1097');
  await expect(about.getByRole('status')).toHaveText('已复制 +86 189 2139 1097。');

  await page.goto('/#/');
  await check(page.getByRole('link', { name: 'WhatsApp 联系我们' }));
  if (isMobile) {
    await page.getByRole('navigation', { name: '手机主导航' }).getByRole('button', { name: /更多/ }).click();
    await check(page.getByRole('dialog', { name: '更多功能' }).getByRole('link', { name: /联系我们/ }));
  }

  await page.goto('about:blank');
  await page.goto(PLAIN);
  await check(page.getByTestId('bazi-plain').getByRole('link', { name: 'WhatsApp 问我们' }));
});

test('看某一天：从白话页点过去，选好日期，旁边就能导出给 AI；写明月、日没有验过准头', async ({ page }) => {
  await captureClipboard(page);
  await page.goto(PLAIN);
  await page.getByRole('navigation', { name: '从白话跳到细盘' }).getByRole('button', { name: '看某一天' }).click();
  const date = page.getByLabel('看哪一天');
  await expect(date).toBeInViewport();
  await expect(page.getByText('月、日、时这几层，古书很少一天一天地断，准头没有验过')).toBeVisible();
  await date.fill('2026-09-25');
  // 之前点过别的范围也不要紧：从这个钮过去，导出的就是选好的那一天。
  const scopes = page.getByRole('group', { name: '导出范围' });
  await scopes.getByRole('button', { name: '本命', exact: true }).click();
  await page.getByRole('button', { name: '把 9 月 25 日这一天导出给 AI' }).click();
  await expect(page.getByRole('heading', { name: '导出给 AI' })).toBeInViewport();
  await expect(scopes.getByRole('button', { name: '流日', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('2026-09-25 周五 · 壬寅日')).toBeVisible();
  await expect(page.getByText('先别说那天发生了什么，让它先断')).toBeVisible();
  await page.getByRole('button', { name: '复制流日提示词' }).click();
  const prompt = await lastCopiedText(page);
  expect(prompt).toContain('流日（2026-09-25 周五，农历八月十五） 壬寅');
  expect(prompt).toContain('流月、流日、流时这几层，古书很少逐日逐时地断，程序也没有拿命例验过准头');
  expect(prompt).toContain('文中的「顺」「紧」看钱、事、人三样');
});

test('要看细的：头一回点就翻得准，中间的古籍载入以后也不跑；人一动手就不再拉回去', async ({ page }) => {
  // 古籍慢慢来：翻过去的时候还没载入，载入以后把下面的节往下推好几屏。
  await page.route(/assets\/classics-[^/]*\.js/, async (route) => {
    await new Promise((resolve) => { setTimeout(resolve, 900); });
    await route.continue();
  });
  const topOf = (locator) => locator.evaluate((element) => Math.round(element.getBoundingClientRect().top));
  for (const [chip, title] of [['看某一天', '流月 · 流日 · 流时'], ['导出给 AI', '导出给 AI']]) {
    await page.goto('about:blank');
    await page.goto(PLAIN);
    await page.getByRole('navigation', { name: '从白话跳到细盘' }).getByRole('button', { name: chip, exact: true }).click();
    const heading = page.getByRole('heading', { name: title, exact: true });
    await expect(heading).toBeInViewport();
    await expect(page.getByText(/与这张盘相关的原文/)).toBeAttached();
    await expect.poll(() => topOf(heading), { message: chip }).toBeLessThan(120);
    expect(await topOf(heading)).toBeGreaterThanOrEqual(0);
  }
  await page.mouse.wheel(0, -900);
  await page.waitForTimeout(600);
  expect(await topOf(page.getByRole('heading', { name: '导出给 AI', exact: true }))).toBeGreaterThan(300);
});
