/**
 * 方向试验：好方向到底灵不灵，让人自己验。到了某一边按一下，随机出 300 个数，记下来；
 * 好方向、坏方向各攒满 30 次，再比哪边碰上的多。只管算和记，不管画（页面在 components/jiuxing/jiuxingTrial.js）。
 *
 * 两种随机：
 * - dice 掷骰子：300 次里数 6 点，瞎掷是六分之一，当场就有结果；
 * - d3 对福彩 3D：机选 100 注（300 个数），等开奖了填开奖号，同一个位置一样的算对上，瞎猜是十分之一。不用真买，也不推号码。
 *
 * 好坏照九星择方的判法（core.js 的 judge）：年、月、日三张盘都通才算好方向。判法是死的，所以记录里不存好坏，用的时候现算，改不了。
 * 一天里同一边只许按一次；对开奖号的，开奖以后不能撤。规矩先定死，结果才算数。
 * 记录只存在本机，不存生日，只存本命星是第几颗。
 */
import JX from './core.js';

/** 按一次出几个数；每边满几次才下结论。 */
export const TRIAL_SIZE = 300;
export const TRIAL_NEED = 30;
export const TRIAL_KINDS = Object.freeze({
  dice: Object.freeze({ faces: 6, first: 1, base: 1 / 6 }),
  d3: Object.freeze({ faces: 10, first: 0, base: 1 / 10 }),
});
/** 3D 每晚 21:15 开奖，21 点以后按的算下一期（北京时间）。 */
const CLOSE_HOUR = 21;
const DAY_MS = 86_400_000;
/** 两边相差到这个地步，碰巧的机会不到 5%。 */
const CLEAR = 1.96;

const pad = (n) => String(n).padStart(2, '0');
export const isoOf = (dn) => { const [y, m, d] = JX.ymdOf(dn); return `${y}-${pad(m)}-${pad(d)}`; };
export const dayOfIso = (text) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? ''); return m ? JX.dayNumber(Number(m[1]), Number(m[2]), Number(m[3])) : null; };

/** 今天是哪一天（北京时间，和九星页别处一致），以及这时候按下去等的是哪一天开奖。 */
export const dayOf = (now = Date.now()) => Math.floor((now + 8 * 3_600_000) / DAY_MS);
export const drawDayOf = (now = Date.now()) => dayOf(now) + (new Date(now + 8 * 3_600_000).getUTCHours() >= CLOSE_HOUR ? 1 : 0);

const isStar = (value) => Number.isInteger(value) && value >= 1 && value <= 9;
const isPicks = (kind, value) => typeof value === 'string' && value.length === TRIAL_SIZE && (kind === 'dice' ? /^[1-6]+$/ : /^\d+$/).test(value);

/** 从系统的随机数里取：凑不成整倍数的那几个扔掉，免得有的数多出一点。fill 只在测试里换。 */
export const randomPicks = (kind, fill = (bytes) => globalThis.crypto.getRandomValues(bytes)) => {
  const { faces, first } = TRIAL_KINDS[kind];
  const limit = 256 - (256 % faces);
  let out = '';
  while (out.length < TRIAL_SIZE) {
    for (const byte of fill(new Uint8Array(TRIAL_SIZE))) {
      if (byte < limit && out.length < TRIAL_SIZE) out += (byte % faces) + first;
    }
  }
  return out;
};

export const emptyTrial = () => ({ v: 1, star: null, kind: 'dice', runs: [], draws: {} });

/** 存着的、贴回来的都先过一遍：认不得的丢掉，重复的留一条。 */
const cleanTrial = (value) => {
  const trial = emptyTrial();
  if (!value || typeof value !== 'object') return trial;
  if (isStar(value.star)) trial.star = value.star;
  if (value.kind in TRIAL_KINDS) trial.kind = value.kind;
  const seen = new Set();
  for (const run of Array.isArray(value.runs) ? value.runs : []) {
    const { id, kind, at, day, date, direction, star, picks } = run ?? {};
    const ok = typeof id === 'string' && /^[\w-]{4,40}$/.test(id) && kind in TRIAL_KINDS && Number.isFinite(at)
      && dayOfIso(day) !== null && dayOfIso(date) !== null && JX.DIRECTIONS.includes(direction) && isStar(star) && isPicks(kind, picks);
    const key = `${kind}|${day}|${direction}`;
    if (!ok || seen.has(key)) continue;
    seen.add(key);
    trial.runs.push({ id, kind, at, day, date, direction, star, picks });
  }
  trial.runs.sort((a, b) => a.at - b.at);
  for (const [date, draw] of Object.entries(value.draws && typeof value.draws === 'object' ? value.draws : {})) {
    if (dayOfIso(date) === null) continue;
    if (/^\d{3}$/.test(draw?.n ?? '')) trial.draws[date] = { n: draw.n }; else if (draw?.none === true) trial.draws[date] = { none: true };
  }
  return trial;
};
export const readTrial = (text) => { try { return cleanTrial(JSON.parse(text)); } catch { return emptyTrial(); } };

