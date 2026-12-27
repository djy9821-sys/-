// 九星气学「试验」页签：好方向灵不灵，自己试。怎么算、怎么记在 utils/jiuxing/trial.js，这里只管画。
import JX from '../../utils/jiuxing/core.js';
import {
  canUndo, dayOf, dayOfIso, demoTrial, drawDateOf, emptyTrial, exportTrial, goodDaysFrom, hitsOf, importTrial, isGoodRun, isPressed, LOTTERY_CHECK, pressTrial,
  readTrial, setDraw, tallyTrial, TRIAL_NEED, TRIAL_SIZE, trialVerdict, undoRun, waitingDraws,
} from '../../utils/jiuxing/trial.js';

const GRID = ['西北', '北', '东北', '西', null, '东', '西南', '南', '东南']; // 上北下南
const LAYERS = ['年盘', '月盘', '日盘'];
const SAMPLE_STAR = 1; // 还没填生日的人看演示，拿一白来演
const GO_OUT = '平时出门，到了一个地方，点它在你家的哪一边。';
const COMPARE = `好方向、坏方向各满 ${TRIAL_NEED} 次，下面告诉你有没有差别。`;
const WORDS = {
  dice: {
    lead: '人到了好方向，手气真的会好一点吗？掷骰子就知道，不花钱。',
    steps: [GO_OUT, `按一下，手机替你掷 ${TRIAL_SIZE} 次骰子，看 6 点出几次。平常是 50 次。`, COMPARE],
    act: '掷骰子',
    average: (n) => `6 点平均出 ${n} 次，平常是 50 次`,
    kind: `把骰子换成福彩 3D 的开奖号：按一下随便出 ${TRIAL_SIZE} 个数，第二天填昨晚开的三个数，看对上几个。不用真买，道理和掷骰子一样。两样各记各的账。`,
    swap: '换成福彩 3D',
  },
  d3: {
    lead: '人到了好方向，彩票真的会多中吗？拿福彩 3D 的开奖号来对，不用真买。',
    steps: [GO_OUT, `按一下，手机随便出 ${TRIAL_SIZE} 个数。第二天来填昨晚开的三个数，平常对得上 30 个。`, COMPARE],
    act: `出 ${TRIAL_SIZE} 个数`,
    average: (n) => `平均对上 ${n} 个，平常是 30 个`,
    kind: '现在对的是福彩 3D 的开奖号。换回掷骰子，按一下当场就有结果。两样各记各的账。',
    swap: '换回掷骰子',
  },
};

/**
 * @param {object} view 九星页给的几样：$（按 id 找）、el（造元素）、store（本机存取）、
 *   getStar 返回上面资料里的本命星，资料还是示例或者没填好的返回 null
 */
