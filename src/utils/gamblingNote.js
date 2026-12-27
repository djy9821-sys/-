/**
 * 六爻里问到彩票、赌钱的，照实说几句，免得人照着卦去下注。
 *
 * 《卜筮正宗·黄金策》求财一章讲赌博（bushi.huangjin.377）：世旺应衰、世克应是我胜，应克世是他胜；《增删卜易·博戏章》（zengshan.zhanfa.638）也是这样看。
 * 问的都是两个人对赌谁赢。彩票是机器摇的，对面没有人，这条用不上；藏经阁里也没有推号码的办法。
 * 拿九星、干支去对历史开奖，同样对不上（utils/jiuxing/trial.js 的 LOTTERY_CHECK）。
 */
// 马来西亚、印尼、新加坡的叫法也认：万字、多多、4D、Toto、togel。「一万字的文章」「多多关照」「TOTO 马桶」「4D 电影」不算。
const LOTTERY = /彩票|彩券|福彩|体彩|双色球|大乐透|六合彩|七乐彩|快乐\s*8|排列[三五]|刮刮乐|开奖|头奖|万字票|[买开中]万字|[买开中]多多|(?<![a-z\d])4\s*d(?![a-z\d]|\s*(?:电影|影院|影城))|(?<![a-z])toto(?![a-z]|\s*(?:马桶|卫浴|洁具|花洒|智能))|togel|lotto|lottery|powerball/i;
const BET = /赌|下注|投注|博彩|百家乐|老虎机|轮盘|casino/i;

/** @returns {{ kind: 'lottery'|'bet', text: string, ask: string }|null} text 给人看；ask 写进导出给 AI 的提示词；没问到的是 null */
export const gamblingNoteOf = (question) => {
  const text = String(question ?? '');
  if (LOTTERY.test(text)) {
    return {
      kind: 'lottery',
      text: '卦推不出彩票号码，也断不出中不中。书里占赌钱，问的是两个人对赌谁赢；彩票是机器摇的，对面没有人。别照着卦去下注。',
      ask: '所问的是彩票：开奖号码是随机摇出来的，请不要推算号码，不要断中不中，也不要劝人下注，照实说明卦看不出这个。',
    };
  }
  if (BET.test(text)) {
    return {
      kind: 'bet',
      text: '书里占赌钱，看的是两个人对赌谁赢：世旺应衰、世克应，是我胜。这是古人的说法，准不准没有数。赌久了没有不输的，别照着卦去下注。',
      ask: '所问的是赌钱：可以照原书说世应谁强，但要写明这没有验过准头，不要劝人下注。',
    };
  }
  return null;
};
