import type {
  Archetype,
  ChemistryLink,
  PlayerData,
  PlayerRole,
  SkillId,
  SkillMeta,
  SkillStyle,
} from '../types';

export interface StyleMeta {
  id: SkillStyle;
  name: string;
  short: string;
  icon: string;
  color: string;
  beats: SkillStyle;
  beatenBy: SkillStyle;
  rule: string;
}

// 4-Way Circular Skill Counter System:
// 🔥 暴扣 ➔ 🎯 遠射 ➔ 🛡️ 封鎖 ➔ ⚡ 技巧 ➔ 🔥 暴扣
export const STYLE_META: Record<SkillStyle, StyleMeta> = {
  dunk: {
    id: 'dunk',
    name: '暴扣系',
    short: '暴扣',
    icon: '🔥',
    color: '#ff5a36',
    beats: 'shoot',
    beatenBy: 'trick',
    rule: '強硬飛扣碾壓遠射系，但怕技巧系靈巧晃斷',
  },
  shoot: {
    id: 'shoot',
    name: '遠射系',
    short: '遠射',
    icon: '🎯',
    color: '#c084fc',
    beats: 'defense',
    beatenBy: 'dunk',
    rule: '外線冷箭拉爆封鎖系，但怕暴扣系硬衝內線',
  },
  defense: {
    id: 'defense',
    name: '封鎖系',
    short: '封鎖',
    icon: '🛡️',
    color: '#10b981',
    beats: 'trick',
    beatenBy: 'shoot',
    rule: '鐵血盯防識破技巧系，但怕遠射系超遠狙擊',
  },
  trick: {
    id: 'trick',
    name: '技巧系',
    short: '技巧',
    icon: '⚡',
    color: '#22d3ee',
    beats: 'dunk',
    beatenBy: 'defense',
    rule: '變向魔傳戲耍暴扣系，但怕封鎖系抄截大帽',
  },
};

export const SKILL_STYLES: SkillStyle[] = ['dunk', 'shoot', 'defense', 'trick'];

export function doesStyleBeat(attacker: SkillStyle, defender: SkillStyle): boolean {
  return STYLE_META[attacker].beats === defender;
}

