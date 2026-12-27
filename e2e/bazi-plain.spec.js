import { expect, test } from '@playwright/test';
import { skipWelcomeCover } from './helpers.js';

// 八字结果页默认的「白话」一屏。生辰是编出来的；今天定在 2026 年 12 月 25 日，年份才对得上。
const LINK = '/#/bazi?cal=s&d=1990-5-20&g=m&h=6&n=%E6%B5%8B%E8%AF%95';

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+08:00'));
});

const openPlain = async (page, link = LINK) => {
  await page.goto(link);
  const plain = page.getByTestId('bazi-plain');
  await expect(plain).toBeVisible();
  return plain;
};

test('打开先看白话：结论在最上面，大运、今年、往后十年都有，手机上四屏上下', async ({ page, isMobile }) => {
  const plain = await openPlain(page);
  await expect(plain.getByTestId('bazi-plain-conclusion')).toHaveText('木很弱，最要紧的是水。现在走的乙酉运是顺的，今年丙午紧一些；2031 年起接连五年都顺，会松下来。');
  await expect(plain).toContainText('你是乙木，生在初夏（巳月），火气当令。');
  await expect(plain.getByTestId('bazi-plain-yun')).toContainText('现在走乙酉运');
  await expect(plain.getByTestId('bazi-plain-year')).toContainText('今年 2026 丙午');
  // 先说怎么过、书上的提醒；凭什么这么说收着，点开才看得见。
  const year = plain.getByTestId('bazi-plain-year');
  await expect(year.getByText('大运是顺的，这一年紧一些，撑一撑就过去。')).toBeVisible();
  await expect(year.getByText('书上的提醒：心气高、话说得直，容易得罪人，先想后说。')).toBeVisible();
  const reason = year.getByText('天干丙火（伤官）是忌神：心气高');
  await expect(reason).toBeHidden();
  await year.getByText('凭什么这么说（书上 3 条）').click();
  await expect(reason).toBeVisible();
  await year.getByText('凭什么这么说（书上 3 条）').click();
  // 顺、紧是什么意思，紧跟在结论下面；看不准的、别拿「顺」去借钱，写在往后十年下面。
  await expect(plain.getByTestId('bazi-plain-legend')).toHaveText('顺、紧：看钱、事、人三样，顺当的多还是不顺当的多。');
  await expect(plain.getByTestId('bazi-plain-limit')).toHaveText('只看得出哪年省力、哪年费力；落在钱、事、人哪一样上，拿古书的命例试过，看不准，不硬说。别因为「顺」就去借钱、加码，大笔的钱照手里的账定。');
  await expect(plain.getByTestId('bazi-plain-years').getByRole('button')).toHaveCount(10);
  await expect(plain.getByTestId('bazi-plain-trust')).toContainText('这一类盘程序的话十句里约对七句');
  await expect(plain.getByTestId('bazi-plain-confidence')).toHaveText('喜是对命局有利，忌是不利。说顺、说紧是倾向，不是定论；上面的几成是拿古书的命例考的，对真人准几成，还没有数。');
  // 细盘里的表格和术语这时都不在页面上。
  await expect(page.getByRole('heading', { name: '六亲宫星' })).toHaveCount(0);
  await expect(page.getByText('录入中')).toHaveCount(0);
  if (isMobile) {
    const { height, viewport, overflow } = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight, viewport: window.innerHeight, overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    // 小字都放大到 12 像素以上，又添了顺紧的说法和联系方式：四屏出头，不许再长。
    expect(height / viewport).toBeLessThan(4.2);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test('点一年看那一年；书上的原文能翻开，合上还在原处', async ({ page }) => {
  const plain = await openPlain(page);
  const years = plain.getByTestId('bazi-plain-years');
  const row = years.getByRole('button', { name: /2031/ });
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(years).toContainText('书上的提醒：压力能变成动力，难办的事这时办得下来。');
  await expect(years).toContainText('流年亥冲月支巳：书上说月支管父母、长辈，冲了来得急');
  await expect(plain).not.toContainText('有变动');
  // 一次只开一行。
  await years.getByRole('button', { name: /2027/ }).click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await expect(years).toContainText('地支未把巳午未三会火方凑齐了');

  const sources = years.getByTestId('bazi-sources');
  await sources.locator('summary').click();
  await expect(sources).toContainText('「太岁譬所遇之人，故重天干，未尝无地支」');
  await sources.getByTestId('bazi-source-open').first().click();
  const reader = page.getByTestId('cangjing-reader');
  await expect(reader).toBeVisible();
  await expect(reader.locator('.cjg-tiao.is-flash')).toContainText('太岁譬所遇之人');
  await page.goBack();
  await expect(reader).toBeHidden();
  await expect(sources).toBeVisible();

  // 一生的大运：点一步看那一步。
  await plain.getByTestId('bazi-plain-steps').getByRole('button', { name: /丙戌/ }).click();
  await expect(plain).toContainText('丙戌运，2035—2044 年');
});

test('要看细的：跳到细盘那一节；自己切的看法会记住，顺带跳过去的不记', async ({ page }) => {
  const plain = await openPlain(page);
  await plain.getByRole('navigation', { name: '从白话跳到细盘' }).getByRole('button', { name: '六亲', exact: true }).click();
  const heading = page.getByRole('heading', { name: '六亲宫星' });
  await expect(heading).toBeInViewport();
  const modes = page.getByRole('group', { name: '命盘详细程度' });
  await expect(modes.getByRole('button', { name: '基本命盘' })).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await page.goto(LINK);
  await expect(page.getByTestId('bazi-plain')).toBeVisible();
  await modes.getByRole('button', { name: '专业细盘' }).click();
  await expect(page.getByTestId('bazi-plain')).toHaveCount(0);
  await page.goto('/#/bazi?cal=s&d=1985-11-3&g=f&h=2');
  await page.reload();
  await expect(modes.getByRole('button', { name: '专业细盘' })).toHaveAttribute('aria-pressed', 'true');
  await modes.getByRole('button', { name: '白话' }).click();
  await expect(page.getByTestId('bazi-plain')).toBeVisible();
});

test('导出细盘：从白话页直接点，打印出来的是细盘，打完回到白话', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => { window.__printed = { detailed: Boolean(document.getElementById('bazi-pillars-title')), plain: Boolean(document.querySelector('[data-testid="bazi-plain"]')) }; };
  });
  await openPlain(page);
  await page.getByRole('button', { name: '导出细盘' }).click();
  await expect.poll(() => page.evaluate(() => window.__printed ?? null)).toEqual({ detailed: true, plain: false });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.getByTestId('bazi-plain')).toBeVisible();
});

