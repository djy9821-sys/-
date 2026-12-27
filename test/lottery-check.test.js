import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LunarUtil, Solar } from 'lunar-javascript';
import JX from '../src/utils/jiuxing/core.js';
import { solarToLunar } from '../src/utils/jiuxing/lunarDate.js';
import { dayOfIso, isoOf, LOTTERY_CHECK } from '../src/utils/jiuxing/trial.js';
import { castByTime } from '../src/utils/liuyaoCast.js';

/**
 * 九星、干支推不推得出彩票号码：拿历史开奖去对。分两回。
 *
 * 头一回，五条规矩和过线的标准（五条一起看，每条碰巧的机会不到 1% 才算）都是取开奖以前写死的：
 * 1. 3D：当天日星是几，就多出几；2. 3D：日星五行配的两个数多出（河图：一六水、二七火、三八木、四九金、五零土）；
 * 3. 3D：日干配的数多出（甲三乙八丙七丁二戊五己零庚九辛四壬一癸六）；4、5. 双色球蓝球、红球：尾数属日星五行的多出。
 *
 * 第二回换成好懂的账，写在页面上：每期百位、十位、个位各猜一个数，一个数 2 元，猜中拿 10 元，看每花 100 元拿回几元。
 */
const file = JSON.parse(readFileSync(new URL('./golden/lottery-draws.json', import.meta.url), 'utf8'));
const unpack = ({ from, draws }, width) => {
  const text = draws.join('');
  const out = [];
  let dn = dayOfIso(from);
  for (let i = 0; i < text.length;) {
    let gap;
    if (text[i] === '(') { const end = text.indexOf(')', i); gap = Number(text.slice(i + 1, end)); i = end + 1; } else { gap = parseInt(text[i], 36); i += 1; }
    dn += gap;
    out.push({ dn, balls: [...text.slice(i, i + width)].map((digit) => parseInt(digit, 36)) });
    i += width;
  }
  return out;
};
const D3 = unpack(file.d3, 3);
/** 头一回五条：对上的百分比，瞎猜该有的百分比。写在 docs/试过没收的规则.md。 */
const RULES = [
  ['3D，当天日星是几就多出几', 9.85, 10],
  ['3D，日星五行配的两个数多出', 19.15, 20],
  ['3D，日干配的数多出', 10.04, 10],
  ['双色球蓝球，尾数属日星五行的多出', 19.61, 19.44],
  ['双色球红球，尾数属日星五行的多出', 19.67, 19.53],
];
const SSQ = unpack(file.ssq, 7).map(({ dn, balls }) => ({ dn, red: balls.slice(0, 6), blue: balls[6] }));

const ELEMENT = ['', '水', '土', '木', '木', '土', '金', '金', '土', '火'];
const PAIR = { 水: [1, 6], 火: [2, 7], 木: [3, 8], 金: [4, 9], 土: [5, 0] };
const STEM_DIGIT = [3, 8, 7, 2, 5, 0, 9, 4, 1, 6];
const starOf = (dn) => JX.dayStarInfo(dn).star;
const pairOf = (dn) => PAIR[ELEMENT[starOf(dn)]];
const stemOf = (dn) => (((dn - JX.dayNumber(2021, 1, 16)) % 10) + 10) % 10;
/** 1 到 most 号球里，尾数在 pair 里的占多少。 */
const shareOf = (most, pair) => Array.from({ length: most }, (_, i) => i + 1).filter((ball) => pair.includes(ball % 10)).length / most;

const digits = (setOf, base) => {
  const n = D3.length * 3;
  return { n, hits: D3.reduce((sum, { dn, balls }) => sum + balls.filter((ball) => setOf(dn).includes(ball)).length, 0), mean: n * base, variance: n * base * (1 - base) };
};
const balls = (countOf, most, each) => SSQ.reduce((sum, draw) => {
  const share = shareOf(most, pairOf(draw.dn));
  return { n: sum.n + each, hits: sum.hits + countOf(draw), mean: sum.mean + each * share, variance: sum.variance + each * share * (1 - share) * ((most - each) / (most - 1)) };
}, { n: 0, hits: 0, mean: 0, variance: 0 });

test('开奖数据：一期不重，号码都在范围里', () => {
  assert.equal(D3.length, LOTTERY_CHECK.draws);
  assert.equal(SSQ.length, 2106);
  for (const [list, last] of [[D3, '2026-12-26'], [SSQ, '2026-12-24']]) {
    assert.equal(new Set(list.map(({ dn }) => dn)).size, list.length);
    assert.equal(list.at(-1).dn, dayOfIso(last));
  }
  assert.deepEqual(D3.at(-1).balls, [8, 2, 4]);
  assert.deepEqual(SSQ.at(-1), { dn: dayOfIso('2026-12-24'), red: [4, 13, 19, 22, 23, 29], blue: 13 });
  assert.ok(D3.every((draw) => draw.balls.every((ball) => ball >= 0 && ball <= 9)));
  assert.ok(SSQ.every(({ red, blue }) => new Set(red).size === 6 && red.every((ball) => ball >= 1 && ball <= 33) && blue >= 1 && blue <= 16));
});

