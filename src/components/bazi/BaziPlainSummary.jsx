/**
 * 结果页「白话」一屏：不用懂术语也能看——这个命怎么样、现在走什么运、今年和往后十年顺不顺。
 * 话由 utils/baziPlainSummary.js 拼好，这里只管排版；每段下面能翻开所据的古书原文，要看细的再跳到下面各节。
 *
 * 往后的话有几成把握，看往事对得怎样（utils/baziPastCheck.js 的 pastTrustOf）：最上面写明还没对过、对上了、对不上；
 * 对不上的（trust.blocked），往后那几节先收起来，不当成定论摆着。
 */
import React, { useEffect, useRef, useState } from 'react';
import ContactLine from '../common/ContactLine';
import SourceList from './SourceList';
import { SectionHeading } from './BaziBits';
import { TonePill } from './TonePill';
import { WUXING_STYLES } from './baziTheme';
import { plainFootnoteOf } from '../../utils/baziPlainSummary';
import { TONE_LEGEND, TONE_LIMIT, TONE_MONEY_NOTE } from '../../utils/toneMeaning';

const wuxingText = (element) => WUXING_STYLES[element]?.text ?? 'text-[#302a25]';

const Paragraph = ({ children, className = '' }) => <p className={`text-[15px] leading-7 text-[#3b342e] ${className}`}>{children}</p>;

const ElementRow = ({ label, elements, tone }) => (
    <div className="flex items-center gap-2">
        <dt className="text-xs font-bold text-[#5f574f]">{label}</dt>
        <dd className="flex gap-1.5">
            {elements.map((element) => (
                <span key={element} className={`inline-flex size-8 items-center justify-center rounded-lg border font-serif text-base font-bold ${tone === 'good' ? 'border-[#2d6b62]/40 bg-[#2d6b62]/[0.08]' : 'border-[#a33b30]/35 bg-[#a33b30]/[0.07]'} ${wuxingText(element)}`}>{element}</span>
            ))}
        </dd>
    </div>
);

const TRUST_BOX = {
    neutral: 'border-[#b9ad98] bg-[#fffaf0]/70 text-[#514941]',
    good: 'border-[#2d6b62]/45 bg-[#2d6b62]/[0.08] text-[#245a52]',
    mixed: 'border-[#b06a1f]/45 bg-[#b06a1f]/[0.08] text-[#7f4b12]',
    bad: 'border-[#a33b30]/50 bg-[#a33b30]/[0.07] text-[#8f3027]',
};

/**
 * 最上面的一块：这张盘对过去没有，现在的话信得过几成。
 * 没对够、一半、对不上的，右上角给一个跳到「先对一对过去」的钮；对上了的不用再去，那里换成一句小标题。
 */
const TrustBox = ({ trust, onJump, className = '' }) => {
    const settled = trust.status === 'matched' || trust.status === 'fitted';
    return (
        <div className={`rounded-xl border px-3 py-2 ${TRUST_BOX[trust.tone]} ${className}`} data-testid="bazi-plain-trust" data-status={trust.status}>
            <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-2">
                <p className="flex items-center gap-2 text-xs font-bold">
                    <TonePill item={trust} />
                    {settled && <span>准不准，看往事对不对得上</span>}
                </p>
                {!settled && (
                    <button type="button" onClick={onJump} className="inline-flex min-h-11 items-center text-sm font-bold text-[#2d6b62] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62] print:hidden">
                        {trust.status === 'unchecked' ? '去对一对过去' : '看对过去的结果'}
                    </button>
                )}
            </div>
            <p className={`text-sm leading-6 ${settled ? 'mt-1' : ''}`}>{trust.text}{trust.advice ?? ''}</p>
            {trust.passed && trust.status !== 'unchecked' && (
                <p className="text-sm leading-6 print:hidden" data-testid="bazi-plain-passed">
                    上回对的时候，{trust.passed}还没过完；现在过完了，正好验一验。
                    <button type="button" onClick={onJump} className="ml-1 inline-flex min-h-11 items-center font-bold text-[#2d6b62] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">去对这一条</button>
                </p>
            )}
        </div>
    );
};

