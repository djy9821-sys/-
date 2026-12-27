import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * 小字不小于 12 像素：看盘的多是中年以上的人，原来八字细盘、档案、六爻有两成到五成的字只有 8 到 11 像素。
 * 只放过两处：紫微十二宫的盘面（一格只有那么大，另想办法），和打印出来的细盘（print:）。
 */
const SRC = new URL('../src/', import.meta.url);
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
const all = files(SRC.pathname);
/** 紫微盘面的样式名。 */
const ZIWEI_BOARD = /wenmo|chart|ziwei|palace|star/;
/** 去掉注释和只管打印的那几段（@media print { … }，里头还有花括号）。 */
const screenCss = (css) => {
  let rest = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let at = rest.indexOf('@media print'); at >= 0; at = rest.indexOf('@media print')) {
    let depth = 0;
    let end = rest.indexOf('{', at);
    do {
      if (rest[end] === '{') depth += 1;
      if (rest[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0 && end < rest.length);
    rest = rest.slice(0, at) + rest.slice(end);
  }
  return rest;
};

test('页面上的字不小于 12 像素：类名里写死的字号', () => {
  const small = [];
  for (const file of all.filter((name) => /\.(jsx|tsx|js)$/.test(name))) {
    const lines = readFileSync(file, 'utf8').split('\n');
    const boardEnd = file.endsWith('ProfessionalChart.jsx') ? lines.findIndex((line) => line.includes('主星</div>')) : 0;
    lines.forEach((line, index) => {
      if (index < boardEnd) return;
      for (const [, size] of line.matchAll(/(?<!print:)text-\[(\d+(?:\.\d+)?)px\]/g)) {
        if (Number(size) < 12) small.push(`${path.relative(SRC.pathname, file)}:${index + 1} ${size}px`);
      }
    });
  }
  assert.deepEqual(small, []);
});

test('页面上的字不小于 12 像素：样式表', () => {
  const small = [];
  for (const file of all.filter((name) => name.endsWith('.css'))) {
    for (const [, selector, body] of screenCss(readFileSync(file, 'utf8')).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const name = selector.trim();
      if (ZIWEI_BOARD.test(name)) continue;
      // 封面上那两圈随屏幕缩放的山向、星宿名是装饰，clamp 的不查。
      for (const [, size] of body.matchAll(/font(?:-size)?\s*:(?!\s*clamp)[^;]*?\b(\d+(?:\.\d+)?)px/g)) {
        if (Number(size) < 12) small.push(`${path.relative(SRC.pathname, file)} ${name.replace(/\s+/g, ' ').slice(-60)} ${size}px`);
      }
    }
  }
  assert.deepEqual(small, []);
});
