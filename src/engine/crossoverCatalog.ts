export type CrossoverFootwork =
  | 'killer_cross'
  | 'spin_360'
  | 'shamgod_snatch'
  | 'euro_snake'
  | 'phantom_blink'
  | 'moonwalk_hesi'
  | 'hurricane_720'
  | 'parkour_vault';

export type CrossoverBallTrick =
  | 'between_legs'
  | 'behind_back'
  | 'nutmeg_tunnel'
  | 'yoyo_tether'
  | 'vanish_shoe_pop';

export type CrossoverTier = 'street' | 'pro' | 'insane' | 'mythic';

export interface CrossoverMoveDef {
  id: number; // 1..40
  code: string; // #001..#040
  name: string;
  enName: string;
  tier: CrossoverTier;
  footwork: CrossoverFootwork;
  ballTrick: CrossoverBallTrick;
  duration: number; // 0.44..0.60s
  burstDistance: number;
  trailColor: string;
  accentColor: string;
}

export interface CrossoverPoseEval {
  x: number;
  y: number;
  z: number;
  bodyRotation: number;
  spinScaleX: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballScale: number;
  ballVisible: boolean;
  tetherFrom?: { x: number; y: number; z: number };
  clonePositions: Array<{ x: number; y: number; z: number; alpha: number }>;
  showVortex: boolean;
  showBoostRing: boolean;
  showVanishSparks: boolean;
  showFlyingShoes: boolean;
  victimOffsetX: number;
  victimOffsetY: number;
  victimRotation: number;
  victimSpinX: number;
}

const FOOTWORKS: Array<{
  id: CrossoverFootwork;
  cn: string;
  en: string;
  dur: number;
  burst: number;
  tierBase: number;
}> = [
  { id: 'killer_cross', cn: '閃電雙變向', en: 'KILLER CROSS', dur: 0.44, burst: 68, tierBase: 0 },
  { id: 'spin_360', cn: '360° 陀螺轉身', en: '360 SPIN', dur: 0.48, burst: 76, tierBase: 0 },
  { id: 'shamgod_snatch', cn: '仙女散花急拉', en: 'SHAMGOD SNATCH', dur: 0.5, burst: 74, tierBase: 1 },
  { id: 'euro_snake', cn: '蛇行歐洲步', en: 'EURO SNAKE', dur: 0.52, burst: 84, tierBase: 1 },
  { id: 'phantom_blink', cn: '幽靈瞬步殘影', en: 'PHANTOM BLINK', dur: 0.52, burst: 92, tierBase: 2 },
  { id: 'moonwalk_hesi', cn: '月球漫步凍結', en: 'MOONWALK HESI', dur: 0.54, burst: 86, tierBase: 2 },
  { id: 'hurricane_720', cn: '720° 雙重旋風', en: 'HURRICANE 720', dur: 0.56, burst: 88, tierBase: 3 },
  { id: 'parkour_vault', cn: '側空翻越人', en: 'PARKOUR VAULT', dur: 0.58, burst: 98, tierBase: 3 },
];

const BALL_TRICKS: Array<{
  id: CrossoverBallTrick;
  cn: string;
  en: string;
  trail: string;
  accent: string;
  tierBoost: number;
}> = [
  { id: 'between_legs', cn: '胯下穿花', en: 'BETWEEN LEGS', trail: '#22d3ee', accent: '#bae6fd', tierBoost: 0 },
  { id: 'behind_back', cn: '背後繞球', en: 'BEHIND BACK', trail: '#38bdf8', accent: '#7dd3fc', tierBoost: 0 },
  { id: 'nutmeg_tunnel', cn: '穿襠羞辱', en: 'NUTMEG TUNNEL', trail: '#facc15', accent: '#fef08a', tierBoost: 1 },
  { id: 'yoyo_tether', cn: '溜溜球引力', en: 'YO-YO TETHER', trail: '#c084fc', accent: '#f0abfc', tierBoost: 2 },
  { id: 'vanish_shoe_pop', cn: '幻影消球飛鞋', en: 'SHOE-POP VANISH', trail: '#ff4d2e', accent: '#fde047', tierBoost: 3 },
];

