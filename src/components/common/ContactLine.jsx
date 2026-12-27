/**
 * 联系方式一行：点开 WhatsApp 直接聊，或者把号码抄走。号码在 data/contact.js；没有公开号码时整行不画。
 * tone：paper 用在纸色底上（八字白话页），dark 用在深色底上（关于页）。place 记进匿名统计，看哪一处有人点。
 * compact：只写「复制号码」，抄好了再说是哪个号，窄屏上两个钮一行放得下。
 */
import React, { useState } from 'react';
import { WHATSAPP_DISPLAY, whatsappLink } from '../../data/contact';
import { track } from '../../utils/analytics';
import { copyText } from '../../utils/copyText';

const TONES = {
    paper: {
        open: 'bg-[#2d6b62] text-white hover:bg-[#245a52] focus-visible:ring-[#75b4aa]',
        copy: 'border-[#b9ad98] bg-[#fffaf0]/70 text-[#514941] hover:border-[#2d6b62] focus-visible:ring-[#2d6b62]',
        note: 'text-[#245a52]',
    },
    dark: {
        open: 'bg-[#2d6b62] text-white hover:bg-[#245a52] focus-visible:ring-[#55bba8]',
        copy: 'border-[#dcb471]/30 text-[#f0ce91] hover:bg-[#dcb471]/10 focus-visible:ring-[#55bba8]',
        note: 'text-[#9fe0d2]',
    },
};

export default function ContactLine({ place, tone = 'paper', compact = false, className = '' }) {
    const [notice, setNotice] = useState('');
    const href = whatsappLink();
    if (!href) return null;
    const style = TONES[tone] ?? TONES.paper;
    const copy = async () => {
        const done = await copyText(WHATSAPP_DISPLAY).catch(() => false);
        setNotice(done ? `已复制 ${WHATSAPP_DISPLAY}。` : `复制不了，请照着抄：${WHATSAPP_DISPLAY}`);
        track('contact_copy', { place });
    };
    return (
        <div className={className} data-testid="contact-line">
            <div className="flex flex-wrap gap-2">
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('contact_open', { place })}
                    className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold no-underline focus-visible:outline-none focus-visible:ring-2 ${style.open}`}
                >
                    WhatsApp 问我们
                </a>
                <button type="button" onClick={copy} aria-label={`复制 WhatsApp 号码 ${WHATSAPP_DISPLAY}`} className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 ${style.copy}`}>
                    {compact ? '复制号码' : <>{WHATSAPP_DISPLAY}<span className="font-normal">复制</span></>}
                </button>
            </div>
            <p role="status" className={`mt-1 text-sm leading-6 tabular-nums empty:hidden ${style.note}`}>{notice}</p>
        </div>
    );
}
