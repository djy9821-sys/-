/**
 * 「先对一对过去」顶不顶用：拿《滴天髓阐微》里任铁樵逐运断过的命试（口径见 scripts/lib/baziCases.mjs 的 evaluatePastCheck）。
 *
 *   node scripts/bazi-past-check.mjs
 *
 * 数字写在 src/utils/baziPastCheck.js 的 PAST_EVIDENCE，test/bazi-past-check.test.js 核对两边一致。
 */
import { loadDataFiles } from './lib/dataFiles.mjs';
import { agreementOf, evaluatePastCheck } from './lib/baziCases.mjs';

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
