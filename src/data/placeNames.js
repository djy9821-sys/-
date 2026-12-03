/**
 * 地名的拼音、外文名、别名和所在国家：选城市时打汉字、拼音、首字母、英文或当地拼法都能搜到。
 * 出生地表（utils/birthPlaces.js）和九星城市表（components/jiuxing/jiuxingTexts.js）共用这一份。
 *
 * 拼音不带声调，音节之间空一格，ü 写成 v（吕梁 lv liang）。多音字按地名的读法：
 * 长沙 chang sha、六安 lu an、蚌埠 beng bu、厦门 xia men、佛山 fo shan、成都 cheng du、喀什 ka shi。
 * 新加城市时在这里补上拼音；单元测试（test/place-search.test.js）会检查两张表里的每个地名都有拼音。
 */

export const PLACE_PINYIN = Object.freeze({
  北京: 'bei jing', 天津: 'tian jin', 上海: 'shang hai', 重庆: 'chong qing', 重庆主城: 'chong qing zhu cheng', 万州: 'wan zhou', 涪陵: 'fu ling', 黔江: 'qian jiang',
  河北: 'he bei', 石家庄: 'shi jia zhuang', 唐山: 'tang shan', 秦皇岛: 'qin huang dao', 邯郸: 'han dan', 邢台: 'xing tai', 保定: 'bao ding', 张家口: 'zhang jia kou',
  承德: 'cheng de', 沧州: 'cang zhou', 廊坊: 'lang fang', 衡水: 'heng shui', 山西: 'shan xi', 太原: 'tai yuan', 大同: 'da tong', 阳泉: 'yang quan',
  长治: 'chang zhi', 晋城: 'jin cheng', 朔州: 'shuo zhou', 晋中: 'jin zhong', 运城: 'yun cheng', 忻州: 'xin zhou', 临汾: 'lin fen', 吕梁: 'lv liang',
  内蒙古: 'nei meng gu', 呼和浩特: 'hu he hao te', 包头: 'bao tou', 乌海: 'wu hai', 赤峰: 'chi feng', 通辽: 'tong liao', 鄂尔多斯: 'e er duo si', 呼伦贝尔: 'hu lun bei er',
  巴彦淖尔: 'ba yan nao er', 乌兰察布: 'wu lan cha bu', 兴安盟: 'xing an meng', 锡林郭勒: 'xi lin guo le', 阿拉善: 'a la shan', 辽宁: 'liao ning', 沈阳: 'shen yang', 大连: 'da lian',
  鞍山: 'an shan', 抚顺: 'fu shun', 本溪: 'ben xi', 丹东: 'dan dong', 锦州: 'jin zhou', 营口: 'ying kou', 阜新: 'fu xin', 辽阳: 'liao yang',
  盘锦: 'pan jin', 铁岭: 'tie ling', 朝阳: 'chao yang', 葫芦岛: 'hu lu dao', 吉林: 'ji lin', 长春: 'chang chun', 四平: 'si ping', 辽源: 'liao yuan',
  通化: 'tong hua', 白山: 'bai shan', 松原: 'song yuan', 白城: 'bai cheng', 延边: 'yan bian', 黑龙江: 'hei long jiang', 哈尔滨: 'ha er bin', 齐齐哈尔: 'qi qi ha er',
  鸡西: 'ji xi', 鹤岗: 'he gang', 双鸭山: 'shuang ya shan', 大庆: 'da qing', 伊春: 'yi chun', 佳木斯: 'jia mu si', 七台河: 'qi tai he', 牡丹江: 'mu dan jiang',
  黑河: 'hei he', 绥化: 'sui hua', 大兴安岭: 'da xing an ling', 江苏: 'jiang su', 南京: 'nan jing', 无锡: 'wu xi', 徐州: 'xu zhou', 常州: 'chang zhou',
  苏州: 'su zhou', 南通: 'nan tong', 连云港: 'lian yun gang', 淮安: 'huai an', 盐城: 'yan cheng', 扬州: 'yang zhou', 镇江: 'zhen jiang', 泰州: 'tai zhou',
  宿迁: 'su qian', 浙江: 'zhe jiang', 杭州: 'hang zhou', 宁波: 'ning bo', 温州: 'wen zhou', 嘉兴: 'jia xing', 湖州: 'hu zhou', 绍兴: 'shao xing',
  金华: 'jin hua', 衢州: 'qu zhou', 舟山: 'zhou shan', 台州: 'tai zhou', 丽水: 'li shui', 安徽: 'an hui', 合肥: 'he fei', 芜湖: 'wu hu',
  蚌埠: 'beng bu', 淮南: 'huai nan', 马鞍山: 'ma an shan', 淮北: 'huai bei', 铜陵: 'tong ling', 安庆: 'an qing', 黄山: 'huang shan', 滁州: 'chu zhou',
  阜阳: 'fu yang', 宿州: 'su zhou', 六安: 'lu an', 亳州: 'bo zhou', 池州: 'chi zhou', 宣城: 'xuan cheng', 福建: 'fu jian', 福州: 'fu zhou',
  厦门: 'xia men', 莆田: 'pu tian', 三明: 'san ming', 泉州: 'quan zhou', 漳州: 'zhang zhou', 南平: 'nan ping', 龙岩: 'long yan', 宁德: 'ning de',
  江西: 'jiang xi', 南昌: 'nan chang', 景德镇: 'jing de zhen', 萍乡: 'ping xiang', 九江: 'jiu jiang', 新余: 'xin yu', 鹰潭: 'ying tan', 赣州: 'gan zhou',
  吉安: 'ji an', 宜春: 'yi chun', 抚州: 'fu zhou', 上饶: 'shang rao', 山东: 'shan dong', 济南: 'ji nan', 青岛: 'qing dao', 淄博: 'zi bo',
  枣庄: 'zao zhuang', 东营: 'dong ying', 烟台: 'yan tai', 潍坊: 'wei fang', 济宁: 'ji ning', 泰安: 'tai an', 威海: 'wei hai', 日照: 'ri zhao',
  临沂: 'lin yi', 德州: 'de zhou', 聊城: 'liao cheng', 滨州: 'bin zhou', 菏泽: 'he ze', 河南: 'he nan', 郑州: 'zheng zhou', 开封: 'kai feng',
  洛阳: 'luo yang', 平顶山: 'ping ding shan', 安阳: 'an yang', 鹤壁: 'he bi', 新乡: 'xin xiang', 焦作: 'jiao zuo', 濮阳: 'pu yang', 许昌: 'xu chang',
  漯河: 'luo he', 三门峡: 'san men xia', 南阳: 'nan yang', 商丘: 'shang qiu', 信阳: 'xin yang', 周口: 'zhou kou', 驻马店: 'zhu ma dian', 济源: 'ji yuan',
  湖北: 'hu bei', 武汉: 'wu han', 黄石: 'huang shi', 十堰: 'shi yan', 宜昌: 'yi chang', 襄阳: 'xiang yang', 鄂州: 'e zhou', 荆门: 'jing men',
  孝感: 'xiao gan', 荆州: 'jing zhou', 黄冈: 'huang gang', 咸宁: 'xian ning', 随州: 'sui zhou', 恩施: 'en shi', 仙桃: 'xian tao', 潜江: 'qian jiang',
  天门: 'tian men', 神农架: 'shen nong jia', 湖南: 'hu nan', 长沙: 'chang sha', 株洲: 'zhu zhou', 湘潭: 'xiang tan', 衡阳: 'heng yang', 邵阳: 'shao yang',
  岳阳: 'yue yang', 常德: 'chang de', 张家界: 'zhang jia jie', 益阳: 'yi yang', 郴州: 'chen zhou', 永州: 'yong zhou', 怀化: 'huai hua', 娄底: 'lou di',
  湘西: 'xiang xi', 广东: 'guang dong', 广州: 'guang zhou', 韶关: 'shao guan', 深圳: 'shen zhen', 珠海: 'zhu hai', 汕头: 'shan tou', 佛山: 'fo shan',
  江门: 'jiang men', 湛江: 'zhan jiang', 茂名: 'mao ming', 肇庆: 'zhao qing', 惠州: 'hui zhou', 梅州: 'mei zhou', 汕尾: 'shan wei', 河源: 'he yuan',
  阳江: 'yang jiang', 清远: 'qing yuan', 东莞: 'dong guan', 中山: 'zhong shan', 潮州: 'chao zhou', 揭阳: 'jie yang', 云浮: 'yun fu', 广西: 'guang xi',
  南宁: 'nan ning', 柳州: 'liu zhou', 桂林: 'gui lin', 梧州: 'wu zhou', 北海: 'bei hai', 防城港: 'fang cheng gang', 钦州: 'qin zhou', 贵港: 'gui gang',
  玉林: 'yu lin', 百色: 'bai se', 贺州: 'he zhou', 河池: 'he chi', 来宾: 'lai bin', 崇左: 'chong zuo', 海南: 'hai nan', 海口: 'hai kou',
  三亚: 'san ya', 儋州: 'dan zhou', 三沙: 'san sha', 四川: 'si chuan', 成都: 'cheng du', 自贡: 'zi gong', 攀枝花: 'pan zhi hua', 泸州: 'lu zhou',
  德阳: 'de yang', 绵阳: 'mian yang', 广元: 'guang yuan', 遂宁: 'sui ning', 内江: 'nei jiang', 乐山: 'le shan', 南充: 'nan chong', 眉山: 'mei shan',
  宜宾: 'yi bin', 广安: 'guang an', 达州: 'da zhou', 雅安: 'ya an', 巴中: 'ba zhong', 资阳: 'zi yang', 阿坝: 'a ba', 甘孜: 'gan zi',
  凉山: 'liang shan', 贵州: 'gui zhou', 贵阳: 'gui yang', 六盘水: 'liu pan shui', 遵义: 'zun yi', 安顺: 'an shun', 毕节: 'bi jie', 铜仁: 'tong ren',
  黔西南: 'qian xi nan', 黔东南: 'qian dong nan', 黔南: 'qian nan', 云南: 'yun nan', 昆明: 'kun ming', 曲靖: 'qu jing', 玉溪: 'yu xi', 保山: 'bao shan',
  昭通: 'zhao tong', 丽江: 'li jiang', 普洱: 'pu er', 临沧: 'lin cang', 楚雄: 'chu xiong', 红河: 'hong he', 文山: 'wen shan', 西双版纳: 'xi shuang ban na',
  大理: 'da li', 德宏: 'de hong', 怒江: 'nu jiang', 迪庆: 'di qing', 西藏: 'xi zang', 拉萨: 'la sa', 日喀则: 'ri ka ze', 昌都: 'chang du',
  林芝: 'lin zhi', 山南: 'shan nan', 那曲: 'na qu', 阿里: 'a li', 陕西: 'shan xi', 西安: 'xi an', 铜川: 'tong chuan', 宝鸡: 'bao ji',
  咸阳: 'xian yang', 渭南: 'wei nan', 延安: 'yan an', 汉中: 'han zhong', 榆林: 'yu lin', 安康: 'an kang', 商洛: 'shang luo', 甘肃: 'gan su',
  兰州: 'lan zhou', 嘉峪关: 'jia yu guan', 金昌: 'jin chang', 白银: 'bai yin', 天水: 'tian shui', 武威: 'wu wei', 张掖: 'zhang ye', 平凉: 'ping liang',
  酒泉: 'jiu quan', 庆阳: 'qing yang', 定西: 'ding xi', 陇南: 'long nan', 临夏: 'lin xia', 甘南: 'gan nan', 青海: 'qing hai', 西宁: 'xi ning',
  海东: 'hai dong', 海北: 'hai bei', 黄南: 'huang nan', 海南州: 'hai nan zhou', 果洛: 'guo luo', 玉树: 'yu shu', 海西: 'hai xi', 格尔木: 'ge er mu',
  宁夏: 'ning xia', 银川: 'yin chuan', 石嘴山: 'shi zui shan', 吴忠: 'wu zhong', 固原: 'gu yuan', 中卫: 'zhong wei', 新疆: 'xin jiang', 乌鲁木齐: 'wu lu mu qi',
  克拉玛依: 'ke la ma yi', 吐鲁番: 'tu lu fan', 哈密: 'ha mi', 昌吉: 'chang ji', 博尔塔拉: 'bo er ta la', 巴音郭楞: 'ba yin guo leng', 阿克苏: 'a ke su', 克孜勒苏: 'ke zi le su',
  喀什: 'ka shi', 和田: 'he tian', 伊犁: 'yi li', 塔城: 'ta cheng', 阿勒泰: 'a le tai', 石河子: 'shi he zi', 台湾: 'tai wan', 台北: 'tai bei',
  台中: 'tai zhong', 台南: 'tai nan', 高雄: 'gao xiong', 香港: 'xiang gang', 澳门: 'ao men', 海外: 'hai wai', 河内: 'he nei', 胡志明市: 'hu zhi ming shi',
  岘港: 'xian gang', 曼谷: 'man gu', 新加坡: 'xin jia po', 吉隆坡: 'ji long po', 东京: 'dong jing', 首尔: 'shou er', 马来西亚: 'ma lai xi ya', 巴生: 'ba sheng',
  芙蓉: 'fu rong', 马六甲: 'ma liu jia', 新山: 'xin shan', 怡保: 'yi bao', 槟城: 'bin cheng', 亚罗士打: 'ya luo shi da', 关丹: 'guan dan', 哥打巴鲁: 'ge da ba lu',
  古晋: 'gu jin', 诗巫: 'shi wu', 美里: 'mei li', 亚庇: 'ya bi', 山打根: 'shan da gen', 印度尼西亚: 'yin du ni xi ya', 雅加达: 'ya jia da', 万隆: 'wan long',
  三宝垄: 'san bao long', 日惹: 'ri re', 梭罗: 'suo luo', 泗水: 'si shui', 玛琅: 'ma lang', 棉兰: 'mian lan', 北干巴鲁: 'bei gan ba lu', 巨港: 'ju gang',
  巴淡: 'ba dan', 坤甸: 'kun dian', 山口洋: 'shan kou yang', 马辰: 'ma chen', 巴厘巴板: 'ba li ba ban', 登巴萨: 'deng ba sa', 望加锡: 'wang jia xi', 万鸦老: 'wan ya lao',
  查亚普拉: 'cha ya pu la', 华北: 'hua bei', 二连浩特: 'er lian hao te', 锡林浩特: 'xi lin hao te', 东北: 'dong bei', 延吉: 'yan ji', 华东: 'hua dong', 武夷山: 'wu yi shan',
  华中: 'hua zhong', 华南: 'hua nan', 西南: 'xi nan', 西昌: 'xi chang', 凯里: 'kai li', 香格里拉: 'xiang ge li la', 腾冲: 'teng chong', 景洪: 'jing hong',
  西北: 'xi bei', 敦煌: 'dun huang', 库尔勒: 'ku er le', 伊宁: 'yi ning', 港澳台: 'gang ao tai', 巴厘岛: 'ba li dao', 大阪: 'da ban', 京都: 'jing du',
  名古屋: 'ming gu wu', 福冈: 'fu gang', 札幌: 'zha huang', 那霸: 'na ba', 釜山: 'fu shan', 济州: 'ji zhou', 乌兰巴托: 'wu lan ba tuo', 符拉迪沃斯托克: 'fu la di wo si tuo ke',
  伊尔库茨克: 'yi er ku ci ke', 莫斯科: 'mo si ke', 金边: 'jin bian', 暹粒: 'xian li', 万象: 'wan xiang', 仰光: 'yang guang', 清迈: 'qing mai', 普吉: 'pu ji',
  马尼拉: 'ma ni la', 宿务: 'su wu', 加德满都: 'jia de man du', 新德里: 'xin de li', 孟买: 'meng mai', 科伦坡: 'ke lun po', 马累: 'ma lei', 迪拜: 'di bai',
  伊斯坦布尔: 'yi si tan bu er', 罗马: 'luo ma', 巴黎: 'ba li', 法兰克福: 'fa lan ke fu', 伦敦: 'lun dun', 悉尼: 'xi ni', 墨尔本: 'mo er ben', 奥克兰: 'ao ke lan',
  檀香山: 'tan xiang shan', 温哥华: 'wen ge hua', 旧金山: 'jiu jin shan', 洛杉矶: 'luo shan ji', 多伦多: 'duo lun duo', 纽约: 'niu yue', 日本: 'ri ben', 韩国: 'han guo',
  蒙古: 'meng gu', 俄罗斯: 'e luo si', 越南: 'yue nan', 柬埔寨: 'jian pu zhai', 老挝: 'lao wo', 缅甸: 'mian dian', 泰国: 'tai guo', 菲律宾: 'fei lv bin',
  尼泊尔: 'ni bo er', 印度: 'yin du', 斯里兰卡: 'si li lan ka', 马尔代夫: 'ma er dai fu', 阿联酋: 'a lian qiu', 土耳其: 'tu er qi', 意大利: 'yi da li', 法国: 'fa guo',
  德国: 'de guo', 英国: 'ying guo', 澳大利亚: 'ao da li ya', 新西兰: 'xin xi lan', 美国: 'mei guo', 加拿大: 'jia na da', 印尼: 'yin ni', 中国: 'zhong guo',
});

