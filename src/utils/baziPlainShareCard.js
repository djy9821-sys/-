/**
 * 八字白话长图：把白话页的结论、四柱、喜忌、现在的大运、今年、往后十年、一生的大运画成一张竖长图（canvas），
 * 批完可以直接发给客人。纸色底、字大，说的话和白话页是同一份（buildPlainSummary 的结果），这里不另下判断。
 * 大运、今年只印怎么过和书上的提醒；天干地支怎么推出来的在页面上翻，图上不印。
 *
 * 字号：图宽 1080，手机上满屏看只剩三分之一多一点大。最小的字用 34，在 390 宽的手机上看着是 12。
 *
 * 分三步：buildPlainShareModel 整理成纯数据；layoutPlainShareCard 量字、断行，排出每一笔的位置和整张图的高；
 * drawPlainShareCard 照排好的画。先量后画，是因为图有多高要量完才知道。不依赖第三方绘图库。
 * 图上不印带生辰的链接：图片里的网址点不了，要给链接另有「分享链接」。
 *
 * 往事对得怎样也印在图上（pastTrustOf 的结果）：结论下面一行写明还没对过、对上几条、信得过几成。
 * 往事对不上的盘（trust.blocked），喜忌和往后的话都靠不住，图上不印，只留四柱和一句实话。
 */

import { plainFootnoteOf } from './baziPlainSummary.js';
import { TONE_LEGEND, TONE_LIMIT, TONE_MONEY_NOTE } from './toneMeaning.js';

export const PLAIN_SHARE_WIDTH = 1080;
/** 画布最多这么多像素：苹果手机上的画布超过一千六百多万像素会画成空白，留足余量。 */
export const PLAIN_SHARE_MAX_PIXELS = 10_000_000;

const MARGIN = 64;
const INNER = PLAIN_SHARE_WIDTH - MARGIN * 2;

const PAPER = '#f4ecdf';
const CARD = '#fffaf0';
const INK = '#28231f';
const TEXT = '#3b342e';
const GRAY = '#6f665d';
const LINE = '#c8bba7';
const RED = '#a33b30';
const TEAL = '#2d6b62';
const AMBER = '#7f4b12';
const WUXING_COLOR = { 木: '#247055', 火: '#ad3f32', 土: '#86603b', 金: '#9a7119', 水: '#315f7d' };
const TONE_COLOR = { good: '#2d6b62', bad: '#a33b30', mixed: '#a86518', neutral: '#7d7368' };
/** 往事对得怎样那半句话的颜色（纸色底上的深色字）。 */
const TRUST_COLOR = { good: '#245a52', mixed: AMBER, bad: '#8f3027', neutral: GRAY };
const SERIF = '"Noto Serif SC", "Songti SC", "STSong", "SimSun", "Source Han Serif SC", serif';
const SANS = '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif';

/** 正文、小字的字号与行高。 */
const BODY = Object.freeze({ size: 38, lineHeight: 62 });
const SMALL = Object.freeze({ size: 34, lineHeight: 52 });

const GENDER_LABEL = { male: '男', female: '女' };

/**
 * 出生时间离时辰交界很近时，图上也照实提醒一句（与白话页四柱下面的提示同一个意思）。
 * @param {object|null} boundary buildBaziChart(...).timeInfo.boundary
 * @param {string} [dayGanZhi] 现在这张盘的日柱：换了时辰连日柱也变的，一并写明
 */
export const boundaryNoteOf = (boundary, dayGanZhi = '') => {
  if (!boundary?.alternative) return '';
  const { alternative } = boundary;
  const dayChanged = dayGanZhi && alternative.dayGanZhi && alternative.dayGanZhi !== dayGanZhi;
  return `离时辰交界只有 ${boundary.minutesToBoundary} 分钟：钟表 ${boundary.boundaryClockTime} ${boundary.isBeforeBoundary ? '及之后' : '之前'}出生则为${alternative.hourName}，`
    + `时柱 ${alternative.timeGanZhi}${dayChanged ? `，日柱 ${alternative.dayGanZhi}` : ''}。出生时间记得不准时，两个时柱都值得对照。`;
};

const uniqueTitles = (lists) => [...new Set(lists.flatMap((list) => (list ?? []).map((item) => item?.title)).filter(Boolean))];

