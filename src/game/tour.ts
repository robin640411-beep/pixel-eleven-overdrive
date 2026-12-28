import { CUP_OPPONENTS } from './data/roster';
import type {
  Archetype,
  CourtTheme,
  EyewearId,
  FaceTrait,
  HairStyle,
  HeadgearId,
  OpponentClub,
  PlayerData,
  PlayerRole,
  SkillId,
  TeamKit,
} from './types';

export interface Chapter {
  name: string;
  description: string;
  court: CourtTheme;
  boss: OpponentClub;
  opponents: OpponentClub[];
}

type Venue = Pick<OpponentClub, 'court' | 'courtName' | 'weatherLabel'>;
type Prospect = [
  name: string,
  nickname: string,
  skills: SkillId[],
  stats: [spd: number, sht: number, dnk: number, pas: number, def: number],
  number: number,
  gender: 'male' | 'female',
  hair: HairStyle,
  bio: string,
];
type Squad = Pick<OpponentClub, 'name' | 'enName' | 'subtitle' | 'styleNote' | 'aceQuote'> & {
  id: string;
  uniform: [primary: string, secondary: string, pattern: TeamKit['pattern']];
  lineup: [pg: Prospect, wing: Prospect, big: Prospect];
};

const ROLES: PlayerRole[] = ['PG', 'WING', 'BIG'];
const ARCHETYPES: Record<SkillId, Archetype> = {
  meteor_dunk: 'highflyer',
  titan_board: 'rim_protector',
  poster_slam: 'highflyer',
  windmill_flight: 'highflyer',
  stepback_three: 'sharpshooter',
  fadeaway_crown: 'iso_king',
  logo_cannon: 'sharpshooter',
  catch_splash: 'sharpshooter',
  chasedown_block: 'rim_protector',
  rip_steal: 'slasher',
  rim_fortress: 'rim_protector',
  perimeter_lock: 'rim_protector',
  ankle_breaker: 'slasher',
  nolook_dime: 'playmaker',
  sky_alley_oop: 'playmaker',
  euro_phantom: 'slasher',
};
const SKINS = ['#ffdbac', '#c68642', '#8d5524', '#f1c27d', '#b77950'];
const HAIR = ['#101828', '#ff7043', '#78350f', '#fef3c7', '#374151', '#cbd5e1', '#311548'];
const TRAITS: FaceTrait[] = [
  'none',
  'cheek_stripe',
  'earring',
  'bandaid',
  'scar',
  'mouthguard',
  'nose_tape',
  'star_tattoo',
];
const MALE_EXTRA_HAIRS: HairStyle[] = [
  'high_top',
  'cornrows',
  'buzz_fade',
  'mullet',
  'curtain_bangs',
  'samurai_bun',
  'side_shave',
];
const FEMALE_EXTRA_HAIRS: HairStyle[] = [
  'long_waves',
  'twin_tails',
  'braided_crown',
  'side_shave',
  'curtain_bangs',
];
const TOUR_HEADGEAR: HeadgearId[] = [
  'none',
  'sport_headband',
  'backwards_cap',
  'ninja_bandana',
  'beanie',
  'bucket_hat',
  'sweat_band_duo',
  'snapback_cap',
  'cyber_headphones',
  'durag',
  'sun_visor_cap',
  'cat_ears',
];
const TOUR_EYEWEAR: EyewearId[] = [
  'none',
  'none',
  'rec_specs',
  'dark_shades',
  'round_glasses',
  'pixel_shades',
  'half_rim',
  'pilot_aviators',
  'cyber_visor',
  'star_glasses',
  'heart_shades',
];

// 順序只決定場上對位位置。存檔以隊伍代號與位置識別球員。
function makeStarters(squad: Squad): PlayerData[] {
  const [primary, secondary] = squad.uniform;
  let idHash = 0;
  for (let i = 0; i < squad.id.length; i++) idHash = (idHash * 31 + squad.id.charCodeAt(i)) >>> 0;
  return squad.lineup.map(([name, nickname, skills, stats, number, gender, baseHair, bio], slot) => {
    const role = ROLES[slot];
    const primarySkill = skills[0];
    const [spd, sht, dnk, pas, def] = stats;
    const peak = Math.max(...stats);
    const seed = idHash + number * 17 + slot * 29;
    const hairStyle: HairStyle =
      seed % 3 === 0
        ? (gender === 'female' ? FEMALE_EXTRA_HAIRS : MALE_EXTRA_HAIRS)[
            seed % (gender === 'female' ? FEMALE_EXTRA_HAIRS.length : MALE_EXTRA_HAIRS.length)
          ]
        : baseHair;
    let headgear: HeadgearId =
      squad.id === 'midnight' && slot === 1
        ? 'king_crown'
        : TOUR_HEADGEAR[(seed + 3) % TOUR_HEADGEAR.length];
    if (gender === 'male' && headgear === 'cat_ears') headgear = 'cyber_headphones';
    let eyewear: EyewearId = TOUR_EYEWEAR[(seed + 5) % TOUR_EYEWEAR.length];
    if (gender === 'male' && eyewear === 'heart_shades') eyewear = 'pixel_shades';
    return {
      id: `tour_${squad.id}_${role.toLowerCase()}`,
      name,
      nickname,
      role,
      skill: primarySkill,
      skills: [...skills],
      bio,
      archetype: ARCHETYPES[primarySkill],
      stats: { spd, sht, dnk, pas, def },
      rarity: peak >= 94 ? 'legend' : peak >= 82 ? 'star' : 'core',
      appearance: {
        number,
        gender,
        hairStyle,
        headgear,
        eyewear,
        skin: SKINS[(number + slot) % SKINS.length],
        hair: slot === 1 ? secondary : HAIR[number % HAIR.length],
        faceTrait: TRAITS[(number + slot) % TRAITS.length],
        heightScale: [0.94, 1.01, 1.11][slot] + (number % 4) * 0.01,
        build: slot === 0 ? 'lean' : slot === 1 ? 'athletic' : 'tank',
        accent: secondary,
        shoes: slot === 0 ? primary : secondary,
      },
    };
  });
}

function chapter(
  name: string,
  description: string,
  venue: Venue,
  squads: [Squad, Squad, Squad, Squad, Squad],
  boss: Squad | OpponentClub,
): Chapter {
  const { court, courtName, weatherLabel } = venue;
  const makeClub = (squad: Squad | OpponentClub, round: number): OpponentClub => {
    const stageName = round === 6 ? `${name}・霸主戰` : `${name}・第 ${round} 戰`;
    if ('starters' in squad) {
      const starters = squad.starters.map((p) => {
        const stats = { ...p.stats };
        if (court === 'starlight_dome') {
          for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
            stats[key] = Math.min(99, stats[key] + 3);
          }
        }
        return {
          ...p,
          stats,
          skills: p.skills ? [...p.skills] : [p.skill],
          learnableSkills: p.learnableSkills ? [...p.learnableSkills] : undefined,
          appearance: { ...p.appearance },
        };
      });
      return { ...squad, round, stageName, kit: { ...squad.kit }, starters, bench: [] };
    }
    const [primary, secondary, pattern] = squad.uniform;
    return {
      round,
      stageName,
      court,
      courtName,
      weatherLabel,
      name: squad.name,
      enName: squad.enName,
      subtitle: squad.subtitle,
      styleNote: squad.styleNote,
      aceQuote: squad.aceQuote,
      kit: { primary, secondary, pattern, shorts: '#101923', trim: secondary },
      starters: makeStarters(squad),
      bench: [],
    };
  };
  return {
    name,
    description,
    court,
    opponents: squads.map((squad, i) => makeClub(squad, i + 1)),
    boss: makeClub(boss, 6),
  };
}

