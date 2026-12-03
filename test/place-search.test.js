import test from 'node:test';
import assert from 'node:assert/strict';
import { BIRTH_PROVINCES } from '../src/utils/birthPlaces.js';
import { CITY_GROUPS } from '../src/components/jiuxing/jiuxingTexts.js';
import { PLACE_ALIASES, PLACE_AREA, PLACE_PINYIN, TRADITIONAL_PAIRS } from '../src/data/placeNames.js';
import {
  areaOfCity, baseName, BIRTH_PLACE_INDEX, buildPlaceIndex, exactPlace, findBirthEntry, foldHan, placeDisplay, searchPlaces, spellsOut,
} from '../src/utils/placeSearch.js';

const JX_INDEX = buildPlaceIndex(CITY_GROUPS.map(([group, list]) => ({
  region: group,
  cities: list.map(([name]) => ({ key: name, name, area: areaOfCity(name) ?? group })),
})));
const names = (results) => results.map(({ entry }) => entry.name);
const top = (index, text) => searchPlaces(index, text)[0]?.entry ?? null;

test('出生地表、九星城市表里的每个地名、每个分组都有拼音，音节数等于字数', () => {
  const all = new Set();
  for (const group of BIRTH_PROVINCES) {
    all.add(baseName(group.province));
    for (const city of group.cities) all.add(city.name);
  }
  for (const [group, list] of CITY_GROUPS) {
    all.add(group);
    for (const [name] of list) all.add(name);
  }
  for (const area of Object.values(PLACE_AREA)) all.add(area);
  for (const name of all) {
    const pinyin = PLACE_PINYIN[name];
    assert.ok(pinyin, `${name} 没有拼音`);
    assert.match(pinyin, /^[a-z]+( [a-z]+)*$/, `${name} 的拼音只能是小写字母、音节间一个空格`);
    assert.equal(pinyin.split(' ').length, [...name].length, `${name} 的音节数与字数对不上`);
  }
});

test('多音字按地名的读法', () => {
  const expect = {
    长沙: 'chang sha', 长春: 'chang chun', 长治: 'chang zhi', 厦门: 'xia men', 六安: 'lu an', 蚌埠: 'beng bu', 佛山: 'fo shan',
    成都: 'cheng du', 昌都: 'chang du', 喀什: 'ka shi', 重庆: 'chong qing', 乐山: 'le shan', 东莞: 'dong guan', 亳州: 'bo zhou',
    漯河: 'luo he', 濮阳: 'pu yang', 宿州: 'su zhou', 台州: 'tai zhou', 丽水: 'li shui', 吕梁: 'lv liang', 西藏: 'xi zang',
    马六甲: 'ma liu jia', 六盘水: 'liu pan shui', 查亚普拉: 'cha ya pu la', 洛杉矶: 'luo shan ji', 尼泊尔: 'ni bo er',
  };
  for (const [name, pinyin] of Object.entries(expect)) assert.equal(PLACE_PINYIN[name], pinyin, name);
});

test('别名、繁简对照的写法', () => {
  for (const [name, aliases] of Object.entries(PLACE_ALIASES)) {
    assert.ok(PLACE_PINYIN[name], `${name} 有别名却没有拼音`);
    assert.ok(Array.isArray(aliases) && aliases.length, name);
  }
  assert.equal(TRADITIONAL_PAIRS.length % 2, 0);
  assert.equal(foldHan('檳城'), '槟城');
  assert.equal(foldHan('臺北 市'), '台北市');
});

test('拼音按音节取开头的字母：全拼、首字母、混着打都能对上，音节不能跳', () => {
  const xinyang = [['xin'], ['yang']];
  for (const query of ['xinyang', 'xy', 'xiny', 'xyang', 'xinya', 'xya', 'x']) assert.equal(spellsOut(xinyang, query), true, query);
  for (const query of ['yang', 'xinyangx', 'xg', 'xinx', '']) assert.equal(spellsOut(xinyang, query), false, query);
  assert.ok(spellsOut(xinyang, 'yang', 1));
  assert.ok(spellsOut([['chang'], ['sha']], 'chs'));
  assert.ok(spellsOut([['lv', 'lu'], ['liang']], 'luliang'));
});

