/**
 * 选城市时的搜索。打汉字、拼音（全拼、首字母、混着打都行）、英文或当地拼法、繁体都能搜到；
 * 打省名、国名列出那里的城市；「河南信阳」「信阳市」这样带省名、带「市」也认。
 * 只管算，不碰界面；界面在 components/common/cityCombobox.js。
 *
 * 匹配和排序是自己写的，做法参照常见的拼音匹配库（逐个音节取开头的字母，所以 xinyang、xy、xiny 都能对上），
 * 拼音事先写在 data/placeNames.js 里，运行时不带拼音库。
 */
import { MAJOR_CITIES, PLACE_ALIASES, PLACE_AREA, PLACE_PINYIN, TRADITIONAL_PAIRS } from '../data/placeNames.js';
import { BIRTH_PROVINCES, OVERSEAS_PROVINCES } from './birthPlaces.js';

const TO_SIMPLIFIED = new Map();
for (let i = 0; i + 1 < TRADITIONAL_PAIRS.length; i += 2) TO_SIMPLIFIED.set(TRADITIONAL_PAIRS[i], TRADITIONAL_PAIRS[i + 1]);

const HAN = /\p{Script=Han}/u;
/** 打字时常顺手带上的行政区划字尾：去掉后再比一次。只去这几个，「广州」的「州」不能去。 */
const HAN_SUFFIX = /(?:特别行政区|自治区|地区|省|市)$/u;
const HAN_PREFIX = /^(?:特别行政区|自治区|地区|省|市)/u;

/** 去掉括号里的补充：「海外（亚洲）」→「海外」。 */
export const baseName = (name) => String(name ?? '').replace(/[（(][^）)]*[）)]/gu, '').trim();

/** 汉字：繁体换简体，去掉空格和标点。 */
export const foldHan = (text) => [...String(text ?? '')]
  .map((char) => TO_SIMPLIFIED.get(char) ?? char)
  .join('')
  .replace(/[\s\p{P}\p{S}]/gu, '');

/** 拉丁字母：转小写、ü 写成 v、去掉声调符号，只留字母和数字。 */
export const foldLatin = (text) => String(text ?? '')
  .toLowerCase()
  .replace(/ü|u:/g, 'v')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]/g, '');

/** 一个音节可以怎么打：ü 打成 v 或 u 都算（吕梁 lvliang、luliang）。 */
const spellingsOf = (syllable) => (syllable.includes('v') ? [syllable, syllable.replace(/v/g, 'u')] : [syllable]);

