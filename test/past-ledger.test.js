import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBaziChart } from '../src/utils/baziChart.js';
import { judgeBaziPattern } from '../src/utils/baziPattern.js';
import { buildPastItems, pastRecordWith, pastToneOf } from '../src/utils/baziPastCheck.js';
import { favorBasisFor } from '../src/utils/baziReading.js';
import { buildBaziRecord } from '../src/utils/baziRecord.js';
import { analyzeStrength } from '../src/utils/baziStrength.js';
import {
  askableRecord, auditRecord, chanceOf, CLAIM_LABELS, describeClaim, describeLedger, LEDGER_MIN, ledgerText, rangeOf, summarizeLedger, tenthsOf,
} from '../src/utils/pastLedger.js';

const NOW = new Date('2026-12-26T12:00:00');
const flip = (tone) => (tone === 'good' ? 'bad' : 'good');

// 姓名、生辰都是编出来的。wrong：前几条照盘上反着答；其余照盘上答。
const makeRecord = (year, month, day, hourIndex, { wrong = 0, id = `r-${year}-${month}-${day}-${hourIndex}`, name = '某某', gender = 'male', answered = true, extra = {}, timeMode = 'shichen' } = {}) => {
  const form = { calendarType: 'solar', year, month, day, hourIndex, gender, daySect: 2, yearBoundary: 'lichun', timeMode };
  const chart = buildBaziChart(timeMode === 'unknown' ? { ...form, hourIndex: undefined } : form, NOW);
  const strength = analyzeStrength(chart);
  const { special } = judgeBaziPattern(chart, strength);
  const readings = { main: favorBasisFor(chart, strength, special, 'main'), alt: favorBasisFor(chart, strength, special, 'alt') };
  const items = buildPastItems(chart, readings);
  const answers = Object.fromEntries(items.map(({ key }, index) => { const tone = pastToneOf(chart, readings.main, key); return [key, index < wrong ? flip(tone) : tone]; }));
  return {
    ...buildBaziRecord(form, chart, { name, group: 'customer' }), id, createdAt: 1, updatedAt: 2,
    ...(answered ? { pastCheck: { ...pastRecordWith(chart, readings, { answers, counted: true, upTo: null }), ...extra } } : {}),
  };
};

const BIRTHS = [[1962, 6, 12, 3], [1978, 3, 14, 4], [1967, 10, 8, 11], [1990, 5, 20, 6], [1955, 1, 1, 0], [1975, 2, 26, 6], [1957, 7, 13, 10], [1983, 9, 2, 5], [1971, 11, 23, 8], [1986, 1, 17, 2], [1969, 4, 5, 9], [1980, 8, 30, 1]];
const auditAll = (records) => records.map((record) => auditRecord(record, NOW)).filter(Boolean);

test('一条档案怎么对：照现在的规则重排，说对说反分开数；没点过的、打不开的、不是八字的不算', () => {
  const audit = auditRecord(makeRecord(1962, 6, 12, 3, { wrong: 1, name: ' 张三 ' }), NOW);
  assert.deepEqual([audit.name, audit.claim, audit.time, audit.total, audit.hits, audit.standing, audit.revised, audit.trial], ['张三', 'weak', 'shichen', 5, 4, 'matched', 0, false]);
  assert.equal(audit.items.filter((item) => item.main === item.answer).length, 4);
  assert.equal(audit.advice, null, '对上过半的不用去核');
  assert.equal(audit.stale, false);

  assert.equal(auditRecord(makeRecord(1962, 6, 12, 3, { answered: false }), NOW), null);
  assert.equal(auditRecord({ ...makeRecord(1962, 6, 12, 3), type: 'ziwei' }, NOW), null);
  assert.equal(auditRecord({ ...makeRecord(1962, 6, 12, 3), birthDate: '不是日期', solarDate: '' }, NOW), null);
  assert.equal(auditRecord({ type: 'bazi', pastCheck: { answers: { y2020: 'unsure' } } }, NOW), null);
  assert.equal(auditRecord(null, NOW), null);
  assert.equal(auditRecord(makeRecord(1975, 2, 26, undefined, { timeMode: 'unknown' }), NOW).time, 'unknown');
});

test('规则改过、存着的条数旧了的认得出来，重数的那一份拿去更新', () => {
  const record = makeRecord(1978, 3, 14, 4);
  const audit = auditRecord({ ...record, pastCheck: { ...record.pastCheck, hits: 1, mainHits: 1 } }, NOW);
  assert.ok(audit.stale);
  assert.deepEqual(audit.past, record.pastCheck);
});