export const SKILL_META: Record<SkillId, SkillMeta> = {
  // 🔥 暴扣系 (4)
  meteor_dunk: {
    id: 'meteor_dunk',
    style: 'dunk',
    name: '流星戰斧暴扣',
    enName: 'METEOR TOMAHAWK',
    color: '#ff4d2e',
    accent: '#fde047',
    shortDesc: '罰球線內騰空飛扣炸框！籃框劇烈彎曲＋全場烈焰震屏',
    triggerHint: '切入禁區準備灌籃時發動',
  },
  titan_board: {
    id: 'titan_board',
    style: 'dunk',
    name: '霸王補扣籃板',
    enName: 'TITAN PUTBACK',
    color: '#f97316',
    accent: '#fed7aa',
    shortDesc: '制霸禁區抓下高空籃板，進攻板直接空中補扣炸框！',
    triggerHint: '球彈框而出爭搶籃板時發動',
  },
  poster_slam: {
    id: 'poster_slam',
    style: 'dunk',
    name: '隔人毀滅騎扣',
    enName: 'POSTERIZER SLAM',
    color: '#ef4444',
    accent: '#fecaca',
    shortDesc: '正面撞開防守者強行隔扣，抗封蓋並震飛周遭對手！',
    triggerHint: '禁區遭遇貼身防守強起暴扣時發動',
  },
  windmill_flight: {
    id: 'windmill_flight',
    style: 'dunk',
    name: '大風車飛天扣',
    enName: 'SKY WINDMILL',
    color: '#fb923c',
    accent: '#fef08a',
    shortDesc: '遠距起跳滑翔大風車暴扣，扣進瞬間引爆大量全隊氣勢！',
    triggerHint: '快攻或中距離衝框起飛時發動',
  },

  // 🎯 遠射系 (4)
  stepback_three: {
    id: 'stepback_three',
    style: 'shoot',
    name: '後撤霓虹三分',
    enName: 'STEP-BACK SPLASH',
    color: '#a855f7',
    accent: '#f0abfc',
    shortDesc: '絲滑後撤步拉出超高彩虹弧線三分，空心刷網（+3 分）！',
    triggerHint: '三分線外拉開空檔起跳投射時發動',
  },
  fadeaway_crown: {
    id: 'fadeaway_crown',
    style: 'shoot',
    name: '帝王後仰跳投',
    enName: 'CROWN FADEAWAY',
    color: '#facc15',
    accent: '#fef9c3',
    shortDesc: '無解高難度背轉身後仰跳投，極難封蓋的華麗美技！',
    triggerHint: '中距離面對嚴防出手時發動',
  },
  logo_cannon: {
    id: 'logo_cannon',
    style: 'shoot',
    name: '超遠標誌神砲',
    enName: 'LOGO CANNON',
    color: '#d946ef',
    accent: '#f5d0fe',
    shortDesc: '過半場隨拔隨射的超遠神砲三分，專破縮禁區護框手！',
    triggerHint: '外線深遠距離接球或運球拔起時發動',
  },
  catch_splash: {
    id: 'catch_splash',
    style: 'shoot',
    name: '接球瞬射冷箭',
    enName: 'CATCH & SPLASH',
    color: '#c084fc',
    accent: '#e9d5ff',
    shortDesc: '接到隊友傳球零秒起跳三分，搭配搭檔助攻命中率暴漲！',
    triggerHint: '外線接獲隊友妙傳時立即出手發動',
  },

  // 🛡️ 封鎖系 (4)
  chasedown_block: {
    id: 'chasedown_block',
    style: 'defense',
    name: '釘板追魂火鍋',
    enName: 'CHASEDOWN REJECT',
    color: '#10b981',
    accent: '#a7f3d0',
    shortDesc: '騰空躍起半空扇飛對手投籃或灌籃，瞬間點燃全隊氣勢！',
    triggerHint: '對手切入禁區或出手時追防封蓋',
  },
  rip_steal: {
    id: 'rip_steal',
    style: 'defense',
    name: '死亡纏繞抄截',
    enName: 'VIPER RIP STEAL',
    color: '#14b8a6',
    accent: '#99f6e4',
    shortDesc: '鬼魅快手識破運球直接斷球快攻，專剋技巧系持球手！',
    triggerHint: '貼防外圍運球與變向過人時發動',
  },
  rim_fortress: {
    id: 'rim_fortress',
    style: 'defense',
    name: '禁飛區鐵壁',
    enName: 'RIM FORTRESS',
    color: '#059669',
    accent: '#6ee7b7',
    shortDesc: '坐鎮籃下張開威懾結界，大幅壓低對手近框命中並賞大帽！',
    triggerHint: '鎮守油漆區干擾對手衝框時發動',
  },
  perimeter_lock: {
    id: 'perimeter_lock',
    style: 'defense',
    name: '外線鎖喉盯防',
    enName: 'PERIMETER CLAMP',
    color: '#34d399',
    accent: '#d1fae5',
    shortDesc: '緊貼持球手切斷傳球與突破線路，逼迫對手打鐵或失誤！',
    triggerHint: '一對一外圍封鎖持球手時發動',
  },

  // ⚡ 技巧系 (4)
  ankle_breaker: {
    id: 'ankle_breaker',
    style: 'trick',
    name: '腳踝終結者',
    enName: 'ANKLE BREAKER',
    color: '#22d3ee',
    accent: '#a5f3fc',
    shortDesc: '極速雙重變向交叉運球，把對位防守者直接晃倒在地！',
    triggerHint: '外圍一對一持球單打時發動',
  },
  nolook_dime: {
    id: 'nolook_dime',
    style: 'trick',
    name: '不看人魔術傳',
    enName: 'NO-LOOK DIME',
    color: '#38bdf8',
    accent: '#e0f2fe',
    shortDesc: '電光背後秒傳撕開防線，接球者下一次出手命中率暴漲！',
    triggerHint: '組織進攻發現空檔隊友時發動',
  },
  sky_alley_oop: {
    id: 'sky_alley_oop',
    style: 'trick',
    name: '天際空中接力',
    enName: 'SKY ALLEY-OOP',
    color: '#f59e0b',
    accent: '#fef08a',
    shortDesc: '高拋妙傳直掛籃框上空，隊友凌空接球雙手爆扣！',
    triggerHint: '隊友切向禁區時高拋發動',
  },
  euro_phantom: {
    id: 'euro_phantom',
    style: 'trick',
    name: '幽靈歐洲步',
    enName: 'PHANTOM EUROSTEP',
    color: '#06b6d4',
    accent: '#cffafe',
    shortDesc: '蛇行錯拍步伐戲耍高大扣將，絲滑晃開禁區輕鬆取分！',
    triggerHint: '持球高速切入遭遇協防時發動',
  },
};

