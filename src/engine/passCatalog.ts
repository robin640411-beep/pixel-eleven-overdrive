export type PassReleaseStyle =
  | 'nolook_whip'
  | 'behind_back_snap'
  | 'elbow_ricochet'
  | 'aerial_360_dish'
  | 'heel_kick_flick'
  | 'head_bounce_flick';

export type PassFlightStyle =
  | 'bullet_laser'
  | 'floor_bounce_spin'
  | 'banana_curve'
  | 'backboard_bank_lob'
  | 'quantum_warp_dime';

export type PassTier = 'street' | 'pro' | 'insane' | 'mythic';

export interface PassMoveDef {
  id: number; // 1..20
  code: string; // #001..#020
  name: string;
  enName: string;
  tier: PassTier;
  releaseStyle: PassReleaseStyle;
  flightStyle: PassFlightStyle;
  releaseDuration: number; // 0.32..0.44s
  flightDuration: number; // 0.30..0.60s
  trailColor: string;
  accentColor: string;
}

export interface PassPasserPoseEval {
  z: number;
  bodyRotation: number;
  spinScaleX: number;
  facingFlip: boolean; // true for No-Look Whip!
  showElbowRing: boolean;
  showSpinVortex: boolean;
}

export interface PassFlightEval {
  x: number;
  y: number;
  z: number;
  ballScale: number;
  ballVisible: boolean;
  bouncePoint?: { x: number; y: number }; // emitted around floor bounce apex!
  entryPortal?: { x: number; y: number; z: number; alpha: number };
  exitPortal?: { x: number; y: number; z: number; alpha: number };
}

const RELEASE_STYLES: Array<{
  id: PassReleaseStyle;
  cn: string;
  en: string;
  dur: number;
  tierBase: number;
}> = [
  { id: 'nolook_whip', cn: '不看人鬼魅甩傳', en: 'NO-LOOK WHIP', dur: 0.34, tierBase: 0 },
  { id: 'behind_back_snap', cn: '背後盲傳魔術', en: 'BEHIND-BACK SNAP', dur: 0.36, tierBase: 1 },
  { id: 'elbow_ricochet', cn: '手肘反彈妙傳', en: 'ELBOW RICOCHET', dur: 0.38, tierBase: 2 },
  { id: 'aerial_360_dish', cn: '空中 360° 滯空分球', en: '360 AERIAL DISH', dur: 0.42, tierBase: 3 },
  { id: 'heel_kick_flick', cn: '腳跟神龍擺尾傳', en: 'HEEL FLICK', dur: 0.38, tierBase: 2 },
  { id: 'head_bounce_flick', cn: '頭頂神彈點傳', en: 'HEAD BOUNCE', dur: 0.36, tierBase: 2 },
];

const FLIGHT_STYLES: Array<{
  id: PassFlightStyle;
  cn: string;
  en: string;
  flightDur: number;
  trail: string;
  accent: string;
  tierBoost: number;
}> = [
  {
    id: 'bullet_laser',
    cn: '音速雷射直塞',
    en: 'BULLET LASER',
    flightDur: 0.3,
    trail: '#22d3ee',
    accent: '#ffffff',
    tierBoost: 0,
  },
  {
    id: 'floor_bounce_spin',
    cn: '穿針魔旋擊地',
    en: 'SPIN BOUNCE',
    flightDur: 0.46,
    trail: '#38bdf8',
    accent: '#bae6fd',
    tierBoost: 0,
  },
  {
    id: 'banana_curve',
    cn: '香蕉繞防魔弧',
    en: 'BANANA CURVE',
    flightDur: 0.54,
    trail: '#facc15',
    accent: '#fef08a',
    tierBoost: 1,
  },
  {
    id: 'backboard_bank_lob',
    cn: '流星高拋空接',
    en: 'METEOR SKY LOB',
    flightDur: 0.56,
    trail: '#f97316',
    accent: '#fde047',
    tierBoost: 2,
  },
  {
    id: 'quantum_warp_dime',
    cn: '量子蟲洞瞬移',
    en: 'QUANTUM WARP',
    flightDur: 0.48,
    trail: '#a855f7',
    accent: '#e879f9',
    tierBoost: 3,
  },
];

