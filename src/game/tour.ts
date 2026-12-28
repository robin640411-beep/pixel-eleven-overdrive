import { CUP_OPPONENTS } from './data/roster';
import type {
  Archetype, CourtTheme, FaceTrait, HairStyle, OpponentClub,
  PlayerData, PlayerRole, SkillId, TeamKit,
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
  name: string, nickname: string, skill: SkillId,
  stats: [spd: number, sht: number, dnk: number, pas: number, def: number],
  number: number, gender: 'male' | 'female', hair: HairStyle, bio: string,
];
type Squad = Pick<OpponentClub, 'name' | 'enName' | 'subtitle' | 'styleNote' | 'aceQuote' | 'tactic'> & {
  id: string;
  uniform: [primary: string, secondary: string, pattern: TeamKit['pattern']];
  lineup: [pg: Prospect, wing: Prospect, big: Prospect];
};

const ROLES: PlayerRole[] = ['PG', 'WING', 'BIG'];
const ARCHETYPES: Record<SkillId, Archetype> = {
  ankle_breaker: 'slasher', meteor_dunk: 'highflyer', sky_alley_oop: 'playmaker',
  stepback_three: 'sharpshooter', nolook_dime: 'playmaker', chasedown_block: 'rim_protector',
  fadeaway_crown: 'iso_king', titan_board: 'rim_protector',
};
const SKINS = ['#ffdbac', '#c68642', '#8d5524', '#f1c27d', '#b77950'];
const HAIR = ['#101828', '#ff7043', '#78350f', '#fef3c7', '#374151', '#cbd5e1', '#311548'];
const TRAITS: FaceTrait[] = ['goggles', 'cheek_stripe', 'earring', 'bandaid', 'scar', 'mouthguard'];

// 順序只決定場上位置。存檔以隊伍代號和位置識別球員，不隨抽籤或球衣號碼改變。
function makeStarters(squad: Squad): PlayerData[] {
  const [primary, secondary] = squad.uniform;
  return squad.lineup.map(([name, nickname, skill, stats, number, gender, hairStyle, bio], slot) => {
    const role = ROLES[slot];
    const [spd, sht, dnk, pas, def] = stats;
    const peak = Math.max(...stats);
    return {
      id: `tour_${squad.id}_${role.toLowerCase()}`,
      name, nickname, role, skill, bio, archetype: ARCHETYPES[skill],
      stats: { spd, sht, dnk, pas, def },
      rarity: peak >= 94 ? 'legend' : peak >= 82 ? 'star' : 'core',
      appearance: {
        number, gender, hairStyle,
        skin: SKINS[(number + slot) % SKINS.length],
        hair: slot === 1 ? secondary : HAIR[number % HAIR.length],
        faceTrait: TRAITS[(number + slot) % TRAITS.length],
        heightScale: [0.94, 1.01, 1.11][slot] + (number % 4) * 0.01,
        build: slot === 0 ? 'lean' : slot === 1 ? 'athletic' : 'tank',
        accent: secondary, shoes: slot === 0 ? primary : secondary,
      },
    };
  });
}

function chapter(
  name: string, description: string, venue: Venue,
  squads: [Squad, Squad, Squad], boss: Squad | OpponentClub,
): Chapter {
  const { court, courtName, weatherLabel } = venue;
  const makeClub = (squad: Squad | OpponentClub, round: number): OpponentClub => {
    const stageName = round === 4 ? `${name}・霸主戰` : name;
    if ('starters' in squad) {
      // 盃賽的霸主沿用原班人馬，但生涯招募與成長不可回寫盃賽名單。
      const starters = squad.starters.map(p => {
        const stats = { ...p.stats };
        // The world final follows four chapters of development, unlike the short cup.
        if (court === 'starlight_dome') {
          for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
            stats[key] = Math.min(99, stats[key] + 3);
          }
        }
        return { ...p, stats, appearance: { ...p.appearance } };
      });
      return { ...squad, round, stageName, kit: { ...squad.kit }, starters, bench: [] };
    }
    const [primary, secondary, pattern] = squad.uniform;
    return {
      round, stageName, court, courtName, weatherLabel,
      name: squad.name, enName: squad.enName, tactic: squad.tactic,
      subtitle: squad.subtitle, styleNote: squad.styleNote, aceQuote: squad.aceQuote,
      kit: { primary, secondary, pattern, shorts: '#101923', trim: secondary },
      starters: makeStarters(squad), bench: [],
    };
  };
  return {
    name, description, court,
    opponents: squads.map((squad, i) => makeClub(squad, i + 1)),
    boss: makeClub(boss, 4),
  };
}