/**
 * @param {object} summary buildPlainSummary 的结果
 * @param {object} [options]
 * @param {string} [options.personName]
 * @param {'male'|'female'|null} [options.gender]
 * @param {string} [options.birthLine] 白话页四柱下面那一行（公历、农历、时辰）
 * @param {string} [options.note] 要提醒的一句（出生时间离时辰交界很近之类），没有就不画
 * @param {object|null} [options.trust] 往事对得怎样（pastTrustOf 的结果，可带 advice）；问不出往事的盘没有
 * @param {string} [options.site] 页脚的网址
 * @param {Date} [options.today] 哪天排的：图上的「现在」「今年」是相对这一天说的
 */
export const buildPlainShareModel = (summary, {
  personName = '', gender = null, birthLine = '', note = '', trust = null, site = 'www.gushupaiapp.online', today = new Date(),
} = {}) => {
  if (!summary?.conclusion || !Array.isArray(summary.pillars)) throw new Error('缺少白话提要');
  const { self, yun, year } = summary;
  const section = (title, item, noteText) => ({ title, note: noteText, tone: item.tone, label: item.label, how: `${item.how}。`, hint: item.hint ? `书上的提醒：${item.hint}。` : '' });
  return {
    title: '古书派 · 八字白话',
    name: personName.trim() || '命主',
    gender: GENDER_LABEL[gender] ?? '',
    birthLine,
    note,
    conclusion: summary.conclusion,
    trust: trust ? {
      status: trust.status, tone: trust.tone, label: trust.label, claim: trust.claim, blocked: Boolean(trust.blocked),
      text: `${trust.fact}${trust.advice ?? ''}`,
    } : null,
    pillars: summary.pillars,
    self: { heading: self.heading, intro: self.intro, body: self.body },
    favorable: summary.favorable ?? [],
    unfavorable: summary.unfavorable ?? [],
    yun: yun
      ? section(`现在走${yun.ganZhi}运`, yun, `${yun.startYear}—${yun.endYear} 年，虚岁 ${yun.startAge}–${yun.endAge}`)
      : summary.beforeYun ? { title: '还没有起运', note: '', tone: null, label: '', how: summary.beforeYun, hint: '' } : null,
    year: year ? section(`今年 ${year.year} ${year.ganZhi}`, year, '') : null,
    years: (summary.years ?? []).map((item) => ({
      year: item.year, age: item.age, gan: item.gan, zhi: item.zhi, tone: item.tone, label: item.label,
    })),
    steps: (summary.steps ?? []).map((item) => ({
      ages: `${item.startAge}–${item.endAge}岁`, ganZhi: item.ganZhi, tone: item.tone, label: item.label, isCurrent: item.isCurrent,
    })),
    sources: uniqueTitles([self.sources, self.special?.sources, yun?.sources, year?.sources]),
    confidence: trust?.blocked
      ? '先换一种看法，或者把出生时间核一核；往事对上了，再出图。'
      : plainFootnoteOf(summary, trust),
    madeOn: `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日排`,
    site,
  };
};

/** 一生的大运，一格多高。 */
const STEP = 192;

/** 不能放在行首的标点；不能放在行尾的标点。 */
const NO_START = new Set([...'，。；：、！？）」』》…—·％%,.;:!?)']);
const NO_END = new Set([...'（「『《(']);
/** 断行的最小单位：一串数字、字母（年份、UTC+7:30 不从中间断开），一段空白，或一个字。 */
const TOKEN = /[A-Za-z0-9+\-–—:.%/]+|\s+|[\s\S]/gu;

/**
 * 按宽度断行。汉字逐字断，数字和字母成串不拆；逗号、句号不落在行首，前括号不落在行尾。
 * @param {{ measureText: (text: string) => { width: number } }} ctx 已经设好字体的 2D 上下文
 * @returns {string[]}
 */
export const wrapText = (ctx, text, maxWidth) => {
  const lines = [];
  let line = '';
  (String(text ?? '').match(TOKEN) ?? []).forEach((token) => {
    if (/^\s+$/.test(token)) {
      if (line) line += ' ';
      return;
    }
    if (!line || NO_START.has(token) || ctx.measureText(line + token).width <= maxWidth) {
      line += token;
      return;
    }
    const last = line.slice(-1);
    const carry = NO_END.has(last) ? last : '';
    lines.push((carry ? line.slice(0, -1) : line).trimEnd());
    line = carry + token;
  });
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
};