function build40Crossovers(): CrossoverMoveDef[] {
  const list: CrossoverMoveDef[] = [];
  let id = 1;

  for (const fw of FOOTWORKS) {
    for (const bt of BALL_TRICKS) {
      const score = fw.tierBase + bt.tierBoost;
      const tier: CrossoverTier =
        score >= 5 ? 'mythic' : score >= 3 ? 'insane' : score >= 2 ? 'pro' : 'street';
      list.push({
        id,
        code: `#${String(id).padStart(3, '0')}`,
        name: `${fw.cn}・${bt.cn}`,
        enName: `${fw.en} ${bt.en}`,
        tier,
        footwork: fw.id,
        ballTrick: bt.id,
        duration: fw.dur,
        burstDistance: fw.burst,
        trailColor: bt.trail,
        accentColor: bt.accent,
      });
      id++;
    }
  }

  return list;
}

export const CROSSOVER_CATALOG: CrossoverMoveDef[] = build40Crossovers();

export function getCrossoverById(id: number): CrossoverMoveDef {
  return CROSSOVER_CATALOG[Math.max(0, Math.min(CROSSOVER_CATALOG.length - 1, id - 1))];
}

export function pickRandomCrossover(level: 'normal' | 'skill' | 'fire'): CrossoverMoveDef {
  const pool =
    level === 'fire'
      ? CROSSOVER_CATALOG.filter((m) => m.tier === 'mythic' || m.tier === 'insane')
      : level === 'skill'
        ? CROSSOVER_CATALOG.filter((m) => m.tier !== 'street')
        : CROSSOVER_CATALOG;
  return pool[Math.floor(Math.random() * pool.length)] ?? CROSSOVER_CATALOG[0];
}

const CROSSOVER_UNLOCK_KEY = 'street_hoops_3v3_unlocked_crossovers_v1';

