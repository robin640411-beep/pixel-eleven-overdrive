export type DuoComboCategory = 'duo_dunk' | 'duo_cross' | 'duo_three';

export interface DuoComboDef {
  id: number; // 1..8
  code: string; // #D01..#D08
  category: DuoComboCategory;
  name: string;
  enName: string;
  duration: number;
  trailColor: string;
  accentColor: string;
  desc: string;
}

export interface DuoFrameEval {
  leadX: number;
  leadY: number;
  leadZ: number;
  leadRot: number;
  leadSpinX: number;
  partnerX: number;
  partnerY: number;
  partnerZ: number;
  partnerRot: number;
  partnerSpinX: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  showBondBeam: boolean;
  showLaunchRing: boolean;
}

export const DUO_CATALOG: DuoComboDef[] = [
  {
    id: 1,
    code: '#D01',
    category: 'duo_dunk',
    name: '雙人疊羅漢火箭暴扣',
    enName: 'TWIN ROCKET LAUNCH SLAM',
    duration: 0.92,
    trailColor: '#ff4d2e',
    accentColor: '#facc15',
    desc: '搭檔蹲身發力把持球手高高拋上雲端，凌空隕石重扣炸框！',
  },
  {
    id: 2,
    code: '#D02',
    category: 'duo_dunk',
    name: '空中雙人二段接力扣',
    enName: 'DOUBLE SKY RELAY DUNK',
    duration: 0.96,
    trailColor: '#f59e0b',
    accentColor: '#fef08a',
    desc: '兩人同時騰空！搭檔在半空中把球擊傳給飛身衝框的隊友雙手灌入！',
  },
  {
    id: 3,
    code: '#D03',
    category: 'duo_dunk',
    name: '雷霆雙煞同步暴扣',
    enName: 'THUNDER TWINS SYNC SLAM',
    duration: 0.94,
    trailColor: '#ef4444',
    accentColor: '#22d3ee',
    desc: '左右雙翼同時起飛匯聚籃框，聯手引發雙倍烈焰震波砸框！',
  },
  {
    id: 4,
    code: '#D04',
    category: 'duo_cross',
    name: '雙人鏡像幻影過人',
    enName: 'MIRROR TWIN CROSSOVER',
    duration: 0.72,
    trailColor: '#22d3ee',
    accentColor: '#64efc4',
    desc: '兩人交錯奔馳化為同步殘影，讓防守者完全分不清誰持球而倒地！',
  },
  {
    id: 5,
    code: '#D05',
    category: 'duo_cross',
    name: '雙人撞牆二過一撕裂',
    enName: 'SONIC GIVE & GO BREAK',
    duration: 0.68,
    trailColor: '#38bdf8',
    accentColor: '#facc15',
    desc: '超高速秒傳撞牆再回彈給衝刺的搭檔，把全場防線瞬間切開！',
  },
  {
    id: 6,
    code: '#D06',
    category: 'duo_cross',
    name: '雙人旋風圍繞戲法',
    enName: 'CYCLONE ORBIT DECOY',
    duration: 0.74,
    trailColor: '#06b6d4',
    accentColor: '#f472b6',
    desc: '搭檔高速繞著防守者旋轉掩護，持球手閃電變向揚長而去！',
  },
  {
    id: 7,
    code: '#D07',
    category: 'duo_three',
    name: '雙人鋼鐵掩護霓虹砲',
    enName: 'FORTRESS SCREEN SPLASH',
    duration: 0.72,
    trailColor: '#a855f7',
    accentColor: '#f0abfc',
    desc: '搭檔瞬間設下電光重牆擋飛追防者，射手從容拔起彩虹三分空心！',
  },
  {
    id: 8,
    code: '#D08',
    category: 'duo_three',
    name: '雙人同步假投空心雨',
    enName: 'SYNC DECOY DOUBLE SPLASH',
    duration: 0.74,
    trailColor: '#d946ef',
    accentColor: '#fde047',
    desc: '兩人同時起跳假動作騙起所有防守者，轉瞬回傳轟出絕命三分雨！',
  },
];

export function getDuoById(id: number): DuoComboDef {
  return DUO_CATALOG[Math.max(0, Math.min(DUO_CATALOG.length - 1, id - 1))];
}

export function pickDuoByCategory(category: DuoComboCategory): DuoComboDef {
  const pool = DUO_CATALOG.filter((d) => d.category === category);
  return pool[Math.floor(Math.random() * pool.length)] ?? DUO_CATALOG[0];
}

// Bond-Scaled Trigger Probability! Higher bond level = MUCH more frequent Duo Combos!
export function getDuoTriggerChance(bondLevel: number, hasCatalyst: boolean): number {
  const base = bondLevel >= 3 ? 0.48 : bondLevel === 2 ? 0.3 : bondLevel === 1 ? 0.16 : 0.03;
  return Math.min(0.85, base * (hasCatalyst ? 1.45 : 1));
}

const DUO_UNLOCK_KEY = 'street_hoops_3v3_unlocked_duos_v1';

