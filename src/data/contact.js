/**
 * 公开的联系方式。页面上的入口（关于页、「更多」、首页、八字白话页末尾）都从这里取。
 * 要撤下来，把 WHATSAPP_NUMBER 改成空串，各处的入口就都不显示。
 */
export const WHATSAPP_NUMBER = '8618921391097';

/** 给人看、给人抄的写法。 */
export const WHATSAPP_DISPLAY = '+86 189 2139 1097';

/** 点开以后替人先打好的一句。只有招呼，不带姓名、生辰、盘上的话。 */
const GREETING = '你好，我在古书派看到的，想请教一下。';

/** 直接打开和这个号码聊天的链接（WhatsApp 官方的 wa.me 写法：国家区号加号码，不带加号、空格）；没有公开号码时是空串。 */
export const whatsappLink = (number = WHATSAPP_NUMBER) => (/^\d{8,15}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(GREETING)}` : '');
