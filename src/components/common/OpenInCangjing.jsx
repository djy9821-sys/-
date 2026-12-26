/**
 * 「在藏经阁里翻到这一条」：在当前页面上盖一层藏经阁，展开到这一条所在的那一篇；合上就回到原处，命盘和滚动位置都不动。
 */
import React, { Suspense, lazy, useState } from 'react';

// 藏经阁的翻阅层：点了才下载。先自己下载一遍，成了再交给 lazy 去画，
// 这样没下载成（多半是断网）只在这一条下面提示一句，不会把整页命盘换成报错页。
const loadCangjingReader = () => import('../cangjing/CangjingReader.jsx');
const CangjingReader = lazy(loadCangjingReader);

const BUTTON_CLASS = 'inline-flex min-h-8 items-center gap-1 rounded-full border border-[#a33b30]/35 px-3 text-xs font-bold text-[#96372e] transition hover:bg-[#a33b30]/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]';

/**
 * @param {{ entryId: string, label?: string, className?: string, wrapperClassName?: string, testId?: string }} props
 *   entryId：藏经阁里的条目编号；label：按钮上的字
 */
export default function OpenInCangjing({
    entryId, label = '在藏经阁里翻到这一条', className = BUTTON_CLASS,
    wrapperClassName = 'mt-2.5 flex flex-wrap items-center justify-end gap-x-2 gap-y-1', testId = 'classic-open-cangjing',
}) {
    // idle 没打开｜loading 正在下载｜open 开着｜failed 没下载成
    const [status, setStatus] = useState('idle');
    const open = () => {
        // 下载的那一会儿不把按钮设成 disabled：那样焦点会丢，合上以后回不到这个按钮上。
        if (status === 'loading' || status === 'open') return;
        setStatus('loading');
        loadCangjingReader().then(() => setStatus('open'), () => setStatus('failed'));
    };
    return (
        <>
            <span className={wrapperClassName}>
                {status === 'failed' && <span className="text-[11px] text-[#96372e]" role="status">藏经阁没打开，检查网络后再点一次。</span>}
                <button type="button" onClick={open} aria-busy={status === 'loading'} className={`${className} ${status === 'loading' ? 'opacity-60' : ''}`} data-testid={testId}>
                    {status === 'loading' ? '正在取书…' : label} <span aria-hidden="true">›</span>
                </button>
            </span>
            {status === 'open' && (
                <Suspense fallback={null}>
                    <CangjingReader entryId={entryId} onClose={() => setStatus('idle')} />
                </Suspense>
            )}
        </>
    );
}