/**
 * 按「段」断行：一行里放得下几段就放几段，段与段之间用 separator 连着；一段话不从中间拆开，
 * 免得出生时间那一行剩一个「时」字掉到下一行。一段本身比一行还长的，才按字断。
 * @returns {string[]}
 */
export const wrapSegments = (ctx, segments, maxWidth, separator) => {
  const lines = [];
  let line = '';
  segments.filter(Boolean).forEach((segment) => {
    const joined = line ? `${line}${separator}${segment}` : segment;
    if (ctx.measureText(joined).width <= maxWidth) {
      line = joined;
      return;
    }
    if (line) lines.push(line);
    const parts = wrapText(ctx, segment, maxWidth);
    line = parts.pop() ?? '';
    lines.push(...parts);
  });
  if (line) lines.push(line);
  return lines;
};

const fontOf = (size, weight = 400, family = SANS) => `${weight} ${size}px ${family}`;
/** 一行字的基线：行框的中线往下约三分之一个字高。 */
const baselineOf = (top, lineHeight, size) => Math.round(top + lineHeight / 2 + size * 0.36);

/**
 * 量字、断行，排出整张图。
 * @param {object} ctx 2D 上下文（只用来量字宽）
 * @param {object} model buildPlainShareModel 的结果
 * @returns {{ width: number, height: number, ops: object[] }} ops：照顺序画的每一笔（rect、line、text）
 */