const [concrete, cyber, harbor, galaxy] = CUP_OPPONENTS;

export const CHAPTERS: Chapter[] = [
  chapter('落日社區', '鐵網上掛著手寫的挑戰名單。贏過在地球隊，才有人肯把你的隊名寫上去。', concrete, [
    {
      id: 'couriers', name: '巷口快遞', enName: 'ALLEY EXPRESS', tactic: 'iso_hero',
      uniform: ['#168454', '#fef08a', 'sash'], subtitle: '變向切入 × 一路快攻',
      styleNote: '控衛起步快，中鋒回防慢。守住切入再打快攻，別等他落位。',
      aceQuote: '「跟得上嗎？我還得趕回去送晚餐。」',
      lineup: [
        ['MIO', 'ZIP', 'ankle_breaker', [83, 68, 60, 71, 65], 6, 'female', 'ponytail', '穿梭小巷送便當練出好腳步，急停後還能換手加速。'],
        ['FINN', 'DASH', 'fadeaway_crown', [77, 76, 72, 66, 64], 17, 'male', 'headband', '單車快遞員的招牌急煞，讓追防者總比他的後仰多跑兩步。'],
        ['BEX', 'CRATE', 'titan_board', [59, 58, 75, 65, 76], 32, 'female', 'afro', '搬貨工班的籃板手，球一碰框就卡好補扣的位置。'],
      ],
    },
    {
      id: 'chalk', name: '粉筆神射隊', enName: 'CHALK LINE', tactic: 'splash_three',
      uniform: ['#b45309', '#fffbeb', 'stripes'], subtitle: '底角冷箭 × 高位分球',
      styleNote: '側翼是唯一穩定的外線火力，貼緊她就能迫使其他人出手。',
      aceQuote: '「這條線是我畫的，從哪裡投我都記得。」',
      lineup: [
        ['OLLIE', 'SKETCH', 'nolook_dime', [74, 71, 60, 80, 68], 9, 'male', 'visor', '美術班控衛，喜歡在粉筆戰術圖上藏一條背後傳球路線。'],
        ['MINA', 'DOT', 'stepback_three', [72, 84, 60, 70, 68], 21, 'female', 'twin_buns', '把球場每個甜蜜點都標成白點，退回記號就能出手。'],
        ['GUS', 'DUSTER', 'chasedown_block', [65, 61, 74, 69, 78], 40, 'male', 'bald_shine', '總愛最後才離地，伸手就把上籃抹在籃板上。'],
      ],
    },
    {
      id: 'gate', name: '鐵捲門少年', enName: 'SHUTTERS', tactic: 'lockdown_d',
      uniform: ['#475569', '#a3e635', 'trim'], subtitle: '貼身抄截 × 籃下關門',
      styleNote: '防守強，投射弱。讓控衛把球分出去，用外線拉開比分。',
      aceQuote: '「店打烊了，禁區也該關門啦！」',
      lineup: [
        ['TEO', 'LATCH', 'ankle_breaker', [78, 66, 62, 72, 78], 2, 'male', 'spiky', '會盯著對手手腕找破綻，抄到球就用連續變向脫身。'],
        ['IVY', 'BOLT', 'chasedown_block', [76, 68, 72, 66, 81], 15, 'female', 'sleek_bob', '總在弱邊等著補防，最擅長把對手的快攻追成大帽。'],
        ['BO', 'SHUT', 'titan_board', [63, 54, 77, 64, 80], 44, 'male', 'mohawk', '五金行的小老闆，只要站上低位就能扛住衝撞收下籃板。'],
      ],
    },
  ], concrete),
  chapter('霓虹屋頂', '夜市收攤後，屋頂才剛開賽。滿街螢幕都在轉播今晚的遠投秀。', cyber, [
    {
      id: 'lantern', name: '燈籠飛人', enName: 'SKY LANTERNS', tactic: 'pick_roll',
      uniform: ['#be123c', '#fed7aa', 'flame'], subtitle: '高吊空接 × 底線偷跑',
      styleNote: '控衛常吊給兩名扣將，守住籃下就能放大他們的外線弱點。',
      aceQuote: '「瞧見最高那盞燈嗎？球拋到那裡，我來接！」',
      lineup: [
        ['NOA', 'WICK', 'sky_alley_oop', [82, 75, 66, 85, 72], 7, 'female', 'visor', '家裡賣燈籠的控衛，能把高吊球送到隊友伸手最舒服的高度。'],
        ['RUI', 'EMBER', 'meteor_dunk', [81, 69, 86, 68, 74], 26, 'male', 'flame_crown', '舞獅隊的前頭，鑼聲一響就從底線直衝籃框。'],
        ['PEI', 'LIFT', 'titan_board', [68, 65, 81, 71, 80], 52, 'female', 'headband', '用穩定的下盤替搭檔掩護，也擅長補進沒扣好的空接。'],
      ],
    },
    {
      id: 'jukebox', name: '午夜點唱機', enName: 'JUKEBOX', tactic: 'iso_hero',
      uniform: ['#7e22ce', '#fbcfe8', 'sash'], subtitle: '錯拍運球 × 後仰單打',
      styleNote: '兩名得分手偏愛單打，守住第一步，別輕易把防線收回禁區。',
      aceQuote: '「你在數拍子？我早就換歌了。」',
      lineup: [
        ['JUNO', 'SYNC', 'ankle_breaker', [87, 76, 67, 78, 75], 11, 'female', 'dreads', '練鼓時愛搶拍，換手時卻偏偏慢半拍，專騙重心。'],
        ['ELI', 'VINYL', 'fadeaway_crown', [80, 84, 76, 72, 72], 45, 'male', 'afro', '唱片行少東，背轉身流暢得像唱盤，後仰投得又高又柔。'],
        ['LUZ', 'BASS', 'chasedown_block', [71, 67, 79, 75, 83], 23, 'female', 'mohawk', '低音手聽得到背後的腳步聲，追身封蓋快又準。'],
      ],
    },
    {
      id: 'matrix', name: '招牌修理班', enName: 'SIGN CREW', tactic: 'lockdown_d',
      uniform: ['#00685e', '#67e8f9', 'stripes'], subtitle: '全場壓迫 × 雙翼補防',
      styleNote: '兩翼輪流跟防，持球太久容易被抄。擋拆後快速出球找空檔。',
      aceQuote: '「球場哪裡漏了人，我們就補到哪裡。」',
      lineup: [
        ['AHN', 'RELAY', 'nolook_dime', [81, 74, 69, 83, 81], 8, 'male', 'slick', '電路圖一看就懂，快攻分球也能提前讀出隊友的跑位。'],
        ['VERA', 'FUSE', 'chasedown_block', [83, 77, 78, 73, 86], 19, 'female', 'ponytail', '習慣高空作業，敢一路追到籃板上緣才出手封蓋。'],
        ['MAC', 'GRID', 'titan_board', [70, 62, 82, 72, 84], 55, 'male', 'headband', '一雙大手穩穩接住反彈球，轉身就能砸回籃框。'],
      ],
    },
  ], cyber),
  chapter('黑潮港口', '貨輪鳴笛，球場的探照燈跟著亮起。想搭上出港的船，得先穿過那道禁飛區。', harbor, [
    {
      id: 'beacon', name: '燈塔守夜人', enName: 'LIGHTHOUSE', tactic: 'splash_three',
      uniform: ['#f8fafc', '#f97316', 'sash'], subtitle: '雙槍遠投 × 長人策應',
      styleNote: '兩名射手跑到哪都能投。壓迫外線，反攻時直取速度較慢的中鋒。',
      aceQuote: '「看好那束光，下一球就從那裡進。」',
      lineup: [
        ['LIV', 'BEAM', 'stepback_three', [86, 88, 70, 82, 76], 5, 'female', 'sleek_bob', '夜班守塔人，眼睛適應了暗光，雨裡也能看清籃框後緣。'],
        ['ERIK', 'FLARE', 'stepback_three', [81, 91, 74, 79, 78], 12, 'male', 'spiky', '出手像信號彈一樣又高又快，習慣沿著底線繞出外線。'],
        ['UNA', 'COMPASS', 'nolook_dime', [71, 76, 80, 88, 83], 39, 'female', 'dreads', '領港員出身的中鋒，站上高位就能幫兩名射手找對方向。'],
      ],
    },
    {
      id: 'cranes', name: '龍門吊車隊', enName: 'GANTRY', tactic: 'pick_roll',
      uniform: ['#ca8a04', '#fef3c7', 'stripes'], subtitle: '高空接力 × 二次進攻',
      styleNote: '禁區有兩個接應點。帶上擅長封蓋和籃板的中鋒，先切斷空接。',
      aceQuote: '「別抬頭找球，來不及了！」',
      lineup: [
        ['NILS', 'HOOK', 'sky_alley_oop', [84, 79, 74, 91, 79], 18, 'male', 'visor', '吊車指揮員的手勢就是暗號，抬手瞬間球已經飛向籃框。'],
        ['TESS', 'SWING', 'meteor_dunk', [87, 79, 91, 72, 81], 24, 'female', 'ponytail', '空中轉身後才決定用哪隻手灌籃，專門挑戰補防的長人。'],
        ['ORIN', 'HAUL', 'titan_board', [73, 67, 89, 76, 88], 61, 'male', 'bald_shine', '碼頭老手，最愛在對手以為回合結束時把球按回框裡。'],
      ],
    },
    {
      id: 'reef', name: '逆流快艇', enName: 'RIPTIDE', tactic: 'iso_hero',
      uniform: ['#0d9488', '#ccfbf1', 'trim'], subtitle: '高速切入 × 急停跳投',
      styleNote: '後衛與側翼爆發力強，內線人手少。把球送進去，讓長人正面對決。',
      aceQuote: '「你猜我要往左？那就借過一下右邊。」',
      lineup: [
        ['SIA', 'WAKE', 'ankle_breaker', [92, 81, 77, 82, 79], 13, 'female', 'twin_buns', '快艇舵手，壓低身體連換兩個方向就能甩開緊盯的後衛。'],
        ['NICO', 'SURGE', 'fadeaway_crown', [88, 87, 85, 74, 80], 29, 'male', 'slick', '踏出大步逼退防守後，能在最窄的邊線急停後仰。'],
        ['MAE', 'RUDDER', 'meteor_dunk', [82, 74, 89, 80, 82], 4, 'female', 'headband', '少見的快攻型中鋒，從自家籃下起跑也能趕上第一波進攻。'],
      ],
    },
  ], harbor),
  chapter('地下環線', '停駛的零號月台只在深夜開門。打贏末班列車，才能拿到通往世界賽的車票。', {
    court: 'underground', courtName: '零號月台地下球場', weatherLabel: '🚇 深夜廢站・琥珀燈管',
  }, [
    {
      id: 'echo', name: '回音隧道', enName: 'ECHO TUNNEL', tactic: 'splash_three',
      uniform: ['#4338ca', '#bef264', 'trim'], subtitle: '全員外線 × 倒傳空檔',
      styleNote: '連中鋒都能投進三分，別縮在禁區。利用身材優勢搶二次進攻。',
      aceQuote: '「聽到刷網的回音了嗎？下一顆也快到了。」',
      lineup: [
        ['EZRA', 'DELAY', 'nolook_dime', [89, 86, 75, 93, 83], 16, 'male', 'dreads', '聽鞋底摩擦聲判斷切入方向，背對隊友照樣能傳到胸口。'],
        ['NEL', 'ECHO', 'stepback_three', [87, 95, 79, 85, 83], 31, 'female', 'sleek_bob', '在空隧道練投長大，偏愛用超遠三分換來整排看台的回聲。'],
        ['GIO', 'SONAR', 'stepback_three', [78, 89, 84, 84, 85], 46, 'male', 'mohawk', '投射型中鋒，掩護後突然撤到外線，是換防最難追的目標。'],
      ],
    },
    {
      id: 'turnstile', name: '閘門守衛', enName: 'TURNSTILES', tactic: 'lockdown_d',
      uniform: ['#be123c', '#ffd6de', 'stripes'], subtitle: '後場攔截 × 禁區雙塔',
      styleNote: '兩名封蓋好手鎮守籃下。把射手帶上場，別讓他們等到你起跳。',
      aceQuote: '「嗶！這張票不能過。」',
      lineup: [
        ['KITO', 'TICKET', 'ankle_breaker', [91, 82, 80, 86, 89], 3, 'male', 'headband', '擅長突襲持球手，奪球後用碎步在夾縫裡溜出快攻。'],
        ['ZURI', 'BARRIER', 'chasedown_block', [86, 81, 86, 80, 94], 28, 'female', 'afro', '長臂側翼，習慣把人放過半步才從肩膀後方賞鍋。'],
        ['HUGO', 'GATE', 'chasedown_block', [77, 73, 89, 78, 96], 77, 'male', 'bald_shine', '曾經一掌把球扇回半場，站在禁區就會逼對方改變出手。'],
      ],
    },
    {
      id: 'switch', name: '道岔飛車', enName: 'SWITCHPOINT', tactic: 'pick_roll',
      uniform: ['#15766d', '#ecfccb', 'sash'], subtitle: '掩護順下 × 空中換手',
      styleNote: '高吊速度快，雙翼能接能扣。靠貼身防守打斷傳球節奏，再伺機反擊。',
      aceQuote: '「軌道分岔，兩邊都通往你的籃框。」',
      lineup: [
        ['LARK', 'LEVER', 'sky_alley_oop', [87, 83, 78, 95, 84], 10, 'female', 'visor', '擅長把高吊球送過兩名防守者頭頂，讓切入的搭檔空中換手。'],
        ['OTIS', 'COIL', 'meteor_dunk', [88, 81, 95, 79, 85], 25, 'male', 'flame_crown', '替補席也坐不住的彈簧腿，一看到順下空檔就拔地而起。'],
        ['NELLIE', 'TRACK', 'titan_board', [81, 74, 91, 81, 92], 67, 'female', 'ponytail', '習慣扛著對手卡位，轉身只需一步就能搶到進攻籃板。'],
      ],
    },
  ], {
    id: 'midnight', name: '末班列車', enName: 'LAST TRAIN', tactic: 'iso_hero',
    uniform: ['#18181b', '#fbbf24', 'flame'], subtitle: '連續變向 × 讀秒後仰',
    styleNote: 'REI 單打能切能投，身後還有封蓋高手。派防守強的側翼先發，替補留給射手。',
    aceQuote: '「門要關了，這次換你來追我。」',
    lineup: [
      ['PAX', 'RUSH', 'ankle_breaker', [96, 88, 80, 91, 85], 1, 'male', 'spiky', '總在月台鐘聲響起時起跑，過人的第一步幾乎看不清。'],
      ['REI', 'MIDNIGHT', 'fadeaway_crown', [92, 94, 90, 85, 87], 0, 'female', 'sleek_bob', '零號月台的守擂者，永遠等追防者落地後才把球送出指尖。'],
      ['DAX', 'BRAKE', 'chasedown_block', [82, 78, 92, 82, 95], 88, 'male', 'mohawk', '末班列車的最後一道煞車，最欣賞敢正面挑戰自己的扣將。'],
    ],
  }),
  chapter('世界之巔', '從鐵網旁一路跟來的球迷已坐滿巨蛋。球員通道的盡頭，衛冕冠軍在等你。', galaxy, [
    {
      id: 'polar', name: '極晝天弓', enName: 'POLAR ARC', tactic: 'splash_three',
      uniform: ['#1e40af', '#bfdbfe', 'sash'], subtitle: '雙星遠射 × 高位傳導',
      styleNote: '兩名射手一有空間就拔起。盯緊外線，別讓他們連進後燒起來。',
      aceQuote: '「我們北方的太陽不落下，手感也一樣。」',
      lineup: [
        ['ELIN', 'HALO', 'stepback_three', [92, 95, 78, 90, 83], 27, 'female', 'twin_buns', '從北方港灣打進世界賽，過半場就能隨時拔起冷箭。'],
        ['IVAR', 'SOL', 'stepback_three', [88, 97, 85, 84, 85], 36, 'male', 'slick', '倚著高大身材，在近乎垂直的起跳中投出招牌彩虹弧線。'],
        ['ALBA', 'ORBIT', 'nolook_dime', [82, 84, 89, 94, 90], 14, 'female', 'headband', '站上高位就能串起全隊，給她一名會跑位的射手就夠了。'],
      ],
    },
    {
      id: 'summit', name: '雲頂滑翔隊', enName: 'SUMMIT GLIDERS', tactic: 'pick_roll',
      uniform: ['#9f1239', '#fdba74', 'flame'], subtitle: '高位擋拆 × 雙塔灌籃',
      styleNote: '鋒線常從兩側衝框。先堵住中路，再趁長人回防前快攻得分。',
      aceQuote: '「我們習慣在雲上看風景，你要一起來嗎？」',
      lineup: [
        ['RAFA', 'UPDRAFT', 'sky_alley_oop', [92, 87, 80, 97, 86], 22, 'male', 'visor', '在山城斜坡練成高拋手感，能讓搭檔從最舒服的高度俯衝。'],
        ['NAYA', 'WINGS', 'meteor_dunk', [93, 85, 97, 83, 86], 51, 'female', 'dreads', '滑翔傘教練，習慣張臂滯空，最愛從底線反手扣籃。'],
        ['TOMA', 'RIDGE', 'titan_board', [82, 77, 94, 85, 94], 73, 'male', 'afro', '來自高原的籃板好手，落地後再起跳的速度比別人快半拍。'],
      ],
    },
    {
      id: 'quartz', name: '黑曜石防線', enName: 'OBSIDIAN', tactic: 'lockdown_d',
      uniform: ['#312e81', '#e9d5ff', 'stripes'], subtitle: '強勢盯防 × 快攻反擊',
      styleNote: '外圍擅長搶球，禁區又有長人封蓋。靠擋拆找空檔，比硬切更有機會。',
      aceQuote: '「下一次眨眼，球就換邊了。」',
      lineup: [
        ['ZEV', 'FLINT', 'ankle_breaker', [95, 86, 83, 89, 93], 20, 'male', 'mohawk', '全場緊迫的發起人，搶到球就能低身變向穿過兩人之間。'],
        ['SENA', 'GLASS', 'fadeaway_crown', [91, 92, 88, 85, 93], 33, 'female', 'ponytail', '曾靠抄截後的急停後仰逆轉決賽，攻守轉換時尤其冷靜。'],
        ['KAEL', 'ONYX', 'chasedown_block', [83, 79, 94, 82, 98], 91, 'male', 'bald_shine', '從禁區另一端起跳仍能碰到球，後衛最信賴的防守搭檔。'],
      ],
    },
  ], galaxy),
];

