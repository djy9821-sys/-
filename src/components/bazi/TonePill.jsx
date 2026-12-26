/** 顺、紧、有顺有紧、平的小标签，白话页各处共用。 */
import React from 'react';

const TONE_CLASS = {
    good: 'bg-[#2d6b62] text-white',
    bad: 'bg-[#a33b30] text-white',
    mixed: 'bg-[#a86518] text-white',
    neutral: 'bg-[#7d7368] text-white',
};

export const TonePill = ({ item, className = '' }) => (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full px-2.5 text-xs font-bold leading-6 ${TONE_CLASS[item.tone] ?? TONE_CLASS.neutral} ${className}`}>{item.label}</span>
);