export const ALL_SKILL_IDS = Object.keys(SKILL_META) as SkillId[];

export function getEquippedSkills(p: Pick<PlayerData, 'skill' | 'skills'>): SkillId[] {
  if (p.skills && p.skills.length > 0) return p.skills.slice(0, 3);
  return [p.skill];
}

// Each player has a distinct learnable skill pool tailored to their archetype, role, and personal talent!
const ARCHETYPE_POOLS: Record<Archetype, SkillId[]> = {
  slasher: ['ankle_breaker', 'euro_phantom', 'windmill_flight', 'rip_steal', 'stepback_three', 'nolook_dime'],
  sharpshooter: ['stepback_three', 'logo_cannon', 'catch_splash', 'fadeaway_crown', 'perimeter_lock', 'nolook_dime'],
  playmaker: ['nolook_dime', 'sky_alley_oop', 'ankle_breaker', 'catch_splash', 'rip_steal', 'euro_phantom'],
  highflyer: ['meteor_dunk', 'windmill_flight', 'poster_slam', 'sky_alley_oop', 'chasedown_block', 'euro_phantom'],
  rim_protector: ['chasedown_block', 'rim_fortress', 'titan_board', 'poster_slam', 'perimeter_lock', 'nolook_dime'],
  iso_king: ['fadeaway_crown', 'ankle_breaker', 'poster_slam', 'stepback_three', 'euro_phantom', 'rip_steal'],
};

const ROLE_BONUS_SKILL: Record<PlayerRole, SkillId> = {
  PG: 'rip_steal',
  WING: 'catch_splash',
  BIG: 'titan_board',
};

export function getPlayerSkillPool(p: PlayerData): SkillId[] {
  const raw = p.learnableSkills?.length
    ? p.learnableSkills
    : [p.skill, ...ARCHETYPE_POOLS[p.archetype], ROLE_BONUS_SKILL[p.role]];
  return [...new Set(raw)];
}

export interface MatchupAdvantage {
  score: number; // positive = my player counters opponent, negative = opponent counters me
  myBeats: SkillStyle[];
  oppBeats: SkillStyle[];
}

export function evaluateMatchupAdvantage(
  myPlayer: Pick<PlayerData, 'skill' | 'skills'>,
  oppPlayer: Pick<PlayerData, 'skill' | 'skills'>,
): MatchupAdvantage {
  const myStyles = [...new Set(getEquippedSkills(myPlayer).map((id) => SKILL_META[id].style))];
  const oppStyles = [...new Set(getEquippedSkills(oppPlayer).map((id) => SKILL_META[id].style))];
  const myBeats: SkillStyle[] = [];
  const oppBeats: SkillStyle[] = [];

  for (const ms of myStyles) {
    if (oppStyles.some((os) => doesStyleBeat(ms, os))) myBeats.push(ms);
  }
  for (const os of oppStyles) {
    if (myStyles.some((ms) => doesStyleBeat(os, ms))) oppBeats.push(os);
  }

  return {
    score: myBeats.length - oppBeats.length,
    myBeats,
    oppBeats,
  };
}