export function createTrialPanel({ $, el, store, getStar }) {
  let trial = readTrial(store.get('trial') ?? '');
  let direction = null;
  let shownDay = null;
  let clearing = false;
  let demo = null; // 演示：{ trial, at: 演到第几次, done, timer }
  const drafts = {};
  const dateText = (dn) => { const [, m, d] = JX.ymdOf(dn); return `${m} 月 ${d} 日`; };
  const dayText = (date) => dateText(dayOfIso(date));
  const button = (text, cls, onClick) => { const node = el('button', cls, text); node.type = 'button'; node.addEventListener('click', onClick); return node; };
  const say = (text) => { $('trial-said').textContent = text; };
  /** 定了的本命星不跟着上面的资料变：给别人看盘时改了生日，自己的账不能跟着乱。 */
  const starOf = () => trial.star ?? getStar();
  const save = (next) => { trial = next; store.set('trial', JSON.stringify(trial)); render(); };

  // 八方格子只造一次，以后只改字和颜色
  const cells = new Map();
  const middle = el('div', 'cz mid');
  $('trial-compass').append(...GRID.map((name) => {
    if (!name) return middle;
    const mark = el('span', 'count');
    const cell = button('', 'cz', () => { direction = name; say(''); if (demo) { stopDemo(); render(); } else renderPick(); });
    cell.append(el('span', 'name', name), mark);
    cells.set(name, { cell, mark });
    return cell;
  }));

  const renderPick = () => {
    const playing = demo && !demo.done ? demo.trial.runs[demo.at - 1] : null; // 正在演的那一次
    const star = playing?.star ?? starOf(); const day = playing ? dayOfIso(playing.day) : dayOf(); const picked = playing?.direction ?? direction;
    shownDay = dayOf();
    middle.replaceChildren(el('span', 'head', dateText(day)), el('span', 'name', '家'), el('span', 'head', playing ? '演示' : star ? `本命${JX.STAR_NAMES[star].slice(0, 2)}` : ''));
    for (const [name, { cell, mark }] of cells) {
      const good = star !== null && JX.judge(day, name, star).pass;
      cell.className = `cz${good ? ' pass' : ''}`; cell.setAttribute('aria-pressed', String(name === picked));
      mark.textContent = star === null ? '' : good ? '好方向' : '坏方向';
    }
    const pick = $('trial-pick'); const go = $('trial-go'); const next = $('trial-next');
    pick.textContent = ''; next.hidden = true; $('trial-star').hidden = true;
    if (playing) {
      pick.textContent = `第 ${demo.at} 次：${picked}，${isGoodRun(playing) ? '好' : '坏'}方向，6 点出了 ${hitsOf(demo.trial, playing)} 次`;
      go.disabled = true; go.textContent = '演示中……';
      return;
    }
    if (star === null) { pick.textContent = '先填生日，才知道今天哪边好、哪边坏。'; go.disabled = false; go.textContent = '去填生日'; return; }
    const done = direction !== null && isPressed(trial, { direction });
    go.disabled = direction === null || done;
    if (direction === null) {
      go.textContent = '先点你在家的哪一边';
      pick.textContent = JX.DIRECTIONS.some((name) => JX.judge(day, name, star).pass) ? '绿的是好方向，别的是坏方向。' : '今天没有好方向。坏方向也一样要攒，照样可以按。';
    } else {
      const { pass, boards } = JX.judge(day, direction, star);
      pick.append(el('b', '', direction), `：${pass ? '好方向，年、月、日三张盘都通。' : `坏方向，${boards.map((board, i) => (board.pass ? null : `${LAYERS[i]}${board.affliction ? `犯${board.affliction}` : '不是调和星'}`)).filter(Boolean).join('，')}。`}`);
      go.textContent = done ? `${direction}边今天按过了` : `我到${direction}边了，${WORDS[trial.kind].act}`;
    }
    next.hidden = false; next.textContent = `往后的好日子：${goodDaysFrom(star, day + 1).map(({ dn, directions }) => `${dateText(dn)} ${directions.join('、')}`).join('；')}。`;
    // 生日不写进本机，再来的时候上面是示例；给别人看盘时上面是别人。都说清这本账按哪颗星记的。
    const own = getStar();
    $('trial-star').hidden = !trial.star || own === trial.star;
    $('trial-star').textContent = trial.star ? `这本账按本命${JX.STAR_NAMES[trial.star].slice(0, 2)}记的，${own ? '上面的资料换成别人也不变' : '不用再填生日'}。` : '';
  };

  /** 还没填生日：带到最上面那一格去，不让人对着死按钮。 */
  const toBirthday = () => {
    const box = ['birth', 'birth-ly'].map($).find((node) => node.offsetParent) ?? $('birth');
    box.scrollIntoView({ block: 'center' }); box.focus({ preventScroll: true });
  };

  const press = () => {
    const star = starOf(); if (star === null) { toBirthday(); return; }
    if (direction === null) return;
    const made = pressTrial(trial, { star, direction }); if (!made) { renderPick(); return; }
    const { run } = made; const side = `${direction}边，${isGoodRun(run) ? '好' : '坏'}方向`;
    stopDemo();
    save(made.trial);
    if (run.kind === 'd3') { say(`记下了：${side}。${dayText(run.date)}晚上开奖，第二天来填开奖号。`); return; }
    // 300 回里 6 点该有 50 次，九成五落在 38 到 62 次之间，另外半成在外头：两种都是碰巧，别让人当成灵验
    const hits = hitsOf(trial, run);
    say(`${side}：掷 ${TRIAL_SIZE} 次，6 点出了 ${hits} 次。${hits >= 38 && hits <= 62 ? '38 到 62 次都平常' : `这么${hits > 62 ? '多' : '少'}的，二十回里也会碰上一回，不算什么`}。`);
  };

  const renderSum = () => {
    const ledger = demo ? { ...demo.trial, runs: demo.trial.runs.slice(0, demo.at) } : trial;
    const tally = tallyTrial(ledger); const words = WORDS[ledger.kind];
    $('h-trial-sum').textContent = `攒了多少次${demo ? '（演示）' : ''}`;
    $('trial-verdict').textContent = trialVerdict(tally).text;
    $('trial-bars').replaceChildren(...[['好方向', tally.good, 'good'], ['坏方向', tally.bad, 'bad']].map(([name, side, cls]) => {
      const bar = el('div', `bar ${cls}`); const line = el('div', 'line'); const fill = el('i'); const waiting = side.all - side.runs;
      fill.style.width = `${Math.min(100, (side.runs / TRIAL_NEED) * 100)}%`; line.append(fill);
      const notes = [side.runs ? words.average((TRIAL_SIZE * side.rate).toFixed(1)) : '', waiting ? `还有 ${waiting} 次等开奖` : ''].filter(Boolean);
      bar.append(el('b', '', name), el('span', 'rate', `${side.runs} / ${TRIAL_NEED} 次`), line, el('span', 'hint', notes.join('，') || '还没有'));
      return bar;
    }));
  };

  // 演示：把两个多月的来回，几秒钟放一遍。头几次放慢，看得清；后面放快
  const renderDemo = () => { $('trial-demo').textContent = !demo ? '先看一遍怎么玩' : demo.done ? '收起演示' : '不看了'; renderPick(); renderSum(); };
  const stopDemo = () => { if (demo) clearTimeout(demo.timer); demo = null; };
  const endDemo = () => { demo.at = demo.trial.runs.length; demo.done = true; renderDemo(); say(`演完了，刚才的不算进你的账。轮到你了：${starOf() === null ? '先填你的生日。' : GO_OUT}`); };
  const stepDemo = () => {
    if (demo.at >= demo.trial.runs.length) { endDemo(); return; }
    demo.at += 1; renderDemo(); demo.timer = setTimeout(stepDemo, demo.at < 5 ? 1100 : 80);
  };
  const playDemo = () => {
    direction = null; say(''); demo = { trial: demoTrial(starOf() ?? SAMPLE_STAR), at: 1, done: false, timer: 0 };
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { endDemo(); return; }
    renderDemo(); $('h-trial-where').scrollIntoView({ block: 'start' }); demo.timer = setTimeout(stepDemo, 1100);
  };

  let drawnWait = '';
  const renderWait = () => {
    const groups = trial.kind === 'd3' ? waitingDraws(trial) : [];
    $('trial-wait-box').hidden = !groups.length;
    const key = JSON.stringify(groups); if (key === drawnWait) return; // 正在填的框不重画
    drawnWait = key;
    $('trial-wait').replaceChildren(...groups.map(({ date, good, bad, opened }) => {
      const row = el('div', 'draw'); const input = el('input'); const words = el('span', '', dayText(date));
      words.append(el('span', 'hint', `好方向 ${good} 次，坏方向 ${bad} 次${opened ? '' : '，还没开'}`));
      Object.assign(input, { type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', placeholder: '三个数', value: drafts[date] ?? '', disabled: !opened });
      input.setAttribute('aria-label', `${dayText(date)}的开奖号`);
      input.addEventListener('input', () => { drafts[date] = input.value; });
      const keep = () => { const next = setDraw(trial, date, input.value); if (!next) { say('开奖号是三个数，例如 824。'); input.focus(); return; } delete drafts[date]; save(next); };
      input.addEventListener('keydown', (event) => { if (event.key === 'Enter') keep(); });
      const done = button('保存', 'go', keep); done.disabled = !opened;
      row.append(words, input, done);
      if (opened) row.append(button('这天没开奖', 'jump', () => { const next = setDraw(trial, date, 'none'); if (next) save(next); }));
      return row;
    }));
  };

  const renderLog = () => {
    const runs = trial.runs.filter((run) => run.kind === trial.kind).reverse();
    $('trial-count').textContent = runs.length ? `${runs.length} 次` : '还没有';
    $('trial-log').replaceChildren(...runs.map((run) => {
      const row = el('div', 'draw'); const hits = hitsOf(trial, run); const words = el('span', '', `${dayText(run.day)}，${run.direction}，${isGoodRun(run) ? '好' : '坏'}方向`);
      const date = drawDateOf(trial, run);
      words.append(el('span', 'hint', run.kind === 'dice' ? `${TRIAL_SIZE} 回里 6 点出了 ${hits} 次` : hits === null ? `等 ${dayText(date)}开奖，第一注 ${run.picks.slice(0, 3)}` : `${dayText(date)}开 ${trial.draws[date].n}，${TRIAL_SIZE} 个数对上 ${hits} 个`));
      row.append(words);
      if (canUndo(trial, run)) row.append(button('撤掉', 'more', () => save(undoRun(trial, run.id))));
      else if (run.kind === 'd3' && hits !== null) row.append(button('开奖号填错了', 'jump', () => { drafts[date] = trial.draws[date].n; const next = setDraw(trial, date, null); if (next) save(next); }));
      return row;
    }));
  };

  const renderKind = () => {
    const words = WORDS[trial.kind];
    $('trial-lead').textContent = words.lead; $('trial-steps').replaceChildren(...words.steps.map((step) => el('li', '', step)));
    $('trial-kind-text').textContent = words.kind; $('trial-kind').textContent = words.swap; $('trial-demo').hidden = trial.kind !== 'dice';
  };
  const render = () => { renderKind(); renderDemo(); renderWait(); renderLog(); $('trial-clear').disabled = !trial.runs.length; };

  $('trial-go').addEventListener('click', press);
  $('trial-demo').addEventListener('click', () => { if (demo) { stopDemo(); say(''); renderDemo(); } else playDemo(); });
  $('trial-kind').addEventListener('click', () => { stopDemo(); say(''); save({ ...trial, kind: trial.kind === 'dice' ? 'd3' : 'dice' }); $('h-trial').scrollIntoView({ block: 'start' }); });
  const kept = (text) => { $('trial-kept').textContent = text; };
  $('trial-copy').addEventListener('click', () => {
    const text = exportTrial(trial); const box = $('trial-paste');
    const fallback = () => { box.value = text; box.focus(); box.select(); kept('这里不能直接写剪贴板。文字已经选中，按复制键带走。'); };
    try { navigator.clipboard.writeText(text).then(() => kept(`已复制 ${trial.runs.length} 次记录。发给自己，到新手机上贴回来。`), fallback); } catch { fallback(); }
  });
  $('trial-restore').addEventListener('click', () => {
    const got = importTrial($('trial-paste').value, trial);
    if (!got) { kept('没有认出记录。要整段贴，从「古书派 方向试验记录」开始。'); return; }
    save(got.trial); $('trial-paste').value = ''; kept(`放回来了，添了 ${got.added} 次。`);
  });
  // 清掉以前再问一遍：头一下只换字，第二下才清
  $('trial-clear').addEventListener('click', () => {
    if (!clearing) { clearing = true; $('trial-clear').textContent = '真的全清掉？再按一次'; return; }
    clearing = false; $('trial-clear').textContent = '从头来过';
    save({ ...emptyTrial(), kind: trial.kind }); direction = null; say(''); renderPick(); kept('清掉了。');
  });

  const { draws, chance, ways } = LOTTERY_CHECK; const list = el('ul', 'plain');
  ways.forEach(({ text, back }) => list.append(el('li', '', `${text}：拿回 ${back.toFixed(1)} 元`))); list.append(el('li', '', `闭着眼睛随便猜：平均拿回 ${chance} 元`));
  $('trial-lottery').append(
    el('p', '', `推不了，已经对过了。拿中国福彩网 2013 年 1 月到 2026 年 12 月 26 日的 3D 开奖，一共 ${draws.toLocaleString('en-US')} 期，每期照一个办法猜三个数，一个数 2 元，猜中拿 10 元。每花 100 元：`), list,
    el('p', '', '十个数里猜一个，平均 10 次中 1 次：花 20 元，拿回 10 元。换什么办法挑都是这个账，别为了这个多买。'),
    el('p', 'hint', '农历那条多一点，拿去双色球再对，反过来比瞎猜还少，是碰巧。'),
  );

  // 隔天再翻回来，今天已经不是刚才那一天了
  const onShow = () => { if (document.visibilityState === 'visible' && shownDay !== null && shownDay !== dayOf()) render(); };
  document.addEventListener('visibilitychange', onShow);
  // 换了生日、换了页签再回来，演完的那一遍就收起来
  const refresh = () => { if (demo?.done) { stopDemo(); say(''); } render(); };
  return { render: refresh, destroy: () => { stopDemo(); document.removeEventListener('visibilitychange', onShow); } };
}
