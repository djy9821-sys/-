/**
 * 八字分享图弹层：显示生成好的图片，手机上长按保存；也可直接分享或下载。
 * 图片由父组件画好后传入（kind + dataUrl + canvas）：白话长图见 utils/baziPlainShareCard，四柱卡见 utils/baziShareCard。
 */
import React, { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { isNativeShell } from '../../utils/nativeShell';

const toBlob = (canvas) => new Promise((resolve, reject) => {
    try {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败'))), 'image/png');
    } catch (error) {
        reject(error);
    }
});

// 三种图：白话长图（看白话时）、往事对不上时的白话长图（只有四柱和一句实话）、四柱卡（看细盘时）。
const KINDS = {
    plain: {
        title: '白话长图',
        file: '八字白话',
        alt: '的八字白话长图：一句话结论、四柱、喜忌、现在的大运、今年、往后十年与一生的大运',
        footnote: '图上有称呼、生辰、白话结论，和往事对上几条（没对过的写明没对过）；没有档案备注，也没有「先对一对过去」里逐条点的内容。说顺、说紧是倾向，不是定论。',
    },
    held: {
        title: '白话长图',
        file: '八字白话',
        alt: '的八字白话长图：往事对不上，图上只有四柱和一句说明，没有喜忌和往后的话',
        footnote: '往事对不上的盘，图上只印四柱和一句实话，不印喜忌和往后的顺、紧。先换看法或核对出生时间，对上了再出图。',
    },
    chart: {
        title: '命盘分享图',
        file: '八字命盘',
        alt: '的八字命盘分享图：四柱、日主旺衰、格局与当前运限',
        footnote: '图片只含生辰与命盘，没有档案备注；旺衰、格局为程序估算。',
    },
};

const fileNameOf = (prefix, name) => `${prefix}-${(name || '命主').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20) || '命主'}.png`;

export default function BaziShareCardModal({ card, personName = '', onClose, onTrack = () => {} }) {
    const closeRef = useRef(null);
    const [notice, setNotice] = useState('');
    const canShareFiles = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

    useEffect(() => {
        if (!card) return undefined;
        const frame = window.requestAnimationFrame(() => closeRef.current?.focus());
        const handleKey = (event) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKey);
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        return () => {
            window.cancelAnimationFrame(frame);
            document.removeEventListener('keydown', handleKey);
            document.body.style.overflow = overflow;
        };
    }, [card, onClose]);

    if (!card) return null;

    const kind = KINDS[card.kind] ?? KINDS.chart;
    const fileName = fileNameOf(kind.file, personName);

    const download = () => {
        const anchor = document.createElement('a');
        anchor.href = card.dataUrl;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setNotice(isNativeShell() ? '已打开系统分享面板：可存到相册、文件，或直接发给别人。' : '已开始下载，图片在浏览器的下载列表里。');
        onTrack('download');
    };

    const share = async () => {
        try {
            const blob = await toBlob(card.canvas);
            const file = new File([blob], fileName, { type: 'image/png' });
            if (!navigator.canShare({ files: [file] })) {
                setNotice('这台设备不支持分享图片文件，请长按图片保存或点下载。');
                return;
            }
            await navigator.share({ files: [file], title: `${personName.trim() || '命主'}的${kind.file} · 古书派` });
            onTrack('share');
        } catch (error) {
            if (error?.name === 'AbortError') return;
            setNotice('分享没有成功，请长按图片保存或点下载。');
        }
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center print:hidden" role="dialog" aria-modal="true" aria-labelledby="bazi-share-card-title">
            <button type="button" className="absolute inset-0 h-full w-full cursor-default" onClick={onClose} aria-label="关闭分享图" tabIndex={-1} />
            <div className="relative flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#dcb471]/25 bg-[#071719] shadow-2xl">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                    <div>
                        <p id="bazi-share-card-title" className="font-serif text-base font-bold tracking-wider text-[#fbf7ed]">{kind.title}</p>
                        <p className="text-[12px] text-[#fbf7ed]/70">{isNativeShell() ? '点下方按钮保存或发送' : '手机上长按图片即可保存或发送'}</p>
                    </div>
                    <button ref={closeRef} type="button" onClick={onClose} className="inline-flex size-10 items-center justify-center rounded-full text-[#fbf7ed]/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55bba8]" aria-label="关闭分享图">
                        <X className="size-5" aria-hidden="true" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto bg-black/40 p-3">
                    <img src={card.dataUrl} alt={`${personName.trim() || '命主'}${kind.alt}`} className="mx-auto block w-full max-w-[22rem] rounded-xl border border-[#dcb471]/25 shadow-xl" data-testid="bazi-share-card-image" />
                </div>
                <div className="space-y-2 border-t border-white/10 px-4 py-3">
                    <div className="grid grid-cols-2 gap-2">
                        {canShareFiles && (
                            <button type="button" onClick={share} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#2d6b62] px-3 text-sm font-bold text-white hover:bg-[#245a52] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#75b4aa]">
                                <Share2 className="size-4" aria-hidden="true" />分享图片
                            </button>
                        )}
                        <button type="button" onClick={download} className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#dcb471]/40 px-3 text-sm font-bold text-[#f0ce91] hover:bg-[#dcb471]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55bba8] ${canShareFiles ? '' : 'col-span-2'}`}>
                            <Download className="size-4" aria-hidden="true" />下载图片
                        </button>
                    </div>
                    {notice && <p role="status" className="text-xs leading-5 text-[#9fe0d2]">{notice}</p>}
                    <p className="text-[12px] leading-5 text-[#fbf7ed]/65">{kind.footnote}</p>
                </div>
            </div>
        </div>
    );
}