/** 外文名、当地拼法、常见简称和别称。马来西亚、印尼的客户常按当地拼法搜（Johor Bahru、JB、Surabaya）。 */
export const PLACE_ALIASES = Object.freeze({
  // 马来西亚
  吉隆坡: ['Kuala Lumpur', 'KL'], 巴生: ['Klang'], 芙蓉: ['Seremban'], 马六甲: ['Melaka', 'Malacca', '麻六甲'],
  新山: ['Johor Bahru', 'JB', '柔佛巴鲁'], 怡保: ['Ipoh'], 槟城: ['Penang', 'Pulau Pinang', 'George Town', '乔治市', '槟榔屿'], 亚罗士打: ['Alor Setar', 'Alor Star'],
  关丹: ['Kuantan'], 哥打巴鲁: ['Kota Bharu'], 古晋: ['Kuching'], 诗巫: ['Sibu'],
  美里: ['Miri'], 亚庇: ['Kota Kinabalu', 'KK', '哥打京那巴鲁'], 山打根: ['Sandakan'],
  // 印度尼西亚
  雅加达: ['Jakarta', '椰城'], 万隆: ['Bandung'], 三宝垄: ['Semarang'], 日惹: ['Yogyakarta', 'Jogja', 'Jogjakarta'],
  梭罗: ['Solo', 'Surakarta'], 泗水: ['Surabaya'], 玛琅: ['Malang'], 棉兰: ['Medan'],
  北干巴鲁: ['Pekanbaru'], 巨港: ['Palembang', '旧港'], 巴淡: ['Batam', '巴淡岛'], 坤甸: ['Pontianak'],
  山口洋: ['Singkawang'], 马辰: ['Banjarmasin'], 巴厘巴板: ['Balikpapan'], 登巴萨: ['Denpasar', 'Bali', '巴厘岛', '峇里岛'],
  巴厘岛: ['Bali', 'Denpasar', '登巴萨', '峇里岛'], 望加锡: ['Makassar', 'Ujung Pandang', '锡江'], 万鸦老: ['Manado', '美娜多'], 查亚普拉: ['Jayapura'],
  // 亚洲其他地方
  新加坡: ['Singapore', 'SG', '星洲', '狮城'], 河内: ['Hanoi', 'Ha Noi'], 胡志明市: ['Ho Chi Minh City', 'HCMC', 'Saigon', '西贡'], 岘港: ['Da Nang', 'Danang'],
  曼谷: ['Bangkok'], 清迈: ['Chiang Mai'], 普吉: ['Phuket', '普吉岛'], 金边: ['Phnom Penh'],
  暹粒: ['Siem Reap'], 万象: ['Vientiane'], 仰光: ['Yangon', 'Rangoon'], 马尼拉: ['Manila'],
  宿务: ['Cebu'], 东京: ['Tokyo'], 大阪: ['Osaka'], 京都: ['Kyoto'],
  名古屋: ['Nagoya'], 福冈: ['Fukuoka'], 札幌: ['Sapporo'], 那霸: ['Naha', 'Okinawa', '冲绳'],
  首尔: ['Seoul', '汉城'], 釜山: ['Busan', 'Pusan'], 济州: ['Jeju'], 乌兰巴托: ['Ulaanbaatar', 'Ulan Bator'],
  符拉迪沃斯托克: ['Vladivostok', '海参崴'], 伊尔库茨克: ['Irkutsk'], 加德满都: ['Kathmandu'], 新德里: ['New Delhi', 'Delhi'],
  孟买: ['Mumbai', 'Bombay'], 科伦坡: ['Colombo'], 马累: ['Male'], 迪拜: ['Dubai'],
  香港: ['Hong Kong', 'HK'], 澳门: ['Macau', 'Macao'], 台北: ['Taipei'], 台中: ['Taichung'],
  台南: ['Tainan'], 高雄: ['Kaohsiung'],
  // 欧洲、大洋洲、美洲
  莫斯科: ['Moscow'], 伊斯坦布尔: ['Istanbul'], 罗马: ['Rome', 'Roma'], 巴黎: ['Paris'],
  法兰克福: ['Frankfurt'], 伦敦: ['London'], 悉尼: ['Sydney'], 墨尔本: ['Melbourne'],
  奥克兰: ['Auckland'], 檀香山: ['Honolulu', '火奴鲁鲁'], 温哥华: ['Vancouver'], 旧金山: ['San Francisco', '三藩市'],
  洛杉矶: ['Los Angeles', 'LA'], 多伦多: ['Toronto'], 纽约: ['New York', 'NYC'],
  // 国家、地区（按地区找城市时用）
  马来西亚: ['Malaysia', '大马'], 印度尼西亚: ['Indonesia', '印尼'], 海外: ['亚洲'], 日本: ['Japan'],
  韩国: ['Korea'], 越南: ['Vietnam'], 泰国: ['Thailand'], 菲律宾: ['Philippines'],
  柬埔寨: ['Cambodia'], 澳大利亚: ['Australia', '澳洲'], 美国: ['USA', 'America'], 加拿大: ['Canada'],
  英国: ['UK', 'England'],
});

