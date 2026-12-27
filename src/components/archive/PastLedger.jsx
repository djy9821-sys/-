/**
 * 对账本摊开的样子：准几成、哪一类盘不准、哪几张对不上该去核、还有哪几张没对。
 * 怎么数、怎么说都在 utils/pastLedger.js，这里只管算的次序和排版。
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Copy } from 'lucide-react';
import { track } from '../../utils/analytics';
import { archiveManager } from '../../utils/archiveManager';
import { chartSignatureOf, isAutoRecord } from '../../utils/autoArchive';
import { copyText } from '../../utils/copyText';
import { askableRecord, auditRecord, describeClaim, describeLedger, ledgerText, summarizeLedger } from '../../utils/pastLedger';
import { pastRecordOf } from '../../utils/pastRecord';

const MAX_TROUBLED = 5;
const MAX_ASK = 6;
/** 找「还没对过的」最多翻几张：小孩、问不出往事的盘多的时候，不一直往下翻。 */
const MAX_LOOKED = 60;

const VERDICT_CLASS = {
    few: 'border-[#b9ad98] bg-[#fffaf0]/70 text-[#3b342e]',
    good: 'border-[#2d6b62]/45 bg-[#2d6b62]/[0.08] text-[#245a52]',
    overstated: 'border-[#b06a1f]/45 bg-[#b06a1f]/[0.08] text-[#7f4b12]',
    chance: 'border-[#b06a1f]/45 bg-[#b06a1f]/[0.08] text-[#7f4b12]',
    worse: 'border-[#a33b30]/50 bg-[#a33b30]/[0.07] text-[#8f3027]',
};
const HEADING = 'font-serif text-base font-bold text-[#2e2924]';
const CARD_BUTTON = 'flex min-h-11 w-full items-center gap-2 rounded-xl border border-[#cbbfac] bg-[#fffaf0]/70 px-3 py-2 text-left hover:border-[#2d6b62] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]';

/** 哪一张算不出来就跳过，不让一条坏记录把整本账卡住。 */
const orNull = (work) => {
    try {
        return work();
    } catch (error) {
        console.error('对账时有一张盘算不出来:', error);
        return null;
    }
};
/** 重排一张盘要一会儿：排过的记着，从盘里退回来、改了别的记录，不用全部再排。 */
const audits = new Map();
const auditOf = (record, now) => {
    const key = `${record.id}|${chartSignatureOf(record)}|${JSON.stringify(record.pastCheck)}`;
    if (!audits.has(key)) audits.set(key, orNull(() => auditRecord(record, now)));
    return audits.get(key);
};
/** 让页面先画一画，免得一口气算几十张卡住。 */
const breathe = () => new Promise((resolve) => { window.setTimeout(resolve, 0); });

/** 先问哪几张：说了一半的、又过完一年的在前，归了组的其次，自动记下的最后；同一档里照档案的次序，新的在前。 */
const askOrder = (record) => (Object.keys(pastRecordOf(record.pastCheck).answers).length > 0 ? 0 : isAutoRecord(record) ? 2 : 1);

const useLedger = (records) => {
    const [state, setState] = useState({ ledger: null, ask: [], done: 0, total: 0 });
    useEffect(() => {
        let alive = true;
        const run = async () => {
            const now = new Date();
            const bazi = records.filter((record) => record.type === 'bazi');
            const answered = bazi.filter((record) => Object.keys(pastRecordOf(record.pastCheck).answers).length > 0);
            const found = [];
            for (const [index, record] of answered.entries()) {
                await breathe();
                if (!alive) return;
                const audit = auditOf(record, now);
                if (audit) found.push(audit);
                setState((old) => ({ ...old, done: index + 1, total: answered.length }));
            }
            setState((old) => ({ ...old, ledger: summarizeLedger(found) }));
            // 规则改过、存着的条数旧了的，照现在的改过来：下面列表里每张盘写的就是那几个数。
            const stale = found.filter((audit) => audit.stale);
            if (stale.length > 0) archiveManager.patchRecords(new Map(stale.map((audit) => [audit.id, { pastCheck: audit.past }])), { touch: false });

            const ask = [];
            for (const record of [...bazi].sort((a, b) => askOrder(a) - askOrder(b)).slice(0, MAX_LOOKED)) {
                if (ask.length >= MAX_ASK) break;
                await breathe();
                if (!alive) return;
                const open = orNull(() => askableRecord(record, now));
                if (open) ask.push({ record, ...open });
            }
            setState((old) => ({ ...old, ask }));
        };
        run();
        return () => { alive = false; };
    }, [records]);
    return state;
};