export const layoutPlainShareCard = (ctx, model) => {
  const ops = [];
  let y = 0;

  const widthOf = (value, font) => {
    ctx.font = font;
    return ctx.measureText(value).width;
  };
  const text = (value, x, top, { size, lineHeight = size * 1.5, weight = 400, family = SANS, color = TEXT, align = 'left', letterSpacing = 0, maxWidth = null }) => {
    if (!value) return;
    ops.push({ type: 'text', text: value, x, y: baselineOf(top, lineHeight, size), font: fontOf(size, weight, family), color, align, letterSpacing, maxWidth });
  };
  const rect = (x, top, width, height, { radius = 0, fill = null, stroke = null, lineWidth = 2 }) => {
    ops.push({ type: 'rect', x, y: top, width, height, radius, fill, stroke, lineWidth });
  };
  /** 一段话：断行后逐行排下去，y 跟着走。给了 separator 的按段断行（见 wrapSegments）。 */
  const paragraph = (value, { size, lineHeight, weight = 400, color = TEXT, x = MARGIN, width = INNER, align = 'left', separator = null }) => {
    if (!value) return;
    ctx.font = fontOf(size, weight);
    const lines = separator ? wrapSegments(ctx, value.split(separator), width, separator) : wrapText(ctx, value, width);
    lines.forEach((line) => {
      text(line, align === 'center' ? x + width / 2 : x, y, { size, lineHeight, weight, color, align });
      y += lineHeight;
    });
  };
  const divider = () => {
    y += 44;
    ops.push({ type: 'line', x1: MARGIN, x2: PLAIN_SHARE_WIDTH - MARGIN, y, color: LINE, lineWidth: 2 });
    y += 44;
  };
  /** 顺、紧的小牌子，右边对齐到 right。 */
  const pill = (item, right, top, { size = SMALL.size, height = 54 } = {}) => {
    if (!item?.label) return;
    const width = Math.round(widthOf(item.label, fontOf(size, 700)) + 36);
    rect(right - width, top, width, height, { radius: height / 2, fill: TONE_COLOR[item.tone] ?? TONE_COLOR.neutral });
    text(item.label, right - width / 2, top, { size, lineHeight: height, weight: 700, color: '#ffffff', align: 'center' });
  };
  /** 一节的标题：朱印一个字、标题、右边的小牌子，下面一行小字。 */
  const heading = (seal, title, { item = null, note = '' } = {}) => {
    rect(MARGIN, y, 56, 56, { radius: 10, fill: 'rgba(163, 59, 48, 0.06)', stroke: 'rgba(163, 59, 48, 0.35)' });
    text(seal, MARGIN + 28, y, { size: 30, lineHeight: 56, weight: 700, family: SERIF, color: '#96372e', align: 'center' });
    text(title, MARGIN + 76, y, { size: 44, lineHeight: 56, weight: 700, color: INK, maxWidth: INNER - 76 - (item?.label ? 196 : 0) });
    pill(item, PLAIN_SHARE_WIDTH - MARGIN, y + 1);
    y += 56;
    if (note) {
      y += 6;
      paragraph(note, { ...SMALL, color: GRAY, x: MARGIN + 76, width: INNER - 76 });
    }
    y += 22;
  };

  // 抬头
  y = 76;
  text(model.title, PLAIN_SHARE_WIDTH / 2, y, { size: 34, lineHeight: 46, weight: 600, color: RED, align: 'center', letterSpacing: 6 });
  y += 46 + 18;
  text(`${model.name}${model.gender ? `\u3000${model.gender}` : ''}`, PLAIN_SHARE_WIDTH / 2, y, { size: 64, lineHeight: 88, weight: 700, family: SERIF, color: INK, align: 'center', maxWidth: INNER });
  y += 88 + 10;
  paragraph(model.birthLine, { ...SMALL, color: GRAY, align: 'center', separator: ' · ' });

  const blocked = Boolean(model.trust?.blocked);
  y += 34;
  if (blocked) {
    // 往事对不上：不印结论，印一句实话。
    ctx.font = fontOf(BODY.size, 700);
    const lines = wrapText(ctx, model.trust.text, INNER - 72);
    const height = lines.length * BODY.lineHeight + 56 + 72;
    rect(MARGIN, y, INNER, height, { radius: 20, fill: 'rgba(163, 59, 48, 0.07)', stroke: 'rgba(163, 59, 48, 0.5)' });
    pill(model.trust, MARGIN + 36 + Math.round(widthOf(model.trust.label, fontOf(SMALL.size, 700)) + 36), y + 28);
    lines.forEach((line, index) => text(line, MARGIN + 36, y + 28 + 72 + index * BODY.lineHeight, { ...BODY, weight: 700, color: '#8f3027' }));
    y += height;
  } else {
    // 一句话结论
    ctx.font = fontOf(46, 700);
    const conclusionLines = wrapText(ctx, model.conclusion, INNER - 84);
    const conclusionHeight = conclusionLines.length * 74 + 60;
    rect(MARGIN, y, INNER, conclusionHeight, { radius: 20, fill: CARD });
    rect(MARGIN, y, 10, conclusionHeight, { radius: 5, fill: RED });
    conclusionLines.forEach((line, index) => text(line, MARGIN + 46, y + 30 + index * 74, { size: 46, lineHeight: 74, weight: 700, color: INK }));
    y += conclusionHeight + 18;
    // 顺、紧是什么意思，紧跟着说清
    paragraph(TONE_LEGEND, { ...SMALL, color: GRAY });
    // 往事对得怎样：小牌子，后面跟半句把握
    if (model.trust) {
      y += 22;
      const labelWidth = Math.round(widthOf(model.trust.label, fontOf(SMALL.size, 700)) + 36);
      pill(model.trust, MARGIN + labelWidth, y);
      ctx.font = fontOf(SMALL.size);
      const claimLines = wrapText(ctx, model.trust.claim, INNER - labelWidth - 18);
      claimLines.forEach((line, index) => text(line, MARGIN + labelWidth + 18, y + index * 54, { size: SMALL.size, lineHeight: 54, color: TRUST_COLOR[model.trust.tone] ?? GRAY }));
      y += Math.max(1, claimLines.length) * 54;
    }
  }

  // 四柱
  y += 40;
  const gap = 20;
  const cell = (INNER - gap * 3) / 4;
  model.pillars.forEach((pillar, index) => {
    const x = MARGIN + (cell + gap) * index;
    const isDay = pillar.key === 'day';
    rect(x, y, cell, 276, { radius: 18, fill: isDay ? 'rgba(163, 59, 48, 0.05)' : '#f7f0e5', stroke: isDay ? 'rgba(163, 59, 48, 0.45)' : '#d5c9b8' });
    text(pillar.name, x + cell / 2, y + 16, { size: SMALL.size, lineHeight: 46, color: '#81776b', align: 'center' });
    if (!pillar.gan) {
      text('时辰不详', x + cell / 2, y + 126, { size: SMALL.size, lineHeight: 48, color: '#81776b', align: 'center' });
      return;
    }
    text(pillar.gan.char, x + cell / 2, y + 68, { size: 84, lineHeight: 96, weight: 700, family: SERIF, color: WUXING_COLOR[pillar.gan.element] ?? INK, align: 'center' });
    text(pillar.zhi.char, x + cell / 2, y + 164, { size: 84, lineHeight: 96, weight: 700, family: SERIF, color: WUXING_COLOR[pillar.zhi.element] ?? INK, align: 'center' });
  });
  y += 276;
  if (model.note) {
    y += 24;
    ctx.font = fontOf(SMALL.size);
    const noteLines = wrapText(ctx, model.note, INNER - 56);
    rect(MARGIN, y, INNER, noteLines.length * SMALL.lineHeight + 32, { radius: 14, fill: 'rgba(176, 106, 31, 0.08)', stroke: 'rgba(176, 106, 31, 0.4)' });
    noteLines.forEach((line, index) => text(line, MARGIN + 28, y + 16 + index * SMALL.lineHeight, { ...SMALL, color: AMBER }));
    y += noteLines.length * SMALL.lineHeight + 32;
  }

  if (blocked) {
    y += 34;
    paragraph('往事对不上的盘，喜忌和往后的顺、紧都靠不住，这张图上没有印。', { ...SMALL, color: GRAY });
  } else {
    // 命：旺弱、喜忌
    divider();
    heading('命', model.self.heading);
    paragraph(model.self.intro, BODY);
    y += 14;
    paragraph(model.self.body, BODY);
    y += 26;
    let x = MARGIN;
    [['喜', model.favorable, TEAL], ['忌', model.unfavorable, RED]].forEach(([label, elements, color]) => {
      if (!elements.length) return;
      text(label, x, y, { size: SMALL.size, lineHeight: 64, weight: 700, color: GRAY });
      x += 50;
      elements.forEach((element) => {
        rect(x, y, 64, 64, { radius: 12, fill: CARD, stroke: color });
        text(element, x + 32, y, { size: 34, lineHeight: 64, weight: 700, family: SERIF, color: WUXING_COLOR[element] ?? INK, align: 'center' });
        x += 76;
      });
      x += 30;
    });
    y += 64;

    // 现在的大运、今年
    [['运', model.yun], ['年', model.year]].forEach(([seal, item]) => {
      if (!item) return;
      divider();
      heading(seal, item.title, { item, note: item.note });
      paragraph(item.how, { ...BODY, weight: 700 });
      if (item.hint) {
        y += 8;
        paragraph(item.hint, BODY);
      }
    });

    // 往后十年
    if (model.years.length) {
      divider();
      heading('十', '往后十年');
      model.years.forEach((item) => {
        rect(MARGIN, y, INNER, 84, { radius: 16, fill: '#f7f0e5', stroke: '#d5c9b8' });
        text(String(item.year), MARGIN + 28, y, { size: 38, lineHeight: 84, weight: 700, color: TEXT });
        text(item.gan.char, MARGIN + 170, y, { size: 46, lineHeight: 84, weight: 700, family: SERIF, color: WUXING_COLOR[item.gan.element] ?? INK });
        text(item.zhi.char, MARGIN + 220, y, { size: 46, lineHeight: 84, weight: 700, family: SERIF, color: WUXING_COLOR[item.zhi.element] ?? INK });
        text(`虚岁 ${item.age}`, MARGIN + 310, y, { size: SMALL.size, lineHeight: 84, color: GRAY });
        pill(item, PLAIN_SHARE_WIDTH - MARGIN - 22, y + 15);
        y += 84 + 12;
      });
      y += 14;
      paragraph(`${TONE_LIMIT}${TONE_MONEY_NOTE}`, { ...SMALL, color: GRAY });
    }

    // 一生的大运
    if (model.steps.length) {
      divider();
      heading('程', '一生的大运', { note: '十年一步' });
      model.steps.forEach((item, index) => {
        const column = index % 4;
        const top = y + Math.floor(index / 4) * (STEP + gap);
        const left = MARGIN + (cell + gap) * column;
        rect(left, top, cell, STEP, { radius: 16, fill: item.isCurrent ? 'rgba(45, 107, 98, 0.07)' : '#f7f0e5', stroke: item.isCurrent ? TEAL : '#d5c9b8', lineWidth: item.isCurrent ? 3 : 2 });
        text(item.ages, left + cell / 2, top + 12, { size: SMALL.size, lineHeight: 46, color: GRAY, align: 'center', maxWidth: cell - 12 });
        text(item.ganZhi, left + cell / 2, top + 58, { size: 46, lineHeight: 62, weight: 700, family: SERIF, color: INK, align: 'center' });
        const width = Math.round(widthOf(item.label, fontOf(SMALL.size, 700)) + 36);
        pill(item, left + cell / 2 + width / 2, top + 128, { height: 50 });
      });
      y += Math.ceil(model.steps.length / 4) * (STEP + gap) - gap;
    }
  }

  // 页脚：依据、把握、网址
  divider();
  if (model.sources.length && !blocked) {
    paragraph(`所据古书：${model.sources.join('、')}`, { ...SMALL, color: GRAY, separator: '、' });
    y += 12;
  }
  paragraph(model.confidence, { ...SMALL, color: GRAY });
  y += 30;
  text(`${model.site} · ${model.madeOn}`, PLAIN_SHARE_WIDTH / 2, y, { size: SMALL.size, lineHeight: 44, weight: 700, color: TEAL, align: 'center', maxWidth: INNER });
  y += 44 + 64;

  return { width: PLAIN_SHARE_WIDTH, height: Math.ceil(y), ops };
};