/** 'xin yang' → [['xin'], ['yang']]；英文名按词切：'Johor Bahru' → [['johor'], ['bahru']]。 */
const syllablesOf = (text) => String(text ?? '').split(/[\s\-–—'’.]+/u).map(foldLatin).filter(Boolean).map(spellingsOf);

/**
 * query 能不能从第 start 个音节起，依次取每个音节开头的一到几个字母拼出来。
 * 全拼（xinyang）、首字母（xy）、混着打（xyang、xiny、chs）都能对上；必须用完整个 query，音节不能跳。
 */
export const spellsOut = (syllables, query, start = 0) => {
  if (!query) return false;
  const seen = new Set();
  const walk = (i, j) => {
    if (j === query.length) return true;
    if (i >= syllables.length) return false;
    const key = i * 1024 + j;
    if (seen.has(key)) return false;
    seen.add(key);
    for (const spelling of syllables[i]) {
      for (let k = Math.min(spelling.length, query.length - j); k >= 1; k -= 1) {
        if (spelling.startsWith(query.slice(j, j + k)) && walk(i + 1, j + k)) return true;
      }
    }
    return false;
  };
  return walk(start, 0);
};

/** 某个名字的拉丁拼法：拼音（音节）加上外文名（按词）。 */
const latinFormsOf = (name) => {
  const forms = [];
  const pinyin = PLACE_PINYIN[name];
  if (pinyin) forms.push({ full: foldLatin(pinyin), syllables: syllablesOf(pinyin), pinyin: true });
  for (const alias of PLACE_ALIASES[name] ?? []) {
    if (!HAN.test(alias)) forms.push({ full: foldLatin(alias), syllables: syllablesOf(alias), pinyin: false });
  }
  return forms;
};
const hanAliasesOf = (name) => (PLACE_ALIASES[name] ?? []).filter((alias) => HAN.test(alias)).map(foldHan);

/**
 * 建索引。groups：[{ region, cities: [{ key, name, area?, ...其他资料 }] }]，按想要的先后排好。
 * region 是分组名（省、国家或九星表的大区），area 是显示在城市名后面的地方（省或国家，省略时用 region）。
 * 同一个名字、同一个地方出现两次（出生地表里吉隆坡既在「马来西亚」又在「海外（亚洲）」）的，只在搜索结果里出一次。
 */
export const buildPlaceIndex = (groups) => {
  const entries = [];
  const seen = new Set();
  for (const group of groups) {
    const region = baseName(group.region);
    for (const city of group.cities) {
      const name = city.name;
      const area = baseName(city.area ?? group.region);
      const regionNames = [...new Set([region, area].filter(Boolean))];
      const regionHan = regionNames.flatMap((item) => [foldHan(item), ...hanAliasesOf(item)]);
      const regionLatin = regionNames.flatMap(latinFormsOf);
      const dedupeKey = `${name}|${area}`;
      entries.push({
        ...city,
        key: city.key ?? name,
        name,
        area,
        region,
        order: entries.length,
        major: MAJOR_CITIES.has(name),
        hidden: seen.has(dedupeKey),
        han: foldHan(name),
        hanAliases: hanAliasesOf(name),
        latin: latinFormsOf(name),
        regionHan,
        regionLatin,
      });
      seen.add(dedupeKey);
    }
  }
  return Object.freeze(entries);
};

const hanScore = (entry, core) => {
  let best = 0;
  if (entry.han === core) best = 1000;
  else if (entry.han.startsWith(core)) best = 900 - (entry.han.length - core.length);
  else if (entry.han.includes(core)) best = 600;
  for (const alias of entry.hanAliases) {
    if (alias === core) best = Math.max(best, 950);
    else if (alias.startsWith(core)) best = Math.max(best, 850);
    else if (alias.includes(core)) best = Math.max(best, 550);
  }
  for (const region of entry.regionHan) {
    if (region === core) best = Math.max(best, 500);
    else if (core.length >= 2 && region.startsWith(core)) best = Math.max(best, 400);
    // 「河南信阳」「马来西亚吉隆坡」「河南省信阳市」：省名、国名在前，城市在后。
    if (core.length > region.length && core.startsWith(region)) {
      const rest = core.slice(region.length).replace(HAN_PREFIX, '');
      if (rest) {
        const restCore = rest.replace(HAN_SUFFIX, '') || rest;
        if (entry.han === rest || entry.han === restCore) best = Math.max(best, 990);
        else if (entry.han.startsWith(restCore)) best = Math.max(best, 940);
      }
    }
  }
  return best;
};

const latinScore = (entry, query) => {
  let best = 0;
  for (const form of entry.latin) {
    if (form.full === query) best = Math.max(best, form.pinyin ? 980 : 960);
    else if (spellsOut(form.syllables, query)) best = Math.max(best, form.pinyin ? 880 : 860);
    else if (query.length >= 2 && form.syllables.some((_, i) => i > 0 && spellsOut(form.syllables, query, i))) best = Math.max(best, form.pinyin ? 500 : 560);
  }
  for (const form of entry.regionLatin) {
    if (form.full === query) best = Math.max(best, 450);
    else if (query.length >= 3 && spellsOut(form.syllables, query)) best = Math.max(best, 350);
  }
  return best;
};

/**
 * 搜城市。返回 [{ entry, score }]，分数高的在前；同分的大城市在前，再按索引里的先后。
 * score ≥ 950 是对得上的全名（汉字、全拼、外文名、省名加城市名），可以放心直接选。
 */
export const searchPlaces = (index, text, { limit = 60 } = {}) => {
  const raw = String(text ?? '').trim();
  if (!raw) return [];
  const results = [];
  if (HAN.test(raw)) {
    const core = foldHan(raw);
    const stripped = core.replace(HAN_SUFFIX, '');
    const cores = stripped && stripped !== core ? [core, stripped] : [core];
    if (!core) return [];
    for (const entry of index) {
      if (entry.hidden) continue;
      const score = Math.max(...cores.map((item, i) => hanScore(entry, item) - (i ? 5 : 0)));
      if (score > 0) results.push({ entry, score });
    }
  } else {
    const query = foldLatin(raw);
    if (!query) return [];
    for (const entry of index) {
      if (entry.hidden) continue;
      const score = latinScore(entry, query);
      if (score > 0) results.push({ entry, score });
    }
  }
  results.sort((a, b) => b.score - a.score || Number(b.entry.major) - Number(a.entry.major) || a.entry.order - b.entry.order);
  return results.slice(0, limit);
};

/** 打的字正好是某个城市的全名时返回它（离开输入框时直接替用户选上）；对不上或有好几个同样对得上的返回 null。 */
export const exactPlace = (index, text) => {
  const top = searchPlaces(index, text, { limit: 2 });
  if (!top.length || top[0].score < 950) return null;
  if (top[1] && top[1].score === top[0].score) return null;
  return top[0].entry;
};

// —— 出生地表 ——

/** 出生地的 key：「省|城市」。 */
export const birthPlaceKey = (province, city) => (province && city ? `${province}|${city}` : '');

const OVERSEAS = new Set(OVERSEAS_PROVINCES);
const BIRTH_GROUPS = [
  ...OVERSEAS_PROVINCES.map((name) => BIRTH_PROVINCES.find((item) => item.province === name)).filter(Boolean),
  ...BIRTH_PROVINCES.filter((item) => !OVERSEAS.has(item.province)),
];

/** 出生地的索引：海外几组在前（马来西亚、印尼的客户多），国内各省在后。「海外（亚洲）」的城市显示所在国家。 */
export const BIRTH_PLACE_INDEX = buildPlaceIndex(BIRTH_GROUPS.map((group) => ({
  region: group.province,
  cities: group.cities.map((city) => ({
    key: birthPlaceKey(group.province, city.name),
    name: city.name,
    area: PLACE_AREA[city.name] && OVERSEAS.has(group.province) ? PLACE_AREA[city.name] : group.province,
    province: group.province,
    city: city.name,
  })),
})));

const BIRTH_BY_KEY = new Map(BIRTH_PLACE_INDEX.map((entry) => [entry.key, entry]));
export const findBirthEntry = (province, city) => BIRTH_BY_KEY.get(birthPlaceKey(province, city)) ?? null;

const PROVINCE_OF_CITY = new Map();
for (const group of BIRTH_PROVINCES) {
  if (OVERSEAS.has(group.province)) continue;
  for (const city of group.cities) if (!PROVINCE_OF_CITY.has(city.name)) PROVINCE_OF_CITY.set(city.name, group.province);
}

/** 国内城市在哪个省（按出生地表；表里没有的看 PLACE_AREA），海外城市在哪个国家。查不到返回 null。 */
export const areaOfCity = (name) => PLACE_AREA[name] ?? PROVINCE_OF_CITY.get(name) ?? null;

/** 输入框里显示的文字：「信阳（河南）」；直辖市、特区只写名字（「北京」「香港」）。 */
export const placeDisplay = (entry) => (!entry ? '' : entry.area && entry.area !== entry.name ? `${entry.name}（${entry.area}）` : entry.name);
