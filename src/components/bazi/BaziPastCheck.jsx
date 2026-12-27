/**
 * 「先对一对过去」：几段过去的日子，先点那时是顺是紧，再翻开盘上怎么说；对不上时提议换一种看法、核一核时辰。
 * 挑哪几条、怎么数、提议什么、对下来有几成把握都在 utils/baziPastCheck.js，这里只管排版和点选。
 */
import React, { useState } from 'react';
import { SectionHeading } from './BaziBits';
import { TonePill } from './TonePill';
import { track } from '../../utils/analytics';
import { describePastItem, describeRate, describeSuggestion, PAST_EVIDENCE, PAST_TRUST, pastAdviceOf, pastQuestionText } from '../../utils/baziPastCheck';
import { describeReading } from '../../utils/baziReading';
import { copyText } from '../../utils/copyText';
import { PAST_ANSWERS } from '../../utils/pastRecord';
import { TONE_AREAS, TONE_PICK } from '../../utils/toneMeaning';

const RESULT_CLASS = {
    good: 'border-[#2d6b62]/45 bg-[#2d6b62]/[0.08] text-[#245a52]',
    mixed: 'border-[#b06a1f]/45 bg-[#b06a1f]/[0.08] text-[#7f4b12]',
    bad: 'border-[#a33b30]/45 bg-[#a33b30]/[0.07] text-[#8f3027]',
};
/** 第几条：发给本人去答的那几句用同样的号数，他回「1顺，2紧」，照着点就是。 */
const NUMBERS = '①②③④⑤⑥⑦⑧⑨';
const LINK_BUTTON = 'inline-flex min-h-11 items-center text-sm font-bold text-[#2d6b62] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]';

/** 点过以后：盘上怎么说，对上没有。 */
const Reveal = ({ verdict, answer }) => {
    const clear = verdict.tone === 'good' || verdict.tone === 'bad';
    const matched = answer !== 'unsure' && verdict.tone === answer;
    return (
        <div className="mt-1.5 flex items-start gap-2">
            <TonePill item={verdict} className="mt-0.5" />
            <p className="min-w-0 flex-1 text-xs leading-6 text-[#514941]">
                <b className={answer === 'unsure' ? 'text-[#5f574f]' : matched ? 'text-[#245a52]' : 'text-[#8f3027]'}>
                    {answer === 'unsure' ? '盘上这样说：' : matched ? '对上了：' : clear ? '没对上，盘上说的是：' : '盘上两头都有，不算对上：'}
                </b>
                {verdict.text}
            </p>
        </div>
    );
};

/** 顺、紧怎么算：钱、事、人三样，各写一边是什么样。写在五条前头，点的人照着比。 */
const ToneGuide = ({ note = '' }) => (
    <div className="mt-3 rounded-xl border border-[#cbbfac]/80 bg-[#fffaf0]/60 px-3 py-2.5" data-testid="bazi-past-guide">
        <table className="w-full text-left text-sm leading-6 text-[#3b342e]">
            <thead>
                <tr className="text-xs text-[#5f574f]">
                    <th scope="col" className="w-9 font-normal">看</th>
                    <th scope="col" className="font-bold text-[#245a52]">这样是顺</th>
                    <th scope="col" className="font-bold text-[#8f3027]">这样是紧</th>
                </tr>
            </thead>
            <tbody>
                {TONE_AREAS.map(({ label, good, bad }) => (
                    <tr key={label}>
                        <th scope="row" className="font-serif text-base font-bold">{label}</th>
                        <td className="pr-2">{good}</td>
                        <td>{bad}</td>
                    </tr>
                ))}
            </tbody>
        </table>
        <p className="mt-1 text-sm leading-6 text-[#514941]">{TONE_PICK}{note}</p>
    </div>
);

/**
 * 替人看盘：把还没说过的几条发给本人，只问那几年顺不顺，不说盘上怎么看。手机上弹分享面板，没有的就复制。
 * @returns {Promise<string>} 发完以后提醒的一句；自己取消的返回空串
 */
