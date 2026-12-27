import test from 'node:test';
import assert from 'node:assert/strict';
import JX from '../src/utils/jiuxing/core.js';
import {
  canUndo, dayOf, dayOfIso, demoTrial, drawDayOf, emptyTrial, exportTrial, goodDaysFrom, hitsOf, importTrial, isGoodRun, isoOf, isPressed, pressTrial, randomPicks,
  readTrial, setDraw, tallyTrial, TRIAL_NEED, TRIAL_SIZE, trialVerdict, undoRun, waitingDraws,
} from '../src/utils/jiuxing/trial.js';

/** 北京时间的一刻。 */
const at = (text) => Date.parse(`${text}+08:00`);
/** 假的随机数：每次都给同一个字节。 */
const constant = (byte) => (bytes) => bytes.fill(byte);
const press = (trial, options) => pressTrial(trial, options).trial;

test('今天按北京时间算；晚上 9 点以后按的，等下一天开奖', () => {
  assert.equal(isoOf(dayOf(at('2026-12-27T00:00:00'))), '2026-12-27');
  assert.equal(isoOf(dayOf(at('2026-12-26T23:59:59'))), '2026-12-26');
  assert.equal(isoOf(drawDayOf(at('2026-12-27T20:59:59'))), '2026-12-27');
  assert.equal(isoOf(drawDayOf(at('2026-12-27T21:00:00'))), '2026-12-28');
  assert.equal(dayOfIso('2026-2-3'), null);
});

test('随机的数个数对、范围对，凑不成整倍数的字节扔掉，每个数出现得一样多', () => {
  const dice = randomPicks('dice');
  assert.match(dice, /^[1-6]{300}$/);
  assert.match(randomPicks('d3'), /^\d{300}$/);
  // 0 到 255 轮着给：骰子只收 252 以下的，3D 只收 250 以下的，每个数正好一样多。
  let next = 0;
  const roll = (bytes) => bytes.map(() => { const value = next; next = (next + 1) % 256; return value; });
  for (const [kind, faces] of [['dice', '123456'], ['d3', '0123456789']]) {
    const count = Object.fromEntries([...faces].map((face) => [face, 0]));
    next = 0;
    let all = '';
    while (all.length < 63_000) all += randomPicks(kind, roll);
    for (const face of all) count[face] += 1;
    const share = Object.values(count).map((n) => n / all.length);
    assert.ok(Math.max(...share) - Math.min(...share) < 0.003, `${kind} ${share}`);
  }
});

test('按一次：好坏现算，不存；同一天同一边只许按一次，第二天、别的边可以', () => {
  // 本命三碧，2026-12-30 只有东北三盘都通。
  const now = at('2026-12-30T12:00:00');
  assert.deepEqual(JX.DIRECTIONS.filter((direction) => JX.judge(dayOf(now), direction, 3).pass), ['东北']);
  assert.equal(pressTrial(emptyTrial(), { direction: '东北', now }), null); // 本命星还没定
  const { trial, run } = pressTrial(emptyTrial(), { star: 3, direction: '东北', now, fill: constant(5) });
  assert.equal(trial.star, 3);
  assert.equal(run.day, '2026-12-30');
  assert.equal(run.picks, '6'.repeat(TRIAL_SIZE));
  assert.equal('good' in run, false);
  assert.equal(isGoodRun(run), true);
  assert.equal(hitsOf(trial, run), 300);
  assert.equal(isPressed(trial, { direction: '东北', now }), true);
  assert.equal(pressTrial(trial, { direction: '东北', now }), null);
  assert.equal(isGoodRun(press(trial, { direction: '南', now }).runs[1]), false);
  assert.equal(press(trial, { direction: '东北', now: at('2026-12-31T00:01:00') }).runs.length, 2);
  // 换成 3D 是另一本账。
  assert.equal(press({ ...trial, kind: 'd3' }, { direction: '东北', now }).runs.length, 2);
  assert.equal(pressTrial(trial, { direction: '上', now }), null);
});

test('对 3D：开奖前能撤，开了才能填；填了数对上几个；没开奖的往后顺延；填错了能改', () => {
  const now = at('2026-12-30T12:00:00');
  let trial = press({ ...emptyTrial(), kind: 'd3' }, { star: 3, direction: '东北', now, fill: constant(8) }); // 全是 8
  const [run] = trial.runs;
  assert.equal(run.date, '2026-12-30');
  assert.equal(hitsOf(trial, run), null);
  assert.equal(canUndo(trial, run, now), true);
  assert.equal(undoRun(trial, run.id, now).runs.length, 0);
  assert.equal(setDraw(trial, '2026-12-30', '824', now), null); // 还没开
  assert.deepEqual(waitingDraws(trial, now), [{ date: '2026-12-30', good: 1, bad: 0, opened: false }]);

  const later = at('2026-12-31T09:00:00');
  assert.equal(canUndo(trial, run, later), false);
  assert.equal(undoRun(trial, run.id, later).runs.length, 1);
  assert.equal(waitingDraws(trial, later)[0].opened, true);
  assert.equal(setDraw(trial, '2026-12-30', '82', later), null);
  trial = setDraw(trial, '2026-12-30', '8 2 4', later);
  assert.deepEqual(trial.draws, { '2026-12-30': { n: '824' } });
  assert.equal(hitsOf(trial, run), 100); // 只有百位对得上
  assert.deepEqual(waitingDraws(trial, later), []);

  trial = setDraw(trial, '2026-12-30', null, later);
  assert.equal(hitsOf(trial, run), null);
  trial = setDraw(trial, '2026-12-30', 'none', later);
  assert.deepEqual(waitingDraws(trial, later), [{ date: '2026-12-31', good: 1, bad: 0, opened: false }]);
});