export function loadUnlockedDuoIds(): number[] {
  try {
    const raw = localStorage.getItem(DUO_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedDuo(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedDuoIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(DUO_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

export function evaluateDuoChoreography(
  move: DuoComboDef,
  tRaw: number,
  startX: number,
  startY: number,
  hoopX: number,
  hoopY: number,
  dir: 1 | -1,
): DuoFrameEval {
  const t = Math.max(0, Math.min(1, tRaw));
  const arc = Math.sin(t * Math.PI);
  const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

  if (move.category === 'duo_dunk') {
    if (move.id === 1) {
      // Twin Rocket Launch: partner crouches mid-way and boosts lead soaring 140px high!
      const boostX = lerp(startX, hoopX, 0.36);
      const boostY = lerp(startY, hoopY, 0.4);
      const leadX = lerp(startX, hoopX - dir * 10, t);
      const leadY = lerp(startY, hoopY, t);
      const leadZ = t < 0.3 ? (t / 0.3) * 35 : 35 + Math.sin(((t - 0.3) / 0.7) * Math.PI) * 115;
      const partnerZ = t > 0.25 && t < 0.65 ? Math.sin(((t - 0.25) / 0.4) * Math.PI) * 28 : 0;
      return {
        leadX, leadY, leadZ, leadRot: dir * Math.sin(t * Math.PI) * 0.45, leadSpinX: 1,
        partnerX: boostX, partnerY: boostY + 14, partnerZ, partnerRot: -dir * 0.2, partnerSpinX: 1,
        ballX: leadX + dir * 10, ballY: leadY, ballZ: leadZ + 28,
        showBondBeam: true, showLaunchRing: t > 0.25 && t < 0.5,
      };
    }
    if (move.id === 2) {
      // Double Sky Relay: partner jumps first & lobs mid-air to lead slamming at rim!
      const pStartX = startX + dir * 35;
      const partnerX = lerp(pStartX, hoopX - dir * 70, Math.min(1, t * 1.4));
      const partnerY = hoopY - 38;
      const partnerZ = Math.sin(Math.min(1, t * 1.35) * Math.PI) * 86;
      const leadX = lerp(startX, hoopX - dir * 10, t);
      const leadY = lerp(startY + 26, hoopY, t);
      const leadZ = t < 0.25 ? 0 : Math.sin(((t - 0.25) / 0.75) * Math.PI) * 112;
      const midBallU = t < 0.45 ? 0 : Math.min(1, (t - 0.45) / 0.18);
      const ballX = t < 0.45 ? partnerX + dir * 10 : lerp(partnerX, leadX + dir * 10, midBallU);
      const ballY = t < 0.45 ? partnerY : lerp(partnerY, leadY, midBallU);
      const ballZ = t < 0.45 ? partnerZ + 26 : lerp(partnerZ + 26, leadZ + 28, midBallU) + Math.sin(midBallU * Math.PI) * 26;
      return {
        leadX, leadY, leadZ, leadRot: dir * arc * 0.35, leadSpinX: 1,
        partnerX, partnerY, partnerZ, partnerRot: dir * 0.25, partnerSpinX: 1,
        ballX, ballY, ballZ,
        showBondBeam: true, showLaunchRing: t > 0.42 && t < 0.65,
      };
    }
    // #D03 Thunder Twins Sync Slam: both converge from top & bottom wings!
    const leadX = lerp(startX, hoopX - dir * 10, t);
    const leadY = lerp(hoopY - 52, hoopY - 6, t);
    const leadZ = arc * 108;
    const partnerX = lerp(startX - dir * 12, hoopX - dir * 24, t);
    const partnerY = lerp(hoopY + 52, hoopY + 12, t);
    const partnerZ = arc * 96;
    return {
      leadX, leadY, leadZ, leadRot: dir * arc * 0.4, leadSpinX: 1,
      partnerX, partnerY, partnerZ, partnerRot: dir * arc * 0.35, partnerSpinX: 1,
      ballX: leadX + dir * 10, ballY: leadY, ballZ: leadZ + 26,
      showBondBeam: true, showLaunchRing: t > 0.75,
    };
  }

  if (move.category === 'duo_cross') {
    const prog = t * 95 * dir;
    const wave = Math.sin(t * Math.PI * 2);
    const leadX = startX + prog;
    const leadY = startY + wave * 34;
    const partnerX = startX + prog * 0.92 + dir * 18;
    const partnerY = startY - wave * 34;
    const spin = move.id === 6 ? Math.cos(t * Math.PI * 4) : 1;
    const safeSpin = Math.abs(spin) < 0.22 ? (spin >= 0 ? 0.22 : -0.22) : spin;
    const ballToPartner = move.id === 5 && t > 0.28 && t < 0.68;
    return {
      leadX, leadY, leadZ: arc * 18, leadRot: dir * wave * 0.28, leadSpinX: 1,
      partnerX, partnerY, partnerZ: arc * 14, partnerRot: -dir * wave * 0.25, partnerSpinX: safeSpin,
      ballX: (ballToPartner ? partnerX : leadX) + dir * 14,
      ballY: (ballToPartner ? partnerY : leadY) + 4,
      ballZ: 14 + Math.abs(Math.sin(t * Math.PI * 4)) * 18,
      showBondBeam: true, showLaunchRing: t > 0.4 && t < 0.72,
    };
  }

  // duo_three
  const partnerX = startX + dir * 42;
  const partnerY = startY + (move.id === 7 ? 14 : -38);
  const leadX = startX - dir * Math.sin(t * Math.PI * 0.6) * 26;
  const leadY = startY;
  const leadZ = t > 0.35 ? Math.sin(((t - 0.35) / 0.65) * Math.PI) * 54 : 0;
  const partnerZ = move.id === 8 ? Math.sin(t * Math.PI) * 48 : 0;
  return {
    leadX, leadY, leadZ, leadRot: -dir * (t > 0.35 ? 0.25 : 0), leadSpinX: 1,
    partnerX, partnerY, partnerZ, partnerRot: 0, partnerSpinX: 1,
    ballX: leadX + dir * 12, ballY: leadY, ballZ: leadZ + 32,
    showBondBeam: true, showLaunchRing: t > 0.2 && t < 0.55,
  };
}