export function checkStyleAgainstDefender(
  attackStyle: SkillStyle,
  defenderSkills: SkillId[],
): 'counter' | 'countered' | 'neutral' {
  const defStyles = defenderSkills.map((id) => SKILL_META[id].style);
  const beats = defStyles.some((ds) => doesStyleBeat(attackStyle, ds));
  const beaten = defStyles.some((ds) => doesStyleBeat(ds, attackStyle));
  if (beats && !beaten) return 'counter';
  if (beaten && !beats) return 'countered';
  return 'neutral';
}

export const ARCHETYPE_LABEL: Record<Archetype, { name: string; color: string }> = {
  slasher: { name: '突破撕裂者', color: '#22d3ee' },
  sharpshooter: { name: '三分冷箭手', color: '#a855f7' },
  playmaker: { name: '街球魔術師', color: '#38bdf8' },
  highflyer: { name: '天空炸框手', color: '#ff5a36' },
  rim_protector: { name: '禁區火鍋神', color: '#10b981' },
  iso_king: { name: '單打美技王', color: '#facc15' },
};

export const ROLE_SLOTS: Array<{
  index: number;
  role: PlayerRole;
  label: string;
  boardX: number;
  boardY: number;
}> = [
  { index: 0, role: 'PG', label: '1 號位・控衛對位', boardX: 50, boardY: 77 },
  { index: 1, role: 'WING', label: '2 號位・側翼對位', boardX: 20, boardY: 54 },
  { index: 2, role: 'BIG', label: '3 號位・禁區對位', boardX: 78, boardY: 44 },
];

const GOLDEN_PAIRS: Array<[Archetype, Archetype, string]> = [
  ['playmaker', 'highflyer', '空接炸框連線'],
  ['playmaker', 'sharpshooter', '三分雨導彈連線'],
  ['playmaker', 'rim_protector', '擋拆順下黃金線'],
  ['slasher', 'sharpshooter', '突分外線殺機'],
  ['slasher', 'iso_king', '街球單打雙星'],
  ['iso_king', 'highflyer', '空中美技連線'],
  ['iso_king', 'rim_protector', '攻守雙核鐵三角'],
  ['highflyer', 'rim_protector', '雙飛人禁區空霸'],
  ['playmaker', 'iso_king', '街球美技雙星'],
  ['slasher', 'highflyer', '快攻雙箭頭'],
];

export function computeChemistryLinks(starters: PlayerData[]): ChemistryLink[] {
  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  const links: ChemistryLink[] = [];
  for (const [aIdx, bIdx] of edges) {
    const a = starters[aIdx];
    const b = starters[bIdx];
    if (!a || !b) continue;
    const golden = GOLDEN_PAIRS.find(
      ([x, y]) =>
        (a.archetype === x && b.archetype === y) ||
        (a.archetype === y && b.archetype === x),
    );
    if (golden) {
      links.push({ fromIndex: aIdx, toIndex: bIdx, strength: 2, label: golden[2] });
    } else if (a.archetype === b.archetype) {
      links.push({ fromIndex: aIdx, toIndex: bIdx, strength: 1, label: '流派共鳴' });
    }
  }
  return links;
}

export function getPlayerOverall(p: PlayerData): number {
  const { spd, sht, dnk, pas, def } = p.stats;
  switch (p.role) {
    case 'PG':
      return Math.round(spd * 0.28 + pas * 0.28 + sht * 0.24 + def * 0.12 + dnk * 0.08);
    case 'WING':
      return Math.round(sht * 0.28 + dnk * 0.24 + spd * 0.22 + def * 0.16 + pas * 0.1);
    case 'BIG':
      return Math.round(dnk * 0.34 + def * 0.34 + spd * 0.12 + sht * 0.1 + pas * 0.1);
  }
}