const [concrete, cyber, harbor, galaxy] = CUP_OPPONENTS;

// ============================================================
// 5 Districts × 6 Games (5 Challengers + 1 District Boss) = 30 Teams!
// Every player name & nickname is localized in Chinese transliteration.
// Progressive skill slots: Ch1 (1), Ch2 (1-2), Ch3 (2), Ch4 (2-3), Ch5 (3).
// ============================================================

export const CHAPTERS: Chapter[] = [
  chapter(
    '落日社區',
    '鐵網上掛著手寫的挑戰名單。先贏過社區五支地頭蛇，才有資格叫陣鐵網霸主。',
    concrete,
    [
      {
        id: 'couriers',
        name: '巷口快遞',
        enName: 'ALLEY EXPRESS',
        uniform: ['#168454', '#fef08a', 'sash'],
        subtitle: '⚡ 技巧切入 × 🎯 急停後仰',
        styleNote: '控衛主打⚡技巧系變向，派🛡️封鎖系對位 1 號位就能抄到他懷疑人生！',
        aceQuote: '「跟得上嗎？我還得趕回去送晚餐。」',
        lineup: [
          ['美櫻', '閃步', ['ankle_breaker'], [82, 68, 60, 71, 65], 6, 'female', 'ponytail', '穿梭小巷送便當練出好腳步，急停後還能換手加速。'],
          ['芬恩', '急煞', ['fadeaway_crown'], [76, 75, 71, 66, 64], 17, 'male', 'headband', '單車快遞員的招牌急煞，讓追防者總比他的後仰多跑兩步。'],
          ['貝克絲', '貨箱', ['titan_board'], [59, 58, 74, 65, 75], 32, 'female', 'afro', '搬貨工班的籃板手，球一碰框就卡好補扣的位置。'],
        ],
      },
      {
        id: 'chalk',
        name: '粉筆神射隊',
        enName: 'CHALK LINE',
        uniform: ['#b45309', '#fffbeb', 'stripes'],
        subtitle: '🎯 底角冷箭 × ⚡ 背後分球',
        styleNote: '側翼是🎯遠射系王牌！用🔥暴扣系正面衝框就能把外線射手壓爆。',
        aceQuote: '「這條線是我畫的，從哪裡投我都記得。」',
        lineup: [
          ['奧利', '素描', ['nolook_dime'], [74, 71, 60, 80, 68], 9, 'male', 'visor', '美術班控衛，喜歡在粉筆戰術圖上藏一條背後傳球路線。'],
          ['美娜', '圓點', ['stepback_three'], [72, 83, 60, 70, 68], 21, 'female', 'twin_buns', '把球場每個甜蜜點都標成白點，退回記號就能出手。'],
          ['格斯', '板擦', ['chasedown_block'], [65, 61, 74, 69, 77], 40, 'male', 'bald_shine', '總愛最後才離地，伸手就把上籃抹在籃板上。'],
        ],
      },
      {
        id: 'gate',
        name: '鐵捲門少年',
        enName: 'SHUTTERS',
        uniform: ['#475569', '#a3e635', 'trim'],
        subtitle: '🛡️ 貼身封鎖 × 籃下關門',
        styleNote: '對手主打🛡️封鎖系！換上🎯遠射系球員在外線開砲就能直接剋制。',
        aceQuote: '「店打烊了，禁區也該關門啦！」',
        lineup: [
          ['泰歐', '門閂', ['rip_steal'], [78, 66, 62, 72, 78], 2, 'male', 'spiky', '盯著對手手腕找破綻，抄到球就立刻推反擊。'],
          ['艾薇', '閃釘', ['chasedown_block'], [76, 68, 72, 66, 80], 15, 'female', 'sleek_bob', '總在弱邊等著補防，最擅長把對手的快攻追成大帽。'],
          ['鮑伯', '鐵閘', ['rim_fortress'], [63, 54, 76, 64, 80], 44, 'male', 'mohawk', '五金行小老闆，只要站上低位就能死守禁區。'],
        ],
      },
      {
        id: 'rebounders',
        name: '夕陽籃板客',
        enName: 'SUNSET GLASS',
        uniform: ['#c2410c', '#fde68a', 'flame'],
        subtitle: '🔥 雙塔暴扣 × 二次補籃',
        styleNote: '側翼與禁區都是🔥暴扣系！用⚡技巧系晃倒他們並用妙傳拉開空間！',
        aceQuote: '「只要我們雙腳還在油漆區，籃板就全是我們的。」',
        lineup: [
          ['湯米', '推車', ['sky_alley_oop'], [75, 68, 64, 79, 66], 4, 'male', 'slick', '最愛把球直接拋向籃框上方，交給兩位猛將收尾。'],
          ['卡拉', '雙臂', ['windmill_flight'], [78, 69, 82, 66, 70], 18, 'female', 'ponytail', '夕陽下展臂起飛大風車暴扣，氣勢瞬間爆表。'],
          ['雷克斯', '鋼架', ['poster_slam'], [65, 56, 81, 61, 76], 50, 'male', 'mohawk', '在工地鍛鍊出的鋼鐵上肢，正面隔扣毫無懼色。'],
        ],
      },
      {
        id: 'graffiti',
        name: '塗鴉街舞團',
        enName: 'SPRAY CREW',
        uniform: ['#9333ea', '#67e8f9', 'stripes'],
        subtitle: '⚡ 街舞歐洲步 × 🎯 接球冷箭',
        styleNote: '⚡技巧與🎯遠射混搭！觀察對位表，分別用🛡️封鎖和🔥暴扣對應壓制。',
        aceQuote: '「球場就是我們的畫布，等著看我們怎麼在框上簽名！」',
        lineup: [
          ['妮娜', '噴漆', ['euro_phantom'], [81, 74, 67, 76, 67], 13, 'female', 'twin_buns', '把街舞腳步融進歐洲步裡，對手總被晃得找不著北。'],
          ['迪倫', '節拍', ['catch_splash'], [75, 82, 68, 72, 68], 24, 'male', 'dreads', '接到傳球不用調整姿勢，踩著節拍直接拔起三分。'],
          ['哈維', '牆壁', ['perimeter_lock'], [68, 63, 74, 68, 79], 35, 'male', 'afro', '人如其名的外圍移動高牆，逼對手難以輕鬆切入。'],
        ],
      },
    ],
    concrete,
  ),
  chapter(
    '霓虹屋頂',
    '夜市收攤後，屋頂才剛開賽。這裡的對手開始掌握雙重特技，對位剋制更關鍵！',
    cyber,
    [
      {
        id: 'lantern',
        name: '燈籠飛人',
        enName: 'SKY LANTERNS',
        uniform: ['#be123c', '#fed7aa', 'flame'],
        subtitle: '🔥 空中暴扣 × ⚡ 高吊空接',
        styleNote: '雙內線🔥暴扣火力驚人，用⚡技巧系晃開他們，再靠🛡️封鎖守住傳球！',
        aceQuote: '「瞧見最高那盞燈嗎？球拋到那裡，我來接！」',
        lineup: [
          ['諾亞', '燈芯', ['sky_alley_oop'], [82, 75, 66, 85, 72], 7, 'female', 'visor', '家裡賣燈籠的控衛，能把高吊球送到隊友伸手最舒服的高度。'],
          ['瑞恩', '餘燼', ['meteor_dunk', 'windmill_flight'], [81, 69, 86, 68, 74], 26, 'male', 'flame_crown', '舞獅隊前鋒，鑼聲一響就從底線起飛暴扣。'],
          ['佩琪', '托舉', ['titan_board'], [68, 65, 81, 71, 80], 52, 'female', 'headband', '用穩定的下盤替搭檔卡位，擅長補進彈框的空接球。'],
        ],
      },
      {
        id: 'jukebox',
        name: '午夜點唱機',
        enName: 'JUKEBOX',
        uniform: ['#7e22ce', '#fbcfe8', 'sash'],
        subtitle: '⚡ 錯拍運球 × 🎯 後仰單打',
        styleNote: '控衛⚡技巧＋側翼🎯遠射！派🛡️封鎖貼控衛、🔥暴扣打爆側翼！',
        aceQuote: '「你在數拍子？我早就換歌了。」',
        lineup: [
          ['茱諾', '錯拍', ['ankle_breaker', 'euro_phantom'], [86, 76, 67, 78, 75], 11, 'female', 'dreads', '練鼓時愛搶拍，換手時卻偏偏慢半拍，專騙重心。'],
          ['伊萊', '黑膠', ['fadeaway_crown', 'catch_splash'], [80, 84, 76, 72, 72], 45, 'male', 'afro', '唱片行少東，背轉身流暢得像唱盤，後仰又高又柔。'],
          ['露茲', '低音', ['chasedown_block'], [71, 67, 79, 75, 83], 23, 'female', 'mohawk', '低音手聽得到背後的腳步聲，追身封蓋快又準。'],
        ],
      },
      {
        id: 'matrix',
        name: '招牌修理班',
        enName: 'SIGN CREW',
        uniform: ['#00685e', '#67e8f9', 'stripes'],
        subtitle: '🛡️ 全場封鎖 × 雙翼大帽',
        styleNote: '全員偏向🛡️封鎖系！派出🎯遠射系射手群就能從三分線外直接打穿！',
        aceQuote: '「球場哪裡漏了人，我們就補到哪裡。」',
        lineup: [
          ['安東', '中繼', ['rip_steal', 'nolook_dime'], [81, 74, 69, 83, 81], 8, 'male', 'slick', '電路圖一看就懂，抄截後立刻分球撕開對手陣線。'],
          ['維拉', '保險絲', ['chasedown_block', 'perimeter_lock'], [83, 77, 78, 73, 86], 19, 'female', 'ponytail', '習慣高空作業，敢一路追到籃板上緣才出手封蓋。'],
          ['布雷克', '網格', ['rim_fortress'], [70, 62, 82, 72, 84], 55, 'male', 'headband', '一雙大手罩住禁區，把對手的衝框全擋在門外。'],
        ],
      },
      {
        id: 'pinball',
        name: '霓虹彈珠台',
        enName: 'PINBALL CLUB',
        uniform: ['#db2777', '#fef08a', 'trim'],
        subtitle: '🎯 三分連射 × 空間轟炸',
        styleNote: '外線兩把🎯遠射冷砲！用🔥暴扣系強攻籃下可全面壓制遠射陣容！',
        aceQuote: '「叮叮噹噹！只要我們進入連擊模式，計分板會直接爆錶！」',
        lineup: [
          ['可可', '彈射', ['catch_splash', 'nolook_dime'], [83, 85, 65, 82, 72], 5, 'female', 'twin_buns', '像彈珠一樣在三分線外高速繞跑，接球瞬間出手。'],
          ['托比', '連擊', ['logo_cannon', 'stepback_three'], [79, 88, 70, 76, 73], 33, 'male', 'spiky', '一進球就手感火燙，連過半場兩步都照樣開火。'],
          ['歐文', '檔板', ['titan_board'], [69, 68, 80, 73, 81], 41, 'male', 'bald_shine', '專職保護籃板的彈珠檔板，幫射手搶回無數二次機會。'],
        ],
      },
      {
        id: 'skaters',
        name: '天台滑板社',
        enName: 'ROOF SKATERS',
        uniform: ['#0284c7', '#f97316', 'sash'],
        subtitle: '⚡ 絲滑過人 × 🔥 飛天隔扣',
        styleNote: '⚡技巧＋🔥暴扣雙棲！用🛡️封鎖卡死控衛、⚡技巧反制內線扣將！',
        aceQuote: '「從斜坡飛上籃框的感覺，跟踩著滑板騰空一樣爽！」',
        lineup: [
          ['蜜雪', '豚跳', ['euro_phantom', 'ankle_breaker'], [85, 76, 72, 80, 73], 14, 'female', 'ponytail', '腳步靈巧如滑板豚跳，能從兩名防守者縫隙鑽過去。'],
          ['贊恩', '旋板', ['poster_slam', 'windmill_flight'], [84, 72, 87, 70, 75], 28, 'male', 'visor', '滯空轉體灌籃如同空中 360 旋板，落地還帶慶祝手勢。'],
          ['卡洛', '水泥坡', ['rim_fortress', 'titan_board'], [72, 63, 83, 70, 82], 64, 'male', 'dreads', '硬派禁區支柱，把對手切入全都撞回外線。'],
        ],
      },
    ],
    cyber,
  ),
  chapter(
    '黑潮港口',
    '貨輪鳴笛，球場的探照燈跟著亮起。每個對手都已裝備雙特技，實力全面升級！',
    harbor,
    [
      {
        id: 'beacon',
        name: '燈塔守夜人',
        enName: 'LIGHTHOUSE',
        uniform: ['#f8fafc', '#f97316', 'sash'],
        subtitle: '🎯 雙槍遠射 × ⚡ 高位策應',
        styleNote: '雙🎯遠射外線組！派上🔥暴扣系球員對位 1、2 號位強力衝擊禁區！',
        aceQuote: '「看好那束光，下一球就從那裡進。」',
        lineup: [
          ['莉芙', '光束', ['stepback_three', 'catch_splash'], [86, 88, 70, 82, 76], 5, 'female', 'sleek_bob', '夜班守塔人，眼睛適應了暗光，雨裡也能看清籃框後緣。'],
          ['艾瑞克', '信號彈', ['logo_cannon', 'fadeaway_crown'], [81, 91, 74, 79, 78], 12, 'male', 'spiky', '出手像信號彈一樣又高又快，習慣沿著底線繞出外線。'],
          ['尤娜', '羅盤', ['nolook_dime', 'rim_fortress'], [71, 76, 80, 88, 83], 39, 'female', 'dreads', '領港員出身的中鋒，站上高位就能幫兩名射手找對方向。'],
        ],
      },
      {
        id: 'cranes',
        name: '龍門吊車隊',
        enName: 'GANTRY',
        uniform: ['#ca8a04', '#fef3c7', 'stripes'],
        subtitle: '🔥 雙塔空爆 × ⚡ 高空接力',
        styleNote: '雙🔥暴扣內線壓迫力十足！派出⚡技巧系球員靈活戲耍就能全面佔優！',
        aceQuote: '「別抬頭找球，來不及了！」',
        lineup: [
          ['尼爾斯', '吊鉤', ['sky_alley_oop', 'nolook_dime'], [84, 79, 74, 91, 79], 18, 'male', 'visor', '吊車指揮員的手勢就是暗號，抬手瞬間球已經飛向籃框。'],
          ['泰絲', '擺盪', ['meteor_dunk', 'poster_slam'], [87, 79, 91, 72, 81], 24, 'female', 'ponytail', '空中轉身後才決定用哪隻手灌籃，專門挑戰補防長人。'],
          ['奧林', '重載', ['titan_board', 'windmill_flight'], [73, 67, 89, 76, 88], 61, 'male', 'bald_shine', '碼頭老手，最愛在對手以為回合結束時把球按回框裡。'],
        ],
      },
      {
        id: 'reef',
        name: '逆流快艇',
        enName: 'RIPTIDE',
        uniform: ['#0d9488', '#ccfbf1', 'trim'],
        subtitle: '⚡ 閃電突破 × 🎯 急停後仰',
        styleNote: '控衛⚡技巧＋側翼🎯遠射，各自對準🛡️封鎖與🔥暴扣即可徹底瓦解！',
        aceQuote: '「你猜我要往左？那就借過一下右邊。」',
        lineup: [
          ['希亞', '浪尾', ['ankle_breaker', 'euro_phantom'], [91, 81, 77, 82, 79], 13, 'female', 'twin_buns', '快艇舵手，壓低身體連換兩個方向就能甩開緊盯的後衛。'],
          ['里昂', '湧浪', ['fadeaway_crown', 'stepback_three'], [88, 87, 85, 74, 80], 29, 'male', 'slick', '踏出大步逼退防守後，能在最窄的邊線急停後仰。'],
          ['梅兒', '船舵', ['meteor_dunk', 'sky_alley_oop'], [82, 74, 89, 80, 82], 4, 'female', 'headband', '少見的快攻型中鋒，從自家籃下起跑也能趕上第一波進攻。'],
        ],
      },
      {
        id: 'anchors',
        name: '碼頭鐵錨組',
        enName: 'IRON ANCHORS',
        uniform: ['#1e3a8a', '#93c5fd', 'stripes'],
        subtitle: '🛡️ 三人封鎖陣 × 窒息抄截',
        styleNote: '全隊都是🛡️封鎖系專家！帶上🎯遠射系射手拉開距離就能輕鬆轟破！',
        aceQuote: '「下錨了！今天這半場誰都別想往前多跨一步！」',
        lineup: [
          ['巴瑞', '鎖鏈', ['rip_steal', 'perimeter_lock'], [85, 74, 72, 81, 88], 6, 'male', 'headband', '貼身如鎖鏈般甩不掉，專斷華麗運球手的球。'],
          ['費歐娜', '海堤', ['perimeter_lock', 'chasedown_block'], [84, 78, 80, 76, 90], 22, 'female', 'ponytail', '防線如港灣海堤般堅固，攻守轉換瞬間賞出釘板大帽。'],
          ['漢克', '鐵錨', ['rim_fortress', 'titan_board'], [72, 65, 86, 72, 91], 70, 'male', 'bald_shine', '站在油漆區就像百噸鐵錨，任何切入都會被硬生生擋下。'],
        ],
      },
      {
        id: 'sailors',
        name: '貨輪水手幫',
        enName: 'DECK CREW',
        uniform: ['#334155', '#fbbf24', 'flame'],
        subtitle: '🔥 暴力衝框 × 🛡️ 強硬護框',
        styleNote: '🔥暴扣與🛡️封鎖混合！善用⚡技巧與🎯遠射雙箭頭分頭剋制。',
        aceQuote: '「風浪越大，我們起跳扣籃越起勁！」',
        lineup: [
          ['盧卡', '甲板', ['euro_phantom', 'rip_steal'], [86, 79, 78, 84, 83], 10, 'male', 'spiky', '在搖晃的甲板上練成鐵打核心，切入平衡感無人能及。'],
          ['安雅', '海風', ['poster_slam', 'windmill_flight'], [86, 77, 90, 74, 82], 19, 'female', 'sleek_bob', '順著海風騰空滑翔，正面隔扣毫不留情。'],
          ['狄恩', '船鐘', ['chasedown_block', 'rim_fortress'], [74, 68, 88, 74, 89], 48, 'male', 'mohawk', '每送出一記火鍋就像敲響出港船鐘，氣勢震天。'],
        ],
      },
    ],
    harbor,
  ),
  chapter(
    '地下環線',
    '停駛的零號月台只在深夜開門。王牌選手已邁向三招特技，打贏末班列車才能通往世界賽！',
    {
      court: 'underground',
      courtName: '零號月台地下球場',
      weatherLabel: '🚇 深夜廢站・琥珀燈管',
    },
    [
      {
        id: 'echo',
        name: '回音隧道',
        enName: 'ECHO TUNNEL',
        uniform: ['#4338ca', '#bef264', 'trim'],
        subtitle: '🎯 全員遠射 × 空間拉爆',
        styleNote: '全員🎯遠射轟炸！多派🔥暴扣系戰將硬碾內線就能全面剋制他們！',
        aceQuote: '「聽到刷網的回音了嗎？下一顆也快到了。」',
        lineup: [
          ['艾茲拉', '延遲', ['nolook_dime', 'catch_splash'], [89, 86, 75, 93, 83], 16, 'male', 'dreads', '聽鞋底摩擦聲判斷切入方向，背對隊友照樣傳到胸口。'],
          ['艾拉', '回聲', ['stepback_three', 'logo_cannon', 'fadeaway_crown'], [87, 94, 79, 85, 83], 31, 'female', 'sleek_bob', '在空隧道練投長大，偏愛用超遠三分換來整排看台的回聲。'],
          ['吉歐', '聲納', ['catch_splash', 'logo_cannon'], [78, 89, 84, 84, 85], 46, 'male', 'mohawk', '投射型中鋒，拉到外線開砲是傳統中鋒最怕的噩夢。'],
        ],
      },
      {
        id: 'turnstile',
        name: '閘門守衛',
        enName: 'TURNSTILES',
        uniform: ['#be123c', '#ffd6de', 'stripes'],
        subtitle: '🛡️ 窒息封鎖 × 禁區雙帽',
        styleNote: '三名🛡️封鎖鐵桶！讓隊裡的🎯遠射系主力上場就能把他們全部點爆！',
        aceQuote: '「嗶！這張票不能過。」',
        lineup: [
          ['基托', '票卡', ['rip_steal', 'ankle_breaker'], [91, 82, 80, 86, 89], 3, 'male', 'headband', '擅長突襲持球手，奪球後用碎步在夾縫裡溜出快攻。'],
          ['蘇瑞', '柵欄', ['chasedown_block', 'perimeter_lock', 'rip_steal'], [86, 81, 86, 80, 94], 28, 'female', 'afro', '長臂側翼，習慣把人放過半步才從肩膀後方賞鍋。'],
          ['雨果', '閘門', ['rim_fortress', 'chasedown_block'], [77, 73, 89, 78, 95], 77, 'male', 'bald_shine', '曾經一掌把球扇回半場，站在禁區就會逼對手改變出手。'],
        ],
      },
      {
        id: 'switch',
        name: '道岔飛車',
        enName: 'SWITCHPOINT',
        uniform: ['#15766d', '#ecfccb', 'sash'],
        subtitle: '🔥 彈簧暴扣 × ⚡ 高吊切換',
        styleNote: '內外聯動的🔥暴扣軍團！用⚡技巧系戲耍兩名飛人，再鎖住控衛高吊！',
        aceQuote: '「軌道分岔，兩邊都通往你的籃框。」',
        lineup: [
          ['拉克', '扳道', ['sky_alley_oop', 'euro_phantom'], [87, 83, 78, 94, 84], 10, 'female', 'visor', '擅長把高吊球送過防守者頭頂，讓搭檔空中換手暴扣。'],
          ['奧提斯', '線圈', ['meteor_dunk', 'poster_slam', 'windmill_flight'], [88, 81, 95, 79, 85], 25, 'male', 'flame_crown', '板凳也坐不住的彈簧腿，一看到順下空檔就拔地而起。'],
          ['奈莉', '軌道', ['titan_board', 'poster_slam'], [81, 74, 91, 81, 91], 67, 'female', 'ponytail', '習慣扛著對手卡位，轉身只需一步就能補扣得分。'],
        ],
      },
      {
        id: 'subway',
        name: '霓虹地鐵客',
        enName: 'NIGHT METRO',
        uniform: ['#0369a1', '#facc15', 'sash'],
        subtitle: '⚡ 全員技巧流 × 幻影傳切',
        styleNote: '主打⚡技巧系連環變向與妙傳！多派🛡️封鎖系就能把他們徹底斷電！',
        aceQuote: '「錯過這班快線，下班車得等明天早上！」',
        lineup: [
          ['賽門', '換乘', ['ankle_breaker', 'nolook_dime'], [92, 83, 77, 91, 81], 7, 'male', 'slick', '在擁擠車廂練出的極限變向，節奏變換快如轉乘。'],
          ['貝拉', '快線', ['euro_phantom', 'ankle_breaker', 'sky_alley_oop'], [91, 84, 84, 88, 82], 14, 'female', 'ponytail', '高速切入雙重歐洲步，連追防高手都摸不到衣角。'],
          ['羅曼', '車廂', ['nolook_dime', 'titan_board'], [80, 76, 88, 90, 86], 54, 'male', 'afro', '站在弧頂策應的魔術中鋒，總能送出穿透整節車廂的妙傳。'],
        ],
      },
      {
        id: 'voltage',
        name: '高壓變電站',
        enName: 'HIGH VOLTAGE',
        uniform: ['#b91c1c', '#fde047', 'flame'],
        subtitle: '🎯 高壓遠射 × 🛡️ 鐵血封蓋',
        styleNote: '外線🎯遠射＋禁區🛡️封鎖，調動你手中的🔥暴扣與🎯遠射精準換位對打！',
        aceQuote: '「靠近三分線三步之內，一律高壓警告！」',
        lineup: [
          ['維克', '電弧', ['logo_cannon', 'rip_steal'], [88, 90, 76, 86, 86], 11, 'male', 'spiky', '投籃弧線像藍色電弧一樣精準，同時擁有一雙快手。'],
          ['泰拉', '高壓', ['fadeaway_crown', 'stepback_three', 'perimeter_lock'], [87, 92, 83, 82, 88], 21, 'female', 'twin_buns', '攻防一體的高壓女將，外線單打與鎖防樣樣致命。'],
          ['賽拉斯', '絕緣', ['rim_fortress', 'chasedown_block'], [78, 74, 90, 78, 93], 80, 'male', 'mohawk', '把所有突破電流直接接地的禁區絕緣體。'],
        ],
      },
    ],
    {
      id: 'midnight',
      name: '末班列車',
      enName: 'LAST TRAIN',
      uniform: ['#18181b', '#fbbf24', 'flame'],
      subtitle: '⚡ 連續變向 × 🎯 讀秒後仰 × 🛡️ 追魂大帽',
      styleNote: '地下環線霸主！三人皆具多招高階特技，賽前務必依 1/2/3 號位調整最佳互剋！',
      aceQuote: '「門要關了，這次換你來追我。」',
      lineup: [
        ['帕克斯', '衝刺', ['ankle_breaker', 'euro_phantom', 'nolook_dime'], [95, 88, 80, 91, 85], 1, 'male', 'spiky', '總在月台鐘聲響起時起跑，過人的第一步幾乎看不清。'],
        ['蕾伊', '午夜', ['fadeaway_crown', 'stepback_three', 'logo_cannon'], [92, 94, 89, 85, 87], 0, 'female', 'sleek_bob', '零號月台的守擂女王，永遠等追防者落地後才把球送出指尖。'],
        ['達克斯', '煞車', ['chasedown_block', 'rim_fortress', 'titan_board'], [82, 78, 92, 82, 95], 88, 'male', 'mohawk', '末班列車的最後一道煞車，最欣賞敢正面挑戰自己的扣將。'],
      ],
    },
  ),
  chapter(
    '世界之巔',
    '從鐵網旁一路跟來的球迷已坐滿巨蛋。五支世界級三特技豪門與衛冕皇朝在終點等你！',
    galaxy,
    [
      {
        id: 'polar',
        name: '極晝天弓',
        enName: 'POLAR ARC',
        uniform: ['#1e40af', '#bfdbfe', 'sash'],
        subtitle: '🎯 滿編遠射神隊 × 高位傳導',
        styleNote: '全員 3 招特技且主打🎯遠射！多排🔥暴扣系戰將正面衝破他們的防線！',
        aceQuote: '「我們北方的太陽不落下，手感也一樣。」',
        lineup: [
          ['艾琳', '光環', ['stepback_three', 'logo_cannon', 'catch_splash'], [92, 95, 78, 90, 83], 27, 'female', 'twin_buns', '從北方港灣打進世界賽，過半場就能隨時拔起冷箭。'],
          ['伊瓦爾', '烈陽', ['logo_cannon', 'fadeaway_crown', 'stepback_three'], [88, 97, 85, 84, 85], 36, 'male', 'slick', '倚著高大身材，在近乎垂直的起跳中投出招牌彩虹弧線。'],
          ['阿爾芭', '軌道', ['nolook_dime', 'catch_splash', 'rim_fortress'], [82, 86, 89, 94, 90], 14, 'female', 'headband', '站上高位就能串起全隊，還能隨時拉出外線補刀。'],
        ],
      },
      {
        id: 'summit',
        name: '雲頂滑翔隊',
        enName: 'SUMMIT GLIDERS',
        uniform: ['#9f1239', '#fdba74', 'flame'],
        subtitle: '🔥 滿編天空暴扣 × 高空空接',
        styleNote: '雙塔滿編🔥暴扣特技！帶上⚡技巧系核心把他們晃到失去重心！',
        aceQuote: '「我們習慣在雲上看風景，你要一起來嗎？」',
        lineup: [
          ['拉法', '氣流', ['sky_alley_oop', 'nolook_dime', 'euro_phantom'], [92, 87, 80, 97, 86], 22, 'male', 'visor', '在山城斜坡練成高拋手感，能讓搭檔從最舒服的高度俯衝。'],
          ['娜雅', '飛翼', ['meteor_dunk', 'windmill_flight', 'poster_slam'], [93, 85, 97, 83, 86], 51, 'female', 'dreads', '滑翔傘教練，習慣張臂滯空，最愛從底線反手炸框。'],
          ['托馬', '山脊', ['titan_board', 'poster_slam', 'meteor_dunk'], [82, 77, 94, 85, 94], 73, 'male', 'afro', '來自高原的籃板霸主，落地再起跳的速度無人能敵。'],
        ],
      },
      {
        id: 'quartz',
        name: '黑曜石防線',
        enName: 'OBSIDIAN',
        uniform: ['#312e81', '#e9d5ff', 'stripes'],
        subtitle: '🛡️ 滿編封鎖禁飛區 × 窒息反擊',
        styleNote: '世界最強🛡️封鎖系軍團！換上滿等🎯遠射系射手群遠程轟炸就對了！',
        aceQuote: '「下一次眨眼，球就換邊了。」',
        lineup: [
          ['澤夫', '燧石', ['rip_steal', 'perimeter_lock', 'ankle_breaker'], [95, 86, 83, 89, 93], 20, 'male', 'mohawk', '全場緊迫的發起人，搶到球就能低身變向穿過兩人之間。'],
          ['賽娜', '琉璃', ['perimeter_lock', 'chasedown_block', 'fadeaway_crown'], [91, 92, 88, 85, 93], 33, 'female', 'ponytail', '靠抄截後的急停後仰逆轉無數決賽，攻守轉換極度冷靜。'],
          ['凱爾', '黑曜', ['chasedown_block', 'rim_fortress', 'titan_board'], [83, 79, 94, 82, 98], 91, 'male', 'bald_shine', '從禁區另一端起跳仍能扇飛投籃，後衛最信賴的門神。'],
        ],
      },
      {
        id: 'aurora',
        name: '極光魔術團',
        enName: 'AURORA TRICKS',
        uniform: ['#0e7490', '#f0abfc', 'sash'],
        subtitle: '⚡ 滿編街球魔術 × 戲耍全場',
        styleNote: '滿編⚡技巧系超炫街球團！用🛡️封鎖系抄截與大帽教他們做人！',
        aceQuote: '「盯好球在哪裡——不，你剛才看錯隻手了！」',
        lineup: [
          ['費利克斯', '極光', ['ankle_breaker', 'nolook_dime', 'sky_alley_oop'], [96, 88, 82, 96, 84], 9, 'male', 'flame_crown', '過人動作如極光般炫目，晃倒對手還能頭也不回秒傳。'],
          ['卡蜜拉', '幻鏡', ['euro_phantom', 'ankle_breaker', 'fadeaway_crown'], [94, 91, 87, 90, 85], 17, 'female', 'sleek_bob', '左右手完全鏡像對稱的幻影歐洲步女王。'],
          ['盧西安', '星移', ['sky_alley_oop', 'nolook_dime', 'windmill_flight'], [86, 84, 93, 93, 88], 34, 'male', 'dreads', '既能傳空接也能自己飛扣的全能技巧長人。'],
        ],
      },
      {
        id: 'pantheon',
        name: '眾神殿堂',
        enName: 'PANTHEON',
        uniform: ['#854d0e', '#fef08a', 'flame'],
        subtitle: '全流派神級三巨頭 × 終極考驗',
        styleNote: '冠軍戰前最後一道神關！依 6 人陣容靈活調整先發與特技欄，搶下全面優勢！',
        aceQuote: '「想挑戰星光皇朝？先證明你能站上眾神殿堂！」',
        lineup: [
          ['赫爾墨斯', '疾翼', ['ankle_breaker', 'logo_cannon', 'rip_steal'], [97, 92, 85, 94, 89], 3, 'male', 'spiky', '腳底生風的傳奇神速控衛，攻防轉換瞬間到位。'],
          ['瓦爾基麗', '槍盾', ['poster_slam', 'perimeter_lock', 'fadeaway_crown'], [94, 93, 95, 88, 94], 12, 'female', 'ponytail', '進攻如長槍暴扣、防守如神盾鎖死的完美女戰神。'],
          ['阿特拉斯', '擎天', ['meteor_dunk', 'rim_fortress', 'titan_board'], [84, 82, 97, 86, 96], 98, 'male', 'mohawk', '雙臂撐起整片禁區天空的巨人中鋒。'],
        ],
      },
    ],
    galaxy,
  ),
];