test('只认头一回点的；照往事换过看法的仍按没换以前的数；换过时辰的整张不算', () => {
  const record = makeRecord(1962, 6, 12, 3);
  const [first, second] = Object.keys(record.pastCheck.answers);
  // 头一回点的和现在一样的算，不一样的不算。
  const revised = { ...record, pastCheck: { ...record.pastCheck, first: { [first]: flip(record.pastCheck.answers[first]), [second]: record.pastCheck.answers[second] } } };
  const audit = auditRecord(revised, NOW);
  assert.deepEqual([audit.items.length, audit.revised, audit.hits], [4, 1, 5]);

  const allWrong = makeRecord(1967, 10, 8, 11, { wrong: 5, id: 'alt' });
  const switched = { ...allWrong, pastCheck: { ...allWrong.pastCheck, reading: 'alt' } };
  const trial = { ...makeRecord(1990, 5, 20, 6, { id: 'trial' }), pastCheck: { ...makeRecord(1990, 5, 20, 6).pastCheck, trial: true } };
  const ledger = summarizeLedger(auditAll([revised, switched, trial]));
  assert.deepEqual([ledger.charts, ledger.same, ledger.reversed], [2, 4, 5], '换过看法的五条照原来的看法都是说反');
  assert.deepEqual(ledger.left, { trial: 1, revised: 1 });
  assert.equal(ledger.troubled.length, 0, '换过看法已经对上的，不再催着去核');
  assert.deepEqual(ledger.standings, { matched: 1, tie: 0, below: 1, few: 0 }, '按张数也照原来的看法数');
});

test('分类、分大运流年、分说顺说紧、分事先事后，加起来都等于总数', () => {
  const later = makeRecord(1978, 3, 14, 4, { id: 'later' });
  // 当作 2020 年就对过一次：以后那几年都是事先说过、过完再来对的。
  later.pastCheck = { ...later.pastCheck, upTo: 2020 };
  const ledger = summarizeLedger(auditAll([...BIRTHS.map(([y, m, d, h], index) => makeRecord(y, m, d, h, { wrong: index % 4, id: `r${index}` })), later]));
  const add = (list) => list.reduce((sum, item) => sum + item.same + item.reversed, 0);
  assert.equal(add(ledger.claims), ledger.clear);
  assert.equal(add([ledger.kinds.step, ledger.kinds.year]), ledger.clear);
  assert.equal(add([ledger.said.good, ledger.said.bad]), ledger.clear);
  assert.equal(ledger.claims.reduce((sum, claim) => sum + claim.charts, 0), ledger.charts);
  assert.ok(ledger.claims.every((claim) => CLAIM_LABELS.some(({ key, label }) => key === claim.key && label === claim.label)));
  const passed = Object.keys(later.pastCheck.answers).filter((key) => /^y202[1-9]$/.test(key)).length;
  assert.ok(passed > 0);
  assert.equal(ledger.passed.same + ledger.passed.reversed, passed);
  assert.ok(ledger.enough && ledger.rate > 50);
});

test('范围：盘越多越窄；全对、全错也给得出；一张盘里一起错的，比条条不相干的放得宽', () => {
  const same = (count, group) => rangeOf(Array.from({ length: count }, () => group));
  const width = ({ low, high }) => high - low;
  assert.equal(rangeOf([{ same: 4, reversed: 1 }]), null, '一张盘说不上范围');
  assert.equal(rangeOf([{ same: 0, reversed: 0 }, { same: 1, reversed: 0 }]), null);
  assert.ok(width(same(10, { same: 4, reversed: 1 })) > width(same(40, { same: 4, reversed: 1 })));
  const all = same(12, { same: 5, reversed: 0 });
  assert.ok(all.high === 100 && all.low > 60 && all.low < 90, JSON.stringify(all));
  const none = same(12, { same: 0, reversed: 5 });
  assert.ok(none.low === 0 && none.high < 40 && none.high > 10, JSON.stringify(none));
  // 都是六十条对四十八条：十二张盘里各对四条，和十张全对、两张全错，后一种放得宽。
  const even = rangeOf(Array.from({ length: 15 }, () => ({ same: 4, reversed: 1 })));
  const lumpy = rangeOf([...Array.from({ length: 12 }, () => ({ same: 5, reversed: 0 })), ...Array.from({ length: 3 }, () => ({ same: 0, reversed: 5 }))]);
  assert.ok(width(lumpy) > width(even), `${JSON.stringify(lumpy)} ${JSON.stringify(even)}`);
  // 编出来的一批盘（八成看对、两成从根上看反，真准头 74%）：给的范围十回有九回以上罩得住。
  let seed = 7;
  const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (const charts of [10, 40]) {
    let covered = 0;
    for (let run = 0; run < 400; run += 1) {
      const range = rangeOf(Array.from({ length: charts }, () => {
        const right = random() < 0.8 ? 0.88 : 0.2;
        const hits = Array.from({ length: 5 }, () => random() < right).filter(Boolean).length;
        return { same: hits, reversed: 5 - hits };
      }));
      if (range.low <= 74 && range.high >= 74) covered += 1;
    }
    assert.ok(covered / 400 > 0.92, `${charts} 张盘罩住 ${covered}/400`);
  }
});

