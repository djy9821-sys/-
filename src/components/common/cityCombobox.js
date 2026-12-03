/**
 * 选城市的输入框（不依赖 React）：打字即搜，下面列出结果；还没打字时列出常用城市，并可按国家、省份找。
 * 键盘和读屏按 W3C ARIA Authoring Practices 的 combobox（列表自动补全）模式：
 * 上下键挑、回车选、Esc 收起；结果数用 status 播报。
 * 八字、紫微、「所在地」经 CityPicker.jsx 用它，九星气学页（jiuxingView.js）直接用它。
 */
import { exactPlace, searchPlaces } from '../../utils/placeSearch.js';
import './cityPicker.css';

let serial = 0;
const LIMIT = 60;

const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

/**
 * @param {HTMLElement} host 放输入框的空容器
 * @param {object} options
 * @param {ReadonlyArray<object>} options.index buildPlaceIndex 的结果
 * @param {(entry: object|null) => void} options.onPick 选定（或清除）时调用
 * @param {(entry: object) => string} [options.display] 选定后输入框里显示的文字
 * @param {string[]} [options.popular] 常用城市的 key，还没打字时列出来
 * @param {{label: string, query: string}[]} [options.regions] 「按地区找」的按钮：点了等于在框里打 query
 * @param {string} [options.regionsCaption] 这一排按钮上面的小标题
 * @param {{key: string, name: string}} [options.extra] 列表最后固定的一项（如「自己填经纬度」）
 * @param {string} [options.label] 没有外部 <label for> 时的无障碍名称
 * @param {string} [options.inputId] 输入框的 id（给外部 <label for> 用）
 * @param {string} [options.inputClass] 输入框套用页面自己的样式
 * @param {string} [options.placeholder]
 * @param {string} [options.emptyHint] 搜不到时补一句该怎么办
 * @param {boolean} [options.clearable] 有没有「×」清除按钮（一定要有个城市的地方设成 false）
 */