test('白话页点「分享图片」出一张长图，能下载；细盘照旧出四柱卡', async ({ page }) => {
  // 记下页面点下载时给的文件名（无头浏览器里 data 地址的下载拿不到这个名字）。
  await page.addInitScript(() => {
    window.__downloadNames = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function recordDownload() {
      if (this.download) window.__downloadNames.push(this.download);
      return click.call(this);
    };
  });
  await openPlain(page);
  await page.getByRole('button', { name: '分享图片' }).click();
  const dialog = page.getByRole('dialog', { name: '白话长图' });
  const image = dialog.getByTestId('bazi-share-card-image');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('alt', /^测试的八字白话长图：一句话结论、四柱、喜忌/);
  const size = await image.evaluate((element) => ({ width: element.naturalWidth, height: element.naturalHeight }));
  // 是一张竖长图；整张画布不超过一千万像素，苹果手机也画得出来。
  expect(size.height / size.width).toBeGreaterThan(3);
  expect(size.width * size.height).toBeLessThanOrEqual(10_100_000);
  await expect(dialog).toContainText('往事对上几条（没对过的写明没对过）；没有档案备注，也没有「先对一对过去」里逐条点的内容');
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: '下载图片' }).click();
  await download;
  expect(await page.evaluate(() => window.__downloadNames)).toEqual(['八字白话-测试.png']);
  await dialog.getByRole('button', { name: '关闭分享图' }).last().click();
  await expect(dialog).toBeHidden();

  await page.getByRole('group', { name: '命盘详细程度' }).getByRole('button', { name: '基本命盘' }).click();
  await page.getByRole('button', { name: '分享图片' }).click();
  const chartDialog = page.getByRole('dialog', { name: '命盘分享图' });
  await expect(chartDialog.getByTestId('bazi-share-card-image')).toHaveAttribute('alt', /八字命盘分享图/);
  const chartSize = await chartDialog.getByTestId('bazi-share-card-image').evaluate((element) => element.naturalHeight / element.naturalWidth);
  expect(chartSize).toBeLessThan(1.5);
});

test('疑似从格的盘：两种看法都说，先按此格', async ({ page }) => {
  const plain = await openPlain(page, '/#/bazi?cal=s&d=1975-2-26&g=m&h=6');
  await expect(plain.getByTestId('bazi-plain-conclusion')).toContainText('这张盘像从儿格，最要紧的是火。');
  const special = plain.getByTestId('bazi-plain-special');
  await expect(special).toContainText('这张盘有两种看法');
  await expect(special).toContainText('要是不算从儿格，就按平常的看法：水弱，要靠金来生。');
  await expect(special).toContainText('大运、流年先按从儿格说。');
  await expect(plain.getByTestId('bazi-plain-trust')).toContainText('这一类盘程序的话十句里约对九句');
});

test('时辰不详、时辰交界的盘，白话页也照实说明', async ({ page }) => {
  const plain = await openPlain(page, '/#/bazi?cal=s&d=1990-5-20&g=f&h=x');
  await expect(plain).toContainText('时辰不详，只按年、月、日三柱看，准头差一些');
  // 武汉 1992-03-08 钟表 07:30：真太阳时离 7 点只差几分钟。
  await page.goto('/#/bazi?cal=s&d=1992-3-8&g=m&c=07%3A30&lon=114.31&prov=%E6%B9%96%E5%8C%97&city=%E6%AD%A6%E6%B1%89');
  await page.reload();
  await expect(page.getByTestId('bazi-plain')).toContainText('钟表 07:30，武汉真太阳时 06:5');
  await expect(page.getByTestId('bazi-plain')).toContainText('离时辰交界只有');
});