const Share = ({ count: { same, reversed, rate } }) => (same + reversed > 0
    ? <>{same}/{same + reversed}<span className="ml-2 inline-block w-12 text-right font-bold">{rate}%</span></>
    : <span className="text-xs text-[#5f574f]">还没有</span>);

const ClaimRow = ({ claim }) => {
    const warning = describeClaim(claim);
    return (
        <li className="py-2" data-testid="ledger-claim" data-claim={claim.key}>
            <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 text-sm text-[#3b342e]"><b>{claim.label}</b><span className="ml-1.5 text-xs text-[#5f574f]">{claim.charts} 张</span></p>
                <p className="shrink-0 text-sm tabular-nums text-[#3b342e]">
                    {claim.same}/{claim.same + claim.reversed}
                    <span className={`ml-2 inline-block w-12 text-right ${claim.enough ? `font-bold ${warning ? 'text-[#8f3027]' : 'text-[#3b342e]'}` : 'text-xs text-[#5f574f]'}`}>{claim.enough ? `${claim.rate}%` : '条数少'}</span>
                </p>
            </div>
            {warning && <p className="text-xs leading-5 text-[#8f3027]">{warning}</p>}
        </li>
    );
};

/** @param {{ records: Array<object>, onOpen: (record: object, options?: { focus: string }) => void }} props */
export default function PastLedger({ records, onOpen }) {
    const { ledger, ask, done, total } = useLedger(records);
    const [showAll, setShowAll] = useState(false);
    const [notice, setNotice] = useState('');
    const byId = useMemo(() => new Map(records.map((record) => [record.id, record])), [records]);

    if (!ledger) return <p role="status" className="px-4 pb-4 text-sm text-[#5f574f] sm:px-6">正在照现在的规则重排{total > 0 ? `，${done}/${total}` : ''}…</p>;

    const said = describeLedger(ledger);
    const troubled = ledger.troubled.filter((audit) => byId.has(audit.id));
    const copyLedger = async () => {
        const text = ledgerText(ledger, { date: new Date().toLocaleDateString('zh-CN'), build: import.meta.env.VITE_APP_BUILD ?? '' });
        const copied = await copyText(text).catch(() => false);
        track('past_ledger_copy', { ok: copied });
        setNotice(copied ? '已复制，粘贴给调规则的人就行。' : '复制不了，换个浏览器再试。');
    };
    return (
        <div className="space-y-4 px-4 pb-4 sm:px-6" data-testid="ledger">
            <div className={`rounded-xl border px-3 py-2.5 ${VERDICT_CLASS[ledger.verdict]}`} data-testid="ledger-verdict" data-verdict={ledger.verdict}>
                <p className="font-serif text-lg font-bold leading-7">{said.title}</p>
                <p className="mt-0.5 text-sm leading-6">{said.text}</p>
            </div>

            {ledger.claims.length > 0 && (
                <section aria-labelledby="ledger-claims-title">
                    <h3 id="ledger-claims-title" className={HEADING}>哪一类盘准，哪一类不准</h3>
                    <ul className="mt-1 divide-y divide-[#d5c9b8]">
                        {ledger.claims.map((claim) => <ClaimRow key={claim.key} claim={claim} />)}
                    </ul>
                    <details className="text-xs leading-6 text-[#5f574f]">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-[#5f574f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">再分细一点</summary>
                        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm tabular-nums text-[#3b342e]" data-testid="ledger-splits">
                            <dt>说十年大运的</dt><dd className="text-right"><Share count={ledger.kinds.step} /></dd>
                            <dt>说某一年的</dt><dd className="text-right"><Share count={ledger.kinds.year} /></dd>
                            <dt>程序说顺的</dt><dd className="text-right"><Share count={ledger.said.good} /></dd>
                            <dt>程序说紧的</dt><dd className="text-right"><Share count={ledger.said.bad} /></dd>
                            <dt>对过以后才过完的年份</dt><dd className="text-right"><Share count={ledger.passed} /></dd>
                        </dl>
                    </details>
                </section>
            )}

            {troubled.length > 0 && (
                <section aria-labelledby="ledger-troubled-title">
                    <h3 id="ledger-troubled-title" className={HEADING}>对不上的 {troubled.length} 张，先去核</h3>
                    <ul className="mt-2 space-y-2">
                        {(showAll ? troubled : troubled.slice(0, MAX_TROUBLED)).map((audit) => (
                            <li key={audit.id}>
                                <button type="button" onClick={() => onOpen(byId.get(audit.id), { focus: 'past' })} className={CARD_BUTTON} data-testid="ledger-troubled">
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-baseline gap-2">
                                            <b className="truncate text-sm text-[#302a25]">{audit.name}</b>
                                            <span className={`shrink-0 text-xs font-bold ${audit.standing === 'below' ? 'text-[#8f3027]' : 'text-[#7f4b12]'}`}>{audit.standing === 'below' ? '只对上' : '一半，对上'} {audit.hits}/{audit.total}</span>
                                        </span>
                                        <span className="block text-xs leading-5 text-[#5f574f]">{audit.advice.text}</span>
                                    </span>
                                    <ArrowRight className="size-4 shrink-0 text-[#2d6b62]" aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                    {troubled.length > MAX_TROUBLED && !showAll && (
                        <button type="button" onClick={() => setShowAll(true)} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-[#2d6b62] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">看全部 {troubled.length} 张</button>
                    )}
                </section>
            )}

            {ask.length > 0 && (
                <section aria-labelledby="ledger-ask-title">
                    <h3 id="ledger-ask-title" className={HEADING}>接着对这几张</h3>
                    <p className="mt-0.5 text-xs leading-5 text-[#5f574f]">人不在跟前的，点开盘，再点「替人看？发给他答」。</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                        {ask.map(({ record, said: count, passed }) => (
                            <li key={record.id} className="min-w-0 max-w-full">
                                <button type="button" onClick={() => onOpen(record, { focus: 'past' })} className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border border-[#2d6b62]/45 bg-[#fffaf0]/75 px-3.5 text-sm font-bold text-[#245a52] hover:bg-[#fffaf0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]" data-testid="ledger-ask">
                                    <span className="truncate">{record.name?.trim() || '未命名'}</span>
                                    {(passed > 0 || count > 0) && <span className="shrink-0 text-xs font-normal text-[#5f574f]">{passed > 0 ? '又过完一年' : `说了 ${count} 条`}</span>}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <div>
                {ledger.clear > 0 && (
                    <>
                        <button type="button" onClick={copyLedger} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#2d6b62] px-4 text-sm font-bold text-white hover:bg-[#245950] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70b2a8]">
                            <Copy className="size-4" aria-hidden="true" />复制这份账
                        </button>
                        <p className="mt-1.5 text-xs leading-5 text-[#5f574f]" role="status">{notice || '只有合计的数，没有姓名、生辰、哪一年。拿它调规则，准头才往上走。'}</p>
                    </>
                )}
                <details className="text-xs leading-6 text-[#5f574f]">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-bold text-[#5f574f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">这本账怎么算</summary>
                    <p>
                        只认头一回点的：点过一条，盘上的说法就翻开了，看过再改口的不算{ledger.left.revised > 0 ? `（${ledger.left.revised} 条）` : ''}。照往事换过看法的，仍按没换以前的数；照往事换过时辰的，整张不算{ledger.left.trial > 0 ? `（${ledger.left.trial} 张）` : ''}。
                        一张盘里的几条常常一起对、一起错，所以范围放得宽。「瞎蒙」是顺、紧各有多少照旧，随便配也能碰对的那一份，比它高不出多少的，不叫准。
                    </p>
                    <p className="mt-1">全在这台设备上算，不上传。</p>
                </details>
            </div>
        </div>
    );
}