export type EventEffect = 'rest' | 'train' | 'bond' | 'fans' | 'skill' | 'passive' | 'gear';
export interface EventCard {
  title: string;
  text: string;
  choices: { label: string; desc: string; effect: EventEffect }[];
}

export const EVENT_CARDS: EventCard[] = [
  {
    title: '球網破了個洞',
    text: '附近的小球員分不清空心球和麵包球，正拿著一袋鞋帶發愁。',
    choices: [
      { label: '留下來織網', desc: '陪孩子把鞋帶編成彩色球網，讓他們先試投。', effect: 'fans' },
      { label: '來場無網對抗', desc: '全隊輪流當裁判，練習從出手判斷落點。', effect: 'train' },
    ],
  },
  {
    title: '收攤前的宵夜',
    text: '夜市老闆端出一鍋熱湯，說球衣穿著就別客氣，還送上一盒珍藏球鞋！',
    choices: [
      { label: '圍桌開飯聊球', desc: '隊友互相吐槽場上糗事，默契在笑聲裡升溫。', effect: 'bond' },
      { label: '收下老闆戰利鞋盒', desc: '打開木盒竟是一雙全新品相的街球神裝！', effect: 'gear' },
    ],
  },
  {
    title: '球館還沒熄燈',
    text: '值班的大叔正在底角練球。他穿著拖鞋，卻連續投進好幾顆後撤步。',
    choices: [
      { label: '請他示範腳步', desc: '他在地上貼好膠帶，傳授壓箱底的特技心法。', effect: 'skill' },
      { label: '收隊早睡', desc: '大叔幫忙關燈，隊員在回程車上就睡著了。', effect: 'rest' },
    ],
  },
  {
    title: '雨棚下的邀請',
    text: '午後大雨把大家困在球場邊。隔壁隊丟來一顆球，想在雨棚下比運球。',
    choices: [
      { label: '接下對抗挑戰', desc: '棚下空間窄，在壓迫下激發出全新被動直覺！', effect: 'passive' },
      { label: '交換壓箱絕活', desc: '拿自家假動作換對手的專屬特技訣竅。', effect: 'skill' },
    ],
  },
  {
    title: '鞋店的空櫥窗',
    text: '新開的球鞋店想借球隊拍宣傳照。店長說拍完直接挑一雙裝備帶走！',
    choices: [
      { label: '讓街坊一起入鏡', desc: '把相片做成海報分給鄰居，全街區粉絲大增。', effect: 'fans' },
      { label: '挑一雙限量戰靴', desc: '球鞋店長豪氣贊助一件全隊任穿的實戰神裝。', effect: 'gear' },
    ],
  },
  {
    title: '迷路的接駁車',
    text: '司機開錯了交流道，窗外是一片安靜的海。距離下一戰還有充裕時間。',
    choices: [
      { label: '海邊吹風放空', desc: '脫下球鞋踩沙灘，讓海風吹散腿上的痠意。', effect: 'rest' },
      { label: '沙灘折返接力', desc: '找來漂流木當折返點，在沙地練出驚人爆發！', effect: 'train' },
    ],
  },
  {
    title: '褪色的特技筆記',
    text: '清理置物櫃時翻出一本舊街球筆記，上頭畫滿前輩的破招與合擊圖解。',
    choices: [
      { label: '雙人實戰演練', desc: '兩人照著筆記跑位拆招，雙人合體默契飆升！', effect: 'bond' },
      { label: '請前輩解題傳藝', desc: '前輩親自下場示範失傳絕技，領悟全新特技！', effect: 'skill' },
    ],
  },
  {
    title: '深夜球評來電',
    text: '電台臨時缺來賓。主持人壓低聲音問，你們能趕到錄音室嗎？',
    choices: [
      { label: '開放聽眾點名', desc: '讓聽眾打進來吹爆全隊，聲望瞬間暴衝！', effect: 'fans' },
      { label: '婉拒好好睡覺', desc: '把手機轉成靜音，今晚誰都別想吵醒全隊。', effect: 'rest' },
    ],
  },
  {
    title: '散場後的看台',
    text: '工作人員還在收折疊椅。看台頂端，幾名隊員悄悄重看剛才的比賽錄影。',
    choices: [
      { label: '一起檢討連線', desc: '每個人挑出最欣賞搭檔的那個回合，羈絆更深。', effect: 'bond' },
      { label: '分析對位悟出心法', desc: '反覆慢放防守站位，意外覺醒一項個人被動技！', effect: 'passive' },
    ],
  },
  {
    title: '街角錄影師',
    text: '背著攝影機的老熟人拍到漂亮的空中換手，問你打算怎麼用這段畫面。',
    choices: [
      { label: '逐格拆解動作', desc: '慢放起跳到收球的片段，現場領悟全新特技！', effect: 'skill' },
      { label: '剪成爆紅短片', desc: '保留場邊孩子歡呼的原音，讓全城看看這一球。', effect: 'fans' },
    ],
  },
  {
    title: '明早的空檔',
    text: '場地管理員傳來訊息，明早球館沒人預約，鑰匙就放在老地方。',
    choices: [
      { label: '加開魔鬼晨練', desc: '趁球場清靜，把個人體能與投籃經驗衝上高峰。', effect: 'train' },
      { label: '專心打磨本能', desc: '反覆演練關鍵球節奏，領悟一項強力被動技！', effect: 'passive' },
    ],
  },
  {
    title: '客房只剩大通鋪',
    text: '旅店老闆拿出厚厚的棉被。遠征至今，難得所有人都不用趕行程。',
    choices: [
      { label: '熄燈聊街頭糗事', desc: '隊長講起第一次把球投進自家籃框的往事，笑成一團。', effect: 'bond' },
      { label: '睡到自然醒', desc: '把隔天的鬧鐘全關掉，讓疲累的雙腿徹底恢復。', effect: 'rest' },
    ],
  },
  {
    title: '零號月台的塗鴉牆',
    text: '地下廢站牆上留著一塊空白水泥，街頭畫家遞來兩罐霓虹噴漆。',
    choices: [
      { label: '噴上全隊隊徽', desc: '過路的夜車乘客拍下牆面，全城社群一夜傳開。', effect: 'fans' },
      { label: '研究前人留招', desc: '角落畫滿失傳絕招分解圖，當場悟出新特技！', effect: 'skill' },
    ],
  },
  {
    title: '港口夜市的投籃機',
    text: '老闆掛出神裝大獎，說從沒人能在三分鐘內把計分板投到爆機！',
    choices: [
      { label: '派王牌清台贏裝備', desc: '清脆刷網聲引來整條街圍觀，免費抱走街球裝備！', effect: 'gear' },
      { label: '雙人接力刷高分', desc: '一人撿球一人快出手，雙人默契在倒數聲中飆升。', effect: 'bond' },
    ],
  },
  {
    title: '暴雨裡的地下車庫',
    text: '雷雨灌滿戶外鐵網球場，管理員偷偷拉開了地下停車場的鐵捲門。',
    choices: [
      { label: '回音牆練運球', desc: '低矮天花板逼出極限低重心，經驗大幅提升。', effect: 'train' },
      { label: '圍坐喝熱薑茶', desc: '聽著雨聲放鬆緊繃雙腿，把狀態留給下一場硬仗。', effect: 'rest' },
    ],
  },
  {
    title: '街球紀錄片劇組',
    text: '獨立導演想跟拍球隊一整個下午，問你們想拍個人特寫還是街頭公益賽。',
    choices: [
      { label: '拍絕招高速特寫', desc: '攝影機逼出極限起跳角度，意外領悟一招新特技！', effect: 'skill' },
      { label: '拍街頭慈善表演賽', desc: '拉小朋友上場互動，全城聲望瞬間暴漲！', effect: 'fans' },
    ],
  },
  {
    title: '老鞋匠的改裝攤',
    text: '老鞋匠在場邊擺滿碳板氣墊與霓虹護具，說只要幫忙實測就免費送！',
    choices: [
      { label: '收下訂製實戰裝備', desc: '老鞋匠親手替球員量腳打造一件強悍街球神裝！', effect: 'gear' },
      { label: '請教衝刺步法', desc: '老鞋匠一眼點出啟動破綻，全隊訓練效率大進。', effect: 'train' },
    ],
  },
  {
    title: '巨蛋外的熱身草坪',
    text: '賽後陽光正好，星光巨蛋外已有不少慕名而來的街球好手在場邊致意。',
    choices: [
      { label: '切磋交流悟心法', desc: '和高手交換實戰心得，激發全新個人被動技能！', effect: 'passive' },
      { label: '草地拉伸放鬆', desc: '閉上眼睛調整呼吸，把疲憊全留在球場外頭。', effect: 'rest' },
    ],
  },
  {
    title: '天台霓虹斷電夜',
    text: '屋頂球場突然大停電，只剩下遠處大樓的看板反光映在籃框上。',
    choices: [
      { label: '摸黑練空心手感', desc: '靠肌肉記憶聽刷網聲，直接覺醒強悍被動技能！', effect: 'passive' },
      { label: '圍圈點手電筒聊天', desc: '兩名主力聊起彼此最怕的對手，默契更上一層。', effect: 'bond' },
    ],
  },
  {
    title: '退休傳奇的秘密特訓',
    text: '一位戴著墨鏡的退休街球傳奇靠在鐵網外，主動遞上他的護腕與筆記。',
    choices: [
      { label: '繼承傳奇護具', desc: '這件身經百戰的裝備居然完美合身，屬性立刻大漲！', effect: 'gear' },
      { label: '拜師學壓箱絕招', desc: '半小時一對一指導，讓球員學會一招全新特技！', effect: 'skill' },
    ],
  },
  {
    title: '街頭 DJ 派對夜',
    text: '球場隔壁辦起免費街舞派對，DJ 認出你們的球衣，邀請全隊上台！',
    choices: [
      { label: '上台秀一段花式球', desc: '全場掌聲雷動，球隊名號立刻傳遍整個街區！', effect: 'fans' },
      { label: '跟著節拍做雙人步', desc: '兩名搭檔在重低音節奏裡練出不可思議的同步率！', effect: 'bond' },
    ],
  },
  {
    title: '清晨貨櫃碼頭慢跑',
    text: '海風微涼，晨霧還沒散開，整條碼頭步道完全沒有路人。',
    choices: [
      { label: '負重階梯衝刺', desc: '一口氣衝完三百階貨櫃梯，經驗與體格暴升！', effect: 'train' },
      { label: '吹海風慢走伸展', desc: '輕鬆散步舒緩乳酸堆積，疲勞一掃而空。', effect: 'rest' },
    ],
  },
  {
    title: '巷口冰果室的賭約',
    text: '冰果室老闆說只要誰能半場一投就進，全隊免費吃芒果冰外加神祕禮！',
    choices: [
      { label: '半場logo神砲一擊入魂', desc: '全店歡呼！老闆笑著搬出珍藏的球鞋裝備盒！', effect: 'gear' },
      { label: '大家一起吃冰慶功', desc: '冰涼退火，全隊身心徹底放鬆，疲勞大幅下降！', effect: 'rest' },
    ],
  },
  {
    title: '鐵網旁的雙打老搭檔',
    text: '兩位合作二十年的街頭老伯正在打 2v2，一舉一動宛如心電感應。',
    choices: [
      { label: '請教雙人合體訣竅', desc: '兩位球員瞬間抓到雙人技節拍，羈絆大幅成長！', effect: 'bond' },
      { label: '偷師老伯防守本能', desc: '看懂老伯預判傳球的小細節，覺醒全新被動技！', effect: 'passive' },
    ],
  },
  {
    title: '廢棄倉庫的彈簧地板',
    text: '朋友帶你們找到一間鋪著舊體操彈簧墊的秘密倉庫，起跳像飛起來一樣！',
    choices: [
      { label: '狂練滯空暴扣動作', desc: '抓到滯空最高點的手感，立刻領悟一招新特技！', effect: 'skill' },
      { label: '練空中平衡與落地', desc: '強化核心穩定度，個人實戰經驗暴漲！', effect: 'train' },
    ],
  },
  {
    title: '街頭潮牌快閃車',
    text: '街球潮牌卡車停在街角發放試用樣品，品牌主理人一眼相中你們！',
    choices: [
      { label: '簽下街頭形象代言', desc: '整條街掛起你們的海報，聲望立刻翻倍成長！', effect: 'fans' },
      { label: '試穿最新原型裝備', desc: '主理人把最頂級的測試裝備直接送給你們上場穿！', effect: 'gear' },
    ],
  },
  {
    title: '深夜拉麵攤的熱血對話',
    text: '拉麵老闆是超級籃球迷，一邊甩麵一邊問你們下一區打算怎麼打。',
    choices: [
      { label: '熱湯補滿元氣', desc: '大口吃麵喝湯，全隊疲勞大幅消退！', effect: 'rest' },
      { label: '兩人擊掌立誓奪冠', desc: '拉麵蒸氣裡約定一起打進巨蛋，搭檔羈絆飆升！', effect: 'bond' },
    ],
  },
  {
    title: '屋頂鴿群的干擾訓練',
    text: '一大群鴿子突然飛過球場上空，大家必須在漫天翅膀裡保持專注。',
    choices: [
      { label: '練就極限大心臟', desc: '在混亂視線中依然冷靜出手，覺醒強大被動技！', effect: 'passive' },
      { label: '挑戰快速出球傳導', desc: '瞬間找出縫隙把球塞進隊友懷裡，經驗大增！', effect: 'train' },
    ],
  },
  {
    title: '地下街機廳的舊主機',
    text: '巷尾電玩店裡居然擺著一台 1993 年的經典 NBA JAM 雙框機台！',
    choices: [
      { label: '雙人合作破關機台', desc: '投一枚代幣聯手轟破最高分，兩人默契直線上升！', effect: 'bond' },
      { label: '模仿遊戲裡的浮誇絕招', desc: '把街機裡的離譜招式搬進現實，領悟新特技！', effect: 'skill' },
    ],
  },
  {
    title: '球館管理員的失物招領',
    text: '管理員打開塵封十年的鐵櫃，裡面竟然躺著好幾件無人認領的傳奇裝備！',
    choices: [
      { label: '挑一件合身的舊神裝', desc: '擦去灰塵竟然閃閃發亮，裝備後戰力飆升！', effect: 'gear' },
      { label: '翻出前輩的體能秘笈', desc: '照著泛黃筆記調整呼吸法，領悟實用被動技！', effect: 'passive' },
    ],
  },
  {
    title: '街區小球迷的簽名會',
    text: '一群剛放學的國中生拿著籃球和奇異筆追上來，眼睛閃閃發亮。',
    choices: [
      { label: '全隊留下來簽名合照', desc: '消息瞬間洗版社群，街頭聲望大幅提升！', effect: 'fans' },
      { label: '現場開班教絕招', desc: '教學相長，自己示範時反而頓悟出更進階經驗！', effect: 'train' },
    ],
  },
  {
    title: '星空下的半場對決',
    text: '決戰前夕夜空無雲，兩名主力相約在無人的球場投到最後一球。',
    choices: [
      { label: '合練最後一擊雙人戰術', desc: '在星光下反覆磨合，雙人羈絆與默契達巔峰！', effect: 'bond' },
      { label: '靜坐冥想進入心流', desc: '放空思緒與籃框對話，覺醒全新個人被動技能！', effect: 'passive' },
    ],
  },
];