test('汉字搜：全名排第一，「信阳市」「河南信阳」「河南省信阳市」也认', () => {
  for (const text of ['信阳', '信阳市', '河南信阳', '河南省信阳市']) {
    const hit = top(BIRTH_PLACE_INDEX, text);
    assert.equal(hit?.name, '信阳', text);
    assert.equal(hit.province, '河南');
  }
  assert.equal(top(BIRTH_PLACE_INDEX, '马来西亚吉隆坡')?.province, '马来西亚');
});

test('拼音、首字母搜', () => {
  assert.equal(top(BIRTH_PLACE_INDEX, 'xinyang')?.name, '信阳');
  assert.equal(top(BIRTH_PLACE_INDEX, 'XinYang')?.name, '信阳');
  assert.equal(top(BIRTH_PLACE_INDEX, 'xin yang')?.name, '信阳');
  assert.ok(names(searchPlaces(BIRTH_PLACE_INDEX, 'xy')).includes('信阳'));
  assert.ok(names(searchPlaces(BIRTH_PLACE_INDEX, 'xy')).includes('咸阳'));
  assert.equal(top(BIRTH_PLACE_INDEX, 'changsha')?.name, '长沙');
  assert.equal(top(BIRTH_PLACE_INDEX, 'xiamen')?.name, '厦门');
  assert.equal(top(BIRTH_PLACE_INDEX, 'bengbu')?.name, '蚌埠');
  assert.equal(top(BIRTH_PLACE_INDEX, 'foshan')?.name, '佛山');
  assert.equal(top(BIRTH_PLACE_INDEX, 'chongqing')?.name, '重庆主城');
  assert.equal(top(BIRTH_PLACE_INDEX, 'lvliang')?.name, '吕梁');
  assert.equal(top(BIRTH_PLACE_INDEX, 'luliang')?.name, '吕梁');
  assert.equal(top(BIRTH_PLACE_INDEX, 'gz')?.name, '广州', '同分的大城市在前');
  assert.ok(names(searchPlaces(BIRTH_PLACE_INDEX, 'gz')).includes('赣州'));
  assert.deepEqual(names(searchPlaces(BIRTH_PLACE_INDEX, 'sz')).slice(0, 2), ['苏州', '深圳']);
});

test('马来西亚、印尼的当地拼法、英文名和简称', () => {
  const cases = {
    KL: '吉隆坡', 'kuala lumpur': '吉隆坡', jb: '新山', 'Johor Bahru': '新山', bahru: '新山', penang: '槟城', ipoh: '怡保', kuching: '古晋',
    'kota kinabalu': '亚庇', kk: '亚庇', jakarta: '雅加达', surabaya: '泗水', medan: '棉兰', bandung: '万隆', jogja: '日惹', makassar: '望加锡',
    manado: '万鸦老', singapore: '新加坡', saigon: '胡志明市', 'hong kong': '香港',
  };
  for (const [text, name] of Object.entries(cases)) assert.equal(top(BIRTH_PLACE_INDEX, text)?.name, name, text);
  for (const [text, name] of Object.entries({ 柔佛巴鲁: '新山', 乔治市: '槟城', 锡江: '望加锡', 美娜多: '万鸦老', 西贡: '胡志明市', 椰城: '雅加达' })) {
    assert.equal(top(BIRTH_PLACE_INDEX, text)?.name, name, text);
  }
});

test('繁体也能搜', () => {
  for (const [text, name] of Object.entries({ 檳城: '槟城', 廣州: '广州', 臺北: '台北', 廈門: '厦门', 雅加達: '雅加达', 萬隆: '万隆', 棉蘭: '棉兰' })) {
    assert.equal(top(BIRTH_PLACE_INDEX, text)?.name, name, text);
  }
});

test('打省名、国名列出那里的城市', () => {
  const henan = searchPlaces(BIRTH_PLACE_INDEX, '河南');
  assert.equal(henan.length, BIRTH_PROVINCES.find((item) => item.province === '河南').cities.length);
  assert.equal(henan[0].entry.name, '郑州');
  assert.ok(names(henan).includes('信阳'));
  assert.deepEqual(names(searchPlaces(BIRTH_PLACE_INDEX, 'henan')), names(henan));
  const malaysia = searchPlaces(BIRTH_PLACE_INDEX, '马来西亚');
  assert.equal(malaysia.length, 15);
  assert.equal(malaysia[0].entry.name, '吉隆坡');
  assert.deepEqual(names(searchPlaces(BIRTH_PLACE_INDEX, 'Malaysia')), names(malaysia));
  assert.deepEqual(names(searchPlaces(BIRTH_PLACE_INDEX, '印尼')), names(searchPlaces(BIRTH_PLACE_INDEX, '印度尼西亚')));
  assert.deepEqual(names(searchPlaces(BIRTH_PLACE_INDEX, '越南')), ['河内', '胡志明市', '岘港']);
});

