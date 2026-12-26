import { expect, test } from '@playwright/test';
import { buildBaziChart } from '../src/utils/baziChart.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import { buildPastItems, pastRecordWith, pastToneOf } from '../src/utils/baziPastCheck.js';
import { favorBasisFor } from '../src/utils/baziReading.js';
import { buildBaziRecord } from '../src/utils/baziRecord.js';
import { analyzeStrength } from '../src/utils/baziStrength.js';
import { captureClipboard, lastCopiedText, skipWelcomeCover } from './helpers.js';

// 档案页的「对账本」：把对过往事的盘合起来数。姓名、生辰都是编出来的，今天定在 2026 年 12 月 26 日。
const NOW = new Date('2026-12-26T12:00:00+08:00');
const BIRTHS = [[1962, 6, 12, 3], [1978, 3, 14, 4], [1967, 10, 8, 11], [1990, 5, 20, 6], [1955, 1, 1, 0], [1975, 2, 26, 6], [1957, 7, 13, 10], [1983, 9, 2, 5], [1971, 11, 23, 8], [1986, 1, 17, 2], [1969, 4, 5, 9], [1980, 8, 30, 1]];

/** wrong：前几条照盘上反着答，其余照盘上答；answered 为 false 的还没对过。 */
const makeRecord = ([year, month, day, hourIndex], index, { wrong = 0, answered = true } = {}) => {
  const form = { calendarType: 'solar', year, month, day, hourIndex, gender: 'male', daySect: 2, yearBoundary: 'lichun', timeMode: 'shichen' };
  const chart = buildBaziChart(form, NOW);
  const strength = analyzeStrength(chart);
  const { special } = judgeBaziPattern(chart, strength);
  const readings = { main: favorBasisFor(chart, strength, special, 'main'), alt: favorBasisFor(chart, strength, special, 'alt') };
  const answers = Object.fromEntries(buildPastItems(chart, readings).map(({ key }, at) => {
    const tone = pastToneOf(chart, readings.main, key);
    return [key, at < wrong ? (tone === 'good' ? 'bad' : 'good') : tone];
  }));
  const at = Date.parse('2026-12-01T08:00:00Z') + index;
  return {
    ...buildBaziRecord(form, chart, { name: `试盘${index + 1}`, group: 'customer' }), id: `case-${index + 1}`, createdAt: at, updatedAt: at,
    ...(answered ? { pastCheck: pastRecordWith(chart, readings, { answers, counted: true, upTo: null }) } : {}),
  };
};

const seed = (page, records, settings = {}) => page.addInitScript(([data, extra]) => {
  if (window.localStorage.getItem('ziwei_archives_v1')) return;
  window.localStorage.setItem('ziwei_archives_v1', data);
  Object.entries(extra).forEach(([key, value]) => window.localStorage.setItem(key, value));
}, [JSON.stringify(records), settings]);
const savedRecords = (page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('ziwei_archives_v1')));
/** 发给统计后台的事件（index.html 的 gtag 都先放进 dataLayer）。 */
const eventsOf = (page, pattern) => page.evaluate((source) => window.dataLayer.map((item) => Array.from(item))
  .filter(([kind, name]) => kind === 'event' && new RegExp(source).test(name)).map(([, name, params]) => [name, Object.keys(params).sort().join(',')]), pattern);

test.beforeEach(async ({ page }) => {
  await skipWelcomeCover(page);
  await page.clock.setFixedTime(NOW);
});

