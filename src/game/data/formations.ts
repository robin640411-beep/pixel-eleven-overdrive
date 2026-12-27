import type {
  Archetype,
  ChemistryLink,
  FormationDef,
  FormationId,
  PlayerData,
  SkillId,
  SkillMeta,
  TacticStyle,
} from '../types';

export const SKILL_META: Record<SkillId, SkillMeta> = {
  blaze_cannon: {
    id: 'blaze_cannon',
    name: '烈焰重砲',
    enName: 'BLAZE CANNON',
    color: '#ff4d2e',
    accent: '#ffd166',
    shortDesc: '燃燒直線超級重砲，震退門將並伴隨火焰尾跡',
    triggerHint: '禁區前沿起腳射門時發動',
  },
  crescent_curve: {
    id: 'crescent_curve',
    name: '圓月彎刀',
    enName: 'CRESCENT CURVE',
    color: '#fbbf24',
    accent: '#fef08a',
    shortDesc: '極致外旋香蕉弧線射門，劃出金色星光死角破網',
    triggerHint: '偏側翼或弧頂起腳時發動',
  },
  phantom_slip: {
    id: 'phantom_slip',
    name: '幽靈穿刺',
    enName: 'PHANTOM SLIP',
    color: '#22d3ee',
    accent: '#a5f3fc',
    shortDesc: '瞬間留下青色殘影暴衝突破，甩開貼身後衛創造單刀',
    triggerHint: '持球面對後衛或接直塞時發動',
  },
  laser_thread: {
    id: 'laser_thread',
    name: '魔術直塞',
    enName: 'LASER THREAD',
    color: '#a855f7',
    accent: '#e9d5ff',
    shortDesc: '草皮亮起導引光束，送出穿透整條防線的手術刀傳球',
    triggerHint: '中前場發現前插隊友時發動',
  },
  sky_thunder: {
    id: 'sky_thunder',
    name: '空霸落雷',
    enName: 'SKY THUNDER',
    color: '#38bdf8',
    accent: '#ffffff',
    shortDesc: '超高躍起雷霆頭槌／凌空抽射，落地引爆電弧衝擊波',
    triggerHint: '禁區內接高球傳中時發動',
  },
  iron_breaker: {
    id: 'iron_breaker',
    name: '鐵血飛鏟',
    enName: 'IRON BREAKER',
    color: '#f97316',
    accent: '#fed7aa',
    shortDesc: '超廣角飛身滑鏟斷球＋泥草四濺，立刻反擊啟動',
    triggerHint: '防守逼近持球對手時發動',
  },
  spider_reflex: {
    id: 'spider_reflex',
    name: '門線蜘蛛',
    enName: 'SPIDER REFLEX',
    color: '#10b981',
    accent: '#a7f3d0',
    shortDesc: '極限飛撲封殺死角重砲，觸發慢動作神撲特寫',
    triggerHint: '面對高威脅射門時發動',
  },
  impact_spark: {
    id: 'impact_spark',
    name: '超級替補',
    enName: 'IMPACT SPARK',
    color: '#facc15',
    accent: '#fef9c3',
    shortDesc: '替補登場燃起黃金電光 15 分鐘，全屬性爆發 +22%',
    triggerHint: '比賽中替補上場時自動覺醒',
  },
};

export const ARCHETYPE_LABEL: Record<Archetype, { name: string; color: string }> = {
  striker: { name: '烈焰射手', color: '#ff5a36' },
  playmaker: { name: '魔術核心', color: '#b366ff' },
  winger: { name: '邊路快馬', color: '#22d3ee' },
  aerial: { name: '高空霸主', color: '#38bdf8' },
  stopper: { name: '鐵血後衛', color: '#fb923c' },
  keeper: { name: '守護門神', color: '#34d399' },
};

export const TACTIC_META: Record<
  TacticStyle,
  {
    name: string;
    enName: string;
    hotkey: '1' | '2' | '3' | '4';
    color: string;
    desc: string;
    pressAggression: number;
    linePush: number;
    passTempo: number;
    staminaDrain: number;
    hypeGainMult: number;
  }
