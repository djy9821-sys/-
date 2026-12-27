import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import JX from '../src/utils/jiuxing/core.js';
import { dayOfIso, LOTTERY_CHECK } from '../src/utils/jiuxing/trial.js';

/**
 * 九星、干支推不推得出彩票号码：拿历史开奖去对。五条规矩和过线的标准（五条一起看，每条碰巧的机会不到 1% 才算）都是取开奖以前写死的：
 * 1. 3D：当天日星是几，就多出几；2. 3D：日星五行配的两个数多出（河图：一六水、二七火、三八木、四九金、五零土）；
 * 3. 3D：日干配的数多出（甲三乙八丙七丁二戊五己零庚九辛四壬一癸六）；4、5. 双色球蓝球、红球：尾数属日星五行的多出。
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
  assert.equal(D3.length, LOTTERY_CHECK.d3);
  assert.equal(SSQ.length, LOTTERY_CHECK.ssq);
  for (const [list, last] of [[D3, '2026-12-26'], [SSQ, '2026-12-24']]) {
    assert.equal(new Set(list.map(({ dn }) => dn)).size, list.length);
    assert.equal(list.at(-1).dn, dayOfIso(last));
  }
  assert.deepEqual(D3.at(-1).balls, [8, 2, 4]);
  assert.deepEqual(SSQ.at(-1), { dn: dayOfIso('2026-12-24'), red: [4, 13, 19, 22, 23, 29], blue: 13 });
  assert.ok(D3.every((draw) => draw.balls.every((ball) => ball >= 0 && ball <= 9)));
  assert.ok(SSQ.every(({ red, blue }) => new Set(red).size === 6 && red.every((ball) => ball >= 1 && ball <= 33) && blue >= 1 && blue <= 16));
});

test('五条规矩没有一条过线，页面上写的百分比对得上', () => {
  const results = [
    digits((dn) => [starOf(dn)], 0.1),
    digits(pairOf, 0.2),
    digits((dn) => [STEM_DIGIT[stemOf(dn)]], 0.1),
    balls(({ dn, blue }) => (pairOf(dn).includes(blue % 10) ? 1 : 0), 16, 1),
    balls(({ dn, red }) => red.filter((ball) => pairOf(dn).includes(ball % 10)).length, 33, 6),
  ];
  results.forEach(({ n, hits, mean, variance }, i) => {
    const { text, share, base } = LOTTERY_CHECK.rules[i];
    assert.equal(Number(((100 * hits) / n).toFixed(2)), share, text);
    assert.equal(Number(((100 * mean) / n).toFixed(2)), base, text);
    assert.ok(Math.abs((hits - mean) / Math.sqrt(variance)) < 2.576, text);
  });
});

test('照第二条每期买 8 注的账对得上，和随便挑两个数差不多', () => {
  const wins = D3.filter(({ dn, balls: drawn }) => drawn.every((ball) => pairOf(dn).includes(ball))).length;
  assert.equal(wins, LOTTERY_CHECK.wins);
  assert.equal(D3.length * 16, LOTTERY_CHECK.spent);
  assert.equal(wins * 1040, LOTTERY_CHECK.back);
  assert.equal(Math.round(D3.length * 0.2 ** 3), LOTTERY_CHECK.chanceWins);
});
