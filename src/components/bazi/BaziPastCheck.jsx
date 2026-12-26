/**
 * 「先对一对过去」：几段过去的日子，先点那时是顺是紧，再翻开盘上怎么说；对不上时提议换一种看法、核一核时辰。
 * 挑哪几条、怎么数、提议什么都在 utils/baziPastCheck.js，这里只管排版和点选。
 */
import React, { useMemo } from 'react';
import { SectionHeading } from './BaziBits';
import { TonePill } from './TonePill';
import {
    describePastItem, describePastResult, describeSuggestion, PAST_EVIDENCE, pastAdviceOf, suggestPast, tallyPast,
} from '../../utils/baziPastCheck';
import { describeReading } from '../../utils/baziReading';
import { PAST_ANSWERS } from '../../utils/pastRecord';

const RESULT_CLASS = {
    good: 'border-[#2d6b62]/45 bg-[#2d6b62]/[0.08] text-[#245a52]',
    half: 'border-[#b06a1f]/45 bg-[#b06a1f]/[0.08] text-[#7f4b12]',
    poor: 'border-[#a33b30]/45 bg-[#a33b30]/[0.07] text-[#8f3027]',
};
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

/**
 * @param {object} props
 * @param {Array<{ key: string, title: string, note: string }>} props.items 要问的几条（buildPastItems 的结果，空的就别画这一节）
 * @param {object} props.chart buildBaziChart 的结果
 * @param {object} props.strength analyzeStrength 的结果
 * @param {object|null} props.special 疑似特殊格局
 * @param {{ main: object, alt: object }} props.readings 两种看法的喜忌
 * @param {'main'|'alt'} props.reading 现在按哪一种说
 * @param {Record<string, string>} props.answers 已经点过的
 * @param {boolean} props.saved 点过的有没有记进档案
 * @param {boolean} [props.trial] 现在看的是对往事时试排的别的时辰
 * @param {Date} props.now
 * @param {(key: string, value: string) => void} props.onAnswer
 * @param {() => void} props.onReset
 * @param {(reading: 'main'|'alt') => void} props.onReading
 * @param {(hour: object) => void} props.onHour
 */
export default function BaziPastCheck({ items, chart, strength, special = null, readings, reading, answers, saved, trial = false, now, onAnswer, onReset, onReading, onHour }) {
    const basis = readings[reading];
    const tally = useMemo(() => tallyPast(chart, basis, answers), [chart, basis, answers]);
    const suggestions = useMemo(
        () => suggestPast({ chart, strength, special, reading, answers, now }),
        [chart, strength, special, reading, answers, now],
    );
    const { wuxing } = chart.dayMaster;
    const result = describePastResult(tally, { fitted: trial || reading === 'alt' });
    const touched = Object.keys(answers).length > 0;
    return (
        <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-past-title" data-testid="bazi-plain-past">
            <div id="plain-past-title"><SectionHeading seal="验" title="先对一对过去" note="先说你自己的感受，再看盘上怎么说" /></div>
            <p className="mt-3 text-[15px] leading-7 text-[#3b342e]">那段日子总的说，是顺（省力、有收获），还是紧（费力、有损耗）？{chart.timeUnknown ? '时辰不详的盘，这一步最要紧。' : ''}</p>
            <ul className="mt-2 divide-y divide-[#d5c9b8]">
                {items.map((item) => {
                    const answer = answers[item.key];
                    return (
                        <li key={item.key} className="py-2.5" data-testid="bazi-past-item">
                            <div className="flex items-center justify-between gap-2">
                                <p className="min-w-0 text-sm font-bold tabular-nums leading-5 text-[#3b342e]">
                                    {item.title}
                                    <span className="block text-xs font-normal text-[#6f665d]">{item.note}</span>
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
                {result.text && (
                    <p className={`mt-2 text-sm leading-6 ${result.level === 'few' ? 'text-[#6f665d]' : `rounded-xl border px-3 py-2.5 font-bold ${RESULT_CLASS[result.level]}`}`} data-testid="bazi-past-result">{result.text}</p>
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
                {(result.level === 'poor' || result.level === 'half') && suggestions.length === 0 && (
                    <p className="mt-2 text-sm leading-6 text-[#514941]">{pastAdviceOf(chart)}</p>
                )}
            </div>
            {reading === 'alt' && (
                <p className="mt-2 text-sm leading-6 text-[#514941]">
                    现在照另一种看法说：{describeReading(basis, wuxing)}。
                    <button type="button" onClick={() => onReading('main')} className={`ml-1 ${LINK_BUTTON}`}>换回原来的看法</button>
                </p>
            )}

            {touched && (
                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs leading-5 text-[#6f665d]">
                    <span>{saved ? '点过的只记在这台设备的档案里。' : '这张盘没有记进档案，关掉页面就没了；要留着，点「存入档案」。'}</span>
                    <button type="button" onClick={onReset} className={LINK_BUTTON}>重新点</button>
                </p>
            )}
            <details className="mt-1 text-xs leading-6 text-[#6f665d]">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-[#5f574f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">为什么要先对过去</summary>
                <p>
                    旺弱两可的盘，光看盘定不下来，过去的事能定。拿《滴天髓阐微》里任铁樵逐运断过的 {PAST_EVIDENCE.cases} 个命试过：先用几步往事对一对，再看别的运，说对的从 {PAST_EVIDENCE.known.before}% 升到 {PAST_EVIDENCE.known.after}%；时辰错了一个的，从 {PAST_EVIDENCE.wrongHour.before}% 升到 {PAST_EVIDENCE.wrongHour.after}%；时辰不详的，从 {PAST_EVIDENCE.unknownHour.before}% 升到 {PAST_EVIDENCE.unknownHour.after}%。只有几条的时候，碰巧也能对上，说清的越多越可信。
                </p>
            </details>
        </section>
    );
}
