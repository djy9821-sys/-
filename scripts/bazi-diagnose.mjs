/**
 * 程序断岁运错在哪：按盘数，不按句数（口径见 scripts/lib/baziCases.mjs 的 evaluateReversedCharts）。
 *
 *   node scripts/bazi-diagnose.mjs
 *
 * 只读，不改任何规则。结论写在 docs/批命手册.md 第三节（三）；页面「先对一对过去」凭它把往事做成把握的闸门。
 */
import { loadDataFiles } from './lib/dataFiles.mjs';
import { agreementOf, evaluateReversedCharts } from './lib/baziCases.mjs';

const entries = loadDataFiles().cases
  .filter(({ doc }) => doc?.module === 'bazi')
  .flatMap(({ doc }) => doc.entries ?? [])
  .filter((entry) => entry?.expected && Array.isArray(entry.pillars) && !/自检/.test(entry.notes ?? ''));

const result = evaluateReversedCharts(entries);
const show = (slot) => `${slot.charts} 张${slot.single ? `（其中书上只断了一步的 ${slot.single} 张）` : ''}｜同 ${slot.same} 反 ${slot.reversed} 平 ${slot.near}（${agreementOf(slot)}%）`;
console.log(`原书断过岁运吉凶的命例 ${result.cases} 条`);
[['按特殊格局论的盘', result.special], ['按扶抑论的盘', result.fuyi]].forEach(([label, kinds]) => {
  console.log(`\n${label}：${show(kinds.all)}`);
  console.log(`  没有一步看反：${show(kinds.clean)}`);
  console.log(`  有对有反（反的不比对的多）：${show(kinds.mixed)}`);
  console.log(`  看反了（反的比对的多）：${show(kinds.upsideDown)}`);
  console.log(`  程序都判平：${kinds.silent.charts} 张`);
});
const { fuyi, alt } = result;
const rest = { charts: fuyi.all.charts - fuyi.upsideDown.charts, same: fuyi.all.same - fuyi.upsideDown.same, reversed: fuyi.all.reversed - fuyi.upsideDown.reversed, near: fuyi.all.near - fuyi.upsideDown.near };
console.log(`\n按扶抑论的盘里，看反了的占 ${Math.round((fuyi.upsideDown.charts / fuyi.all.charts) * 100)}%（${fuyi.upsideDown.charts}/${fuyi.all.charts}）；其余的：${show(rest)}`);
// 书上断了两步以上的盘才说得上「从根上看反」：只算这些盘再数一遍。
const several = (slot) => slot.charts - slot.single;
const judged = several(fuyi.clean) + several(fuyi.mixed) + several(fuyi.upsideDown);
console.log(`只算书上断了两步以上的：${judged} 张里看反 ${several(fuyi.upsideDown)} 张（${Math.round((several(fuyi.upsideDown) / judged) * 100)}%）`);
console.log(`看反了的盘换成反过来的看法：同 ${alt.same} 反 ${alt.reversed} 平 ${alt.near}（${agreementOf(alt)}%）；换了以后对的多 ${alt.fixed} 张，还是反的多 ${alt.still} 张，一样多 ${alt.unclear} 张`);
console.log('\n按旺衰档（扶抑的盘）：');
Object.entries(result.byBand).sort(([a], [b]) => a.localeCompare(b, 'zh-CN')).forEach(([band, slot]) => {
  console.log(`  ${band}：${slot.charts} 张，看反 ${slot.upsideDown} 张（${Math.round((slot.upsideDown / slot.charts) * 100)}%）`);
});