/** 城市所在的国家或省：表里的分组看不出来的才写（海外城市写国家；九星表里的县级市写省）。 */
export const PLACE_AREA = Object.freeze({
  // 出生地表「海外（亚洲）」与九星城市表「海外」里的城市
  东京: '日本', 大阪: '日本', 京都: '日本', 名古屋: '日本', 福冈: '日本', 札幌: '日本', 那霸: '日本', 首尔: '韩国',
  釜山: '韩国', 济州: '韩国', 乌兰巴托: '蒙古', 符拉迪沃斯托克: '俄罗斯', 伊尔库茨克: '俄罗斯', 莫斯科: '俄罗斯', 河内: '越南', 岘港: '越南',
  胡志明市: '越南', 金边: '柬埔寨', 暹粒: '柬埔寨', 万象: '老挝', 仰光: '缅甸', 曼谷: '泰国', 清迈: '泰国', 普吉: '泰国',
  新加坡: '新加坡', 吉隆坡: '马来西亚', 马尼拉: '菲律宾', 宿务: '菲律宾', 加德满都: '尼泊尔', 新德里: '印度', 孟买: '印度', 科伦坡: '斯里兰卡',
  马累: '马尔代夫', 迪拜: '阿联酋', 伊斯坦布尔: '土耳其', 罗马: '意大利', 巴黎: '法国', 法兰克福: '德国', 伦敦: '英国', 悉尼: '澳大利亚',
  墨尔本: '澳大利亚', 奥克兰: '新西兰', 檀香山: '美国', 旧金山: '美国', 洛杉矶: '美国', 纽约: '美国', 温哥华: '加拿大', 多伦多: '加拿大',
  // 九星城市表里有、出生地表里没有的国内城市（县级市、州府）
  二连浩特: '内蒙古', 锡林浩特: '内蒙古', 延吉: '吉林', 武夷山: '福建', 西昌: '四川', 凯里: '贵州', 香格里拉: '云南', 腾冲: '云南',
  景洪: '云南', 敦煌: '甘肃', 库尔勒: '新疆', 伊宁: '新疆',
});