test('同一个城市在表里出现两次的，搜索结果里只出一次', () => {
  assert.equal(names(searchPlaces(BIRTH_PLACE_INDEX, '吉隆坡')).filter((name) => name === '吉隆坡').length, 1);
  assert.equal(top(BIRTH_PLACE_INDEX, '吉隆坡').province, '马来西亚');
  // 早先存过「海外（亚洲）/吉隆坡」的，照样认得出来。
  assert.equal(findBirthEntry('海外（亚洲）', '吉隆坡')?.city, '吉隆坡');
  assert.equal(placeDisplay(findBirthEntry('海外（亚洲）', '吉隆坡')), '吉隆坡（马来西亚）');
});

test('显示的文字：城市后面带省或国家，直辖市、特区只写名字', () => {
  assert.equal(placeDisplay(findBirthEntry('河南', '信阳')), '信阳（河南）');
  assert.equal(placeDisplay(findBirthEntry('北京', '北京')), '北京');
  assert.equal(placeDisplay(findBirthEntry('香港', '香港')), '香港');
  assert.equal(placeDisplay(findBirthEntry('海外（亚洲）', '河内')), '河内（越南）');
  assert.equal(placeDisplay(findBirthEntry('印度尼西亚', '泗水')), '泗水（印度尼西亚）');
});

test('打的正好是全名才直接选上；有歧义或只打了一部分的不选', () => {
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, 'xinyang')?.name, '信阳');
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, '信阳市')?.name, '信阳');
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, 'jb')?.name, '新山');
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, 'suzhou'), null, '苏州、宿州同音');
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, 'xy'), null);
  assert.equal(exactPlace(BIRTH_PLACE_INDEX, '信'), null);
  assert.deepEqual(searchPlaces(BIRTH_PLACE_INDEX, 'zzzz'), []);
  assert.deepEqual(searchPlaces(BIRTH_PLACE_INDEX, '   '), []);
});

test('九星城市表：马来西亚、印尼的城市都搜得到，城市后面标省或国家', () => {
  assert.equal(top(JX_INDEX, 'jb')?.name, '新山');
  assert.equal(top(JX_INDEX, '泗水')?.area, '印度尼西亚');
  assert.equal(top(JX_INDEX, '信阳')?.area, '河南');
  assert.equal(top(JX_INDEX, '延吉')?.area, '吉林');
  assert.equal(top(JX_INDEX, '巴黎')?.area, '法国');
  assert.equal(top(JX_INDEX, 'bali')?.name, '巴黎', '拼音全对上的排在英文名前面');
  assert.ok(names(searchPlaces(JX_INDEX, 'bali')).includes('巴厘岛'));
  assert.deepEqual(names(searchPlaces(JX_INDEX, '日本')), ['东京', '大阪', '京都', '名古屋', '福冈', '札幌', '那霸']);
  assert.deepEqual(names(searchPlaces(JX_INDEX, 'riben')), names(searchPlaces(JX_INDEX, '日本')));
  assert.ok(names(searchPlaces(JX_INDEX, '华中')).includes('信阳'));
  for (const entry of JX_INDEX) assert.ok(entry.area, `${entry.name} 没有标省或国家`);
});

test('九星新加的马来西亚、印尼城市：经度与出生地经度表一致', () => {
  const birth = new Map(BIRTH_PROVINCES.flatMap((group) => group.cities.map((city) => [city.name, city.longitude])));
  for (const group of ['马来西亚', '印度尼西亚']) {
    const list = CITY_GROUPS.find(([name]) => name === group)?.[1] ?? [];
    assert.ok(list.length >= 15, group);
    for (const [name, lat, lon] of list) {
      assert.ok(Math.abs(lat) < 10, `${name} 纬度 ${lat} 不在赤道附近`);
      if (birth.has(name)) assert.ok(Math.abs(birth.get(name) - lon) <= 0.06, `${name}：九星 ${lon}，出生地表 ${birth.get(name)}`);
    }
  }
});