> = {
  tiki_taka: {
    name: '傳控滲透',
    enName: 'TIKI-TAKA',
    hotkey: '1',
    color: '#38bdf8',
    desc: '三角短傳密集走位，直塞穿透率提升',
    pressAggression: 0.95,
    linePush: 0.06,
    passTempo: 1.25,
    staminaDrain: 0.9,
    hypeGainMult: 1.05,
  },
  gegenpress: {
    name: '瘋狗逼搶',
    enName: 'GEGENPRESS',
    hotkey: '2',
    color: '#f97316',
    desc: '雙人高位夾擊奪球，氣勢條暴漲 +45%',
    pressAggression: 1.55,
    linePush: 0.14,
    passTempo: 1.05,
    staminaDrain: 1.45,
    hypeGainMult: 1.45,
  },
  counter: {
    name: '極速防反',
    enName: 'COUNTER',
    hotkey: '3',
    color: '#22c55e',
    desc: '深縮防線誘敵前壓，斷球瞬間高速長傳直奔單刀',
    pressAggression: 0.72,
    linePush: -0.11,
    passTempo: 0.95,
    staminaDrain: 0.85,
    hypeGainMult: 1.15,
  },
  all_out: {
    name: '全員壓上',
    enName: 'ALL-OUT',
    hotkey: '4',
    color: '#ef4444',
    desc: '全隊衝入禁區狂轟濫炸，射門慾望爆表但後場空虛',
    pressAggression: 1.35,
    linePush: 0.22,
    passTempo: 1.1,
    staminaDrain: 1.35,
    hypeGainMult: 1.35,
  },
};

export const FORMATIONS: Record<FormationId, FormationDef> = {
  '2-3-1': {
    id: '2-3-1',
    name: '2-3-1 黃金傳控陣',
    tagline: '攻守平衡，雙邊翼與前腰編織華麗三角網',
    slots: [
      { index: 0, role: 'GK', label: '門將', x: 0.07, y: 0.5 },
      { index: 1, role: 'DEF', label: '左後衛', x: 0.26, y: 0.3 },
      { index: 2, role: 'DEF', label: '右後衛', x: 0.26, y: 0.7 },
      { index: 3, role: 'MID', label: '左翼鋒', x: 0.52, y: 0.18 },
      { index: 4, role: 'MID', label: '前腰核心', x: 0.49, y: 0.5 },
      { index: 5, role: 'MID', label: '右翼鋒', x: 0.52, y: 0.82 },
      { index: 6, role: 'FWD', label: '王牌中鋒', x: 0.76, y: 0.5 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 4],
      [2, 5],
      [3, 4],
      [4, 5],
      [3, 6],
      [4, 6],
      [5, 6],
    ],
  },
  '3-1-2': {
    id: '3-1-2',
    name: '3-1-2 鐵壁反擊陣',
    tagline: '三後衛固若金湯，雙箭頭高速穿插反殺',
    slots: [
      { index: 0, role: 'GK', label: '門將', x: 0.07, y: 0.5 },
      { index: 1, role: 'DEF', label: '左鐵衛', x: 0.25, y: 0.22 },
      { index: 2, role: 'DEF', label: '中堅清道夫', x: 0.22, y: 0.5 },
      { index: 3, role: 'DEF', label: '右鐵衛', x: 0.25, y: 0.78 },
      { index: 4, role: 'MID', label: '組織核心', x: 0.48, y: 0.5 },
      { index: 5, role: 'FWD', label: '左箭頭', x: 0.74, y: 0.32 },
      { index: 6, role: 'FWD', label: '右箭頭', x: 0.74, y: 0.68 },
    ],
    links: [
      [0, 2],
      [1, 2],
      [2, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 5],
      [4, 6],
      [5, 6],
    ],
  },
  '2-2-2': {
    id: '2-2-2',
    name: '2-2-2 雙鬼拍門陣',
    tagline: '中前場雙核聯動，禁區雙重火力瘋狂轟門',
    slots: [
      { index: 0, role: 'GK', label: '門將', x: 0.07, y: 0.5 },
      { index: 1, role: 'DEF', label: '左後衛', x: 0.25, y: 0.3 },
      { index: 2, role: 'DEF', label: '右後衛', x: 0.25, y: 0.7 },
      { index: 3, role: 'MID', label: '左中場', x: 0.48, y: 0.28 },
      { index: 4, role: 'MID', label: '右中場', x: 0.48, y: 0.72 },
      { index: 5, role: 'FWD', label: '左前鋒', x: 0.75, y: 0.32 },
      { index: 6, role: 'FWD', label: '右前鋒', x: 0.75, y: 0.68 },
    ],
    links: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
      [3, 5],
      [4, 6],
      [3, 6],
      [4, 5],
      [5, 6],
    ],
  },
  '1-3-2': {
    id: '1-3-2',
    name: '1-3-2 狂潮總攻陣',
    tagline: '極致進攻狂潮，五人圍攻對手禁區的視覺盛宴',
    slots: [
      { index: 0, role: 'GK', label: '門將', x: 0.07, y: 0.5 },
      { index: 1, role: 'DEF', label: '拖後巨塔', x: 0.24, y: 0.5 },
      { index: 2, role: 'MID', label: '左突擊手', x: 0.52, y: 0.18 },
      { index: 3, role: 'MID', label: '影鋒核心', x: 0.54, y: 0.5 },
      { index: 4, role: 'MID', label: '右突擊手', x: 0.52, y: 0.82 },
      { index: 5, role: 'FWD', label: '左殺手', x: 0.77, y: 0.34 },
      { index: 6, role: 'FWD', label: '右殺手', x: 0.77, y: 0.66 },
    ],
    links: [
      [0, 1],
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [3, 5],
      [3, 6],
      [4, 6],
      [5, 6],
    ],
  },
};