test('瞎蒙能对几成：两边各半是一半；本人多说顺、程序也多说顺的，瞎蒙也高', () => {
  const items = (pairs) => pairs.flatMap(([main, answer, count]) => Array.from({ length: count }, () => ({ main, answer })));
  assert.equal(chanceOf(items([['good', 'good', 5], ['bad', 'bad', 5]])), 50);
  assert.equal(chanceOf(items([['good', 'good', 9], ['bad', 'bad', 1]])), 82);
  assert.equal(chanceOf(items([['good', 'bad', 10]])), 0);
  assert.equal(chanceOf(items([['neutral', 'good', 3]])), null);
});

test('说准几成要够数；够了数也要比瞎蒙高出一截才算；够不着页面上写的照实说', () => {
  assert.deepEqual([27, 70, 76, 80, 23, 93, 99, 3].map(tenthsOf), ['两成半', '七成', '七成半', '八成', '两成半', '九成半', '十成', '不到一成']);
  const audit = (right, wrong, { claim = 'weak', id = 0 } = {}) => ({
    id: `a${id}`, claim, use: '印', band: '偏弱', time: 'shichen', trial: false, reading: 'main', revised: 0, total: right + wrong, hits: right,
    standing: right > wrong ? 'matched' : right === wrong ? 'tie' : 'below', advice: null,
    items: Array.from({ length: right + wrong }, (_, index) => {
      const main = index % 2 ? 'good' : 'bad';
      return { kind: 'year', passed: false, main, alt: flip(main), answer: index < right ? main : flip(main) };
    }),
  });
  const many = (count, ...args) => Array.from({ length: count }, (_, id) => audit(...args, { id }));

  const few = summarizeLedger(many(3, 4, 1));
  assert.equal(few.verdict, 'few');
  assert.deepEqual(few.need, { charts: LEDGER_MIN.charts - 3, items: LEDGER_MIN.items - 15 });
  assert.deepEqual(describeLedger(few), { title: '15 条里对 12 条，还看不出准几成', text: '3 张盘，头一回说清 15 条，程序说对 12 条。条数太少，碰巧的成分大；再对 7 张，才说得上准几成。' });
  assert.match(describeLedger(summarizeLedger(many(10, 1, 1))).text, /再说清 10 条，才说得上准几成。$/);
  assert.equal(describeLedger(summarizeLedger([])).title, '还没有能数的往事');

  const good = summarizeLedger(many(20, 4, 1));
  assert.equal(good.verdict, 'good');
  assert.equal(describeLedger(good).title, '程序对真人约准八成');
  assert.match(describeLedger(good).text, /^20 张盘，头一回说清 100 条，程序说对 80 条（80%）。照这个条数，真正的准头大概在 \d+%～\d+% 之间；瞎蒙也能对 \d+%。页面上写的是约 70%，和真人对得上。$/);
  assert.match(describeLedger(summarizeLedger(many(40, 5, 0))).text, /比页面上写的约 70% 还高。$/);

  // 特殊格局写的是约九成：真人只有七成五，就是写高了。
  const over = summarizeLedger(Array.from({ length: 60 }, (_, id) => audit(3, 1, { claim: 'special', id })));
  assert.equal(over.verdict, 'overstated');
  assert.match(describeLedger(over).title, /没有页面上写的高$/);
  assert.equal(describeClaim(over.claims[0]), '页面上写约九成，真人够不着。这一类话别说满。');

  const chance = summarizeLedger([...many(8, 4, 1), ...many(6, 1, 4)]);
  assert.equal(chance.verdict, 'chance');
  assert.match(describeLedger(chance).title, /，盘数还不够作准$/);
  assert.match(describeLedger(summarizeLedger([...many(6, 3, 2), ...many(7, 2, 3)])).title, /，和瞎蒙差不多$/);

  const worse = summarizeLedger(many(20, 1, 4));
  assert.equal(worse.verdict, 'worse');
  assert.equal(describeLedger(worse).title, '还不如瞎蒙：100 条里对 20 条');
  assert.equal(describeClaim(worse.claims[0]), '反过来看能对 80 条，比照程序说的多。这一类先别照着说。');
  // 不够数的类不下断语。
  assert.equal(describeClaim(summarizeLedger(many(4, 0, 5)).claims[0]), '');
});