export function loadUnlockedCrossoverIds(): number[] {
  try {
    const raw = localStorage.getItem(CROSSOVER_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedCrossover(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedCrossoverIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(CROSSOVER_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// REAL-TIME SIDE-VIEW 40-CROSSOVER CHOREOGRAPHY EVALUATOR (t in 0..1)
// ============================================================

export function evaluateCrossoverChoreography(
  move: CrossoverMoveDef,
  tRaw: number,
  startX: number,
  startY: number,
  victimX: number,
  victimY: number,
  dir: 1 | -1,
): CrossoverPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  const dodgeSign = startY <= victimY ? -1 : 1;
  const endX = startX + dir * move.burstDistance;
  const endY = startY + dodgeSign * 26;

  let x = startX + (endX - startX) * t;
  let y = startY + (endY - startY) * t;
  let z = 0;
  let bodyRotation = 0;
  let spinScaleX = 1;
  let showVortex = false;
  let showBoostRing = false;
  let showVanishSparks = false;
  const clonePositions: Array<{ x: number; y: number; z: number; alpha: number }> = [];

  // 1. FOOTWORK TRAJECTORY (8 genuinely distinct body paths!)
  switch (move.footwork) {
    case 'killer_cross': {
      // Lightning V-snap left/right juke then sharp burst past defender
      const zig = Math.sin(t * Math.PI * 3) * (1 - t * 0.45) * 34;
      x = startX + (endX - startX) * Math.pow(t, 1.25);
      y = startY + zig + dodgeSign * t * 24;
      bodyRotation = Math.cos(t * Math.PI * 3) * 0.24 * dir;
      z = Math.abs(Math.sin(t * Math.PI * 3)) * 10;
      if (t > 0.6) showBoostRing = true;
      break;
    }
    case 'spin_360': {
      // Sweeping circular spin around defender with 360° twist & wind rings!
      const arcY = Math.sin(t * Math.PI) * 44 * dodgeSign;
      x = startX + (endX - startX) * t;
      y = startY + arcY + dodgeSign * t * 18;
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      z = Math.sin(t * Math.PI) * 16;
      showVortex = t > 0.15 && t < 0.88;
      break;
    }
    case 'shamgod_snatch': {
      // Deep forward lunge fake -> violent whip-back snatch -> opposite lane slash!
      if (t < 0.38) {
        const u = t / 0.38;
        x = startX + dir * u * 34;
        y = startY - dodgeSign * u * 18;
        bodyRotation = dir * 0.28 * u;
      } else if (t < 0.62) {
        const u = (t - 0.38) / 0.24;
        x = startX + dir * (34 - u * 44);
        y = startY - dodgeSign * (18 - u * 46);
        bodyRotation = -dir * 0.32 * Math.sin(u * Math.PI);
        z = Math.sin(u * Math.PI) * 14;
      } else {
        const u = (t - 0.62) / 0.38;
        x = startX - dir * 10 + (endX - (startX - dir * 10)) * u;
        y = startY + dodgeSign * (28 + u * 8);
        bodyRotation = dir * 0.22 * (1 - u);
        showBoostRing = u < 0.45;
      }
      break;
    }
    case 'euro_snake': {
      // Dramatic wide side-to-side long strides like Ginobili/Harden!
      if (t < 0.5) {
        const u = t / 0.5;
        x = startX + (endX - startX) * (u * 0.46);
        y = startY - dodgeSign * Math.sin(u * Math.PI * 0.5) * 38;
        z = Math.sin(u * Math.PI) * 20;
        bodyRotation = -dir * 0.26 * Math.sin(u * Math.PI);
      } else {
        const u = (t - 0.5) / 0.5;
        x = startX + (endX - startX) * (0.46 + u * 0.54);
        y = startY - dodgeSign * 38 + dodgeSign * 70 * u;
        z = Math.sin(u * Math.PI) * 24;
        bodyRotation = dir * 0.3 * Math.sin(u * Math.PI);
      }
      break;
    }
    case 'phantom_blink': {
      // 3-step anime teleport blink leaving glowing holographic clones!
      const p1 = { x: startX + dir * 12, y: startY - dodgeSign * 34, z: 8 };
      const p2 = { x: startX + dir * move.burstDistance * 0.62, y: startY + dodgeSign * 34, z: 16 };
      if (t < 0.32) {
        const u = t / 0.32;
        x = startX + (p1.x - startX) * u;
        y = startY + (p1.y - startY) * u;
        z = p1.z * u;
      } else if (t < 0.66) {
        clonePositions.push({ ...p1, alpha: 0.72 });
        const u = (t - 0.32) / 0.34;
        x = p1.x + (p2.x - p1.x) * u;
        y = p1.y + (p2.y - p1.y) * u;
        z = p1.z + (p2.z - p1.z) * u;
      } else {
        clonePositions.push({ ...p1, alpha: 0.34 }, { ...p2, alpha: 0.72 });
        const u = (t - 0.66) / 0.34;
        x = p2.x + (endX - p2.x) * u;
        y = p2.y + (endY - p2.y) * u;
        z = p2.z * (1 - u);
        showBoostRing = u < 0.4;
      }
      break;
    }
    case 'moonwalk_hesi': {
      // Slides smoothly BACKWARD to freeze defender, then blasts forward at hyperspeed!
      if (t < 0.46) {
        const u = t / 0.46;
        x = startX - dir * Math.sin(u * Math.PI * 0.5) * 32;
        y = startY + Math.sin(u * Math.PI * 2) * 8;
        bodyRotation = -dir * 0.16;
      } else {
        const u = (t - 0.46) / 0.54;
        const backX = startX - dir * 32;
        x = backX + (endX - backX) * Math.pow(u, 0.72);
        y = startY + dodgeSign * 28 * u;
        z = Math.sin(u * Math.PI) * 18;
        bodyRotation = dir * 0.32 * (1 - u);
        showBoostRing = u < 0.35;
        clonePositions.push({ x: backX + (x - backX) * 0.35, y: startY + dodgeSign * 10, z: 6, alpha: 0.45 });
      }
      break;
    }
    case 'hurricane_720': {
      // Double tornado 720° spin levitating off the floor!
      x = startX + (endX - startX) * t;
      y = startY + Math.sin(t * Math.PI) * 30 * dodgeSign + dodgeSign * t * 14;
      z = Math.sin(t * Math.PI) * 32;
      spinScaleX = Math.cos(t * Math.PI * 4);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      showVortex = true;
      break;
    }
    case 'parkour_vault': {
      // Literal aerial front-flip vault straight OVER the defender's head!!
      x = startX + (endX - startX) * t;
      y = startY + (victimY - startY) * Math.sin(t * Math.PI) * 0.55 + dodgeSign * t * 10;
      z = Math.sin(t * Math.PI) * 68;
      bodyRotation = t * Math.PI * 2 * dir;
      if (t > 0.18 && t < 0.35) showBoostRing = true;
      break;
    }
  }

  // 2. BALL-HANDLING TRICK (5 distinct visible ball animations!)
  let ballX = x + dir * 16;
  let ballY = y + 4;
  let ballZ = z + 8 + Math.abs(Math.sin(t * Math.PI * 4)) * 22;
  let ballScale = 1;
  let ballVisible = true;
  let tetherFrom: { x: number; y: number; z: number } | undefined;

  switch (move.ballTrick) {
    case 'between_legs': {
      const snap = Math.sin(t * Math.PI * 6);
      ballX = x + snap * 18;
      ballY = y + Math.cos(t * Math.PI * 6) * 14;
      ballZ = z + 4 + Math.abs(snap) * 16;
      break;
    }
    case 'behind_back': {
      const ang = t * Math.PI * 4;
      ballX = x - Math.cos(ang) * 22 * dir;
      ballY = y + Math.sin(ang) * 18;
      ballZ = z + 22 + Math.sin(ang * 2) * 8;
      break;
    }
    case 'nutmeg_tunnel': {
      // Fires the ball literally THROUGH the defender's legs to the far side!
      if (t > 0.22 && t < 0.78) {
        const u = (t - 0.22) / 0.56;
        const fromX = x;
        const toX = victimX + dir * 48;
        ballX = fromX + (toX - fromX) * Math.sin(u * Math.PI * 0.65);
        ballY = victimY + 2;
        ballZ = 6 + Math.abs(Math.sin(u * Math.PI * 2)) * 8;
        ballScale = 1.15;
      }
      break;
    }
    case 'yoyo_tether': {
      // Shoots ball way ahead on a glowing neon yo-yo tether then snaps it right back!
      const extend = Math.sin(t * Math.PI);
      ballX = x + dir * (18 + extend * 64);
      ballY = y - dodgeSign * extend * 18;
      ballZ = z + 18 + Math.sin(t * Math.PI * 3) * 12;
      ballScale = 1 + extend * 0.25;
      if (extend > 0.15) {
        tetherFrom = { x: x + dir * 10, y, z: z + 22 };
      }
      break;
    }
    case 'vanish_shoe_pop': {
      // Ball vanishes into neon sparks mid-move and teleports to opposite hand!
      if (t > 0.28 && t < 0.62) {
        ballVisible = false;
        showVanishSparks = true;
      } else {
        ballX = x + dir * 18;
        ballY = y + (t >= 0.62 ? dodgeSign * 14 : -dodgeSign * 14);
        ballZ = z + 18;
        ballScale = t >= 0.62 ? 1.28 : 1;
        if (t >= 0.62 && t < 0.76) showVanishSparks = true;
      }
      break;
    }
  }

  // 3. DEFENDER ANKLE-BREAK KNOCKOUT REACTION (used in preview & synced with match!)
  const impactU = Math.max(0, (t - 0.42) / 0.58);
  let victimOffsetX = 0;
  let victimOffsetY = 0;
  let victimRotation = 0;
  let victimSpinX = 1;
  const showFlyingShoes = move.ballTrick === 'vanish_shoe_pop' && impactU > 0.15;

  if (impactU > 0) {
    if (move.ballTrick === 'behind_back' || move.footwork === 'spin_360' || move.footwork === 'hurricane_720') {
      victimOffsetX = -dir * impactU * 26;
      victimOffsetY = -dodgeSign * impactU * 22;
      victimSpinX = Math.cos(impactU * Math.PI * 4);
      if (Math.abs(victimSpinX) < 0.22) victimSpinX = victimSpinX >= 0 ? 0.22 : -0.22;
      victimRotation = impactU * 0.35 * dir;
    } else if (move.ballTrick === 'nutmeg_tunnel') {
      victimOffsetX = -dir * impactU * 14;
      victimOffsetY = impactU * 12;
      victimRotation = -dir * Math.sin(impactU * Math.PI * 0.5) * 1.15;
    } else {
      // Classic NBA Jam ankle-snap stumble & flat tumble!
      victimOffsetX = -dir * impactU * 38;
      victimOffsetY = -dodgeSign * impactU * 26;
      victimRotation = -dir * Math.min(1.25, impactU * 1.4);
    }
  }

  return {
    x,
    y,
    z,
    bodyRotation,
    spinScaleX,
    ballX,
    ballY,
    ballZ,
    ballScale,
    ballVisible,
    tetherFrom,
    clonePositions,
    showVortex,
    showBoostRing,
    showVanishSparks,
    showFlyingShoes,
    victimOffsetX,
    victimOffsetY,
    victimRotation,
    victimSpinX,
  };
}
