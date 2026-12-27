import type {
  Archetype,
  ChemistryLink,
  PlayerData,
  PlayerRole,
  SkillId,
  SkillMeta,
  TacticStyle,
} from '../types';

export const SKILL_META: Record<SkillId, SkillMeta> = {
  ankle_breaker: {
    id: 'ankle_breaker',
    name: '腳踝終結者',
    enName: 'ANKLE BREAKER',
    color: '#22d3ee',
    accent: '#a5f3fc',
    shortDesc: '極速雙重變向交叉運球，把對位防守者直接晃倒在地！',
    triggerHint: '外圍一對一持球單打時發動',
  },
  meteor_dunk: {
    id: 'meteor_dunk',
    name: '流星戰斧暴扣',
    enName: 'METEOR TOMAHAWK',
    color: '#ff4d2e',
    accent: '#fde047',
    shortDesc: '罰球線內騰空飛扣炸框！籃框劇烈彎曲＋全場烈焰震屏',
    triggerHint: '切入禁區準備灌籃時發動',
  },
  sky_alley_oop: {
    id: 'sky_alley_oop',
    name: '天際空中接力',
    enName: 'SKY ALLEY-OOP',
    color: '#f59e0b',
    accent: '#fef08a',
    shortDesc: '高拋妙傳直掛籃框上空，飛人凌空接球雙手爆扣！',
    triggerHint: '隊友切向禁區時高拋發動',
  },
  stepback_three: {
    id: 'stepback_three',
    name: '後撤霓虹三分',
    enName: 'STEP-BACK SPLASH',
    color: '#a855f7',
    accent: '#f0abfc',
    shortDesc: '絲滑後撤步拉出超高彩虹弧線三分，空心刷網（+3分）！',
    triggerHint: '三分線外拉開空檔起跳投射時發動',
  },
  nolook_dime: {
    id: 'nolook_dime',
    name: '不看人魔術傳',
    enName: 'NO-LOOK DIME',
    color: '#38bdf8',
    accent: '#e0f2fe',
    shortDesc: '電光背後秒傳撕開防線，接球者下一次出手命中率暴漲',
    triggerHint: '組織進攻發現空檔隊友時發動',
  },
  chasedown_block: {
    id: 'chasedown_block',
    name: '釘板追魂火鍋',
    enName: 'CHASEDOWN REJECT',
    color: '#10b981',
    accent: '#a7f3d0',
    shortDesc: '騰空躍起半空扇飛對手投籃或灌籃，瞬間點燃全隊氣勢！',
    triggerHint: '對手在禁區或近距離出手時發動',
  },
  fadeaway_crown: {
    id: 'fadeaway_crown',
    name: '帝王後仰跳投',
    enName: 'CROWN FADEAWAY',
    color: '#facc15',
    accent: '#fef9c3',
    shortDesc: '無解高難度背轉身後仰跳投，極難封蓋的華麗美技',
    triggerHint: '中距離面對嚴防出手時發動',
  },
  titan_board: {
    id: 'titan_board',
    name: '霸王補扣籃板',
    enName: 'TITAN PUTBACK',
    color: '#f97316',
    accent: '#fed7aa',
    shortDesc: '制霸禁區抓下高空籃板，進攻板直接空中補扣炸框！',
    triggerHint: '球彈框而出爭搶籃板時發動',
  },
};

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
  boardX: number; // % for Locker Room half-court visual
  boardY: number;
}> = [
  { index: 0, role: 'PG', label: '1 號位・控球後衛', boardX: 50, boardY: 77 },
  { index: 1, role: 'WING', label: '2 號位・側翼鋒線', boardX: 20, boardY: 54 },
  { index: 2, role: 'BIG', label: '3 號位・禁區巨塔', boardX: 78, boardY: 44 },
];

export const TACTIC_META: Record<
  TacticStyle,
  {
    name: string;
    enName: string;
    hotkey: '1' | '2' | '3' | '4';
    color: string;
    desc: string;
    threeBias: number;
    dunkBias: number;
    isoBias: number;
    defAggression: number;
    hypeGainMult: number;
  }
> = {
  pick_roll: {
    name: '擋拆順下',
    enName: 'PICK & ROLL',
    hotkey: '1',
    color: '#f59e0b',
    desc: '內線上前設下實體掩護牆，隨後順下接空中接力炸框！',
    threeBias: 0.95,
    dunkBias: 1.4,
    isoBias: 0.9,
    defAggression: 1.0,
    hypeGainMult: 1.15,
  },
  iso_hero: {
    name: '拉開單打',
    enName: 'ISO HERO',
    hotkey: '2',
    color: '#22d3ee',
    desc: '隊友拉開清空禁區，王牌 1v1 瘋狂發動腳踝終結與後仰跳投！',
    threeBias: 1.0,
    dunkBias: 1.25,
    isoBias: 1.65,
    defAggression: 0.95,
    hypeGainMult: 1.25,
  },
  splash_three: {
    name: '三分雨狂潮',
    enName: 'SPLASH 3S',
    hotkey: '3',
    color: '#a855f7',
    desc: '全員外擴高速導球找三分空檔，每記遠射直衝 +3 分逆轉！',
    threeBias: 1.7,
    dunkBias: 0.72,
    isoBias: 0.85,
    defAggression: 0.92,
    hypeGainMult: 1.2,
  },
  lockdown_d: {
    name: '鐵血火鍋陣',
    enName: 'LOCKDOWN D',
    hotkey: '4',
    color: '#10b981',
    desc: '瘋狂貼身抄截＋內線協防賞火鍋，防守成功氣勢暴漲 +45%！',
    threeBias: 0.9,
    dunkBias: 1.1,
    isoBias: 0.95,
    defAggression: 1.55,
    hypeGainMult: 1.45,
  },
};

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