test('对不上的排在前头，写明往下怎么办；换什么都不合的先去核时间', () => {
  const ledger = summarizeLedger(auditAll([
    makeRecord(1978, 3, 14, 4, { id: 'ok' }),
    makeRecord(1962, 6, 12, 3, { wrong: 4, id: 'some' }),
    makeRecord(1967, 10, 8, 11, { wrong: 5, id: 'worst' }),
  ]));
  assert.deepEqual(ledger.troubled.map((audit) => audit.id), ['worst', 'some']);
  assert.equal(ledger.troubled[0].advice.kind, 'reading');
  assert.equal(ledger.troubled[0].advice.text, '换一种看法能对上 5/5');
  const unknown = auditRecord(makeRecord(1975, 2, 26, undefined, { timeMode: 'unknown', wrong: 3 }), NOW);
  if (unknown.advice?.kind === 'check') assert.equal(unknown.advice.text, '时辰不详，问到时辰再排一次');
});

test('还有得问的：没点过的、说了一半的、又过完一年的；说够了的、问不出的小孩不列', () => {
  assert.deepEqual(askableRecord(makeRecord(1962, 6, 12, 3, { answered: false }), NOW), { said: 0, passed: 0 });
  const full = makeRecord(1962, 6, 12, 3);
  assert.equal(askableRecord(full, NOW), null);
  const [one] = Object.entries(full.pastCheck.answers);
  assert.deepEqual(askableRecord({ ...full, pastCheck: { ...full.pastCheck, answers: Object.fromEntries([one]) } }, NOW), { said: 1, passed: 0 });
  assert.equal(askableRecord(makeRecord(2016, 6, 12, 3, { answered: false }), NOW), null);
  assert.deepEqual(askableRecord(full, new Date('2027-06-01T12:00:00')), { said: 5, passed: 1 });
  // 2027 年元旦到立春之间，丙午年还没过完，不问。
  assert.equal(askableRecord(full, new Date('2027-01-10T12:00:00')), null);
});

test('抄出去的账只有合计的数：没有姓名、生辰、四柱、哪一年', () => {
  const records = BIRTHS.map(([y, m, d, h], index) => makeRecord(y, m, d, h, { wrong: index % 3 === 0 ? 5 : 1, id: `r${index}`, name: `客人${index}号` }));
  // 这一张是晚一个时辰合得多的：在这台设备上写明是寅时，抄出去的不写。
  records.push(makeRecord(1974, 3, 19, 1, { wrong: 5, id: 'r-hour', name: '客人寅', gender: 'female' }));
  const audits = auditAll(records);
  const ledger = summarizeLedger(audits);
  assert.equal(audits.at(-1).advice.text, '晚一个时辰（寅时）能对上 5/5，先核时间');
  const text = ledgerText(ledger, { date: '2026/12/26', build: 'v2026.12.26' });
  assert.match(text, /^【古书派·对账本】2026\/12\/26\u3000v2026\.12\.26\n13 张盘，头一回说清 \d+ 条：程序说对 \d+，说反 \d+（\d+%，范围 \d+%～\d+%；瞎蒙 \d+%，页面上写的 \d+%）。反过来看能对 \d+。/);
  assert.match(text, /对不上的（只写类别）：\n1\. /);
  assert.match(text, /只有合计的数，没有姓名、生辰、四柱、哪一年。$/);
  const body = text.split('\n').slice(1).join('\n');
  assert.doesNotMatch(body, /客人|\d{4}|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]|r\d/);
  assert.match(body, /；晚一个时辰能对上 5\/5$/m);
  assert.doesNotMatch(body, /[子丑寅卯辰巳午未申酉戌亥]时/);
});
