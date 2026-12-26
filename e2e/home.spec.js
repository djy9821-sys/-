import { expect, test } from '@playwright/test';
import { captureClipboard, lastCopiedText, skipWelcomeCover } from './helpers.js';

test('每次打开网站都先放封面：点进去后首页可通往各个工具，刷新不重放，再打开一次又会放', async ({ page, context }) => {
  await captureClipboard(page);
  await page.goto('/');
  await expect(page).toHaveTitle(/古书派/);
  // 封面只有两扇门：问命（进首页）与藏经阁。
  const cover = page.locator('.welcome-cover');
  await expect(cover.getByRole('button')).toHaveCount(2);
  await cover.getByRole('button', { name: /^问命/ }).click();
  await expect(page.getByRole('button', { name: '进入紫微斗数专业排盘' })).toBeVisible();

  await page.getByRole('button', { name: /八字排盘/ }).first().click();
  await expect(page).toHaveURL(/#\/bazi$/);
  await expect(page.locator('.bazi-landing__start')).toBeVisible();

  // 同一个标签页里回到首页、刷新：这一次已经点进来过，不重放，免得用着用着又被挡住。
  await page.goto('/');
  await expect(page.locator('.welcome-cover')).toBeHidden();
  await expect(page.getByRole('button', { name: '进入紫微斗数专业排盘' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.welcome-cover')).toBeHidden();

  // 再打开一次网站（新的标签页）：封面又放一遍。以前的版本在本机记了「看过」，也不再跳过。
  const again = await context.newPage();
  await again.addInitScript(() => {
    try {
      window.localStorage.setItem('gushupai-welcome-cover-seen-v1', 'seen');
    } catch {
      // 忽略
    }
  });
  await again.goto('/');
  await expect(again.locator('.welcome-cover').getByRole('button')).toHaveCount(2);
  await again.locator('.welcome-cover').getByRole('button', { name: /^藏经阁/ }).click();
  await expect(again).toHaveURL(/#\/cangjing$/);
  await again.close();
});

test('浅链接直达各功能且不显示封面', async ({ page }) => {
  await skipWelcomeCover(page);
  for (const [hash, pattern] of [
    ['#/liuyao', '六爻起卦设置'],
    ['#/archive', /共 \d+ 条命盘|档案里还没有命盘/],
    ['#/about', /关于|隐私/],
  ]) {
    await page.goto(`/${hash}`);
    await expect(page.locator('.welcome-cover')).toBeHidden();
    await expect(typeof pattern === 'string' ? page.getByRole('region', { name: pattern }) : page.getByRole('heading', { name: pattern }).first()).toBeVisible();
  }
});

test('首页最上面一排是全部工具：九星气学不用往下翻、不用点「更多」就能进', async ({ page }) => {
  await skipWelcomeCover(page);
  await page.goto('/');
  const tools = page.getByRole('navigation', { name: '全部工具' });
  await expect(tools.getByRole('button')).toHaveText([/紫微斗数$/, /八字排盘$/, /六爻起卦$/, /九星气学$/, /藏经阁$/]);

  // 这一排在第一屏里，不用滚动。
  const jiuxing = tools.getByRole('button', { name: '九星气学' });
  const box = await jiuxing.boundingBox();
  expect(box.y + box.height).toBeLessThan(page.viewportSize().height);

  await jiuxing.click();
  await expect(page).toHaveURL(/#\/jiuxing$/);
  await expect(page.locator('#jx-birth')).toBeVisible();

  // 六爻、藏经阁同样一点就到。
  await page.goto('/');
  await tools.getByRole('button', { name: '六爻起卦' }).click();
  await expect(page).toHaveURL(/#\/liuyao$/);
  await page.goto('/');
  await tools.getByRole('button', { name: '藏经阁' }).click();
  await expect(page).toHaveURL(/#\/cangjing/);
});

test('首页紫微简报：每一层说的是《紫微斗数全书》的原话，点书名翻到藏经阁那一条；「几层一起看」能切换', async ({ page }) => {
  await skipWelcomeCover(page);
  await captureClipboard(page);
  // 档案里存着一张自己的紫微盘（生辰是编的）：1990-01-01 子时，农历己巳年。
  await page.addInitScript(() => {
    try {
      if (window.localStorage.getItem('ziwei_archives_v1')) return;
      window.localStorage.setItem('ziwei_archives_v1', JSON.stringify([{
        id: 'e2e-self', type: 'ziwei', name: '阿明', gender: 'male', calendarType: 'solar', birthDate: '1990-01-01', solarDate: '1990-01-01',
        timeHour: 0, group: 'self', note: '', createdAt: 1, updatedAt: 1, data: {},
      }]));
    } catch {
      // 无痕模式下忽略
    }
  });
  await page.clock.setFixedTime(new Date('2026-12-26T12:30:00+08:00'));
  await page.goto('/');

  const brief = page.locator('.fortune-brief');
  const reading = brief.getByTestId('fortune-reading');
  const blocks = reading.getByTestId('fortune-block');
  const tabs = brief.getByRole('group', { name: '选择运势时间层' });
  await expect(brief.getByRole('heading', { name: '阿明的今日运势' })).toBeVisible();

  // 没有出处的关键词、事业财务四格、宜与慎都拿掉了。
  await expect(brief.getByLabel('运势关键词')).toHaveCount(0);
  await expect(brief.getByLabel('事业、财务、关系与身心提示')).toHaveCount(0);
  await expect(brief.getByLabel('当下参考')).toHaveCount(0);

  // 今日：书上不单断一天，只说走到哪一宫、宫里有什么星，引「五者参详」一句。
  await expect(blocks).toHaveCount(1);
  await expect(blocks.first().getByRole('heading')).toHaveText('今天（农历冬月十八）流日走到你的子女宫。');
  await expect(blocks.first()).toHaveAttribute('data-tone', 'mixed');
  await expect(blocks.first()).toContainText('吉凶星都有');
  await expect(blocks.first()).toContainText('这一宫主星是天同（平）；吉星有文昌，凶星有铃星。');
  await expect(blocks.first()).toContainText('「更须看月值恶杀，日值恶杀，加凑大小岁月日时五者参详吉凶推断」');
  await expect(blocks.first()).toContainText('书上没有单独断一天吉凶的话');

  // 几层一起看：大限、小限、流年、流月、流日、流时各一行；点「流月」就切到今月。
  const layers = reading.getByTestId('fortune-layers');
  await expect(layers.locator('li')).toHaveText([/大限子女宫吉凶都有/, /小限疾厄宫逢吉/, /流年仆役宫逢吉/, /流月官禄宫逢凶/, /流日子女宫吉凶星都有/, /流时田宅宫有凶星/]);
  await expect(layers.getByRole('button', { name: /流日/ })).toHaveAttribute('aria-pressed', 'true');
  await layers.getByRole('button', { name: /流月/ }).click();
  await expect(tabs.getByRole('button', { name: '今月运势' })).toHaveAttribute('aria-pressed', 'true');
  await expect(brief.getByRole('heading', { name: '阿明的今月运势' })).toBeVisible();

  // 今月：斗君走到官禄宫，宫里有陀罗，引凶的那半句；点书名在当前页翻到藏经阁那一条。
  await expect(blocks.first().getByRole('heading')).toHaveText('这个月（农历冬月）斗君走到你的官禄宫。');
  await expect(blocks.first()).toHaveAttribute('data-tone', 'bad');
  const quote = blocks.first().getByTestId('fortune-quote');
  await expect(quote).toHaveCount(1);
  await expect(quote).toContainText('「逢凶忌财官不显达，有劳禄奔波」');
  await expect(quote).toContainText('逢凶星、化忌，财官不显达，有劳碌奔波。');
  await quote.getByRole('button', { name: /《紫微斗数全书》·论官禄·斗君/ }).click();
  const reader = page.getByTestId('cangjing-reader');
  await expect(reader).toBeVisible();
  await expect(reader.locator('.cjg-tiao.is-flash')).toContainText('斗君遇吉其年月财官旺，逢凶忌财官不显达，有劳禄奔波。');
  await page.goBack();
  await expect(reader).toBeHidden();
  await expect(brief.getByRole('heading', { name: '阿明的今月运势' })).toBeVisible();

  // 今年：太岁走到午宫（仆役宫），天梁、禄存在书上的吉星名单里；己年生人另有一句；再看当年的斗君。
  await tabs.getByRole('button', { name: '今年运势' }).click();
  await expect(blocks).toHaveCount(2);
  const taisui = reading.locator('[data-block="taisui"]');
  await expect(taisui.getByRole('heading')).toHaveText('今年丙午，太岁走到午宫，是你的仆役宫。');
  await expect(taisui).toContainText('逢吉');
  await expect(taisui).toContainText('午宫里的天梁、禄存，书上列在吉星一边。');
  await expect(taisui.getByTestId('fortune-quote')).toHaveCount(2);
  await expect(taisui).toContainText('「便断其年人财兴旺，婚姻喜事重重」');
  await expect(taisui).toContainText('你是己年生人，午宫有天梁：');
  await expect(taisui).toContainText('「紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心」');
  const doujun = reading.locator('[data-block="doujun"]');
  await expect(doujun.getByRole('heading')).toHaveText('今年的斗君（正月）落在你的迁移宫。');
  await expect(doujun).toContainText('「遇凶杀动中有口舌」');
  // 引出来的话里没有官非、孝服、疾病。
  await expect(reading).not.toContainText(/官非|官灾|孝服|疾病/);
  await expect(reading).toContainText('还没有像八字那样拿古书里的命例验过');

  // 为什么这样看：这一宫的星、吉星凶星照哪一条点的名。
  const evidence = reading.locator('details.fortune-evidence');
  await evidence.locator('summary').click();
  await expect(evidence).toContainText('主星 天梁（庙）化科；辅星 禄存');
  await expect(evidence).toContainText('吉星、凶星照书上点的名');
  await expect(evidence).toContainText('「若限内有擎羊陀罗火铃空劫忌星为伴，成败不一」');

  // 分享：带书上的原话和出处，不带姓名、生辰。
  await brief.getByRole('button', { name: '分享' }).click();
  const shared = await lastCopiedText(page);
  expect(shared).toContain('📅 今年运势 · 丙午');
  expect(shared).toContain('今年丙午，太岁走到午宫，是仆役宫。逢吉。');
  expect(shared).toContain('书上说：「便断其年人财兴旺，婚姻喜事重重」（《紫微斗数全书》·论太岁小限星辰庙陷遇十二宫中吉凶·午宫所值吉凶星）');
  expect(shared).not.toMatch(/阿明|1990/);

  // 手机上不出横向滚动条。
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