/** 抄走、贴回：换手机用。贴回来的和现有的合在一起，同一天同一边的只留一条，本机已有的优先。 */
const HEAD = '古书派 方向试验记录';
export const exportTrial = (trial) => `${HEAD}\n${JSON.stringify(trial)}`;
export const importTrial = (text, trial) => {
  const at = String(text ?? '').indexOf('{');
  if (at < 0) return null;
  const other = readTrial(String(text).slice(at));
  if (!other.runs.length) return null;
  const merged = cleanTrial({ ...trial, star: trial.star ?? other.star, runs: [...trial.runs, ...other.runs], draws: { ...other.draws, ...trial.draws } });
  return { trial: merged, added: merged.runs.length - trial.runs.length };
};

export const isGoodRun = (run) => JX.judge(dayOfIso(run.day), run.direction, run.star)?.pass === true;
export const isPressed = (trial, { kind = trial.kind, direction, now = Date.now() }) => trial.runs.some((run) => run.kind === kind && run.direction === direction && run.day === isoOf(dayOf(now)));

/** 按一次。这一天这一边按过了、本命星还没定的，返回 null。 */
export const pressTrial = (trial, { star = trial.star, direction, now = Date.now(), fill }) => {
  const { kind } = trial;
  if (!isStar(star) || !JX.DIRECTIONS.includes(direction) || isPressed(trial, { direction, now })) return null;
  const day = isoOf(dayOf(now));
  const run = { id: `${now.toString(36)}-${JX.DIRECTIONS.indexOf(direction)}${kind}`, kind, at: now, day, date: kind === 'd3' ? isoOf(drawDayOf(now)) : day, direction, star, picks: randomPicks(kind, fill) };
  return { trial: { ...trial, star, runs: [...trial.runs, run] }, run };
};

/** 等哪一天的开奖号：填过「这天没开奖」的往后顺延。 */
export const drawDateOf = (trial, run) => {
  let date = run.date;
  for (let k = 0; k < 60 && trial.draws[date]?.none; k += 1) date = isoOf(dayOfIso(date) + 1);
  return date;
};
/** 碰上几个；还没开奖的是 null。 */
export const hitsOf = (trial, run) => {
  if (run.kind === 'dice') return [...run.picks].filter((face) => face === '6').length;
  const n = trial.draws[drawDateOf(trial, run)]?.n;
  return n ? [...run.picks].filter((digit, i) => digit === n[i % 3]).length : null;
};
/** 开奖以前可以撤；掷骰子当场就有结果，不能撤。 */
export const canUndo = (trial, run, now = Date.now()) => run.kind === 'd3' && hitsOf(trial, run) === null && dayOfIso(drawDateOf(trial, run)) >= drawDayOf(now);
export const undoRun = (trial, id, now = Date.now()) => ({ ...trial, runs: trial.runs.filter((run) => run.id !== id || !canUndo(trial, run, now)) });

const isOpened = (date, now) => dayOfIso(date) < drawDayOf(now);
/** 填开奖号（三个数）、写明这天没开奖、或者清掉重填（value 给 null）。没开的那天不收。 */
export const setDraw = (trial, date, value, now = Date.now()) => {
  if (!isOpened(date, now)) return null;
  const draws = { ...trial.draws };
  if (value === null) delete draws[date];
  else if (value === 'none') draws[date] = { none: true };
  else {
    const n = String(value).replace(/\D/g, '');
    if (n.length !== 3) return null;
    draws[date] = { n };
  }
  return { ...trial, draws };
};
/** 还在等开奖号的，按哪天开奖归在一起，早的在前；opened 是已经开了、可以填了。 */
export const waitingDraws = (trial, now = Date.now()) => {
  const groups = new Map();
  for (const run of trial.runs) {
    if (run.kind !== 'd3' || hitsOf(trial, run) !== null) continue;
    const date = drawDateOf(trial, run);
    const group = groups.get(date) ?? { date, good: 0, bad: 0, opened: isOpened(date, now) };
    group[isGoodRun(run) ? 'good' : 'bad'] += 1;
    groups.set(date, group);
  }
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date));
};

