export type ThreeReleaseStyle =
  | 'stepback_snatch'
  | 'one_leg_fade'
  | 'spin_360_blind'
  | 'nolook_turn'
  | 'logo_cannon'
  | 'backflip_heave';

export type ThreeFlightStyle =
  | 'rainbow_moon'
  | 'laser_railgun'
  | 'boomerang_snake'
  | 'meteor_comet'
  | 'wormhole_portal';

export type ThreeSwishFinish =
  | 'starburst_gold'
  | 'sonic_shatter'
  | 'vortex_cyclone'
  | 'inferno_swish'
  | 'portal_confetti';

export type ThreeTier = 'street' | 'pro' | 'insane' | 'mythic';

export interface ThreeMoveDef {
  id: number; // 1..30
  code: string; // #001..#030
  name: string;
  enName: string;
  tier: ThreeTier;
  releaseStyle: ThreeReleaseStyle;
  flightStyle: ThreeFlightStyle;
  swishFinish: ThreeSwishFinish;
  releaseDuration: number; // 0.34..0.48s shooter pose duration
  flightDuration: number; // 0.52..1.18s ball flight time
  peakArcBonus: number;
  trailColor: string;
  accentColor: string;
}

export interface ThreeShooterPoseEval {
  offsetX: number;
  offsetY: number;
  z: number;
  bodyRotation: number;
  spinScaleX: number;
  facingFlip: boolean; // true for No-Look Turn away celebration!
  showChargeAura: boolean;
  showStepbackDust: boolean;
}

export interface ThreeFlightEval {
  x: number;
  y: number;
  z: number;
  ballScale: number;
  ballVisible: boolean;
  entryPortal?: { x: number; y: number; z: number; alpha: number };
  exitPortal?: { x: number; y: number; z: number; alpha: number };
}

const RELEASE_STYLES: Array<{
  id: ThreeReleaseStyle;
  cn: string;
  en: string;
  dur: number;
  tierBase: number;
}> = [
  { id: 'stepback_snatch', cn: '極限後撤步', en: 'STEPBACK', dur: 0.36, tierBase: 0 },
  { id: 'one_leg_fade', cn: '金雞獨立後仰', en: 'ONE-LEG FADE', dur: 0.4, tierBase: 0 },
  { id: 'spin_360_blind', cn: '空中 360° 盲投', en: '360 TURNAROUND', dur: 0.44, tierBase: 1 },
  { id: 'nolook_turn', cn: '不看框秒轉身', en: 'NO-LOOK TURN', dur: 0.42, tierBase: 1 },
  { id: 'logo_cannon', cn: 'Logo 超遠神砲', en: 'LOGO CANNON', dur: 0.44, tierBase: 2 },
  { id: 'backflip_heave', cn: '後空翻倒掛', en: 'BACKFLIP HEAVE', dur: 0.48, tierBase: 3 },
];

const FLIGHT_STYLES: Array<{
  id: ThreeFlightStyle;
  cn: string;
  en: string;
  swish: ThreeSwishFinish;
  flightDur: number;
  arcBonus: number;
  trail: string;
  accent: string;
  tierBoost: number;
}> = [
  {
    id: 'rainbow_moon',
    cn: '衝天彩虹弧',
    en: 'RAINBOW MOON',
    swish: 'starburst_gold',
    flightDur: 1.12,
    arcBonus: 165,
    trail: '#facc15',
    accent: '#fef08a',
    tierBoost: 0,
  },
  {
    id: 'laser_railgun',
    cn: '零重力雷射平射',
    en: 'RAILGUN LASER',
    swish: 'sonic_shatter',
    flightDur: 0.52,
    arcBonus: 26,
    trail: '#22d3ee',
    accent: '#ffffff',
    tierBoost: 1,
  },
  {
    id: 'boomerang_snake',
    cn: '迴旋鏢 S 魔球',
    en: 'BOOMERANG CURVE',
    swish: 'vortex_cyclone',
    flightDur: 0.96,
    arcBonus: 92,
    trail: '#38bdf8',
    accent: '#c084fc',
    tierBoost: 1,
  },
  {
    id: 'meteor_comet',
    cn: '焚天流星火球',
    en: 'METEOR COMET',
    swish: 'inferno_swish',
    flightDur: 0.88,
    arcBonus: 118,
    trail: '#ff4d2e',
    accent: '#facc15',
    tierBoost: 2,
  },
  {
    id: 'wormhole_portal',
    cn: '蟲洞空間瞬移',
    en: 'WORMHOLE PORTAL',
    swish: 'portal_confetti',
    flightDur: 0.92,
    arcBonus: 82,
    trail: '#a855f7',
    accent: '#e879f9',
    tierBoost: 3,
  },
];