const askPerson = async (items) => {
    const text = pastQuestionText(items);
    if (typeof navigator.share === 'function') {
        try {
            await navigator.share({ text });
            track('bazi_past_ask', { channel: 'share' });
            return '等他回了，再照着点。';
        } catch (error) {
            if (error?.name === 'AbortError') return '';
            // 分享面板用不了的，改成复制
        }
    }
    const copied = await copyText(text).catch(() => false);
    track('bazi_past_ask', { channel: copied ? 'copy' : 'failed' });
    return copied ? '已复制，粘贴到 WhatsApp、微信发给他；等他回了，再照着点。' : '复制不了。照着下面几条念给他听，他说什么就点什么。';
};

/**
 * @param {object} props
 * @param {Array<{ key: string, title: string, note: string, ages: string, passed?: boolean }>} props.items 要问的几条（buildPastItems 的结果，空的就别画这一节）
 * @param {object} props.chart buildBaziChart 的结果
 * @param {{ main: object, alt: object }} props.readings 两种看法的喜忌
 * @param {'main'|'alt'} props.reading 现在按哪一种说
 * @param {Record<string, string>} props.answers 已经点过的
 * @param {Array<object>} props.suggestions suggestPast 的结果：合得更多的看法、时辰
 * @param {object} props.trust pastTrustOf 的结果：对下来算哪一种、有几成把握
 * @param {boolean} props.saved 点过的有没有记进档案
 * @param {(key: string, value: string) => void} props.onAnswer
 * @param {() => void} props.onReset
 * @param {(reading: 'main'|'alt') => void} props.onReading
 * @param {(hour: object) => void} props.onHour
 */
