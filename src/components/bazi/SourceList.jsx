/**
 * 一段话凭的是藏经阁里的哪几条：默认收起；点书名就在当前页翻开那一条，合上回到原处。
 * 给了 reasons（天干、地支、岁运各一句的推法）的，先写怎么推出来的，再列书上的原文。
 */
import React from 'react';
import OpenInCangjing from '../common/OpenInCangjing';

export default function SourceList({ sources, reasons = null, className = '' }) {
    if (!sources?.length) return null;
    return (
        <details className={`print:hidden ${className}`} data-testid="bazi-sources">
            <summary className="inline-flex min-h-9 cursor-pointer select-none items-center rounded text-xs font-bold text-[#7f4b12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]">
                {reasons ? `凭什么这么说（书上 ${sources.length} 条）` : `书上怎么说（${sources.length} 条）`}
            </summary>
            {reasons && <p className="mb-2 text-sm leading-6 text-[#514941]">{reasons.join('')}</p>}
            <ul className="space-y-1.5 border-l-2 border-[#b06a1f]/30 pl-3">
                {sources.map((item) => (
                    <li key={`${item.id}-${item.quote}`} className="text-xs leading-5 text-[#514941]">
                        <span className="font-serif text-sm text-[#3b342e]">「{item.quote}」</span>
                        <OpenInCangjing
                            entryId={item.id}
                            label={item.title}
                            wrapperClassName="block"
                            className="inline-flex min-h-8 items-center gap-1 text-left text-[12px] text-[#2d6b62] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d6b62]"
                            testId="bazi-source-open"
                        />
                    </li>
                ))}
            </ul>
        </details>
    );
}