function build30Threes(): ThreeMoveDef[] {
  const list: ThreeMoveDef[] = [];
  let id = 1;

  for (const rel of RELEASE_STYLES) {
    for (const fl of FLIGHT_STYLES) {
      const score = rel.tierBase + fl.tierBoost;
      const tier: ThreeTier =
        score >= 5 ? 'mythic' : score >= 3 ? 'insane' : score >= 2 ? 'pro' : 'street';
      list.push({
        id,
        code: `#${String(id).padStart(3, '0')}`,
        name: `${rel.cn}・${fl.cn}`,
        enName: `${rel.en} ${fl.en}`,
        tier,
        releaseStyle: rel.id,
        flightStyle: fl.id,
        swishFinish: fl.swish,
        releaseDuration: rel.dur,
        flightDuration: fl.flightDur,
        peakArcBonus: fl.arcBonus,
        trailColor: fl.trail,
        accentColor: fl.accent,
      });
      id++;
    }
  }

  return list;
}

export const THREE_CATALOG: ThreeMoveDef[] = build30Threes();

export function getThreeById(id: number): ThreeMoveDef {
  return THREE_CATALOG[Math.max(0, Math.min(THREE_CATALOG.length - 1, id - 1))];
}

export function pickRandomThree(level: 'normal' | 'skill' | 'fire'): ThreeMoveDef {
  const pool =
    level === 'fire'
      ? THREE_CATALOG.filter((m) => m.tier === 'mythic' || m.tier === 'insane')
      : level === 'skill'
        ? THREE_CATALOG.filter((m) => m.tier !== 'street')
        : THREE_CATALOG;
  return pool[Math.floor(Math.random() * pool.length)] ?? THREE_CATALOG[0];
}

const THREE_UNLOCK_KEY = 'street_hoops_3v3_unlocked_threes_v1';

