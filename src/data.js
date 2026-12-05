// ============================================================================
//  data.js — words, names and colours for signs (all invented / generic)
// ============================================================================
const NEON = {
  pink: '#ff3fae', magenta: '#ff2ee0', cyan: '#33f3ff', blue: '#4a86ff', green: '#45ff8f', yellow: '#ffe24d',
  orange: '#ff9030', red: '#ff3044', purple: '#b257ff', white: '#f6f2ff', lime: '#b8ff3a', aqua: '#3dffd8',
};
const NEON_KEYS = Object.keys(NEON);
const neon = (k, e = 255) => hx(NEON[k] || k, e);
const randNeon = (e = 255) => neon(pick(NEON_KEYS), e);

const JP_NAMES = ['さくら', 'ひかり', 'つばさ', 'みどり', 'あかり', '大将', '一番', '金太郎', '龍', '花', '月', '星', '鈴', '虎', '福',
  'まる', '夢', '雅', '竹', '松', '梅', 'ゆめ', 'こころ', 'はな', '天', '銀', '桜', '凛', '蓮', '光', '駅前', '横丁', '風', '雪', '灯'];
const EN_NAMES = ['NEON', 'LUNA', 'SOL', 'KOI', 'TORA', 'HANA', 'YUKI', 'MOMO', 'SORA', 'KAZE', 'JOY', 'NOVA', 'ECHO', 'PIXEL',
  'STAR', 'MOON', 'LUCKY', 'HAPPY', 'TOKYO', 'BLUE', 'RED', 'GOLD', 'MINT', 'CHERRY', 'NIGHT', 'METRO', 'ZEN', 'OWL', 'CAT', 'FOX'];
const FLOOR_TENANTS = ['スナック', 'BAR', '雀荘', 'カラオケ', '居酒屋', '整体', '英会話', 'ネイル', '麻雀', '占い', '歯科', '美容室', '焼肉', '寿司',
  '中華', '天ぷら', '喫茶', 'ダーツ', 'ホテル', 'マッサージ', '学習塾', '不動産', 'クリニック', 'ジム', 'ヨガ', '漫画喫茶', 'ビリヤード', '囲碁',
  'うなぎ', 'もつ鍋', '串カツ', 'バー', 'PUB', 'CLUB', 'DARTS', 'CAFE', 'KTV', 'SALON', 'GYM', '眼科', '薬局', '書道', '鍼灸'];
const TICKER_EN = ['WELCOME', 'OPEN 24H', 'HAPPY HOUR 17:00-19:00', 'BEER ¥390', 'NEW ARRIVALS', 'ALL YOU CAN DRINK', 'TAX FREE',
  'SALE 50% OFF', 'GOOD NIGHT TOKYO', 'KARAOKE ¥500/30MIN', 'NO SMOKING', 'THANK YOU', 'LATE NIGHT OK', 'FRESH & HOT',
  'CASH ONLY', 'STAFF WANTED', 'TODAY: LIVE MUSIC', 'RAMEN ¥880', 'OPEN TILL 5AM', 'FREE WIFI'];
const TICKER_JP = ['いらっしゃいませ', '営業中', '本日のおすすめ', '生ビール半額', '飲み放題', '深夜営業', '新規オープン', '大特価',
  'ありがとうございます', '期間限定', '名物', '食べ放題', '禁煙', 'お持ち帰り'];
const BB_TEXT = ['NEW', 'SALE', '¥100', 'COLA', 'BEER', 'SOUND', 'LIVE', 'MUSIC', 'NEXT', 'FUTURE', 'DREAM', 'TOKYO', 'POP', 'FRESH', 'ICE', 'GAME', 'MANGA'];
const BB_JP = ['新発売', '夏祭り', '大特価', '最新作', '話題', '限定', '新作', '冬休み', '初売り', '公開中', '絶賛'];

// clothes / skin / hair
const SKIN = ['#f1d3b8', '#e8bf9a', '#d9a982', '#c48c66', '#a8714f', '#8a5a3e', '#f6dcc6', '#e2b48e'];
const HAIR = [[30, '#1a1414'], [16, '#2b1d16'], [8, '#4a3020'], [5, '#7a5230'], [3, '#c9a46a'], [2, '#d8d0c0'], [3, '#8c8c90'],
  [1, '#e05a8a'], [1, '#5a8aff'], [1, '#b26aff'], [1, '#e0e0e0'], [1, '#c83030'], [1, '#6ad0b0'], [2, '#a05a30']];
const CLOTH = ['#1c1c22', '#22252e', '#2e2e34', '#f0ede6', '#d9d4c8', '#8a8f98', '#3b4a6b', '#1f2a44', '#6b4a3a', '#c8b48a', '#a83a3a',
  '#d06a3a', '#e0b040', '#4a7a4a', '#2f5a4a', '#7a3a6a', '#d88ab0', '#8ab0d8', '#b0d8c0', '#f0d0a0', '#5a3a7a', '#c02040', '#3a6ad0',
  '#ffffff', '#101010', '#704a2a', '#e8e0f0', '#b8a0d8', '#ff9a8a', '#6a7a3a'];
const PANTS = ['#1c1c22', '#24283a', '#2a3a5a', '#3a4a6a', '#5a6a8a', '#4a4038', '#2e2e2e', '#6a5a48', '#c8bea8', '#101010', '#4a5a3a', '#8a7a60'];
const SHOES = ['#101010', '#f0f0f0', '#e8e8e8', '#2a1a10', '#5a3a20', '#c03030', '#3050c0', '#d0d0d0', '#806040', '#202830'];