function build30Passes(): PassMoveDef[] {
  const list: PassMoveDef[] = [];
  let id = 1;

  for (const rel of RELEASE_STYLES) {
    for (const fl of FLIGHT_STYLES) {
      const score = rel.tierBase + fl.tierBoost;
      const tier: PassTier =
        score >= 5 ? 'mythic' : score >= 3 ? 'insane' : score >= 2 ? 'pro' : 'street';
      list.push({
        id,
        code: `#${String(id).padStart(3, '0')}`,
        name: `${rel.cn}・${fl.cn}`,
        enName: `${rel.en} ${fl.en}`,
        tier,
        releaseStyle: rel.id,
        flightStyle: fl.id,
        releaseDuration: rel.dur,
        flightDuration: fl.flightDur,
        trailColor: fl.trail,
        accentColor: fl.accent,
      });
      id++;
    }
  }

  return list;
}

export const PASS_CATALOG: PassMoveDef[] = build30Passes();

export function getPassById(id: number): PassMoveDef {
  return PASS_CATALOG[Math.max(0, Math.min(PASS_CATALOG.length - 1, id - 1))];
}

export function pickRandomPass(
  level: 'normal' | 'skill' | 'fire',
  isAlleyOop = false,
): PassMoveDef {
  let pool = PASS_CATALOG;
  if (isAlleyOop) {
    pool = PASS_CATALOG.filter(
      (m) =>
        m.flightStyle === 'backboard_bank_lob' ||
        m.flightStyle === 'quantum_warp_dime' ||
        m.flightStyle === 'banana_curve',
    );
  } else if (level === 'fire') {
    pool = PASS_CATALOG.filter((m) => m.tier === 'mythic' || m.tier === 'insane');
  } else if (level === 'skill') {
    pool = PASS_CATALOG.filter((m) => m.tier !== 'street');
  }
  return pool[Math.floor(Math.random() * pool.length)] ?? PASS_CATALOG[0];
}

const PASS_UNLOCK_KEY = 'street_hoops_3v3_unlocked_passes_v1';

