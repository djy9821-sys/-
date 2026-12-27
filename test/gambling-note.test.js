import test from 'node:test';
import assert from 'node:assert/strict';
import { gamblingNoteOf } from '../src/utils/gamblingNote.js';
import { buildLiuYaoPrompt, buildLiuYaoReading } from '../src/utils/liuyao.js';
import { loadDataFiles } from '../scripts/lib/dataFiles.mjs';

test('问到彩票的认得出来，马来西亚、印尼、新加坡的叫法也认；不相干的不误伤', () => {
  for (const question of ['这期双色球能不能中', '今晚 4D 开什么', '买万字会中吗', '中多多了没有', 'Toto 头奖', 'togel malam ini', '福彩3D 买几号', '刮刮乐能中吗']) {
    assert.equal(gamblingNoteOf(question)?.kind, 'lottery', question);
  }
  for (const question of ['今晚打牌赌钱输赢', '去云顶赌场', '下注哪一边', '百家乐']) assert.equal(gamblingNoteOf(question)?.kind, 'bet', question);
  for (const question of ['', undefined, '这个月换工作是否顺利', '写一万字的文章能不能发表', '请多多关照的那位客户会回信吗', '换 TOTO 马桶', '看 4D 电影', '3D 打印的订单', '投资这家公司']) {
    assert.equal(gamblingNoteOf(question), null, String(question));
  }
});

test('写明推不出号码、别下注，说的和藏经阁里占赌博的两条对得上', () => {
  const { text } = gamblingNoteOf('彩票');
  assert.match(text, /推不出彩票号码/);
  assert.match(text, /别照着卦去下注/);
  const entries = new Map(loadDataFiles().classics.flatMap(({ doc }) => doc.entries ?? []).map((entry) => [entry.id, entry]));
  assert.match(entries.get('bushi.huangjin.377').original, /凡占赌博，要世旺应衰，世克应我胜，应克世他胜/);
  assert.match(entries.get('zengshan.zhanfa.638').original, /斗首重世应/);
});

test('导出给 AI 的提示词：问彩票的加一行注意，不问的一个字不变', () => {
  const cast = (question) => buildLiuYaoPrompt(buildLiuYaoReading([7, 8, 7, 9, 8, 7], new Date(2026, 11, 27, 12), { question, topic: 'wealth' }));
  const asked = cast('这期彩票能中吗');
  assert.match(asked, /【注意】所问的是彩票：开奖号码是随机摇出来的，请不要推算号码/);
  const plain = cast('这笔货款收得回吗');
  assert.doesNotMatch(plain, /【注意】/);
  assert.match(plain, /【类别】[^\n]+\n【起卦】/);
});
