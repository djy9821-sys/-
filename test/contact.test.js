import test from 'node:test';
import assert from 'node:assert/strict';

import { WHATSAPP_DISPLAY, WHATSAPP_NUMBER, whatsappLink } from '../src/data/contact.js';

test('点开的和写出来给人抄的是同一个号码', () => {
  assert.equal(WHATSAPP_DISPLAY.replace(/\D/g, ''), WHATSAPP_NUMBER);
  assert.match(WHATSAPP_NUMBER, /^86\d{11}$/, '国家区号加十一位手机号，不带加号、空格');
});

test('WhatsApp 的链接：wa.me 加号码；先打好的一句只有招呼，不带生辰、年份、网址', () => {
  const url = new URL(whatsappLink());
  assert.equal(url.origin + url.pathname, `https://wa.me/${WHATSAPP_NUMBER}`);
  assert.deepEqual([...url.searchParams.keys()], ['text']);
  const text = url.searchParams.get('text');
  assert.match(text, /古书派/);
  assert.doesNotMatch(text, /\d|http|生|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/);
});

test('号码撤下来（空串）就没有链接，各处的入口跟着不显示；写坏的也不给', () => {
  assert.equal(whatsappLink(''), '');
  assert.equal(whatsappLink('+86 189'), '');
});
