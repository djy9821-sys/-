/**
 * 翻到页面上的某一节，翻过去以后盯一会儿。
 *
 * 细盘有二十几屏长，中间的古籍原文按需下载，画出来会把下面的节往下推好几屏：原来只滚一次、又是慢慢滚的，
 * 第一次点「流月流日」就停在半路上，离要去的地方还差五屏。现在直接翻过去，往后几秒里版面变了、人还没动手，就再对齐一次；
 * 人一碰（滚、点、按键）就不再管，不跟人抢。
 */
const WATCH_MS = 4000;
const HANDS_ON = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/**
 * @param {HTMLElement|null} target 要翻到的那一节
 * @param {{ watchMs?: number }} [options]
 * @returns {() => void} 提早收手
 */
export const scrollToSection = (target, { watchMs = WATCH_MS } = {}) => {
  if (!target) return () => {};
  const align = () => target.scrollIntoView({ block: 'start', behavior: 'auto' });
  align();
  target.focus?.({ preventScroll: true });
  const holder = target.parentElement;
  if (typeof ResizeObserver !== 'function' || !holder) return () => {};
  const observer = new ResizeObserver(align);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    HANDS_ON.forEach((name) => window.removeEventListener(name, stop, true));
  };
  const timer = window.setTimeout(stop, watchMs);
  observer.observe(holder);
  HANDS_ON.forEach((name) => window.addEventListener(name, stop, { capture: true, passive: true }));
  return stop;
};