/** 一年、一步运的话：先说怎么过，再说书上的提醒；凭什么这么说收在下面，要看的自己翻。 */
const Saying = ({ item, className = '' }) => (
    <div className={className}>
        <Paragraph className="font-bold">{item.how}。</Paragraph>
        {item.hint && <Paragraph className="mt-0.5"><span className="text-[#7f4b12]">书上的提醒：</span>{item.hint}。</Paragraph>}
        <SourceList sources={item.sources} reasons={item.reasons} className="mt-0.5" />
    </div>
);

/** 点开一行看那一年（那一步运）的话；一次只开一行。 */
const Expandable = ({ id, open, item }) => (open ? (
    <div id={id} className="rounded-xl border border-[#cbbfac]/80 bg-[#fffaf0]/75 px-3 py-2.5">
        <Saying item={item} />
    </div>
) : null);

/**
 * @param {object} props
 * @param {object} props.summary buildPlainSummary 的结果
 * @param {string} props.birthLine 四柱下面那一行（公历、农历、时辰）
 * @param {React.ReactNode} [props.boundaryNotice] 出生时间离时辰交界很近时的提示
 * @param {React.ReactNode} [props.pastCheck] 「先对一对过去」那一节；问不出往事的盘没有
 * @param {boolean} [props.startAtPast] 一打开就翻到「先对一对过去」（从对账本、首页点「去对一对」进来的）
 * @param {object|null} [props.trust] pastTrustOf 的结果（另带 advice：看不准时先去核什么；passed：对过以后才过完、还没对的那一年）；问不出往事的盘是 null
 * @param {Array<[string, object]>} props.links 跳到细盘各节
 * @param {(ref: object) => void} props.onOpen
 */
