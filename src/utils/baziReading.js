/**
 * 同一张盘的两种看法。
 *
 * 程序先定的一种（main）：认出从、化、专旺的按此格论，其余按身旺、身弱取用。
 * 另一种（alt）是反过来的：认出特殊格局的，不按此格、照平常的旺弱看；按顺局取用的（食伤顺流，不扶身，见 baziStrength.js），
 * 不当顺局、照平常身弱扶身看；其余的，身弱的当身旺看，身旺的当身弱看，略偏一边的换到另一边；弱到底、旺到头的反过来就是顺着旺势走。旺弱两可的命，光看盘定不下来，只有过去的事能定——拿往事对一对再挑，见 baziPastCheck.js。
 */
import { analyzeStrength, favorBasisOf } from './baziStrength.js';
import { sideOf } from './baziYearText.js';
import { readingOf } from './pastRecord.js';

/** 按顺局取用的盘，另一种看法在 dropped 里写这个名字。 */
export const SHUN_JU = '顺局';

/** 顺局不当顺局看，照平常身弱扶身的取用；本来就不是顺局的，原样返回。 */
export const ordinaryStrengthOf = (chart, strength) => {
  if (!strength?.shunJu) return strength;
  const ordinary = { ...analyzeStrength(chart, { side: 'weak' }) };
  delete ordinary.side;
  return ordinary;
};

/**
 * 另一种看法的喜忌，与 favorBasisOf 的结果同形，另带 reading: 'alt'；硬换一边取用的带 side，不按特殊格局、不按顺局论的带 dropped（格局名）。
 * @param {object} chart buildBaziChart 的结果
 * @param {object} strength analyzeStrength 的结果
 * @param {object|null} special judgeBaziPattern(...).special
 */
export const altFavorBasisOf = (chart, strength, special = null) => {
  if (!strength) return null;
  const plain = favorBasisOf(ordinaryStrengthOf(chart, strength), null);
  if (special?.favorable?.length) return { ...plain, reading: 'alt', dropped: special.name };
  if (strength.shunJu) return { ...plain, reading: 'alt', dropped: SHUN_JU };
  const side = sideOf(plain) === 'strong' ? 'weak' : 'strong';
  return { ...analyzeStrength(chart, { side }), source: 'fuyi', reading: 'alt' };
};

/** 按选定的看法给出运限喜忌的依据：大运、流年、流日、择日、六亲都用它。 */
export const favorBasisFor = (chart, strength, special = null, reading = 'main') => (
  readingOf(reading) === 'alt' ? altFavorBasisOf(chart, strength, special) : favorBasisOf(strength, special)
);

/** 弱到底的反过来当强看、旺到头的反过来当弱看，说白了都是顺着旺势走，不说成「当强」「当弱」。 */
export const isShunShi = (basis) => Boolean(basis?.side) && /极/.test(basis.band ?? '');

/** 另一种看法叫什么：「当木强来看」「不扶木，顺着旺的几行看」「不当从财格，照平常的旺弱看」「不顺着走，照平常来扶金」。 */
export const describeReading = (basis, wuxing) => {
  if (basis?.reading !== 'alt') return '照程序原来的看法';
  if (basis.dropped === SHUN_JU) return `不顺着走，照平常来扶${wuxing}`;
  if (!basis.side) return `不当${(basis.dropped ?? '特殊格局').replace(/^疑似/, '').replace(/（.*）$/, '')}，照平常的旺弱看`;
  if (isShunShi(basis)) return basis.side === 'strong' ? `不扶${wuxing}，顺着旺的几行看` : `不压${wuxing}，顺着它的旺势看`;
  return `当${wuxing}${basis.side === 'strong' ? '强' : '弱'}来看`;
};

/**
 * 程序原来的看法算哪一类说法，对账本（pastLedger.js）和匿名统计按它分开数：
 * special 从、化、专旺、两气；shunju 顺局，不扶身；season 调候为急，寒暖排在旺弱前头；其余看旺弱：strong、weak、even（中和）。
 * @param {object|null} basis favorBasisOf 的结果（favorBasisFor 的 main）
 * @returns {'special'|'shunju'|'season'|'strong'|'weak'|'even'|null}
 */
export const claimOf = (basis) => {
  if (!basis) return null;
  if (basis.source === 'special') return 'special';
  if (basis.shunJu) return 'shunju';
  if (/调候为急/.test(basis.tiaoHouNote ?? '')) return 'season';
  return basis.band === '中和' ? 'even' : sideOf(basis);
};