export function loadUnlockedPassIds(): number[] {
  try {
    const raw = localStorage.getItem(PASS_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedPass(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedPassIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(PASS_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// 1. PASSER RELEASE POSE EVALUATOR (t in 0..1)
// ============================================================

export function evaluatePasserPose(
  move: PassMoveDef,
  tRaw: number,
  dir: 1 | -1,
): PassPasserPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  let z = 0;
  let bodyRotation = 0;
  let spinScaleX = 1;
  let facingFlip = false;
  let showElbowRing = false;
  let showSpinVortex = false;

  switch (move.releaseStyle) {
    case 'nolook_whip': {
      // Snaps head/body cleanly AWAY from pass direction while flicking wrist!
      facingFlip = t > 0.12 && t < 0.9;
      bodyRotation = -dir * Math.sin(t * Math.PI) * 0.24;
      z = Math.sin(t * Math.PI) * 14;
      break;
    }
    case 'behind_back_snap': {
      // Rapid 180° behind-the-back waist snap!
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      z = Math.sin(t * Math.PI) * 18;
      break;
    }
    case 'elbow_ricochet': {
      // Jason Williams iconic White Chocolate elbow bounce!
      z = Math.sin(t * Math.PI) * 28;
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.42;
      showElbowRing = t > 0.15 && t < 0.55;
      break;
    }
    case 'aerial_360_dish': {
      // Leaps high in mid-air and whips a full 360° tornado dish!
      z = Math.sin(t * Math.PI) * 52;
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      showSpinVortex = t > 0.15 && t < 0.85;
      break;
    }
    case 'heel_kick_flick': {
      // Scorpion back-heel kick launch — kicks foot skyward while leaning forward!
      z = Math.sin(t * Math.PI) * 32;
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.65;
      showElbowRing = t > 0.2 && t < 0.6;
      break;
    }
    case 'head_bounce_flick': {
      // Bounces the basketball straight off the top of the NBA Jam Big Head!
      z = Math.sin(t * Math.PI) * 44;
      bodyRotation = -dir * Math.sin(t * Math.PI) * 0.35;
      showSpinVortex = t > 0.2 && t < 0.7;
      break;
    }
  }

  return {
    z,
    bodyRotation,
    spinScaleX,
    facingFlip,
    showElbowRing,
    showSpinVortex,
  };
}

// ============================================================
// 2. REAL 3D PASS BALL-FLIGHT EVALUATOR (u in 0..1)
// ============================================================

export function evaluatePassFlight(
  move: PassMoveDef,
  uRaw: number,
  startX: number,
  startY: number,
  startZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
): PassFlightEval {
  const u = Math.max(0, Math.min(1, uRaw));
  const dx = targetX - startX;
  const dy = targetY - startY;
  const dist = Math.max(1, Math.hypot(dx, dy));
  // Perpendicular unit vector for sweeping lateral banana curve!
  const perpX = -dy / dist;
  const perpY = dx / dist;

  let x = startX + dx * u;
  let y = startY + dy * u;
  let z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * 22;
  let ballScale = 1;
  let ballVisible = true;
  let bouncePoint: { x: number; y: number } | undefined;
  let entryPortal: { x: number; y: number; z: number; alpha: number } | undefined;
  let exitPortal: { x: number; y: number; z: number; alpha: number } | undefined;

  switch (move.flightStyle) {
    case 'bullet_laser': {
      // Razor-flat blazing sonic bullet straight into target's chest!
      z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * 6;
      ballScale = 1.15;
      break;
    }
    case 'floor_bounce_spin': {
      // Dramatic V-shape bounce hitting the hardwood (z = 0) at u = 0.54 with spin kick!
      const bounceU = 0.54;
      if (u <= bounceU) {
        const k = u / bounceU;
        z = startZ * (1 - k * k);
      } else {
        const k = (u - bounceU) / (1 - bounceU);
        z = targetZ * Math.sin(k * Math.PI * 0.5);
      }
      // Slight lateral English curve after bouncing off floor!
      const postSpin = u > bounceU ? Math.sin(((u - bounceU) / (1 - bounceU)) * Math.PI) * 18 : 0;
      x += perpX * postSpin;
      y += perpY * postSpin;
      if (Math.abs(u - bounceU) < 0.08) {
        bouncePoint = { x: startX + dx * bounceU, y: startY + dy * bounceU };
      }
      break;
    }
    case 'banana_curve': {
      // Massive sweeping banana hook curving 62px around defenders!
      const bend = Math.sin(u * Math.PI) * 62;
      x += perpX * bend;
      y += perpY * bend;
      z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * 34;
      ballScale = 1 + Math.sin(u * Math.PI) * 0.22;
      break;
    }
    case 'backboard_bank_lob': {
      // Towering meteor sky-lob soaring high over everyone for an alley-oop or touch pass!
      z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * 112;
      ballScale = 1 + Math.sin(u * Math.PI) * 0.35;
      break;
    }
    case 'quantum_warp_dime': {
      // Ball rockets into a glowing purple portal at u=0.32, vanishes, exits right at receiver's hands!
      const pIn = {
        x: startX + dx * 0.24,
        y: startY + dy * 0.24,
        z: startZ + 12,
      };
      const pOut = {
        x: startX + dx * 0.76,
        y: startY + dy * 0.76,
        z: targetZ + 12,
      };

      const inAlpha = u < 0.55 ? Math.min(1, u * 5) * Math.min(1, (0.55 - u) * 5) : 0;
      const outAlpha = u > 0.42 ? Math.min(1, (u - 0.42) * 5) * Math.min(1, (1.06 - u) * 6) : 0;
      if (inAlpha > 0.04) entryPortal = { ...pIn, alpha: inAlpha };
      if (outAlpha > 0.04) exitPortal = { ...pOut, alpha: outAlpha };

      if (u < 0.34) {
        const k = u / 0.34;
        x = startX + (pIn.x - startX) * k;
        y = startY + (pIn.y - startY) * k;
        z = startZ + (pIn.z - startZ) * k;
        ballScale = 1 - k * 0.35;
      } else if (u < 0.64) {
        ballVisible = false;
        x = pOut.x;
        y = pOut.y;
        z = pOut.z;
      } else {
        const k = (u - 0.64) / 0.36;
        x = pOut.x + (targetX - pOut.x) * k;
        y = pOut.y + (targetY - pOut.y) * k;
        z = pOut.z + (targetZ - pOut.z) * k;
        ballScale = 0.7 + k * 0.4;
      }
      break;
    }
  }

  return {
    x,
    y,
    z,
    ballScale,
    ballVisible,
    bouncePoint,
    entryPortal,
    exitPortal,
  };
}