const GOLDEN_PAIRS: Array<[Archetype, Archetype, string]> = [
  ['playmaker', 'striker', '手術刀直塞連線'],
  ['winger', 'aerial', '黃金高空轟炸'],
  ['winger', 'striker', '閃電邊中聯動'],
  ['playmaker', 'winger', '霓虹三角傳切'],
  ['stopper', 'keeper', '鋼鐵禁區防線'],
  ['stopper', 'playmaker', '後場精準發動'],
  ['striker', 'aerial', '雙塔終結組合'],
];

export function computeChemistryLinks(
  formationId: FormationId,
  starters: PlayerData[],
): ChemistryLink[] {
  const formation = FORMATIONS[formationId];
  const links: ChemistryLink[] = [];

  for (const [aIdx, bIdx] of formation.links) {
    const a = starters[aIdx];
    const b = starters[bIdx];
    if (!a || !b) continue;

    const golden = GOLDEN_PAIRS.find(
      ([x, y]) =>
        (a.archetype === x && b.archetype === y) ||
        (a.archetype === y && b.archetype === x),
    );

    if (golden) {
      links.push({
        fromIndex: aIdx,
        toIndex: bIdx,
        strength: 2,
        label: golden[2],
      });
    } else if (a.archetype === b.archetype && a.archetype !== 'keeper') {
      links.push({
        fromIndex: aIdx,
        toIndex: bIdx,
        strength: 1,
        label: '同流派共鳴',
      });
    }
  }

  return links;
}

export function getPlayerOverall(p: PlayerData): number {
  const { spd, sho, pas, def, sta } = p.stats;
  switch (p.role) {
    case 'GK':
      return Math.round(def * 0.52 + spd * 0.2 + pas * 0.14 + sta * 0.14);
    case 'DEF':
      return Math.round(def * 0.42 + spd * 0.22 + pas * 0.18 + sta * 0.14 + sho * 0.04);
    case 'MID':
      return Math.round(pas * 0.34 + spd * 0.22 + sho * 0.18 + def * 0.14 + sta * 0.12);
    case 'FWD':
      return Math.round(sho * 0.38 + spd * 0.3 + pas * 0.18 + sta * 0.1 + def * 0.04);
  }
}