export default function BaziPlainSummary({ summary, birthLine, boundaryNotice = null, pastCheck = null, trust = null, startAtPast = false, links, onOpen }) {
    const [openYear, setOpenYear] = useState(null);
    const [openStep, setOpenStep] = useState(null);
    const pastRef = useRef(null);
    const { self, year, yun } = summary;
    const shownStep = summary.steps.find((item) => item.index === openStep) ?? null;
    const blocked = Boolean(trust?.blocked);
    const jumpToPast = () => {
        pastRef.current?.scrollIntoView({ block: 'start' });
        pastRef.current?.focus({ preventScroll: true });
    };
    useEffect(() => {
        if (!startAtPast) return undefined;
        // 等这一屏画完再滚，不然滚到的地方会被后画的往下挤。
        const frame = window.requestAnimationFrame(() => pastRef.current?.scrollIntoView({ block: 'start' }));
        return () => window.cancelAnimationFrame(frame);
    }, [startAtPast]);

    // 往后的几节：现在的大运、今年、往后十年、一生的大运。往事对不上时收进「仍要看」里。
    const forward = (
        <>
            {(yun || summary.beforeYun) && (
                <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-yun-title" data-testid="bazi-plain-yun">
                    <div className="flex items-start justify-between gap-2">
                        <div id="plain-yun-title"><SectionHeading seal="运" title={yun ? `现在走${yun.ganZhi}运` : '还没有起运'} note={yun ? `${yun.startYear}—${yun.endYear} 年，虚岁 ${yun.startAge}–${yun.endAge}` : ''} /></div>
                        {yun && <TonePill item={yun} />}
                    </div>
                    {yun ? <Saying item={yun} className="mt-3" /> : <Paragraph className="mt-3">{summary.beforeYun}</Paragraph>}
                </section>
            )}

            {year && (
                <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-year-title" data-testid="bazi-plain-year">
                    <div className="flex items-start justify-between gap-2">
                        <div id="plain-year-title"><SectionHeading seal="年" title={`今年 ${year.year} ${year.ganZhi}`} /></div>
                        <TonePill item={year} />
                    </div>
                    <Saying item={year} className="mt-3" />
                </section>
            )}

            {summary.years.length > 0 && (
                <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-years-title">
                    <div id="plain-years-title"><SectionHeading seal="十" title="往后十年" note="点一年，看那一年怎么过" /></div>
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
                                        <span className="min-w-0 flex-1 truncate text-xs text-[#5f574f]">虚岁 {item.age}</span>
                                        <TonePill item={item} />
                                    </button>
                                    <Expandable id={`plain-year-${item.year}`} open={open} item={item} />
                                </li>
                            );
                        })}
                    </ul>
                    <p className="mt-3 text-sm leading-6 text-[#514941]" data-testid="bazi-plain-limit">{TONE_LIMIT}<b className="text-[#8f3027]">{TONE_MONEY_NOTE}</b></p>
                </section>
            )}

            {summary.steps.length > 0 && (
                <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-steps-title">
                    <div id="plain-steps-title"><SectionHeading seal="程" title="一生的大运" note="十年一步，点一步看怎么过" /></div>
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
                                        <span className="text-[12px] tabular-nums text-[#5f574f]">{item.startAge}–{item.endAge}岁</span>
                                        <span className="font-serif text-lg font-bold leading-6 text-[#302a25]">{item.ganZhi}</span>
                                        <TonePill item={item} className="px-2 text-[12px] leading-5" />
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
        </>
    );

    return (
        <div className="divide-y divide-[#c8bba7]/80" data-testid="bazi-plain">
            <section className="px-3 py-4 sm:px-6 sm:py-5" aria-label="结论与四柱">
                {blocked && <TrustBox trust={trust} onJump={jumpToPast} className="mb-3" />}
                {blocked ? (
                    <p className="mb-4 rounded-xl border border-dashed border-[#b9ad98] px-3.5 py-3 text-sm leading-6 text-[#5f574f]" data-testid="bazi-plain-conclusion">
                        <b className="block text-xs font-bold text-[#8f3027]">照程序现在的看法（先别信）</b>
                        {summary.conclusion}
                    </p>
                ) : (
                    <p className="mb-2 rounded-xl border-l-4 border-[#a33b30]/70 bg-[#fffaf0]/80 px-3.5 py-3 text-[17px] font-bold leading-8 text-[#28231f]" data-testid="bazi-plain-conclusion">{summary.conclusion}</p>
                )}
                {!blocked && <p className={`${trust ? 'mb-3' : 'mb-4'} text-[13px] leading-5 text-[#5f574f]`} data-testid="bazi-plain-legend">{TONE_LEGEND}</p>}
                {trust && !blocked && <TrustBox trust={trust} onJump={jumpToPast} className="mb-4" />}
                <div className="grid grid-cols-4 gap-2 text-center">
                    {summary.pillars.map((pillar) => (
                        <div key={pillar.key} className={`rounded-xl border px-1 py-2 ${pillar.key === 'day' ? 'border-[#a33b30]/45 bg-[#a33b30]/[0.05]' : 'border-[#d5c9b8] bg-[#f7f0e5]'}`}>
                            <p className="text-[12px] text-[#6b6258]">{pillar.name}</p>
                            {pillar.gan ? (
                                <p className="mt-0.5 font-serif text-2xl font-bold leading-8">
                                    <span className={`block ${wuxingText(pillar.gan.element)}`}>{pillar.gan.char}</span>
                                    <span className={`block ${wuxingText(pillar.zhi.element)}`}>{pillar.zhi.char}</span>
                                </p>
                            ) : <p className="mt-0.5 flex h-16 items-center justify-center text-xs text-[#6b6258]">时辰不详</p>}
                        </div>
                    ))}
                </div>
                <p className="mt-2.5 text-xs leading-5 text-[#5f574f]">{birthLine}</p>
                {boundaryNotice && <div className="mt-2.5">{boundaryNotice}</div>}
            </section>

            <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-self-title">
                <div id="plain-self-title"><SectionHeading seal="命" title={self.heading} /></div>
                <Paragraph className="mt-3">{self.intro}</Paragraph>
                <Paragraph className="mt-2">{self.body}</Paragraph>
                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    <ElementRow label="喜" elements={summary.favorable} tone="good" />
                    <ElementRow label="忌" elements={summary.unfavorable} tone="bad" />
                </dl>
                {blocked && <p className="mt-2 text-xs font-bold leading-5 text-[#8f3027]" data-testid="bazi-plain-favor-warning">往事对不上，这里的喜、忌先别信。</p>}
                {self.special && (
                    <div className="mt-3 rounded-xl border border-[#b06a1f]/40 bg-[#b06a1f]/[0.07] px-3 py-2.5" data-testid="bazi-plain-special">
                        <p className="text-sm font-bold text-[#7f4b12]">这张盘有两种看法</p>
                        <p className="mt-1 text-sm leading-6 text-[#514941]">{self.special.other}</p>
                        <p className="mt-1 text-xs leading-5 text-[#7f4b12]">{pastCheck ? '哪一种对，往下对一对过去的事就知道。' : ''}大运、流年先按{self.special.name}说。</p>
                    </div>
                )}
                <SourceList sources={[...self.sources, ...(self.special?.sources ?? [])]} className="mt-1" />
            </section>

            {pastCheck && <div ref={pastRef} tabIndex={-1} className="scroll-mt-4 focus:outline-none">{pastCheck}</div>}

            {blocked ? (
                <section className="px-3 py-4 sm:px-6 sm:py-5" aria-labelledby="plain-gate-title" data-testid="bazi-plain-gate">
                    <div id="plain-gate-title"><SectionHeading seal="停" title="往后的话先不批" note={trust.label} /></div>
                    <Paragraph className="mt-3">
                        {trust.status === 'mismatched'
                            ? '往事对不上，照现在的看法说的顺、紧多半是反的。上面列了合得更多的看法，先换过去，再往下看。'
                            : '往事对不上，换一种看法也好不了多少。程序看不准这张盘，往后的顺、紧不硬批。先把出生时间核一核，再排一次。'}
                    </Paragraph>
                    <details className="mt-1" data-testid="bazi-plain-gate-more">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold text-[#5f574f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">仍要看程序怎么说（不要当真）</summary>
                        <div className="-mx-3 mt-2 divide-y divide-[#c8bba7]/80 border-t border-[#c8bba7]/80 sm:-mx-6">{forward}</div>
                    </details>
                </section>
            ) : forward}

            <section className="px-3 py-4 sm:px-6 sm:py-5" aria-label="说明与细盘">
                <p className="text-xs leading-5 text-[#5f574f]" data-testid="bazi-plain-confidence">
                    {blocked ? '喜是对命局有利，忌是不利。往事对不上，上面说顺、说紧的话先不要信。' : plainFootnoteOf(summary, trust)}
                </p>
                <p className="mt-4 text-sm font-bold text-[#3b342e]">要看细的</p>
                <nav className="mt-2 flex flex-wrap gap-1.5 print:hidden" aria-label="从白话跳到细盘">
                    {links.map(([label, ref]) => (
                        <button key={label} type="button" onClick={() => onOpen(ref)} className="inline-flex min-h-10 items-center rounded-full border border-[#b9ad98] bg-[#fffaf0]/70 px-3.5 text-sm font-bold text-[#5f574f] hover:border-[#2d6b62] hover:text-[#2d6b62] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">{label}</button>
                    ))}
                </nav>
                <ContactLine place="bazi-plain" compact className="mt-4 print:hidden" />
            </section>
        </div>
    );
}
