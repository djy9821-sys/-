import { expect, test } from '@playwright/test';
import { captureClipboard, lastCopiedText, skipWelcomeCover } from './helpers.js';

test('九星气学：填生日出神兽与三柱，页签可切换，摘要可复制', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await skipWelcomeCover(page);
  await captureClipboard(page);
  await page.goto('/#/jiuxing');
  await expect(page).toHaveTitle(/九星气学/);

  // 书里的例子：1983-02-07 生，应龙，年亥八白、月寅二黑、日寅九紫
  await page.locator('#jx-birth').fill('1983-02-07');
  await expect(page.locator('#jx-who .beast')).toHaveText('应龙');
  await expect(page.locator('#jx-pillars')).toContainText('八白土星');
  await expect(page.locator('#jx-pillars')).toContainText('九紫火星');
  await expect(page.locator('#jx-z-guard')).toContainText('阿弥陀如来');
  // 往后十年哪条线去、回都通：总览里一年一行
  await expect(page.locator('#jx-z-years .out-row')).toHaveCount(10);

  await page.getByRole('tab', { name: '运势' }).click();
  await expect(page.locator('#jx-shape')).toContainText('应龙这一类的线');
  await expect(page.locator('#jx-scroller svg')).toBeVisible();

  await page.getByRole('tab', { name: '吉方位' }).click();
  await expect(page.locator('#jx-compass .cz')).toHaveCount(9);
  // 十年表：点一个去、回都通的月份，下面的八方就换到那个月，排得出一趟
  await expect(page.locator('#jx-years .year-row')).toHaveCount(10);
  await expect(page.locator('#jx-years .pill.ok').first()).toContainText('去、回都通');
  const monthChip = page.locator('#jx-years .chip.month:not(.past)').last();
  const [, startMonth, startDay] = (await monthChip.innerText()).match(/(\d+)月(\d+)日/);
  await monthChip.click();
  await expect(page.locator('#jx-from')).toHaveValue(new RegExp(`-${startMonth.padStart(2, '0')}-${startDay.padStart(2, '0')}$`));
  await expect(page.locator('#jx-dir-detail .trip').first()).toBeVisible();
  // 书里的一趟：2017-11-10 朝西北去，11-12 朝东南回。格子里和列表里都要说清哪天去、哪天回
  await page.locator('#jx-from').fill('2017-11-08');
  await page.locator('#jx-span').selectOption('30');
  const northwest = page.locator('#jx-compass .cz', { hasText: '西北' });
  await expect(northwest).toContainText('去 11月10日');
  await expect(northwest).toContainText('回 11月12日');
  await northwest.click();
  const firstTrip = page.locator('#jx-dir-detail .trip').first();
  await expect(firstTrip).toContainText('2017 年 11 月 10 日');
  await expect(firstTrip).toContainText('11 月 12 日');
  await expect(firstTrip).toContainText('住 2 晚');
  await page.locator('#jx-day').fill('2017-11-10');
  await expect(page.locator('#jx-dirs .dir-btn.pass')).toHaveText(/西北/);
  await expect(page.locator('#jx-why')).toContainText('回来要朝东南：11 月 12 日');

  await page.getByRole('tab', { name: '相性' }).click();
  await page.locator('#jx-other-birth').fill('1987-06-01');
  await expect(page.locator('#jx-x-pair')).toContainText('亥 与 卯：三合');

  await page.getByRole('tab', { name: '本命' }).click();
  await expect(page.locator('#jx-b-mix')).toContainText('1982 年的戌');

  // 页签不碰地址栏，仍然是 #/jiuxing
  await expect(page).toHaveURL(/#\/jiuxing$/);

  await page.getByRole('tab', { name: '总览' }).click();
  await page.getByRole('button', { name: '复制文字摘要' }).click();
  const copied = await lastCopiedText(page);
  expect(copied).toContain('神兽：应龙');
  expect(copied).toContain('往后几年去、回都通的线');

  // 生日不写进本机
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => /^jx9-(name|birth|gender|other-)/.test(key)))).toEqual([]);

  await page.getByRole('button', { name: '返回首页' }).click();
  await expect(page.getByRole('button', { name: '进入紫微斗数专业排盘' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('九星气学：首页的工具卡能进，档案里的人可以直接选', async ({ page }) => {
  await skipWelcomeCover(page);
  // 一条编出来的八字档案
  await page.addInitScript(() => {
    window.localStorage.setItem('ziwei_archives_v1', JSON.stringify([
      { id: 'e2e-jiuxing', name: '甲某', gender: 'female', type: 'bazi', calendarType: 'solar', birthDate: '1990-6-15', solarDate: '1990-06-15', createdAt: 1, updatedAt: 1 },
    ]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /进入九星气学/ }).click();
  await expect(page).toHaveURL(/#\/jiuxing$/);
  await page.locator('#jx-profile').selectOption({ label: '甲某（1990-06-15）' });
  await expect(page.locator('#jx-name')).toHaveValue('甲某');
  await expect(page.locator('#jx-birth')).toHaveValue('1990-06-15');
  await expect(page.locator('#jx-gender')).toHaveValue('女');
  await expect(page.locator('#jx-who .beast')).toHaveText('青龙');
});

test('九星气学：生日可以按农历填，换成公历再算，和直接填公历是同一个结果', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await skipWelcomeCover(page);
  await page.goto('/#/jiuxing');

  // 默认按公历填，下面写出农历是哪天。
  const echo = page.locator('#jx-birth-echo');
  const yearNote = page.locator('#jx-birth-year-note');
  await expect(echo).toHaveText('农历是 1990 年五月廿三。');
  await expect(yearNote).toBeHidden();

  // 切到农历：公历那一格收起，三个下拉框摆在同一天上。
  const switcher = page.getByRole('group', { name: '出生日期按公历还是农历填' });
  await switcher.getByRole('button', { name: '农历' }).click();
  await expect(page.locator('#jx-birth')).toBeHidden();
  await expect(page.locator('#jx-birth-cap')).toHaveText('出生日期（农历）');
  const year = page.getByLabel('农历出生年', { exact: true });
  const month = page.getByLabel('农历出生月', { exact: true });
  const day = page.getByLabel('农历出生日', { exact: true });
  await expect(year).toHaveValue('1990');
  await expect(month).toHaveValue('5');
  await expect(day).toHaveValue('23');

  // 书里的例子按农历填：壬戌年腊月廿五 = 公历 1983-02-07，应龙。
  await year.selectOption('1982');
  await month.selectOption('12');
  await day.selectOption('25');
  await expect(echo).toHaveText('农历 1982 年十二月廿五，按公历 1983 年 2 月 7 日算。');
  // 这一天立春（2 月 4 日）已过、春节（2 月 13 日）未到：九星的年和农历的年差一年，另起一行说明。
  await expect(yearNote).toHaveText('这一天立春已到，九星按亥年算；农历还没过年，仍是壬戌年（狗年）。');
  await expect(page.locator('#jx-who .beast')).toHaveText('应龙');
  await expect(page.locator('#jx-pillars')).toContainText('八白土星');
  await expect(page.locator('#jx-pillars')).toContainText('九紫火星');

  // 闰月：2020 年有闰四月，闰四月初一是公历 5 月 23 日；换到没有闰四月的年份，退到四月。
  await year.selectOption('2020');
  await expect(month.locator('option')).toHaveCount(13);
  await month.selectOption({ label: '闰四月' });
  await day.selectOption('1');
  await expect(echo).toContainText('农历 2020 年闰四月初一，按公历 2020 年 5 月 23 日算。');
  await expect(yearNote).toBeHidden();
  await year.selectOption('2021');
  await expect(month.locator('option')).toHaveCount(12);
  await expect(month).toHaveValue('4');

  // 切回公历：那一格里就是换算出来的日子。
  await switcher.getByRole('button', { name: '公历' }).click();
  await expect(page.locator('#jx-birth')).toBeVisible();
  await expect(page.locator('#jx-birth')).toHaveValue('2021-05-12');
  await expect(echo).toHaveText('农历是 2021 年四月初一。');

  // 换出来的公历超出能算的范围：说明原因，不出结果。
  await switcher.getByRole('button', { name: '农历' }).click();
  await year.selectOption('1900');
  await month.selectOption('1');
  await day.selectOption('1');
  await expect(echo).toContainText('不在 1900 年 2 月 5 日到 2060 年之间');
  await expect(yearNote).toBeHidden();
  await expect(page.locator('#jx-who')).toContainText('公历、农历都可以');

  // 公历那一格没有能用的日子时切到农历：下拉框摆在 1990 年正月初一上，页面就按这一天算，两边说的是同一天。
  await switcher.getByRole('button', { name: '公历' }).click();
  await expect(page.locator('#jx-birth')).toHaveValue('');
  await expect(echo).toBeHidden();
  await page.locator('#jx-birth').fill('1900-01-20'); // 早于能算的范围：不写农历是哪天
  await expect(echo).toBeHidden();
  await switcher.getByRole('button', { name: '农历' }).click();
  await expect(year).toHaveValue('1990');
  await expect(month).toHaveValue('1');
  await expect(day).toHaveValue('1');
  await expect(echo).toHaveText('农历 1990 年正月初一，按公历 1990 年 1 月 27 日算。');
  // 反过来的情形：春节已过、立春（2 月 4 日）未到。
  await expect(yearNote).toHaveText('这一天立春未到，九星按巳年算；农历已经过了年，是庚午年（马年）。');
  await expect(page.locator('#jx-who .beast')).toBeVisible();
  await expect(page.locator('#jx-pillars')).toContainText('巳');

  // 对方的生日同样可以按农历填。
  await year.selectOption('1982');
  await month.selectOption('12');
  await day.selectOption('25');
  await page.getByRole('tab', { name: '相性' }).click();
  await page.getByRole('group', { name: '对方的出生日期按公历还是农历填' }).getByRole('button', { name: '农历' }).click();
  await page.getByLabel('对方的农历出生年').selectOption('1987');
  await page.getByLabel('对方的农历出生月').selectOption('5');
  await page.getByLabel('对方的农历出生日').selectOption('6');
  await expect(page.locator('#jx-other-birth-echo')).toHaveText('对方农历 1987 年五月初六，按公历 1987 年 6 月 1 日算。');
  await expect(page.locator('#jx-x-pair')).toContainText('亥 与 卯：三合');

  // 只记住「用农历填」这个习惯，生日本身不写进本机。
  expect(await page.evaluate(() => window.localStorage.getItem('jx9-cal'))).toBe('lunar');
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => /^jx9-(name|birth|gender|other-)/.test(key)))).toEqual([]);
  expect(errors).toEqual([]);
});

test('九星气学：手机上农历的下拉框不出框，换算出来的那一行紧跟在生日下面', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await skipWelcomeCover(page);
  await page.goto('/#/jiuxing');
  const echo = page.locator('#jx-birth-echo');
  await expect(echo).toHaveText('农历是 1990 年五月廿三。');
  await page.getByRole('group', { name: '出生日期按公历还是农历填' }).getByRole('button', { name: '农历' }).click();
  await page.getByLabel('农历出生年', { exact: true }).selectOption('2020');
  await page.getByLabel('农历出生月', { exact: true }).selectOption({ label: '闰四月' });
  await expect(echo).toContainText('农历 2020 年闰四月');

  const rect = async (selector) => page.locator(selector).boundingBox();
  const card = await rect('#jx-birth-box');
  const [yearBox, monthBox, dayBox] = [await rect('#jx-birth-ly'), await rect('#jx-birth-lm'), await rect('#jx-birth-ld')];
  // 年单占一行（带干支和生肖，字多），月、日并排在下一行，都在卡片里面。
  expect(Math.abs(yearBox.width - card.width)).toBeLessThanOrEqual(1);
  expect(monthBox.y).toBeGreaterThanOrEqual(yearBox.y + yearBox.height);
  expect(Math.abs(monthBox.y - dayBox.y)).toBeLessThanOrEqual(1);
  expect(dayBox.x).toBeGreaterThanOrEqual(monthBox.x + monthBox.width);
  expect(dayBox.x + dayBox.width).toBeLessThanOrEqual(card.x + card.width + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // 换算出来的那一行在生日和性别之间，不隔着别的格子；九星的年和农历的年差一年时，说明紧跟在它下面。
  await page.getByLabel('农历出生年', { exact: true }).selectOption('1982');
  await page.getByLabel('农历出生月', { exact: true }).selectOption('12');
  await page.getByLabel('农历出生日', { exact: true }).selectOption('25');
  await expect(page.locator('#jx-birth-year-note')).toContainText('立春已到');
  const box = await rect('#jx-birth-box');
  const [line, note, gender] = [await rect('#jx-birth-echo'), await rect('#jx-birth-year-note'), await rect('#jx-gender')];
  expect(line.y).toBeGreaterThanOrEqual(box.y + box.height);
  expect(note.y).toBeGreaterThanOrEqual(line.y + line.height);
  expect(note.y + note.height).toBeLessThanOrEqual(gender.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('九星试验：没填生日的，先看一遍演示，不进账；按「去填生日」就带到那一格', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await skipWelcomeCover(page);
  await page.clock.install({ time: new Date('2026-12-31T12:00:00+08:00') });
  await page.goto('/#/jiuxing');
  await page.getByRole('tab', { name: '试验' }).click();
  const bars = page.locator('#jx-trial-bars');
  const trialKept = () => page.evaluate(() => window.localStorage.getItem('jx9-trial'));
  await page.clock.pauseAt(new Date('2026-12-31T12:01:00+08:00')); // 一步一步放，不靠抢时间
  await expect(page.locator('#jx-trial-steps li')).toHaveText([/点它在你家的哪一边/, /平常是 50 次/, /各满 30 次/]);

  await page.getByRole('button', { name: '先看一遍怎么玩' }).click();
  await expect(page.locator('#jx-trial-pick')).toHaveText(/^第 1 次：.+，好方向，6 点出了 \d+ 次$/);
  await expect(page.locator('#jx-trial-go')).toBeDisabled();
  await page.clock.runFor(1200);
  await expect(page.locator('#jx-trial-pick')).toHaveText(/^第 2 次：.+，坏方向，6 点出了 \d+ 次$/);
  await expect(page.locator('#jx-h-trial-sum')).toHaveText('攒了多少次（演示）');
  await page.clock.runFor(12_000);
  await expect(bars).toContainText(/好方向\s*30 \/ 30 次/);
  await expect(bars).toContainText(/坏方向\s*30 \/ 30 次/);
  await expect(page.locator('#jx-trial-said')).toHaveText('演完了，刚才的不算进你的账。轮到你了：先填你的生日。');
  expect(await trialKept()).toBeNull();
  await page.getByRole('button', { name: '收起演示' }).click();
  await expect(page.locator('#jx-h-trial-sum')).toHaveText('攒了多少次');
  await expect(bars).toContainText(/好方向\s*0 \/ 30 次/);

  // 演到一半不看了，也不留东西。
  await page.getByRole('button', { name: '先看一遍怎么玩' }).click();
  await page.clock.runFor(2500);
  await page.getByRole('button', { name: '不看了' }).click();
  await page.clock.runFor(5000);
  await expect(bars).toContainText(/好方向\s*0 \/ 30 次/);
  expect(await trialKept()).toBeNull();

  await page.getByRole('button', { name: '去填生日' }).click();
  await expect(page.locator('#jx-birth')).toBeFocused();
  expect(errors).toEqual([]);
});

test('九星试验：掷骰子当场有结果，一天一边只按一次；生日不存，再来还接得上；能抄走、贴回、从头来', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await skipWelcomeCover(page);
  await captureClipboard(page);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+08:00'));
  await page.goto('/#/jiuxing');
  await page.getByRole('tab', { name: '试验' }).click();
  const go = page.locator('#jx-trial-go');
  const compass = page.getByRole('group', { name: '你现在在家的哪一边？点一下' });
  // 资料还是示例的，不拿它分好坏。
  await expect(go).toHaveText('去填生日');
  await expect(compass.locator('.cz.pass')).toHaveCount(0);

  // 1985 年生，本命六白：这一天只有西北三盘都通。
  await page.locator('#jx-birth').fill('1985-07-01');
  await expect(compass.locator('.cz.pass')).toHaveText(/西北\s*好方向/);
  await expect(go).toBeDisabled();
  await compass.getByRole('button', { name: /^西北/ }).click();
  await expect(page.locator('#jx-trial-pick')).toHaveText('西北：好方向，年、月、日三张盘都通。');
  await go.click();
  await expect(page.locator('#jx-trial-said')).toHaveText(/^西北边，好方向：掷 300 次，6 点出了 \d+ 次。/);
  await expect(go).toHaveText('西北边今天按过了');
  await expect(go).toBeDisabled();
  await compass.getByRole('button', { name: /^北/ }).click();
  await expect(page.locator('#jx-trial-pick')).toContainText('北：坏方向');
  await go.click();
  await expect(page.locator('#jx-trial-verdict')).toHaveText('两边都满 30 次再看，现在的高低多半是碰巧。');
  // 条子上的数和按出来的一样。
  const runs = await page.evaluate(() => JSON.parse(window.localStorage.getItem('jx9-trial')).runs.map(({ direction, picks }) => [direction, picks.length, [...picks].filter((face) => face === '6').length]));
  expect(runs.map(([direction, count]) => [direction, count])).toEqual([['西北', 300], ['北', 300]]);
  await expect(page.locator('#jx-trial-bars .good')).toContainText(`1 / 30 次6 点平均出 ${runs[0][2]}.0 次，平常是 50 次`);
  await expect(page.locator('#jx-trial-bars .bad')).toContainText(`1 / 30 次6 点平均出 ${runs[1][2]}.0 次，平常是 50 次`);

  // 第二天再来：生日没有存，账还在，接着按。
  expect(await page.evaluate(() => JSON.stringify(window.localStorage))).not.toContain('1985');
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00+08:00'));
  await page.reload();
  await page.getByRole('tab', { name: '试验' }).click();
  await expect(page.locator('#jx-trial-star')).toHaveText('这本账按本命六白记的，不用再填生日。');
  await compass.getByRole('button', { name: /^北/ }).click();
  await expect(go).toHaveText('我到北边了，掷骰子');

  // 抄走，清掉，贴回来。
  await page.locator('#jx-p-shiyan summary', { hasText: '换手机怎么办' }).click();
  await page.getByRole('button', { name: '抄走记录' }).click();
  await expect(page.locator('#jx-trial-kept')).toContainText('已复制 2 次记录');
  const text = await lastCopiedText(page);
  await page.locator('#jx-trial-clear').click();
  await expect(page.locator('#jx-trial-clear')).toHaveText('真的全清掉？再按一次');
  await page.locator('#jx-trial-clear').click();
  await expect(page.locator('#jx-trial-verdict')).toHaveText('还没有记录。两边都要攒：只去好方向，没有东西可比。');
  await page.getByLabel('贴回来').fill('乱贴的');
  await page.getByRole('button', { name: '放回这台设备' }).click();
  await expect(page.locator('#jx-trial-kept')).toContainText('没有认出记录');
  await page.getByLabel('贴回来').fill(text);
  await page.getByRole('button', { name: '放回这台设备' }).click();
  await expect(page.locator('#jx-trial-kept')).toHaveText('放回来了，添了 2 次。');
  await expect(page.locator('#jx-trial-bars')).toContainText(/好方向1 \/ 30 次.+坏方向1 \/ 30 次/);
  expect(errors).toEqual([]);
});

test('九星试验换成福彩 3D：开奖前能撤，第二天才能填开奖号；不推号码，写明对过历史开奖没有用', async ({ page }) => {
  await skipWelcomeCover(page);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+08:00'));
  await page.goto('/#/jiuxing');
  await page.locator('#jx-birth').fill('1985-07-01');
  await page.getByRole('tab', { name: '试验' }).click();
  await page.locator('#jx-p-shiyan summary', { hasText: '拿真的开奖号来对' }).click();
  await page.getByRole('button', { name: '换成福彩 3D' }).click();
  await expect(page.locator('#jx-trial-demo')).toBeHidden();
  const compass = page.getByRole('group', { name: '你现在在家的哪一边？点一下' });
  const press = async (name) => {
    await compass.getByRole('button', { name }).click();
    await page.locator('#jx-trial-go').click();
  };
  await press(/^西北/);
  await expect(page.locator('#jx-trial-said')).toHaveText('记下了：西北边，好方向。12 月 31 日晚上开奖，第二天来填开奖号。');
  await press(/^南/);
  const input = page.getByLabel('12 月 31 日的开奖号');
  await expect(input).toBeDisabled();
  await expect(page.locator('#jx-trial-wait')).toContainText('好方向 1 次，坏方向 1 次，还没开');
  // 按错了，开奖前撤得掉。
  await page.locator('#jx-p-shiyan summary', { hasText: '全部记录' }).click();
  await page.locator('#jx-trial-log .draw', { hasText: '南，坏方向' }).getByRole('button', { name: '撤掉' }).click();
  await expect(page.locator('#jx-trial-wait')).toContainText('好方向 1 次，坏方向 0 次');

  await page.clock.setFixedTime(new Date('2027-01-01T09:00:00+08:00'));
  await page.reload();
  await page.getByRole('tab', { name: '试验' }).click();
  await input.fill('82');
  await page.getByRole('button', { name: '保存' }).click();
  await expect(page.locator('#jx-trial-said')).toHaveText('开奖号是三个数，例如 824。');
  await input.fill('824');
  await page.getByRole('button', { name: '保存' }).click();
  await expect(page.locator('#jx-trial-wait-box')).toBeHidden();
  const hits = await page.evaluate(() => [...JSON.parse(window.localStorage.getItem('jx9-trial')).runs[0].picks].filter((digit, i) => digit === '824'[i % 3]).length);
  await expect(page.locator('#jx-trial-bars .good')).toContainText(`平均对上 ${hits}.0 个，平常是 30 个`);

  await page.locator('#jx-p-shiyan summary', { hasText: '九星能推彩票号码吗' }).click();
  await expect(page.locator('#jx-trial-lottery')).toContainText('推不了，已经对过了');
  await expect(page.locator('#jx-trial-lottery li')).toHaveText([/日星是几就猜几：拿回 49.3 元/, /拿回 50.2 元/, /拿回 48.0 元/, /梅花易数.+拿回 48.9 元/, /拿回 52.7 元/, '闭着眼睛随便猜：平均拿回 50 元']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
