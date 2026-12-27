// 九星气学「试验」页签：好方向灵不灵，自己试。怎么算、怎么记在 utils/jiuxing/trial.js，这里只管画。
import JX from '../../utils/jiuxing/core.js';
import {
  canUndo, dayOf, dayOfIso, drawDateOf, emptyTrial, exportTrial, goodDaysFrom, hitsOf, importTrial, isGoodRun, isPressed, LOTTERY_CHECK, pressTrial,
  readTrial, setDraw, tallyTrial, TRIAL_KINDS, TRIAL_SIZE, trialVerdict, undoRun, waitingDraws,
} from '../../utils/jiuxing/trial.js';

const GRID = ['西北', '北', '东北', '西', null, '东', '西南', '南', '东南']; // 上北下南
const LAYERS = ['年盘', '月盘', '日盘'];
const WORDS = {
  dice: {
    lead: '不用花钱。走到那边按一下，手机掷 300 次骰子，数 6 点出几次。好方向、坏方向都按，两边一比就知道。',
    act: '掷 300 次',
    base: '竖线是瞎掷的 16.7%：六面里的一面，谁来掷都是这么多。两边都满 30 次，16.7% 和 18.2% 这么小的差别也看得出来。',
    note: (side) => `按了 ${side.runs} 次，${side.n.toLocaleString('en-US')} 回里出了 ${side.hits.toLocaleString('en-US')} 个 6 点`,
    kind: '把骰子换成福彩 3D 的开奖号：按一下机选 100 注，第二天填开奖号，看对上几个数。不用真买，道理和掷骰子一样。两样各记各的账。',
    swap: '换成福彩 3D',
  },
  d3: {
    lead: '不用真买。走到那边按一下，机选 100 注福彩 3D，开奖后填开奖号，看对上几个数。好方向、坏方向都按，两边一比就知道。',
    act: '机选 100 注',
    base: '竖线是瞎猜的 10%：每个位置十个数里的一个，谁来挑都是这么多。这是对上一个数的机会，不是中奖率，三个数全对才中奖。两边都满 30 次，10% 和 11.3% 这么小的差别也看得出来。',
    note: (side) => `开过奖的 ${side.runs} 次，${side.n.toLocaleString('en-US')} 个数里对上 ${side.hits.toLocaleString('en-US')} 个`,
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
    const cell = button('', 'cz', () => { direction = name; say(''); renderPick(); });
    cell.append(el('span', 'name', name), mark);
    cells.set(name, { cell, mark });
    return cell;
  }));

  const renderPick = () => {
    const star = starOf(); const today = dayOf(); const words = WORDS[trial.kind]; const own = getStar();
    shownDay = today;
    middle.replaceChildren(el('span', 'head', dateText(today)), el('span', 'name', star ? JX.STAR_NAMES[star].slice(0, 2) : '—'), el('span', 'head', star ? '你的本命星' : '还没填生日'));
    for (const [name, { cell, mark }] of cells) {
      const good = star !== null && JX.judge(today, name, star).pass;
      cell.className = `cz${good ? ' pass' : ''}`; cell.setAttribute('aria-pressed', String(name === direction));
      mark.textContent = star === null ? '' : good ? '好' : '坏';
    }
    const pick = $('trial-pick'); pick.textContent = '';
    const go = $('trial-go'); const done = star !== null && direction !== null && isPressed(trial, { direction });
    go.disabled = star === null || direction === null || done;
    if (star === null) { go.textContent = '先把最上面的生日改成你的'; $('trial-next').textContent = ''; $('trial-star').hidden = true; return; }
    if (direction === null) {
      go.textContent = '先点你在家的哪一边';
      pick.textContent = JX.DIRECTIONS.some((name) => JX.judge(today, name, star).pass) ? '绿的是好方向，别的是坏方向。' : '今天没有好方向，可以先去坏方向按。';
    } else {
      const { pass, boards } = JX.judge(today, direction, star);
      pick.append(el('b', '', direction), `：${pass ? '好方向，年、月、日三张盘都通。' : `坏方向，${boards.map((board, i) => (board.pass ? null : `${LAYERS[i]}${board.affliction ? `犯${board.affliction}` : '不是调和星'}`)).filter(Boolean).join('，')}。`}`);
      go.textContent = done ? `${direction}边今天按过了` : `我到${direction}边了，${words.act}`;
    }
    const days = goodDaysFrom(star, today + 1).map(({ dn, directions }) => `${dateText(dn)} ${directions.join('、')}`);
    $('trial-next').textContent = `往后的好日子：${days.join('；')}。`;
    // 生日不写进本机，再来的时候上面是示例；给别人看盘时上面是别人。都说清这本账按哪颗星记的。
    $('trial-star').hidden = !trial.star || own === trial.star;
    $('trial-star').textContent = trial.star ? `这本账按本命${JX.STAR_NAMES[trial.star].slice(0, 2)}记的，${own ? '上面的资料换成别人也不变' : '不用再填生日'}。` : '';
  };

  const press = () => {
    const star = starOf(); if (star === null || direction === null) return;
    const made = pressTrial(trial, { star, direction }); if (!made) { renderPick(); return; }
    const { run } = made; const side = `${direction}，${isGoodRun(run) ? '好' : '坏'}方向`;
    save(made.trial);
    if (run.kind === 'd3') { say(`记下了：${side}，等 ${dayText(run.date)}开奖。第一注 ${run.picks.slice(0, 3)}。`); return; }
    // 300 回里 6 点该有 50 次，九成五落在 38 到 62 次之间，另外半成在外头：两种都是碰巧，别让人当成灵验
    const hits = hitsOf(trial, run);
    say(`${side}：6 点出了 ${hits} 次。瞎掷该有 50 次左右，${hits >= 38 && hits <= 62 ? '单看一回，38 到 62 次都平常' : `这么${hits > 62 ? '多' : '少'}的，二十回里也会碰上一回，不算什么`}。`);
  };

  const renderSum = () => {
    const tally = tallyTrial(trial); const words = WORDS[trial.kind]; const { base } = TRIAL_KINDS[trial.kind];
    $('trial-verdict').textContent = trialVerdict(tally).text;
    $('trial-base').textContent = words.base;
    $('trial-bars').replaceChildren(...[['好方向', tally.good, 'good'], ['坏方向', tally.bad, 'bad']].map(([name, side, cls]) => {
      const bar = el('div', `bar ${cls}`); const line = el('div', 'line'); const fill = el('i'); const mark = el('u');
      fill.style.width = `${Math.min(100, ((side.rate ?? 0) / (2 * base)) * 100)}%`; mark.style.left = '50%';
      line.append(fill, mark);
      bar.append(el('b', '', name), el('span', 'rate', side.rate === null ? '—' : `${(100 * side.rate).toFixed(1)}%`), line, el('span', 'hint', side.runs ? words.note(side) : '还没有'));
      return bar;
    }));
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
    $('trial-lead').textContent = words.lead; $('trial-kind-text').textContent = words.kind; $('trial-kind').textContent = words.swap; $('trial-step-draw').hidden = trial.kind !== 'd3';
  };
  const render = () => { renderKind(); renderPick(); renderWait(); renderSum(); renderLog(); $('trial-clear').disabled = !trial.runs.length; };

  $('trial-go').addEventListener('click', press);
  $('trial-kind').addEventListener('click', () => { say(''); save({ ...trial, kind: trial.kind === 'dice' ? 'd3' : 'dice' }); $('h-trial').scrollIntoView({ block: 'start' }); });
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

  const lottery = $('trial-lottery');
  const { d3, ssq, rules, spent, wins, back, chanceWins } = LOTTERY_CHECK; const num = (n) => n.toLocaleString('en-US');
  const rows = el('ul'); rules.forEach(({ text, share, base }) => rows.append(el('li', '', `${text}：对上 ${share}%，瞎猜 ${base}%。`)));
  lottery.append(
    el('p', '', `推不了，已经对过了。规矩先写死，再拿中国福彩网 2013 年 1 月到 2026 年 12 月 26 日的开奖去对：3D ${num(d3)} 期，双色球 ${num(ssq)} 期。`), rows,
    el('p', '', `五条没有一条过线，差得最多的那条还是少中。照它每期买 8 注，一共花 ${num(spent)} 元，中 ${wins} 次，收回 ${num(back)} 元；随便挑号码，平均也中 ${chanceWins} 次。`),
    el('p', 'hint', '百分比是对上一个数的机会，不是中奖率。号码是摇出来的，换什么办法挑，机会都一样，别为了这个多买。'),
  );

  // 隔天再翻回来，今天已经不是刚才那一天了
  const onShow = () => { if (document.visibilityState === 'visible' && shownDay !== null && shownDay !== dayOf()) render(); };
  document.addEventListener('visibilitychange', onShow);
  return { render, destroy: () => document.removeEventListener('visibilitychange', onShow) };
}