export function createCityCombobox(host, options) {
    const {
        index,
        onPick,
        display = (entry) => entry.name,
        popular = [],
        regions = [],
        regionsCaption = '按国家、省份找',
        extra = null,
        label = '',
        inputId = '',
        inputClass = '',
        placeholder = '搜城市：汉字、拼音、首字母都行',
        emptyHint = '',
        clearable = true,
    } = options;
    const id = `cp${(serial += 1)}`;
    const byKey = new Map(index.map((entry) => [entry.key, entry]));
    const popularEntries = popular.map((key) => byKey.get(key)).filter(Boolean);

    host.classList.add('cp');
    const field = make('div', 'cp-field');
    const input = make('input', `cp-input ${inputClass}`.trim());
    input.type = 'text';
    input.id = inputId || `${id}-input`;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = placeholder;
    for (const [name, value] of Object.entries({
        role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': `${id}-list`,
        autocapitalize: 'off', autocorrect: 'off', enterkeyhint: 'done',
    })) input.setAttribute(name, value);
    if (label) input.setAttribute('aria-label', label);
    const clear = make('button', 'cp-clear', '×');
    clear.type = 'button';
    clear.setAttribute('aria-label', '清除已选的城市');
    clear.hidden = true;
    field.append(input, clear);

    const pop = make('div', 'cp-pop');
    pop.hidden = true;
    const popularCap = make('p', 'cp-cap', '常用');
    const list = make('ul', 'cp-list');
    list.id = `${id}-list`;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', label || '城市');
    const note = make('p', 'cp-note');
    const regionBox = make('div', 'cp-region-box');
    if (regions.length) {
        const buttons = make('div', 'cp-regions');
        for (const region of regions) {
            const button = make('button', 'cp-region', region.label);
            button.type = 'button';
            button.dataset.query = region.query;
            buttons.append(button);
        }
        regionBox.append(make('p', 'cp-cap', regionsCaption), buttons);
    }
    pop.append(popularCap, note, list, regionBox);
    const status = make('p', 'cp-sr');
    status.setAttribute('role', 'status');
    host.append(field, pop, status);

    let current = null;
    let fallbackText = '';
    let shown = [];
    let active = -1;
    let pointerType = '';

    const textOf = () => (current ? display(current) : fallbackText);
    const syncClear = () => { clear.hidden = !clearable || (!current && !fallbackText); };

    const setActive = (next) => {
        const items = list.children;
        if (active >= 0 && items[active]) items[active].setAttribute('aria-selected', 'false');
        active = shown.length ? next : -1;
        if (active >= 0 && items[active]) {
            items[active].setAttribute('aria-selected', 'true');
            input.setAttribute('aria-activedescendant', items[active].id);
            // 只在列表里滚，不带着整页滚。
            const itemBox = items[active].getBoundingClientRect();
            const popBox = pop.getBoundingClientRect();
            if (itemBox.top < popBox.top) pop.scrollTop -= popBox.top - itemBox.top + 6;
            else if (itemBox.bottom > popBox.bottom) pop.scrollTop += itemBox.bottom - popBox.bottom + 6;
        } else {
            input.removeAttribute('aria-activedescendant');
        }
    };

    const addOption = (entry, chip) => {
        const item = make('li', chip ? 'cp-chip' : 'cp-option');
        item.id = `${id}-opt-${shown.length}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        item.dataset.index = String(shown.length);
        if (entry === extra) {
            item.classList.add('cp-extra');
            item.textContent = entry.name;
        } else if (chip) {
            item.textContent = entry.name;
        } else {
            item.append(make('span', 'cp-name', entry.name));
            if (entry.area && entry.area !== entry.name) item.append(make('span', 'cp-area', entry.area));
        }
        list.append(item);
        shown.push(entry);
    };

    const render = () => {
        const text = input.value.trim();
        const browsing = !text || text === textOf();
        list.textContent = '';
        shown = [];
        active = -1;
        input.removeAttribute('aria-activedescendant');
        if (browsing) {
            list.className = 'cp-list cp-list--chips';
            popularCap.hidden = !popularEntries.length;
            for (const entry of popularEntries) addOption(entry, true);
            if (extra) addOption(extra, true);
            regionBox.hidden = !regions.length;
            note.textContent = '';
            status.textContent = '';
            return;
        }
        const results = searchPlaces(index, text, { limit: LIMIT });
        list.className = 'cp-list';
        popularCap.hidden = true;
        regionBox.hidden = true;
        for (const { entry } of results) addOption(entry, false);
        if (extra) addOption(extra, false);
        note.textContent = results.length ? '' : `没找到「${text}」。${emptyHint}`;
        status.textContent = results.length
            ? `找到 ${results.length}${results.length >= LIMIT ? ' 个以上' : ' 个'}城市，上下键挑选，回车确定`
            : `没找到「${text}」`;
        if (results.length) setActive(0);
    };

    // 手机上键盘弹起后可见区域变小：下拉列表只占输入框下面剩下的高度；剩下的太少就把输入框滚到上面去。
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
    const fit = () => {
        if (pop.hidden) return;
        // 嵌在列表里往下推的（.cp--inline）不用算，高度交给样式。
        if (getComputedStyle(pop).position !== 'absolute') { pop.style.maxHeight = ''; return; }
        const box = field.getBoundingClientRect();
        const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
        const room = Math.floor(bottom - box.bottom - 12);
        pop.style.maxHeight = `${Math.max(160, Math.min(room, 420))}px`;
    };
    let scrolled = false;
    const makeRoom = () => {
        if (scrolled || pop.hidden) return;
        const box = field.getBoundingClientRect();
        const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
        if (bottom - box.bottom < 240 && typeof host.scrollIntoView === 'function') {
            scrolled = true;
            host.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
        fit();
    };

    const open = () => {
        if (!pop.hidden) return;
        pop.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        render();
        fit();
        scrolled = false;
        setTimeout(makeRoom, 350);
    };
    const close = () => {
        if (pop.hidden) return;
        pop.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        status.textContent = '';
        active = -1;
    };
    const restore = () => { input.value = textOf(); };

    // 选定以后：手指点的收起键盘，好看到下面的格子；键盘选的留在框里并全选，接着打字就是重选。
    const pick = (entry, byTouch = false) => {
        if (entry === extra) {
            current = null;
            fallbackText = extra.name;
        } else {
            current = entry;
            fallbackText = '';
        }
        input.value = textOf();
        syncClear();
        close();
        onPick(entry);
        if (byTouch) input.blur();
        else if (document.activeElement === input) input.select();
    };

    const onFocus = () => {
        open();
        // 点进来先全选：直接打字就换掉原来的城市。
        requestAnimationFrame(() => { if (document.activeElement === input) input.select(); });
    };
    const onInput = () => {
        if (pop.hidden) { pop.hidden = false; input.setAttribute('aria-expanded', 'true'); }
        render();
        fit();
    };
    const onKeyDown = (event) => {
        if (event.isComposing || event.keyCode === 229) return; // 中文输入法正在选字
        const count = shown.length;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (pop.hidden) { open(); return; }
            if (count) setActive(active < 0 ? 0 : (active + 1) % count);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (pop.hidden) { open(); return; }
            if (count) setActive(active <= 0 ? count - 1 : active - 1);
        } else if (event.key === 'Enter') {
            // 回车只选城市，不提交外面的表单。
            event.preventDefault();
            if (pop.hidden) { open(); return; }
            if (active >= 0) pick(shown[active]);
        } else if (event.key === 'Escape') {
            if (pop.hidden && input.value === textOf()) return;
            event.preventDefault();
            event.stopPropagation();
            close();
            restore();
            input.select();
        }
    };
    // 离开输入框：打的正好是某个城市的全名就替用户选上，否则恢复原来的城市。
    const onFocusOut = () => {
        setTimeout(() => {
            if (host.contains(document.activeElement)) return;
            const text = input.value.trim();
            if (text && text !== textOf()) {
                const hit = exactPlace(index, text);
                if (hit) { pick(hit); return; }
            }
            close();
            restore();
        }, 0);
    };
    // 点选项、按钮时不让输入框失去焦点（手机上也不会收起键盘再弹出）。
    const keepFocus = (event) => { if (event.button === 0 || event.button === undefined) event.preventDefault(); };
    const notePointer = (event) => { pointerType = event.pointerType || ''; };
    const onListClick = (event) => {
        const item = event.target.closest('[role="option"]');
        if (!item || !list.contains(item)) return;
        const entry = shown[Number(item.dataset.index)];
        if (entry) pick(entry, pointerType === 'touch');
    };
    const onRegionClick = (event) => {
        const button = event.target.closest('.cp-region');
        if (!button) return;
        input.value = button.dataset.query;
        render();
        fit();
        input.focus();
        pop.scrollTop = 0;
    };
    const onClear = () => {
        current = null;
        fallbackText = '';
        input.value = '';
        syncClear();
        onPick(null);
        input.focus();
        if (pop.hidden) open(); else render();
    };

    input.addEventListener('focus', onFocus);
    input.addEventListener('click', () => { if (pop.hidden) open(); });
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKeyDown);
    host.addEventListener('focusout', onFocusOut);
    pop.addEventListener('mousedown', keepFocus);
    pop.addEventListener('pointerdown', notePointer);
    clear.addEventListener('mousedown', keepFocus);
    list.addEventListener('click', onListClick);
    regionBox.addEventListener('click', onRegionClick);
    clear.addEventListener('click', onClear);
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    window.addEventListener('scroll', fit, { passive: true });

    return {
        input,
        /** 外面改了值（读档案、带参数链接）时同步显示；不回调 onPick。找不到 key 时显示 text。 */
        setValue(key, text = '') {
            current = key ? byKey.get(key) ?? null : null;
            fallbackText = current ? '' : (extra && key === extra.key ? extra.name : text);
            if (document.activeElement !== input || pop.hidden) input.value = textOf();
            syncClear();
        },
        destroy() {
            viewport?.removeEventListener('resize', fit);
            viewport?.removeEventListener('scroll', fit);
            window.removeEventListener('scroll', fit);
            host.removeEventListener('focusout', onFocusOut);
            host.textContent = '';
            host.classList.remove('cp');
        },
    };
}