/** 两边各按了几次（出了结果的）、一共几个数、碰上几个；all 连等开奖的也算。 */
export const tallyTrial = (trial, kind = trial.kind) => {
  const side = () => ({ all: 0, runs: 0, n: 0, hits: 0, rate: null });
  const tally = { good: side(), bad: side() };
  for (const run of trial.runs) {
    if (run.kind !== kind) continue;
    const at = tally[isGoodRun(run) ? 'good' : 'bad'];
    const hits = hitsOf(trial, run);
    at.all += 1;
    if (hits !== null) { at.runs += 1; at.n += TRIAL_SIZE; at.hits += hits; at.rate = at.hits / at.n; }
  }
  return tally;
};

/**
 * 说结论。两边没满 30 次的不下结论（few）；满了的看两边差多少：
 * same 没有差别；more 好方向多，碰巧到这个地步的机会不到 5%；less 坏方向反而多。
 */
export const trialVerdict = ({ good, bad }) => {
  if (!good.all && !bad.all) return { state: 'empty', text: '还没有记录。两边都要攒：只去好方向，没有东西可比。' };
  if (!good.runs && !bad.runs) return { state: 'empty', text: '记下了，等开奖。' };
  const next = Math.abs(good.all - bad.all) >= 2 ? `下一次先去${good.all > bad.all ? '坏' : '好'}方向。` : '';
  if (good.runs < TRIAL_NEED || bad.runs < TRIAL_NEED) {
    return { state: 'few', text: `两边都满 ${TRIAL_NEED} 次再看，现在的高低多半是碰巧。${next}` };
  }
  const pooled = (good.hits + bad.hits) / (good.n + bad.n);
  const z = (good.rate - bad.rate) / Math.sqrt(pooled * (1 - pooled) * (1 / good.n + 1 / bad.n));
  if (z >= CLEAR) return { state: 'more', text: '好方向多一些，碰巧到这个地步的机会不到 5%。先别急着信：办法不变，再攒一轮，还多才算数。' };
  if (z <= -CLEAR) return { state: 'less', text: '反过来了，坏方向的更多。方向的好坏没有帮上忙。' };
  return { state: 'same', text: '两边差不多，那一点差别碰巧就会有。看不出好方向更灵。' };
};

/** 从 dn 起（含当天）往后，三盘都通的日子和方向。 */
export const goodDaysFrom = (star, dn, count = 5, horizon = 400) => {
  const days = [];
  for (let at = dn; at < dn + horizon && days.length < count; at += 1) {
    const directions = JX.DIRECTIONS.filter((direction) => JX.judge(at, direction, star)?.pass);
    if (directions.length) days.push({ dn: at, directions });
  }
  return days;
};

/**
 * 演示用的一本账：从今天往后挑 30 个有好方向的日子，每天好、坏方向各按一次。数是真随机出来的，只是不等人走到。
 * 只在页面上放一遍，不存，不进人家的账。
 */
export const demoTrial = (star, { now = Date.now(), fill } = {}) => goodDaysFrom(star, dayOf(now), TRIAL_NEED).reduce((trial, { dn, directions }, i) => {
  const noon = dn * DAY_MS + 4 * 3_600_000; // 北京时间中午
  const others = JX.DIRECTIONS.filter((direction) => !directions.includes(direction));
  return [directions[0], others[i % others.length]].reduce((sum, direction) => pressTrial(sum, { star, direction, now: noon, fill }).trial, trial);
}, emptyTrial());

/**
 * 照几种玄学办法猜福彩 3D，拿历史开奖去对。每期百位、十位、个位各猜一个数，一个数 2 元，猜中拿 10 元（3D 的「1D」玩法）；
 * back 是每花 100 元拿回几元。十个数里猜一个，平均 10 次中 1 次，所以瞎猜平均拿回 50 元。
 * 开奖取自中国福彩网（2013 年 1 月到 2026 年 12 月 26 日，4,851 期），存在 test/golden/lottery-draws.json；
 * 几种办法怎么猜、数字怎么来，见 test/lottery-check.test.js，由它核对。
 */
export const LOTTERY_CHECK = Object.freeze({
  draws: 4851,
  chance: 50,
  ways: Object.freeze([
    Object.freeze({ text: '九星，当天日星是几就猜几', back: 49.3 }),
    Object.freeze({ text: '天干，猜当天日干配的数', back: 50.2 }),
    Object.freeze({ text: '地支，猜当天日支配的数', back: 48 }),
    Object.freeze({ text: '梅花易数，每天中午起一卦，照卦数猜', back: 48.9 }),
    Object.freeze({ text: '农历，初几就猜几', back: 52.7 }),
  ]),
});