/** 编一本账：每边 count 次，碰上的比例照给的来。 */
const ledger = (count, goodShare, badShare) => {
  const runs = [];
  let dn = dayOfIso('2027-01-01');
  let good = 0;
  let bad = 0;
  const picks = (share) => '6'.repeat(Math.round(TRIAL_SIZE * share)).padEnd(TRIAL_SIZE, '1');
  for (; good < count || bad < count; dn += 1) {
    const day = isoOf(dn);
    const pass = JX.DIRECTIONS.filter((direction) => JX.judge(dn, direction, 5).pass);
    const other = JX.DIRECTIONS.find((direction) => !pass.includes(direction));
    if (pass.length && good < count) { good += 1; runs.push({ id: `g-${day}`, kind: 'dice', at: dn, day, date: day, direction: pass[0], star: 5, picks: picks(goodShare) }); }
    if (bad < count) { bad += 1; runs.push({ id: `b-${day}`, kind: 'dice', at: dn, day, date: day, direction: other, star: 5, picks: picks(badShare) }); }
  }
  return { ...emptyTrial(), star: 5, runs };
};

test('两边都满 30 次才下结论；没差别、好方向多、坏方向多各说各的；差得多了提醒先去少的那一边', () => {
  assert.equal(trialVerdict(tallyTrial(emptyTrial())).state, 'empty');
  const few = tallyTrial(ledger(TRIAL_NEED - 1, 0.3, 0.1));
  assert.deepEqual([few.good.runs, few.bad.runs], [29, 29]);
  assert.equal(trialVerdict(few).state, 'few');
  assert.match(trialVerdict({ good: { ...few.good, all: 2, runs: 2 }, bad: few.bad }).text, /下一次先去好方向/);

  const same = tallyTrial(ledger(TRIAL_NEED, 0.17, 0.16));
  assert.equal(same.good.n, TRIAL_NEED * TRIAL_SIZE);
  assert.equal(trialVerdict(same).state, 'same');
  assert.equal(trialVerdict(tallyTrial(ledger(TRIAL_NEED, 0.19, 0.17))).state, 'more');
  assert.equal(trialVerdict(tallyTrial(ledger(TRIAL_NEED, 0.17, 0.19))).state, 'less');
});

test('抄走、贴回：一条不少；和本机的合在一起，同一天同一边只留一条；认不得的丢掉', () => {
  const now = at('2026-12-30T12:00:00');
  const here = press(emptyTrial(), { star: 3, direction: '东北', now, fill: constant(5) });
  const there = press(press(emptyTrial(), { star: 3, direction: '东北', now, fill: constant(0) }), { direction: '南', now, fill: constant(0) });
  const text = exportTrial(there);
  assert.match(text, /^古书派 方向试验记录\n/);
  assert.deepEqual(importTrial(text, emptyTrial()), { trial: { ...there, kind: 'dice' }, added: 2 });
  const { trial, added } = importTrial(text, here);
  assert.equal(added, 1);
  assert.equal(trial.runs.find((run) => run.direction === '东北').picks, '6'.repeat(TRIAL_SIZE)); // 本机的优先
  assert.equal(importTrial('随便什么字', here), null);
  assert.equal(importTrial('{"runs":[{"id":"x"}]}', here), null);

  const [run] = here.runs;
  const dirty = { v: 1, star: 12, kind: 'roulette', runs: [run, run, null, { ...run, id: 'bad day', day: '2026-13' }, { ...run, day: '2026-12-31', picks: '7'.repeat(300) }], draws: { '2026-12-30': { n: '82' }, 'x': { none: true }, '2026-12-29': { none: true, extra: '<b>' } } };
  assert.deepEqual(readTrial(JSON.stringify(dirty)), { v: 1, star: null, kind: 'dice', runs: [run], draws: { '2026-12-29': { none: true } } });
  assert.deepEqual(readTrial('坏的'), emptyTrial());
});

test('演示的那本账：30 个好日子，好、坏方向各按一次，日子一天天往后；不碰人家的账', () => {
  const now = at('2026-12-27T12:00:00');
  for (const star of [1, 4, 9]) {
    const { runs, star: kept, kind } = demoTrial(star, { now });
    assert.deepEqual([runs.length, kept, kind], [2 * TRIAL_NEED, star, 'dice']);
    assert.deepEqual(goodDaysFrom(star, dayOf(now), TRIAL_NEED).map(({ dn }) => isoOf(dn)), runs.filter((_, i) => i % 2 === 0).map(({ day }) => day));
    runs.forEach((run, i) => { assert.equal(isGoodRun(run), i % 2 === 0); assert.match(run.picks, /^[1-6]{300}$/); });
    const { good, bad } = tallyTrial(demoTrial(star, { now }));
    assert.deepEqual([good.runs, bad.runs], [TRIAL_NEED, TRIAL_NEED]);
  }
});

test('往后的好日子和逐日判的一样；九颗本命星满 30 个好日子，快的两个月，慢的七个多月', () => {
  const from = dayOfIso('2026-12-27');
  const spans = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((star) => {
    const days = goodDaysFrom(star, from, TRIAL_NEED);
    assert.equal(days.length, TRIAL_NEED);
    days.forEach(({ dn, directions }) => directions.forEach((direction) => assert.equal(JX.judge(dn, direction, star).pass, true)));
    return days.at(-1).dn - from + 1;
  });
  assert.equal(Math.min(...spans), 53);
  assert.equal(Math.max(...spans), 231);
});