/** 繁体字与简体字成对排列（前繁后简），只收地名里用得到的字。搜城市时先把繁体换成简体，港澳台和老一辈华人打繁体也能搜到。 */
export const TRADITIONAL_PAIRS =
  '萬万東东臨临麗丽義义烏乌樂乐喬乔鄉乡買买雲云亞亚倫伦蘭兰關关興兴內内岡冈農农衝冲涼凉凱凯則则務务區区華华衛卫釐厘廈厦參参雙双呂吕吳吴國国壩坝壟垄頭头奧奥婁娄寧宁' +
  '寶宝賓宾爾尔嶼屿崗岗峴岘島岛嶺岭峽峡乾干廣广莊庄慶庆庫库開开張张彥彦懷怀揚扬撫抚撾挝無无舊旧晉晋來来棗枣樹树檳槟畢毕漢汉滄沧瀘泸澤泽濟济溫温灣湾滿满濱滨濰潍潛潜' +
  '煙烟獅狮瑪玛鹽盐盤盘磯矶紅红約约納纳紐纽紹绍綏绥繩绳綿绵緬缅羅罗聯联肅肃騰腾節节蕪芜蘆芦蘇苏荊荆營营薩萨許许詩诗貝贝貢贡貴贵賀贺資资贛赣邊边遼辽達达遷迁邁迈運运' +
  '遠远連连鄭郑鄲郸欽钦鐵铁銅铜銀银錫锡錦锦鎮镇長长門门陽阳隴陇陝陕隨随韓韩頂顶順顺饒饶馬马駐驻魯鲁雞鸡鴉鸦鴨鸭鶴鹤鷹鹰黃黄齊齐龍龙臺台沖冲';

/**
 * 大城市：搜索时分数相同（比如只打了首字母 gz、sz）就排在前面，免得「赣州」排在「广州」前头。
 * 马来西亚、印尼的主要城市在前，国内大致按城区人口挑了三十几个。只影响同分时的先后，不影响搜不搜得到。
 */
export const MAJOR_CITIES = Object.freeze(new Set([
  '吉隆坡', '新山', '槟城', '怡保', '古晋', '亚庇', '马六甲', '雅加达', '泗水', '棉兰', '万隆', '三宝垄', '新加坡', '香港', '台北', '东京', '首尔', '曼谷',
  '北京', '上海', '广州', '深圳', '重庆', '重庆主城', '天津', '成都', '武汉', '杭州', '西安', '南京', '郑州', '长沙', '苏州', '东莞', '青岛', '沈阳',
  '合肥', '昆明', '济南', '佛山', '哈尔滨', '大连', '福州', '厦门', '宁波', '无锡', '温州', '石家庄', '南宁', '长春', '南昌', '贵阳', '太原', '泉州',
]));