test('够十张盘才说准几成，写明范围和瞎蒙能对几成；分类数、对不上的列出来，点开直接翻到往事那一节', async ({ page }) => {
  await captureClipboard(page);
  // 上次看的是基本命盘；从对账本点进去，照样翻到白话页的往事那一节。
  await seed(page, BIRTHS.map((birth, index) => makeRecord(birth, index, { wrong: index === 2 ? 5 : index % 3 === 0 ? 1 : 0 })), { 'bazi-result-mode': 'basic' });
  const chunks = [];
  page.on('request', (request) => { if (/PastLedger-/.test(request.url())) chunks.push(request.url()); });
  await page.goto('/#/archive');
  await expect(page.getByTestId('archive-past-totals')).toContainText(/^对账本：程序对真人准几成12 张盘对过往事，说清 \d+ 条。$/);
  expect(chunks, '不点开不下载').toEqual([]);

  await page.getByRole('button', { name: '看账' }).click();
  const verdict = page.getByTestId('ledger-verdict');
  await expect(verdict).toHaveAttribute('data-verdict', 'good');
  expect(chunks.length).toBeGreaterThan(0);
  await expect(verdict).toContainText(/程序对真人约准[七八九]成半?/);
  await expect(verdict).toContainText(/12 张盘，头一回说清 \d+ 条，程序说对 \d+ 条（\d+%）。照这个条数，真正的准头大概在 \d+%～\d+% 之间；瞎蒙也能对 \d+%。/);
  await expect(page.getByTestId('ledger-claim').first()).toContainText('特殊格局');
  await page.getByText('再分细一点').click();
  await expect(page.getByTestId('ledger-splits')).toContainText('说十年大运的');

  await page.getByRole('button', { name: '复制这份账' }).click();
  const text = await lastCopiedText(page);
  expect(text).toMatch(/^【古书派·对账本】/);
  expect(text).toContain('对不上的（只写类别）：');
  expect(text).not.toMatch(/试盘|19\d\d|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/);
  await expect(page.getByText('已复制，粘贴给调规则的人就行。')).toBeVisible();

  const troubled = page.getByTestId('ledger-troubled');
  await expect(troubled).toHaveCount(1);
  await expect(troubled).toContainText('试盘3');
  await expect(troubled).toContainText('只对上 0/5');
  await expect(troubled).toContainText('换一种看法能对上 5/5');
  await troubled.click();
  await expect(page.getByTestId('bazi-plain-past').getByRole('heading', { name: '先对一对过去' })).toBeInViewport();
  await expect(page.getByTestId('bazi-plain-trust')).toHaveAttribute('data-status', 'mismatched');
  // 顺带切过去的不记成习惯；退回来，账还摊着。
  expect(await page.evaluate(() => window.localStorage.getItem('bazi-result-mode'))).toBe('basic');
  await page.goBack();
  await expect(verdict).toBeVisible();
  await page.getByRole('button', { name: '收起' }).click();
  await expect(verdict).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('还没对的挑一张去对：几条问题发给本人，只问哪几年；看过再改口的不算，规则改过的旧条数会改过来', async ({ page }) => {
  await captureClipboard(page);
  const stale = makeRecord(BIRTHS[1], 1);
  stale.pastCheck = { ...stale.pastCheck, hits: 1, mainHits: 1 };
  await seed(page, [makeRecord(BIRTHS[0], 0, { answered: false }), stale]);
  await page.goto('/#/archive');
  await expect(page.getByTestId('archive-past-standing')).toHaveText('往事只对上 1/5，现在的看法靠不住');
  await page.getByRole('button', { name: '看账' }).click();
  await expect(page.getByTestId('ledger-verdict')).toContainText('5 条里对 5 条，还看不出准几成');
  await expect(page.getByTestId('ledger-verdict')).toContainText('再对 9 张，才说得上准几成。');
  await expect(page.getByTestId('archive-past-standing')).toHaveText('往事对上 5/5');
  const [, fixed] = await savedRecords(page);
  expect([fixed.pastCheck.hits, fixed.updatedAt]).toEqual([5, stale.updatedAt]);

  await page.getByTestId('ledger-ask').filter({ hasText: '试盘1' }).click();
  const past = page.getByTestId('bazi-plain-past');
  await expect(past.getByRole('heading', { name: '先对一对过去' })).toBeInViewport();
  await past.getByRole('button', { name: '替人看？发给他答' }).click();
  await expect(past.getByTestId('bazi-past-ask')).toHaveText('已复制，粘贴到 WhatsApp、微信发给他；等他回了，再照着点。');
  const question = await lastCopiedText(page);
  expect(question).toMatch(/^请你回想一下下面这几段日子/);
  expect(question).toMatch(/\n1\. \d{4}—\d{4} 年（虚岁 \d+–\d+）\n/);
  expect(question).not.toMatch(/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]|喜用|忌神|试盘/);

  // 点齐五条：匿名统计只记哪一类盘对上没对上，不带年份、答案。
  const rows = past.getByTestId('bazi-past-item');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('①');
  for (let index = 0; index < 5; index += 1) await rows.nth(index).getByRole('button', { name: '顺', exact: true }).click();
  await expect(past.getByRole('button', { name: '替人看？发给他答' })).toHaveCount(0);
  const events = await eventsOf(page, '^bazi_past_(hit|miss)');
  expect(events).toHaveLength(5);
  for (const [name, params] of events) {
    expect(name).toMatch(/^bazi_past_(hit|miss)_weak$/);
    expect(params).toBe('app_build,app_route,kind,time_mode');
  }
  await rows.first().getByRole('button', { name: '紧', exact: true }).click();
  expect(await eventsOf(page, '^bazi_past_(hit|miss)')).toHaveLength(5);
  await page.goBack();
  await expect(page.getByTestId('ledger-verdict')).toContainText('2 张盘，头一回说清 9 条');
  await page.getByText('这本账怎么算').click();
  await expect(page.getByTestId('ledger')).toContainText('看过再改口的不算（1 条）');
});

test('过了一年再来：首页、盘上都请他对刚过完的那一年，点了另外记一笔', async ({ page }) => {
  const record = makeRecord(BIRTHS[0], 0);
  await seed(page, [record], { 'bazi-last-chart': JSON.stringify(record) });
  await page.clock.setFixedTime(new Date('2027-03-01T12:00:00+08:00'));
  await page.goto('/#/');
  const note = page.getByTestId('home-bazi-past');
  await expect(note).toContainText('往事对上 5/5，喜忌可以照着看。');
  await note.getByRole('button', { name: '2026 年过完了，再对一条 →' }).click();
  const past = page.getByTestId('bazi-plain-past');
  await expect(past.getByRole('heading', { name: '先对一对过去' })).toBeInViewport();
  const rows = past.getByTestId('bazi-past-item');
  await expect(rows).toHaveCount(6);
  await expect(rows.last()).toContainText('2026 年');
  await expect(rows.last().getByTestId('bazi-past-passed')).toHaveText('上回对的时候还没过完');
  await expect(page.getByTestId('bazi-plain-passed')).toContainText('上回对的时候，2026 年还没过完；现在过完了，正好验一验。');
  await rows.last().getByRole('button', { name: '紧', exact: true }).click();
  await expect(page.getByTestId('bazi-plain-passed')).toHaveCount(0);
  const events = await eventsOf(page, '^bazi_(past|later)_(hit|miss)');
  expect(events).toHaveLength(1);
  expect(events[0][0]).toMatch(/^bazi_later_(hit|miss)_weak$/);

  await page.goto('/#/archive');
  await page.getByRole('button', { name: '看账' }).click();
  await page.getByText('再分细一点').click();
  await expect(page.getByTestId('ledger-splits')).toContainText(/对过以后才过完的年份[01]\/1/);
});

test('照往事换过时辰的盘，存进档案也不拿它算准头', async ({ page }) => {
  await page.goto('/#/bazi?cal=s&d=1967-10-8&g=m&h=11&n=%E8%AF%95%E7%9B%98');
  const past = page.getByTestId('bazi-plain-past');
  const rows = past.getByTestId('bazi-past-item');
  await expect(rows).toHaveCount(5);
  for (const [index, value] of ['顺', '顺', '顺', '紧', '紧'].entries()) await rows.nth(index).getByRole('button', { name: value, exact: true }).click();
  await past.getByRole('button', { name: '看戌时的盘' }).click();
  await expect(page.getByTestId('bazi-plain-trust')).toContainText('换过时辰，对上 5/5');
  await page.getByRole('button', { name: '存入档案' }).first().click();
  await page.getByRole('button', { name: /^(确认|保存|存入)/ }).last().click();
  await expect.poll(async () => (await savedRecords(page))?.length).toBe(1);
  const [record] = await savedRecords(page);
  expect([record.timeHour, record.pastCheck.trial, record.pastCheck.hits]).toEqual([10, true, 5]);

  await page.goto('/#/archive');
  await expect(page.getByTestId('archive-past-standing')).toHaveText('往事对上 5/5');
  await page.getByRole('button', { name: '看账' }).click();
  await expect(page.getByTestId('ledger-verdict')).toContainText('还没有能数的往事');
  await page.getByText('这本账怎么算').click();
  await expect(page.getByTestId('ledger')).toContainText('照往事换过时辰的，整张不算（1 张）');
});

test('没有八字的档案不摆对账本；有八字还没对过的，请他挑一张', async ({ page }) => {
  await seed(page, [{ ...makeRecord(BIRTHS[0], 0, { answered: false }), type: 'ziwei' }]);
  await page.goto('/#/archive');
  await expect(page.getByRole('heading', { name: '共 1 条命盘' })).toBeVisible();
  await expect(page.getByTestId('archive-ledger')).toHaveCount(0);
  await page.evaluate((records) => window.localStorage.setItem('ziwei_archives_v1', records), JSON.stringify([makeRecord(BIRTHS[0], 0, { answered: false })]));
  await page.reload();
  await expect(page.getByTestId('archive-past-totals')).toContainText('还没有对过往事的盘。挑一张，先对一对过去。');
  await page.getByRole('button', { name: '看账' }).click();
  await expect(page.getByTestId('ledger-verdict')).toContainText('还没有能数的往事');
  await expect(page.getByRole('button', { name: '复制这份账' })).toHaveCount(0);
  await expect(page.getByTestId('ledger-ask')).toHaveText('试盘1');
});
