/**
 * 「先对一对过去」顶不顶用：拿《滴天髓阐微》里任铁樵逐运断过的命试（口径见 scripts/lib/baziCases.mjs 的 evaluatePastCheck）。
 *
 *   node scripts/bazi-past-check.mjs
 *
 * 数字写在 src/utils/baziPastCheck.js 的 PAST_EVIDENCE 与 PAST_TRUST，test/bazi-past-check.test.js 核对两边一致。
 */
import { loadDataFiles } from './lib/dataFiles.mjs';
import { agreementOf, evaluatePastCheck, evaluatePastTrust } from './lib/baziCases.mjs';

const entries = loadDataFiles().cases
  .filter(({ doc }) => doc?.module === 'bazi')
  .flatMap(({ doc }) => doc.entries ?? [])
  .filter((entry) => entry?.expected?.yun && Array.isArray(entry.pillars) && !/自检/.test(entry.notes ?? ''));

const LABELS = { known: '时辰是对的', wrongHour: '时辰错了一个', unknownHour: '时辰不详（三柱）' };
const show = (counts) => `同 ${counts.same} 反 ${counts.reversed} 平 ${counts.near}（${agreementOf(counts)}%）`;
[2, 3, 4].forEach((minPast) => {
  const { cases, ...rest } = evaluatePastCheck(entries, { minPast });
  console.log(`\n往事 ${minPast} 条以上（${cases} 造）：`);
  Object.entries(rest).forEach(([key, item]) => {
    console.log(`  ${LABELS[key]}：考 ${item.tests} 步，换了 ${item.switched} 步｜不对往事 ${show(item.before)} → 对过往事 ${show(item.after)}`);
  });
});

// 往事对得怎样，后面的话有几成把握（页面上「还没对过去／往事对上／对不上／看不准」各写的那个数）。
[2, 3].forEach((minPast) => {
  const trust = evaluatePastTrust(entries, { minPast });
  console.log(`\n把握：问得出 ${minPast} 条以上往事的 ${trust.cases} 造，考 ${trust.tests} 步（只算程序判了吉凶的）`);
  console.log(`  往事对上过半：${show(trust.matched)}；其中按特殊格局的 ${show(trust.bySource.special)}，按扶抑的 ${show(trust.bySource.fuyi)}`);
  console.log(`  　　按扶抑、往事全是一头的：${show(trust.oneSided)}`);
  console.log(`  往事正好对一半：${show(trust.tie)}`);
  console.log(`  往事对上不到一半：${show(trust.mismatched)}`);
  console.log(`  没过半、别的看法合得多（${trust.switched.tests} 步）：不换 ${show(trust.switched.before)} → 换了 ${show(trust.switched.after)}`);
  console.log(`  对不上、别的看法也不合（看不准的盘）：${show(trust.stuck)}`);
});
