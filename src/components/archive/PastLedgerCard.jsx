/**
 * 档案页「对账本」的一行：几张盘对过往事、说清几条；点「看账」才下载、才算（要把对过的盘重排一遍）。
 * 没下载成（多半是断网）只在这一行下面提示一句，不把整页档案换成报错页。
 */
import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { track } from '../../utils/analytics';
import { pastCountsOf } from '../../utils/pastRecord';

const loadLedger = () => import('./PastLedger.jsx');
const PastLedger = lazy(loadLedger);

/** 开着没有，在这一次打开网站的时候记着：点进一张盘再退回来，账还摊着。 */
const OPEN_KEY = 'gushupai-ledger-open';
const readOpen = () => {
    try {
        return window.sessionStorage.getItem(OPEN_KEY) === '1';
    } catch {
        return false;
    }
};
const saveOpen = (open) => {
    try {
        if (open) window.sessionStorage.setItem(OPEN_KEY, '1');
        else window.sessionStorage.removeItem(OPEN_KEY);
    } catch {
        // 记不住也不影响这一回看账
    }
};

/** @param {{ records: Array<object>, onOpen: (record: object, options?: { focus: string }) => void }} props */
export default function PastLedgerCard({ records, onOpen }) {
    // idle 收着｜loading 正在下载｜open 摊开｜failed 没下载成
    const [status, setStatus] = useState(() => (readOpen() ? 'loading' : 'idle'));
    useEffect(() => {
        if (status !== 'loading') return undefined;
        let alive = true;
        loadLedger().then(() => alive && setStatus('open'), () => alive && setStatus('failed'));
        return () => { alive = false; };
    }, [status]);

    const totals = useMemo(() => records.map(pastCountsOf).filter(Boolean).reduce(
        (sum, item) => ({ charts: sum.charts + 1, total: sum.total + item.total }),
        { charts: 0, total: 0 },
    ), [records]);
    const hasBazi = useMemo(() => records.some((record) => record.type === 'bazi'), [records]);
    if (!hasBazi) return null;

    const shown = status === 'open' || status === 'loading';
    const toggle = () => {
        saveOpen(!shown);
        setStatus(shown ? 'idle' : 'loading');
        if (!shown) track('past_ledger_open');
    };
    return (
        <div className="border-b border-[#cabda8]/70" data-testid="archive-ledger">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                <p className="min-w-0 text-xs leading-5 text-[#5c544a]" data-testid="archive-past-totals">
                    <strong className="block text-sm font-bold text-[#3b342e]">对账本：程序对真人准几成</strong>
                    {totals.total > 0 ? `${totals.charts} 张盘对过往事，说清 ${totals.total} 条。` : '还没有对过往事的盘。挑一张，先对一对过去。'}
                </p>
                <button type="button" onClick={toggle} aria-expanded={shown} aria-controls="archive-ledger-body" className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-[#2d6b62]/45 bg-[#fffaf0]/75 px-4 text-sm font-bold text-[#245a52] hover:bg-[#fffaf0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">
                    {shown ? '收起' : '看账'}
                </button>
            </div>
            {status === 'failed' && <p role="alert" className="px-4 pb-3 text-xs text-[#87342d] sm:px-6">对账本没打开，检查网络后再点一次。</p>}
            <div id="archive-ledger-body">
                {status === 'loading' && <p role="status" className="px-4 pb-4 text-sm text-[#5f574f] sm:px-6">正在翻账…</p>}
                {status === 'open' && <Suspense fallback={null}><PastLedger records={records} onOpen={onOpen} /></Suspense>}
            </div>
        </div>
    );
}