export type EventEffect = 'rest' | 'train' | 'bond' | 'cash' | 'fans' | 'skill';
export interface EventCard {
  title: string;
  text: string;
  choices: { label: string; desc: string; effect: EventEffect }[];
}

export const EVENT_CARDS: EventCard[] = [
  {
    title: '球網破了個洞', text: '附近的小球員分不清空心球和麵包球，正拿著一袋鞋帶發愁。',
    choices: [
      { label: '留下來織網', desc: '陪孩子把鞋帶編成彩色球網，讓他們先試投。', effect: 'fans' },
      { label: '來場無網對抗', desc: '全隊輪流當裁判，練習從出手判斷落點。', effect: 'train' },
    ],
  },
  {
    title: '收攤前的宵夜', text: '夜市老闆端出一鍋熱湯，說球衣穿著就別客氣，後場也正好缺人手。',
    choices: [
      { label: '圍桌開飯', desc: '板凳球員搶到話筒，開始模仿教練的暫停手勢。', effect: 'bond' },
      { label: '換上圍裙', desc: '收完最後幾桌，老闆把工錢塞進球袋。', effect: 'cash' },
    ],
  },
  {
    title: '球館還沒熄燈', text: '值班的大叔正在底角練球。他穿著拖鞋，卻連續投進好幾顆後撤步。',
    choices: [
      { label: '請他示範腳步', desc: '他在地上貼好膠帶，指指你的軸心腳。', effect: 'skill' },
      { label: '收隊早睡', desc: '大叔幫忙關燈，隊員在回程車上就睡著了。', effect: 'rest' },
    ],
  },
  {
    title: '雨棚下的邀請', text: '午後大雨把大家困在球場邊。隔壁隊丟來一顆球，想在雨棚下比運球。',
    choices: [
      { label: '接下挑戰', desc: '棚下空間窄，換手時更得保護好球。', effect: 'train' },
      { label: '交換絕活', desc: '拿自家假動作換對手的背後變向訣竅。', effect: 'skill' },
    ],
  },
  {
    title: '鞋店的空櫥窗', text: '新開的球鞋店想借球隊拍宣傳照。攝影師在問，今天誰站中間？',
    choices: [
      { label: '讓街坊入鏡', desc: '把相片做成海報，分給常在場邊加油的鄰居。', effect: 'fans' },
      { label: '接球鞋型錄', desc: '老闆包下整個下午，連磨破的舊鞋都算道具費。', effect: 'cash' },
    ],
  },
  {
    title: '迷路的接駁車', text: '司機開錯了交流道，窗外是一片安靜的海。距離報到還有充裕時間。',
    choices: [
      { label: '海邊放空', desc: '脫下球鞋，讓海風慢慢吹散腿上的痠意。', effect: 'rest' },
      { label: '沙灘接力', desc: '找來漂流木當折返點，練練沙地起步。', effect: 'train' },
    ],
  },
  {
    title: '褪色的戰術板', text: '清理置物櫃時翻出一塊舊戰術板，上頭有前輩畫到一半的箭頭。',
    choices: [
      { label: '補完最後一傳', desc: '大家換位試跑，這才看懂隊友平常想接哪種球。', effect: 'bond' },
      { label: '找前輩解題', desc: '前輩擦掉整塊板，親自示範失傳的假傳腳步。', effect: 'skill' },
    ],
  },
  {
    title: '深夜球評來電', text: '電台臨時缺來賓。主持人壓低聲音問，你們能趕到錄音室嗎？',
    choices: [
      { label: '開放聽眾點名', desc: '讓聽眾打進來，替每位球員取個新綽號。', effect: 'fans' },
      { label: '改約白天', desc: '把手機轉成靜音，今晚誰都別想吵醒全隊。', effect: 'rest' },
    ],
  },
  {
    title: '散場後的看台', text: '工作人員還在收折疊椅。看台頂端，幾名隊員悄悄重看剛才的比賽。',
    choices: [
      { label: '一起翻看影片', desc: '讓每個人挑出最欣賞隊友的那個回合。', effect: 'bond' },
      { label: '接手撤場工作', desc: '把折疊椅搬上車，領走場館的臨時工資。', effect: 'cash' },
    ],
  },
  {
    title: '街角錄影師', text: '背著攝影機的老熟人拍到漂亮的空中換手，問你打算怎麼用這段畫面。',
    choices: [
      { label: '逐格拆招', desc: '慢放起跳到收球的片段，找出手腕換邊的時機。', effect: 'skill' },
      { label: '剪成街球短片', desc: '保留場邊孩子歡呼的原音，讓全城看看這一球。', effect: 'fans' },
    ],
  },
  {
    title: '明早的空檔', text: '場地管理員傳來訊息，明早球館沒人預約，鑰匙就放在老地方。',
    choices: [
      { label: '加開晨練', desc: '趁球場清靜，把最常失手的配合練到順。', effect: 'train' },
      { label: '承接企業包場', desc: '陪來打友誼賽的上班族暖身，收下教學費。', effect: 'cash' },
    ],
  },
  {
    title: '客房只剩大通鋪', text: '旅店老闆拿出厚厚的棉被。遠征至今，難得所有人都不用趕行程。',
    choices: [
      { label: '熄燈講糗事', desc: '隊長帶頭說起第一次把球投進自家籃框的往事。', effect: 'bond' },
      { label: '睡到自然醒', desc: '把隔天的鬧鐘都關掉，讓疲累的雙腿放假。', effect: 'rest' },
    ],
  },
  {
    title: '零號月台的塗鴉牆', text: '地下廢站牆上留著一塊空白水泥，街頭畫家遞來兩罐霓虹噴漆。',
    choices: [
      { label: '噴上全隊隊徽', desc: '過路的夜車乘客拍下牆面，全城社群一夜傳開。', effect: 'fans' },
      { label: '研究前人留招', desc: '角落畫滿了失傳的空中換手分解圖，大夥當場開練。', effect: 'skill' },
    ],
  },
  {
    title: '港口夜市的投籃機', text: '老闆掛出五百元懸賞，說從沒人能在三分鐘內把計分板投爆。',
    choices: [
      { label: '派王牌清台', desc: '清脆刷網聲引來整條街圍觀，獎金輕鬆落袋。', effect: 'cash' },
      { label: '雙人接力刷分', desc: '一人撿球一人快出手，默契在倒數聲中越打越順。', effect: 'bond' },
    ],
  },
  {
    title: '暴雨裡的地下車庫', text: '雷雨灌滿戶外鐵網球場，管理員偷偷拉開了地下停車場的鐵捲門。',
    choices: [
      { label: '回音牆練運球', desc: '低矮天花板逼得每個人把重心壓到極限，控球更穩。', effect: 'train' },
      { label: '圍坐喝熱薑茶', desc: '聽著雨聲放鬆緊繃的雙腿，把狀態留給下一場硬仗。', effect: 'rest' },
    ],
  },
  {
    title: '街球紀錄片劇組', text: '獨立導演想跟拍球隊一整個下午，問你們想拍熱血訓練還是日常互動。',
    choices: [
      { label: '拍絕招特寫', desc: '高速攝影機逼出最浮誇的起跳角度，意外悟出新絕招。', effect: 'skill' },
      { label: '拍街頭慈善賽', desc: '拉小朋友上場打表演賽，全城粉絲數瞬間暴漲。', effect: 'fans' },
    ],
  },
  {
    title: '球鞋達人的改裝攤', text: '老鞋匠在場邊擺滿氣墊和鞋帶，只要幫忙試跑實測就付測試費。',
    choices: [
      { label: '接下實測通告', desc: '跑完二十趟折返衝刺，順手把測試獎金收進球隊金庫。', effect: 'cash' },
      { label: '趁機練衝刺步', desc: '老鞋匠一眼點出啟動步伐的破綻，個人實力大進。', effect: 'train' },
    ],
  },
  {
    title: '巨蛋外的熱身草坪', text: '開賽前還有兩小時，星光巨蛋外已有不少遠道而來的老對手在場邊打招呼。',
    choices: [
      { label: '找老對手敘舊', desc: '大家互相打氣、複習一路走來的招牌戰術，士氣更凝聚。', effect: 'bond' },
      { label: '草地拉伸放鬆', desc: '閉上眼睛調整呼吸，把疲憊全留在更衣室外頭。', effect: 'rest' },
    ],
  },
];