test('头一回：五条规矩没有一条过线，手册里写的百分比对得上', () => {
  const results = [
    digits((dn) => [starOf(dn)], 0.1),
    digits(pairOf, 0.2),
    digits((dn) => [STEM_DIGIT[stemOf(dn)]], 0.1),
    balls(({ dn, blue }) => (pairOf(dn).includes(blue % 10) ? 1 : 0), 16, 1),
    balls(({ dn, red }) => red.filter((ball) => pairOf(dn).includes(ball % 10)).length, 33, 6),
  ];
  results.forEach(({ n, hits, mean, variance }, i) => {
    const [text, share, base] = RULES[i];
    assert.equal(Number(((100 * hits) / n).toFixed(2)), share, text);
    assert.equal(Number(((100 * mean) / n).toFixed(2)), base, text);
    assert.ok(Math.abs((hits - mean) / Math.sqrt(variance)) < 2.576, text);
  });
});

test('照第二条每期买 8 注的账对得上，和随便挑两个数差不多', () => {
  const wins = D3.filter(({ dn, balls: drawn }) => drawn.every((ball) => pairOf(dn).includes(ball))).length;
  assert.deepEqual([D3.length * 16, wins, wins * 1040, Math.round(D3.length * 0.2 ** 3)], [77_616, 40, 41_600, 39]);
});

const BRANCH_DIGIT = [1, 0, 3, 8, 5, 2, 7, 0, 9, 4, 5, 6]; // 河图：子一亥六、寅三卯八、巳二午七、申九酉四、辰戌五、丑未十（当作 0）
const branchOf = (dn) => (((dn - JX.dayNumber(2021, 1, 16)) % 12) + 12) % 12;
const lunarDayOf = (dn) => solarToLunar(isoOf(dn)).day;
const noonOf = (dn) => { const [y, m, d] = JX.ymdOf(dn); return new Date(y, m - 1, d, 12); };
/** 每天猜的三个数（百位、十位、个位），次序和 LOTTERY_CHECK.ways 一样。 */
const WAYS = [
  (dn) => Array(3).fill(starOf(dn)),
  (dn) => Array(3).fill(STEM_DIGIT[stemOf(dn)]),
  (dn) => Array(3).fill(BRANCH_DIGIT[branchOf(dn)]),
  (dn) => { const { upperIndex, lowerIndex, movingPosition } = castByTime(noonOf(dn)); return [upperIndex, lowerIndex, movingPosition]; },
  (dn) => Array(3).fill(lunarDayOf(dn) % 10),
];

test('第二回：每花 100 元拿回几元，页面上写的对得上；没有一条回得了本', () => {
  assert.equal(LOTTERY_CHECK.chance, (100 * 10 * 0.1) / 2);
  assert.equal(LOTTERY_CHECK.ways.length, WAYS.length);
  WAYS.forEach((guess, i) => {
    const hits = D3.reduce((sum, { dn, balls: drawn }) => sum + guess(dn).filter((digit, k) => digit === drawn[k]).length, 0);
    const { text, back } = LOTTERY_CHECK.ways[i];
    assert.equal(Number(((100 * hits * 10) / (D3.length * 3 * 2)).toFixed(1)), back, text);
    assert.ok(back < 55, text);
  });
});

test('日支、农历日子和排盘库的一样；农历那条在 3D 里偏多，换到双色球反而比瞎猜少', () => {
  for (const { dn } of D3.filter((_, i) => i % 97 === 0)) {
    const lunar = Solar.fromYmd(...JX.ymdOf(dn)).getLunar();
    assert.equal(LunarUtil.ZHI.indexOf(lunar.getDayZhi()) - 1, branchOf(dn));
    assert.equal(lunar.getDay(), lunarDayOf(dn));
  }
  const sum = SSQ.reduce((acc, { dn, red, blue }) => {
    const tail = [lunarDayOf(dn) % 10];
    return { hits: acc.hits + [...red, blue].filter((ball) => tail.includes(ball % 10)).length, mean: acc.mean + 6 * shareOf(33, tail) + shareOf(16, tail) };
  }, { hits: 0, mean: 0 });
  assert.equal(sum.hits, 1410);
  assert.equal(Math.round(sum.mean), 1476);
});