const fitText = (ctx, value, maxWidth) => {
  if (ctx.measureText(value).width <= maxWidth) return value;
  let result = value;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1);
  return `${result}…`;
};

const roundRect = (ctx, x, y, width, height, radius) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

/** 照 layoutPlainShareCard 排好的画（逻辑宽 1080，调用方负责缩放）。 */
export const drawPlainShareCard = (ctx, layout) => {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.strokeStyle = 'rgba(163, 59, 48, 0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, 24, 24, layout.width - 48, layout.height - 48, 28);
  ctx.stroke();

  layout.ops.forEach((op) => {
    if (op.type === 'rect') {
      roundRect(ctx, op.x, op.y, op.width, op.height, op.radius);
      if (op.fill) {
        ctx.fillStyle = op.fill;
        ctx.fill();
      }
      if (op.stroke) {
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = op.lineWidth;
        ctx.stroke();
      }
      return;
    }
    if (op.type === 'line') {
      ctx.strokeStyle = op.color;
      ctx.lineWidth = op.lineWidth;
      ctx.beginPath();
      ctx.moveTo(op.x1, op.y);
      ctx.lineTo(op.x2, op.y);
      ctx.stroke();
      return;
    }
    ctx.font = op.font;
    ctx.fillStyle = op.color;
    ctx.textAlign = op.align;
    ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${op.letterSpacing}px`;
    ctx.fillText(op.maxWidth ? fitText(ctx, op.text, op.maxWidth) : op.text, op.x, op.y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  });
};

/** 画布放大几倍：跟着屏幕走，最多 2 倍；图太长时往下收，整张画布不超过 PLAIN_SHARE_MAX_PIXELS。 */
export const plainShareRatio = (pixelRatio, height) => (
  Math.max(1, Math.min(pixelRatio || 1, 2, Math.sqrt(PLAIN_SHARE_MAX_PIXELS / (PLAIN_SHARE_WIDTH * height))))
);

/** 在给定 canvas 上画出长图，返回逻辑尺寸。 */
export const renderPlainShareCard = (canvas, model, { pixelRatio = 1 } = {}) => {
  const measure = canvas.getContext('2d');
  if (!measure) throw new Error('当前浏览器不支持 canvas');
  const layout = layoutPlainShareCard(measure, model);
  const ratio = plainShareRatio(pixelRatio, layout.height);
  // 改画布尺寸会清掉上下文的状态，所以量完再定尺寸、再画。
  canvas.width = Math.round(layout.width * ratio);
  canvas.height = Math.round(layout.height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawPlainShareCard(ctx, layout);
  return { width: layout.width, height: layout.height };
};