export function loadUnlockedThreeIds(): number[] {
  try {
    const raw = localStorage.getItem(THREE_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedThree(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedThreeIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(THREE_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// 1. SHOOTER RELEASE POSE EVALUATOR (t in 0..1 across jump shot)
// ============================================================

export function evaluateThreeShooterPose(
  move: ThreeMoveDef,
  tRaw: number,
  dir: 1 | -1,
): ThreeShooterPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  let offsetX = 0;
  let offsetY = 0;
  let z = Math.sin(t * Math.PI) * 38;
  let bodyRotation = 0;
  let spinScaleX = 1;
  let facingFlip = false;
  let showChargeAura = false;
  let showStepbackDust = false;

  switch (move.releaseStyle) {
    case 'stepback_snatch': {
      const hop = Math.min(1, t * 2.2);
      offsetX = -dir * hop * 24;
      z = Math.sin(t * Math.PI) * 40;
      bodyRotation = -dir * 0.14 * Math.sin(t * Math.PI);
      showStepbackDust = t < 0.35;
      break;
    }
    case 'one_leg_fade': {
      offsetX = -dir * t * 30;
      z = Math.sin(t * Math.PI) * 44;
      bodyRotation = -dir * 0.44 * Math.sin(t * Math.PI);
      break;
    }
    case 'spin_360_blind': {
      offsetX = -dir * Math.sin(t * Math.PI) * 14;
      z = Math.sin(t * Math.PI) * 56;
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      break;
    }
    case 'nolook_turn': {
      z = Math.sin(t * Math.PI) * 46;
      facingFlip = t > 0.38; // Immediately turns away celebrating before ball lands!
      offsetX = t > 0.38 ? -dir * (t - 0.38) * 18 : 0;
      break;
    }
    case 'logo_cannon': {
      z = Math.sin(t * Math.PI) * 60;
      offsetX = -dir * Math.sin(t * Math.PI) * 16;
      showChargeAura = t < 0.65;
      break;
    }
    case 'backflip_heave': {
      offsetX = -dir * Math.sin(t * Math.PI) * 26;
      z = Math.sin(t * Math.PI) * 74;
      bodyRotation = -dir * t * Math.PI * 2; // Full aerial backflip release!
      break;
    }
  }

  return {
    offsetX,
    offsetY,
    z,
    bodyRotation,
    spinScaleX,
    facingFlip,
    showChargeAura,
    showStepbackDust,
  };
}

// ============================================================
// 2. CRAZY 3D BALL-FLIGHT CURVE EVALUATOR (u in 0..1)
// Guarantees exact start at u=0 and exact rim impact at u=1!
// ============================================================

export function evaluateThreeFlight(
  move: ThreeMoveDef,
  uRaw: number,
  startX: number,
  startY: number,
  startZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
): ThreeFlightEval {
  const u = Math.max(0, Math.min(1, uRaw));
  const dir: 1 | -1 = targetX >= startX ? 1 : -1;

  let x = startX + (targetX - startX) * u;
  let y = startY + (targetY - startY) * u;
  let z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * move.peakArcBonus;
  let ballScale = 1;
  let ballVisible = true;
  let entryPortal: { x: number; y: number; z: number; alpha: number } | undefined;
  let exitPortal: { x: number; y: number; z: number; alpha: number } | undefined;

  switch (move.flightStyle) {
    case 'rainbow_moon': {
      // Towering moonshot arc piercing the rafters then dropping straight down!
      z = startZ + (targetZ - startZ) * u + Math.pow(Math.sin(u * Math.PI), 0.78) * move.peakArcBonus;
      ballScale = 1 + Math.sin(u * Math.PI) * 0.25;
      break;
    }
    case 'laser_railgun': {
      // Flat blistering electric railgun beam with slight final dip into rim
      z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * 24;
      ballScale = 1.12;
      break;
    }
    case 'boomerang_snake': {
      // Wild sinusoidal S-curve weaving laterally & vertically through mid-air!
      const wave = Math.sin(u * Math.PI * 3) * Math.sin(u * Math.PI);
      y += wave * 56;
      z += Math.cos(u * Math.PI * 3) * Math.sin(u * Math.PI) * 32;
      ballScale = 1.05 + Math.abs(wave) * 0.25;
      break;
    }
    case 'meteor_comet': {
      // Swells into a giant blazing comet mid-flight before slamming cleanly through net!
      z = startZ + (targetZ - startZ) * u + Math.sin(u * Math.PI) * move.peakArcBonus;
      ballScale = 1 + Math.sin(u * Math.PI) * 0.9;
      break;
    }
    case 'wormhole_portal': {
      // Fires into entry wormhole at u=0.35, warps invisibly, pops out RIGHT ABOVE THE RIM at u=0.66!
      const pIn = {
        x: startX + dir * Math.min(90, Math.abs(targetX - startX) * 0.34),
        y: startY + (targetY - startY) * 0.28,
        z: startZ + 52,
      };
      const pOut = {
        x: targetX,
        y: targetY,
        z: targetZ + 74,
      };

      const inAlpha = u < 0.56 ? Math.min(1, u * 4.5) * Math.min(1, (0.56 - u) * 5) : 0;
      const outAlpha = u > 0.45 ? Math.min(1, (u - 0.45) * 5) * Math.min(1, (1.06 - u) * 6) : 0;
      if (inAlpha > 0.04) entryPortal = { ...pIn, alpha: inAlpha };
      if (outAlpha > 0.04) exitPortal = { ...pOut, alpha: outAlpha };

      if (u < 0.36) {
        const k = u / 0.36;
        x = startX + (pIn.x - startX) * k;
        y = startY + (pIn.y - startY) * k;
        z = startZ + (pIn.z - startZ) * k + Math.sin(k * Math.PI) * 16;
        ballScale = 1 - k * 0.35;
      } else if (u < 0.65) {
        // Warping inside hyperspace wormhole!
        ballVisible = false;
        x = pOut.x;
        y = pOut.y;
        z = pOut.z;
      } else {
        const k = (u - 0.65) / 0.35;
        x = pOut.x + (targetX - pOut.x) * k;
        y = pOut.y + (targetY - pOut.y) * k;
        z = pOut.z + (targetZ - pOut.z) * (k * k);
        ballScale = 0.7 + k * 0.5;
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
    entryPortal,
    exitPortal,
  };
}
