/**
 * 选出生地、所在地的城市：一个输入框，打汉字、拼音、首字母、英文都能搜，还没打字时列出常用城市和按国家／省份找。
 * 八字、紫微录入页和「所在地」设置共用。里面是不依赖 React 的 cityCombobox.js（九星页也用它）。
 * 值还是原来的两段：国家／省份 + 城市；选了以后 onPick(province, city)，清除时两段都是空字符串。
 */
import React, { useEffect, useRef } from 'react';
import { createCityCombobox } from './cityCombobox.js';
import { BIRTH_PLACE_INDEX, birthPlaceKey, placeDisplay } from '../../utils/placeSearch.js';
import { BIRTH_PROVINCES, OVERSEAS_PROVINCES } from '../../utils/birthPlaces.js';

// 客户多在马来西亚、印尼：两国的大城市排在最前面。
const POPULAR = [
    '马来西亚|吉隆坡', '马来西亚|新山', '马来西亚|槟城', '马来西亚|怡保', '马来西亚|古晋', '马来西亚|亚庇',
    '印度尼西亚|雅加达', '印度尼西亚|泗水', '印度尼西亚|棉兰', '印度尼西亚|万隆', '海外（亚洲）|新加坡',
    '北京|北京', '上海|上海', '广东|广州', '广东|深圳', '香港|香港',
];
const REGIONS = [
    { label: '马来西亚', query: '马来西亚' },
    { label: '印尼', query: '印度尼西亚' },
    { label: '亚洲其他', query: '海外' },
    ...BIRTH_PROVINCES.filter((item) => !OVERSEAS_PROVINCES.includes(item.province)).map((item) => ({ label: item.province, query: item.province })),
];
const EMPTY_HINT = '可以打拼音（xinyang）、首字母（xy）或英文名（Johor Bahru）。列表里没有的地方，选最近的城市，再改下面的经度。';

/** 没在表里的旧值（如早先存的县名）照原样显示。 */
const looseText = (province, city) => (city ? (province && province !== city ? `${city}（${province}）` : city) : '');

/**
 * tone：'paper' 浅色、'ink' 深色。inline：列表不浮在上面、把下面的格子往下推（放在 overflow: hidden 的卡片里时用）。
 */
export default function CityPicker({ province = '', city = '', onPick, tone = 'paper', inline = false, label = '出生地', inputId = '', inputClass = '', placeholder = '搜城市：汉字、拼音、首字母都行', className = '' }) {
    const hostRef = useRef(null);
    const apiRef = useRef(null);
    const pickRef = useRef(onPick);

    useEffect(() => { pickRef.current = onPick; }, [onPick]);

    useEffect(() => {
        const api = createCityCombobox(hostRef.current, {
            index: BIRTH_PLACE_INDEX,
            display: placeDisplay,
            popular: POPULAR,
            regions: REGIONS,
            emptyHint: EMPTY_HINT,
            label,
            inputId,
            inputClass,
            placeholder,
            onPick: (entry) => pickRef.current?.(entry?.province ?? '', entry?.city ?? ''),
        });
        apiRef.current = api;
        return () => {
            api.destroy();
            apiRef.current = null;
        };
    }, [label, inputId, inputClass, placeholder]);

    useEffect(() => {
        apiRef.current?.setValue(birthPlaceKey(province, city), looseText(province, city));
    }, [province, city, label, inputId, inputClass, placeholder]);

    return <div ref={hostRef} className={`cp cp--${tone}${inline ? ' cp--inline' : ''} ${className}`.trim()} />;
}
