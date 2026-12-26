/**
 * 结果页「白话」一屏：不用懂术语也能看——这个命怎么样、现在走什么运、今年和往后十年顺不顺。
 * 话由 utils/baziPlainSummary.js 拼好，这里只管排版；每段下面能翻开所据的古书原文，要看细的再跳到下面各节。
 */
import React, { useState } from 'react';
import SourceList from './SourceList';
import { SectionHeading } from './BaziBits';
import { WUXING_STYLES } from './baziTheme';

const TONE_CLASS = {
    good: 'bg-[#2d6b62] text-white',
    bad: 'bg-[#a33b30] text-white',
    mixed: 'bg-[#a86518] text-white',
    neutral: 'bg-[#7d7368] text-white',
};

const TonePill = ({ item, className = '' }) => (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full px-2.5 text-xs font-bold leading-6 ${TONE_CLASS[item.tone] ?? TONE_CLASS.neutral} ${className}`}>{item.label}</span>
);

const wuxingText = (element) => WUXING_STYLES[element]?.text ?? 'text-[#302a25]';

const Paragraph = ({ children, className = '' }) => <p className={`text-[15px] leading-7 text-[#3b342e] ${className}`}>{children}</p>;

const ElementRow = ({ label, elements, tone }) => (
    <div className="flex items-center gap-2">
        <dt className="text-xs font-bold text-[#6f665d]">{label}</dt>
        <dd className="flex gap-1.5">
            {elements.map((element) => (
                <span key={element} className={`inline-flex size-8 items-center justify-center rounded-lg border font-serif text-base font-bold ${tone === 'good' ? 'border-[#2d6b62]/40 bg-[#2d6b62]/[0.08]' : 'border-[#a33b30]/35 bg-[#a33b30]/[0.07]'} ${wuxingText(element)}`}>{element}</span>
            ))}
        </dd>
    </div>
);

/** 点开一行看那一年（那一步运）的话；一次只开一行。 */
const Expandable = ({ id, open, item }) => (open ? (
    <div id={id} className="rounded-xl border border-[#cbbfac]/80 bg-[#fffaf0]/75 px-3 py-2.5">
        <Paragraph className="text-sm leading-6">{item.text}</Paragraph>
        <SourceList sources={item.sources} />
    </div>
) : null);

export default function BaziPlainSummary({ summary, birthLine, boundaryNotice = null, links, onOpen }) {
    const [openYear, setOpenYear] = useState(null);
    const [openStep, setOpenStep] = useState(null);
    const { self, year, yun } = summary;
    const shownStep = summary.steps.find((item) => item.index === openStep) ?? null;

    return (
        <div className="divide-y divide-[#c8bba7]/80" data-testid="bazi-plain">
            <section className="px-3 py-4 sm:px-6 sm:py-5" aria-label="结论与四柱">
                <p className="mb-4 rounded-xl border-l-4 border-[#a33b30]/70 bg-[#fffaf0]/80 px-3.5 py-3 text-[17px] font-bold leading-8 text-[#28231f]" data-testid="bazi-plain-conclusion">{summary.conclusion}</p>
                <div className="grid grid-cols-4 gap-2 text-center">
                    {summary.pillars.map((pillar) => (
                        <div key={pillar.key} className={`rounded-xl border px-1 py-2 ${pillar.key === 'day' ? 'border-[#a33b30]/45 bg-[#a33b30]/[0.05]' : 'border-[#d5c9b8] bg-[#f7f0e5]'}`}>
                            <p className="text-[11px] text-[#81776b]">{pillar.name}</p>
                            {pillar.gan ? (
                                <p className="mt-0.5 font-serif text-2xl font-bold leading-8">
                                    <span className={`block ${wuxingText(pillar.gan.element)}`}>{pillar.gan.char}</span>
                                    <span className={`block ${wuxingText(pillar.zhi.element)}`}>{pillar.zhi.char}</span>
                                </p>
                            ) : <p className="mt-0.5 flex h-16 items-center justify-center text-xs text-[#81776b]">时辰不详</p>}
                        </div>
                    ))}
                </div>
                <p className="mt-2.5 text-xs leading-5 text-[#6f665d]">{birthLine}</p>
                {boundaryNotice && <div className="mt-2.5">{boundaryNotice}</div>}
            </section>

            <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-self-title">
                <div id="plain-self-title"><SectionHeading seal="命" title={self.heading} /></div>
                <Paragraph className="mt-3">{self.intro}</Paragraph>
                <Paragraph className="mt-2">{self.body}</Paragraph>
                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    <ElementRow label="喜" elements={summary.favorable} tone="good" />
                    <ElementRow label="忌" elements={summary.unfavorable} tone="bad" />
                </dl>
                {self.special && (
                    <div className="mt-3 rounded-xl border border-[#b06a1f]/40 bg-[#b06a1f]/[0.07] px-3 py-2.5" data-testid="bazi-plain-special">
                        <p className="text-sm font-bold text-[#7f4b12]">这张盘有两种看法，先对一对过去的事</p>
                        <p className="mt-1 text-sm leading-6 text-[#514941]">{self.special.other}</p>
                        {summary.checkYears.length > 0 && (
                            <ul className="mt-1.5 space-y-0.5 text-sm leading-6 text-[#3b342e]">
                                {summary.checkYears.map((item) => (
                                    <li key={item.year}>
                                        <b className="tabular-nums">{item.year} 年</b>（{item.ganZhi}）：算{self.special.name}是<b>{item.special === 'good' ? '顺' : '紧'}</b>的，按平常看是<b>{item.plain === 'good' ? '顺' : '紧'}</b>的
                                    </li>
                                ))}
                            </ul>
                        )}
                        <p className="mt-1 text-xs leading-5 text-[#7f4b12]">哪一种和过去对得上，就按哪一种看。下面的大运、流年都按{self.special.name}说。</p>
                    </div>
                )}
                <SourceList sources={[...self.sources, ...(self.special?.sources ?? [])]} className="mt-1" />
            </section>

            {(yun || summary.beforeYun) && (
                <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-yun-title" data-testid="bazi-plain-yun">
                    <div className="flex items-start justify-between gap-2">
                        <div id="plain-yun-title"><SectionHeading seal="运" title={yun ? `现在走${yun.ganZhi}运` : '还没有起运'} note={yun ? `${yun.startYear}—${yun.endYear} 年，虚岁 ${yun.startAge}–${yun.endAge}` : ''} /></div>
                        {yun && <TonePill item={yun} />}
                    </div>
                    <Paragraph className="mt-3">{yun ? yun.text : summary.beforeYun}</Paragraph>
                    {yun && <SourceList sources={yun.sources} className="mt-1" />}
                </section>
            )}

            {year && (
                <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-year-title" data-testid="bazi-plain-year">
                    <div className="flex items-start justify-between gap-2">
                        <div id="plain-year-title"><SectionHeading seal="年" title={`今年 ${year.year} ${year.ganZhi}`} note={year.headline} /></div>
                        <TonePill item={year} />
                    </div>
                    <Paragraph className="mt-3">{year.text}</Paragraph>
                    <SourceList sources={year.sources} className="mt-1" />
                </section>
            )}

            {summary.years.length > 0 && (
                <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-years-title">
                    <div id="plain-years-title"><SectionHeading seal="十" title="往后十年" note="点一年，看那一年怎么说" /></div>
                    <ul className="mt-3 space-y-1.5" data-testid="bazi-plain-years">
                        {summary.years.map((item) => {
                            const open = openYear === item.year;
                            return (
                                <li key={item.year} className="space-y-1.5">
                                    <button
                                        type="button"
                                        aria-expanded={open}
                                        aria-controls={open ? `plain-year-${item.year}` : undefined}
                                        onClick={() => setOpenYear(open ? null : item.year)}
                                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62] ${open ? 'border-[#2d6b62]/50 bg-[#fffaf0]' : 'border-[#d5c9b8] bg-[#f7f0e5]'}`}
                                    >
                                        <span className="w-10 text-sm font-bold tabular-nums text-[#3b342e]">{item.year}</span>
                                        <span className="w-11 font-serif text-lg font-bold">
                                            <span className={wuxingText(item.gan.element)}>{item.gan.char}</span><span className={wuxingText(item.zhi.element)}>{item.zhi.char}</span>
                                        </span>
                                        <span className="min-w-0 flex-1 truncate text-xs text-[#6f665d]">虚岁 {item.age}{item.headline.includes('有变动') ? ' · 有变动' : ''}</span>
                                        <TonePill item={item} />
                                    </button>
                                    <Expandable id={`plain-year-${item.year}`} open={open} item={item} />
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {summary.steps.length > 0 && (
                <section className="px-3 py-5 sm:px-6" aria-labelledby="plain-steps-title">
                    <div id="plain-steps-title"><SectionHeading seal="程" title="一生的大运" note="十年一步，点一步看怎么说" /></div>
                    <ul className="mt-3 grid grid-cols-4 gap-1.5" data-testid="bazi-plain-steps">
                        {summary.steps.map((item) => {
                            const open = openStep === item.index;
                            return (
                                <li key={item.index}>
                                    <button
                                        type="button"
                                        aria-expanded={open}
                                        aria-controls={open ? 'plain-step-detail' : undefined}
                                        onClick={() => setOpenStep(open ? null : item.index)}
                                        className={`flex min-h-[5.25rem] w-full flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62] ${open ? 'border-[#2d6b62] bg-[#fffaf0]' : item.isCurrent ? 'border-[#2d6b62]/60 bg-[#2d6b62]/[0.07]' : 'border-[#d5c9b8] bg-[#f7f0e5]'}`}
                                    >
                                        <span className="text-[11px] tabular-nums text-[#6f665d]">{item.startAge}–{item.endAge}岁</span>
                                        <span className="font-serif text-lg font-bold leading-6 text-[#302a25]">{item.ganZhi}</span>
                                        <TonePill item={item} className="px-2 text-[11px] leading-5" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {shownStep && (
                        <div className="mt-2">
                            <p className="mb-1 text-xs font-bold text-[#514941]">{shownStep.ganZhi}运，{shownStep.startYear}—{shownStep.endYear} 年{shownStep.isCurrent ? '（现在这一步）' : ''}</p>
                            <Expandable id="plain-step-detail" open item={shownStep} />
                        </div>
                    )}
                </section>
            )}

            <section className="px-3 py-5 sm:px-6" aria-label="说明与细盘">
                <p className="text-xs leading-5 text-[#6f665d]" data-testid="bazi-plain-confidence">
                    喜是对命局有利，忌是不利；顺、紧说的是省力还是费力。{summary.confidence}
                </p>
                <p className="mt-4 text-sm font-bold text-[#3b342e]">要看细的</p>
                <nav className="mt-2 flex flex-wrap gap-1.5 print:hidden" aria-label="从白话跳到细盘">
                    {links.map(([label, ref]) => (
                        <button key={label} type="button" onClick={() => onOpen(ref)} className="inline-flex min-h-10 items-center rounded-full border border-[#b9ad98] bg-[#fffaf0]/70 px-3.5 text-sm font-bold text-[#5f574f] hover:border-[#2d6b62] hover:text-[#2d6b62] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">{label}</button>
                    ))}
                </nav>
            </section>
        </div>
    );
}