export default function BaziPastCheck({ items, chart, readings, reading, answers, suggestions, trust, saved, onAnswer, onReset, onReading, onHour }) {
    const basis = readings[reading];
    const { wuxing } = chart.dayMaster;
    const settled = trust.status !== 'unchecked';
    const touched = Object.keys(answers).length > 0;
    const open = items.map((item, index) => ({ ...item, no: index + 1 })).filter((item) => !answers[item.key]);
    const [sent, setSent] = useState('');
    return (
        <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-past-title" data-testid="bazi-plain-past">
            <div className="flex items-start justify-between gap-2">
                <div id="plain-past-title" className="min-w-0"><SectionHeading seal="验" title="先对一对过去" note="先说感受，再看盘上怎么说" /></div>
                {open.length > 0 && <button type="button" onClick={async () => setSent(await askPerson(open))} className={`-mt-1.5 shrink-0 ${LINK_BUTTON}`}>替人看？发给他答</button>}
            </div>
            <p role="status" className="text-xs leading-5 text-[#245a52] empty:hidden" data-testid="bazi-past-ask">{open.length > 0 ? sent : ''}</p>
            <ToneGuide note={chart.timeUnknown ? '时辰不详的盘，这一步最要紧。' : ''} />
            <ul className="mt-2 divide-y divide-[#d5c9b8]">
                {items.map((item, index) => {
                    const answer = answers[item.key];
                    return (
                        <li key={item.key} className="py-2.5" data-testid="bazi-past-item">
                            <div className="flex items-center justify-between gap-2">
                                <p className="min-w-0 text-sm font-bold tabular-nums leading-5 text-[#3b342e]">
                                    <span className="mr-1 font-normal text-[#5f574f]">{NUMBERS[index] ?? ''}</span>{item.title}
                                    <span className="block text-xs font-normal text-[#5f574f]">{item.note}</span>
                                    {item.passed && <span className="block text-xs font-bold text-[#245a52]" data-testid="bazi-past-passed">上回对的时候还没过完</span>}
                                </p>
                                <div className="flex shrink-0 gap-1.5" role="group" aria-label={`${item.title}过得怎么样`}>
                                    {PAST_ANSWERS.map((option) => {
                                        const pressed = answer === option.value;
                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                aria-pressed={pressed}
                                                onClick={() => onAnswer(item.key, option.value)}
                                                className={`min-h-11 rounded-lg border text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62] ${option.value === 'unsure' ? 'px-2' : 'min-w-11 px-2'} ${pressed ? 'border-[#3b342e] bg-[#3b342e] text-white' : 'border-[#b9ad98] bg-[#fffaf0]/75 text-[#5f574f] hover:border-[#2d6b62]'}`}
                                            >
                                                {option.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            {answer && <Reveal verdict={describePastItem(chart, basis, item.key)} answer={answer} />}
                        </li>
                    );
                })}
            </ul>

            <div aria-live="polite">
                {(settled || trust.hint) && (
                    <p className={`mt-2 text-sm leading-6 ${settled ? `rounded-xl border px-3 py-2.5 font-bold ${RESULT_CLASS[trust.tone]}` : 'text-[#5f574f]'}`} data-testid="bazi-past-result" data-status={trust.status}>{settled ? trust.text : trust.hint}</p>
                )}
                {suggestions.map((item) => {
                    const { text, action } = describeSuggestion(item, wuxing);
                    return (
                        <div key={item.kind === 'reading' ? 'reading' : item.hour.step} className="mt-2 rounded-xl border border-[#2d6b62]/40 bg-[#fffaf0]/80 px-3 py-2.5" data-testid="bazi-past-suggestion">
                            <p className="text-sm leading-6 text-[#3b342e]">{text}</p>
                            <button type="button" onClick={() => (item.kind === 'reading' ? onReading(item.reading) : onHour(item.hour))} className="mt-1.5 inline-flex min-h-11 items-center rounded-lg bg-[#2d6b62] px-4 text-sm font-bold text-white hover:bg-[#245a52] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#75b4aa]">{action}</button>
                        </div>
                    );
                })}
                {(trust.status === 'tie' || trust.status === 'unreadable') && suggestions.length === 0 && (
                    <p className="mt-2 text-sm leading-6 text-[#514941]" data-testid="bazi-past-advice">{pastAdviceOf(chart)}</p>
                )}
            </div>
            {reading === 'alt' && (
                <p className="mt-2 text-sm leading-6 text-[#514941]">
                    现在照另一种看法说：{describeReading(basis, wuxing)}。
                    <button type="button" onClick={() => onReading('main')} className={`ml-1 ${LINK_BUTTON}`}>换回原来的看法</button>
                </p>
            )}

            {touched && (
                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs leading-5 text-[#5f574f]">
                    <span>{saved ? '点过的只记在这台设备的档案里。' : '这张盘没有记进档案，关掉页面就没了；要留着，点「存入档案」。'}</span>
                    <button type="button" onClick={onReset} className={LINK_BUTTON}>重新点</button>
                </p>
            )}
            <details className="mt-1 text-xs leading-6 text-[#5f574f]">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-[#5f574f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">为什么要先对过去</summary>
                <p>
                    旺弱两可的盘，光看盘定不下来，过去的事能定。拿《滴天髓阐微》里任铁樵逐运断过的 {PAST_EVIDENCE.cases} 个命试过：先用几步往事对一对，再看别的运，说对的从 {PAST_EVIDENCE.known.before}% 升到 {PAST_EVIDENCE.known.after}%；时辰错了一个的，从 {PAST_EVIDENCE.wrongHour.before}% 升到 {PAST_EVIDENCE.wrongHour.after}%；时辰不详的，从 {PAST_EVIDENCE.unknownHour.before}% 升到 {PAST_EVIDENCE.unknownHour.after}%。只有几条的时候，碰巧也能对上，说清的越多越可信。
                </p>
                <p className="mt-1" data-testid="bazi-past-evidence">
                    对下来有几成把握，也是拿古书的命例数出来的（{PAST_TRUST.cases} 个命，考了 {PAST_TRUST.tests} 步运）：往事对上过半的，后面的话{describeRate(PAST_TRUST.matched.all)}（{PAST_TRUST.matched.all}%）；正好对一半的 {PAST_TRUST.tie}%；对上不到一半的只有 {PAST_TRUST.below}%。没过半而别的看法合得多的（时辰记错、时辰不详的也算进来），不换是 {PAST_TRUST.switched.before}%，换过去是 {PAST_TRUST.switched.after}%；换什么都合不上的 {PAST_TRUST.stuck}%。这些是书上的命例；真人的往事没有书上写得那么干净，实际多半要低一些。你这台设备上对过的盘合起来准几成，看档案页的「对账本」。
                </p>
            </details>
        </section>
    );
}
