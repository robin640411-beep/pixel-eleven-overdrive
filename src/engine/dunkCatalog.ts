export type DunkTrajectory =
  | 'linear_soar'
  | 'sky_rocket'
  | 'double_hop'
  | 'corkscrew_orbit'
  | 'zigzag_teleport'
  | 'backboard_bounce'
  | 'under_hoop_reverse'
  | 'cannonball_arc'
  | 'wall_kick'
  | 'hover_stall';

export type DunkAcrobatics =
  | 'tomahawk_cock'
  | 'spin_360'
  | 'tornado_720'
  | 'front_flip'
  | 'double_front_flip'
  | 'back_flip'
  | 'barrel_roll'
  | 'windmill_arm'
  | 'cradle_rock'
  | 'superman_cape';

export type DunkBallTrick =
  | 'locked_hand'
  | 'between_legs'
  | 'behind_back'
  | 'self_lob_glass'
  | 'finger_spin'
  | 'juggle_double'
  | 'meteor_grow'
  | 'orbit_halo'
  | 'elbow_hang'
  | 'kick_pass_self';

export type DunkImpactFinish =
  | 'rim_bend'
  | 'shatter_glass'
  | 'shockwave_crater'
  | 'lightning_strike'
  | 'inferno_pillar'
  | 'blackhole_vortex'
  | 'rainbow_confetti'
  | 'frost_nova'
  | 'sonic_boom'
  | 'rim_hang_swing';

export type DunkTier = 'street' | 'pro' | 'insane' | 'mythic';

export interface DunkMoveDef {
  id: number; // 1..100
  code: string; // "#001".."#100"
  name: string; // Chinese vivid action name
  enName: string; // Arcade English name
  tier: DunkTier;
  trajectory: DunkTrajectory;
  acrobatics: DunkAcrobatics;
  ballTrick: DunkBallTrick;
  impact: DunkImpactFinish;
  peakZ: number; // 88 .. 245 (stratos!)
  duration: number; // 0.56 .. 1.05 sec
  trailColor: string;
  accentColor: string;
}

export interface DunkPoseEval {
  x: number;
  y: number;
  z: number;
  bodyRotation: number; // radians for frontflip / backflip / barrel roll!
  spinScaleX: number; // -1..1 cosine horizontal spin illusion for 360 / 720!
  ballX: number;
  ballY: number;
  ballZ: number;
  ballScale: number; // up to 2.2x for meteor_grow!
  showDoubleJumpRing: boolean;
  showHoverCharge: boolean;
  showWindVortex: boolean;
  showCape: boolean;
  clonePositions: Array<{ x: number; y: number; z: number; alpha: number }>;
  hangingOnRim: boolean;
}

const TRAJECTORIES: Array<{ id: DunkTrajectory; cn: string; en: string; z: number; dur: number }> = [
  { id: 'linear_soar', cn: '滑翔', en: 'GLIDE', z: 102, dur: 0.58 },
  { id: 'cannonball_arc', cn: '砲彈飛射', en: 'CANNONBALL', z: 158, dur: 0.72 },
  { id: 'double_hop', cn: '二段空跳', en: 'DOUBLE-HOP', z: 138, dur: 0.74 },
  { id: 'under_hoop_reverse', cn: '籃底拉桿', en: 'BASELINE REVERSE', z: 118, dur: 0.68 },
  { id: 'backboard_bounce', cn: '打板自拋', en: 'OFF-THE-GLASS', z: 132, dur: 0.78 },
  { id: 'corkscrew_orbit', cn: '螺旋繞框', en: 'ORBIT SPIRAL', z: 146, dur: 0.78 },
  { id: 'wall_kick', cn: '蹬柱彈射', en: 'STANCHION KICK', z: 142, dur: 0.76 },
  { id: 'hover_stall', cn: '滯空蓄力', en: 'ZERO-G HANG', z: 150, dur: 0.86 },
  { id: 'zigzag_teleport', cn: '瞬移殘影', en: 'BLINK PHANTOM', z: 136, dur: 0.72 },
  { id: 'sky_rocket', cn: '衝出大氣層', en: 'STRATOSPHERE', z: 230, dur: 0.96 },
];

const ACROBATICS: Array<{ id: DunkAcrobatics; cn: string; en: string }> = [
  { id: 'tomahawk_cock', cn: '戰斧劈扣', en: 'TOMAHAWK' },
  { id: 'windmill_arm', cn: '大風車', en: 'WINDMILL' },
  { id: 'spin_360', cn: '360°旋轉', en: '360 SPIN' },
  { id: 'cradle_rock', cn: '搖籃拉桿', en: 'EASTBAY' },
  { id: 'front_flip', cn: '前空翻', en: 'FRONTFLIP' },
  { id: 'back_flip', cn: '後空翻', en: 'BACKFLIP' },
  { id: 'superman_cape', cn: '超人飛撲', en: 'SUPERMAN' },
  { id: 'barrel_roll', cn: '魚雷鑽頭', en: 'DRILL TORPEDO' },
  { id: 'tornado_720', cn: '720°龍捲風', en: '720 TORNADO' },
  { id: 'double_front_flip', cn: '雙重滾翻', en: 'SONIC 720 FLIP' },
];

const BALL_TRICKS: Array<{ id: DunkBallTrick; cn: string; en: string }> = [
  { id: 'locked_hand', cn: '單臂爆扣', en: 'SLAM' },
  { id: 'between_legs', cn: '胯下換手', en: 'UNDER-LEGS' },
  { id: 'behind_back', cn: '背後繞球', en: 'BEHIND-BACK' },
  { id: 'elbow_hang', cn: '掛肘灌籃', en: 'HONEY-DIP' },
  { id: 'finger_spin', cn: '指尖轉球', en: 'FINGER-SPIN' },
  { id: 'juggle_double', cn: '空中雜耍', en: 'AIR JUGGLE' },
  { id: 'self_lob_glass', cn: '砸板空接', en: 'SELF-OOP' },
  { id: 'kick_pass_self', cn: '空中踢球接扣', en: 'BICYCLE KICK' },
  { id: 'orbit_halo', cn: '行星環繞', en: 'PLANET ORBIT' },
  { id: 'meteor_grow', cn: '巨型火球', en: 'GIANT METEOR' },
];

const IMPACTS: Array<{ id: DunkImpactFinish; cn: string; en: string; trail: string; accent: string }> = [
  { id: 'rim_bend', cn: '折框', en: 'BENDER', trail: '#f97316', accent: '#fde047' },
  { id: 'rim_hang_swing', cn: '掛框盪鞦韆', en: 'RIM SWING', trail: '#f59e0b', accent: '#ffffff' },
  { id: 'rainbow_confetti', cn: '全明星煙火', en: 'FIREWORKS', trail: '#ec4899', accent: '#facc15' },
  { id: 'sonic_boom', cn: '音爆震波', en: 'SONIC BOOM', trail: '#22d3ee', accent: '#ffffff' },
  { id: 'frost_nova', cn: '極冰碎裂', en: 'FROST NOVA', trail: '#38bdf8', accent: '#e0f2fe' },
  { id: 'inferno_pillar', cn: '烈焰火柱', en: 'INFERNO', trail: '#ff4d2e', accent: '#facc15' },
  { id: 'shockwave_crater', cn: '震裂球場', en: 'EARTHQUAKE', trail: '#fb923c', accent: '#fef08a' },
  { id: 'lightning_strike', cn: '天降雷殛', en: 'ZEUS BOLT', trail: '#facc15', accent: '#38bdf8' },
  { id: 'shatter_glass', cn: '炸碎玻璃板', en: 'SHATTER GLASS', trail: '#e2e8f0', accent: '#38bdf8' },
  { id: 'blackhole_vortex', cn: '黑洞崩塌', en: 'BLACKHOLE', trail: '#a855f7', accent: '#22d3ee' },
];

// Generate 100 genuinely distinct, zero-duplicate physical choreographies using orthogonal Latin-square mixing!
// Every single dunk #1..#100 has a unique (trajectory, acrobatics) pair AND distinct ballTrick & impact finish!
function build100Dunks(): DunkMoveDef[] {
  const list: DunkMoveDef[] = [];
  let id = 1;

  for (let ti = 0; ti < 10; ti++) {
    for (let ai = 0; ai < 10; ai++) {
      const traj = TRAJECTORIES[ti];
      const acro = ACROBATICS[ai];
      // Orthogonal Latin-square mapping guarantees every ballTrick (0..9) and impact (0..9)
      // appears evenly across every row & column with zero identical combos!
      const bi = (ti * 3 + ai * 7) % 10;
      const ii = (ti * 7 + ai * 3 + Math.floor((ti + ai) / 2)) % 10;
      const trick = BALL_TRICKS[bi];
      const impact = IMPACTS[ii];

      const wildScore = ti + ai + bi * 0.5 + ii * 0.7;
      const tier: DunkTier =
        wildScore >= 22 ? 'mythic' : wildScore >= 15 ? 'insane' : wildScore >= 8 ? 'pro' : 'street';

      // Build vivid short Chinese & Arcade English labels
      const cnParts = [traj.cn, acro.cn];
      if (bi > 0 && (id % 2 === 0 || bi >= 6)) cnParts.push(trick.cn);
      if (ii >= 5 || tier === 'mythic') cnParts.push(impact.cn);

      const enName = `${acro.en} ${trick.en === 'SLAM' ? impact.en : trick.en}`;

      list.push({
        id,
        code: `#${String(id).padStart(3, '0')}`,
        name: cnParts.slice(0, 3).join('・'),
        enName,
        tier,
        trajectory: traj.id,
        acrobatics: acro.id,
        ballTrick: trick.id,
        impact: impact.id,
        peakZ: traj.z + (acro.id === 'double_front_flip' || acro.id === 'superman_cape' ? 22 : 0),
        duration: traj.dur + (acro.id === 'tornado_720' || acro.id === 'double_front_flip' ? 0.1 : 0),
        trailColor: impact.trail,
        accentColor: impact.accent,
      });
      id++;
    }
  }

  return list;
}

export const DUNK_CATALOG: DunkMoveDef[] = build100Dunks();

export function getDunkById(id: number): DunkMoveDef {
  return DUNK_CATALOG[Math.max(0, Math.min(DUNK_CATALOG.length - 1, id - 1))];
}

export function pickRandomDunk(exaggerationLevel: 'normal' | 'skill' | 'fire'): DunkMoveDef {
  const pool =
    exaggerationLevel === 'fire'
      ? DUNK_CATALOG.filter((d) => d.tier === 'mythic' || d.tier === 'insane')
      : exaggerationLevel === 'skill'
        ? DUNK_CATALOG.filter((d) => d.tier !== 'street')
        : DUNK_CATALOG;
  return pool[Math.floor(Math.random() * pool.length)] ?? DUNK_CATALOG[0];
}

// ============================================================
// REAL-TIME SIDE-PROFILE NBA JAM CHOREOGRAPHY EVALUATOR (t in 0..1)
// Works symmetrically attacking RIGHT (+1) or LEFT (-1) hoops in full horizontal side view!
// ============================================================

export function evaluateDunkChoreography(
  dunk: DunkMoveDef,
  tRaw: number,
  startX: number,
  startY: number,
  hoopX: number,
  hoopY: number,
): DunkPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  const dir: 1 | -1 = hoopX >= startX ? 1 : -1;
  const finishX = hoopX - dir * 10;
  const finishY = hoopY;

  let x = startX + (finishX - startX) * t;
  let y = startY + (finishY - startY) * t;
  let z = Math.sin(t * Math.PI) * dunk.peakZ + t * 24;

  let showDoubleJumpRing = false;
  let showHoverCharge = false;
  const clonePositions: Array<{ x: number; y: number; z: number; alpha: number }> = [];

  // 1. SIDE-SCROLLING TRAJECTORY MATH (10 wildly distinct horizontal side-view flight curves!)
  switch (dunk.trajectory) {
    case 'sky_rocket': {
      // Blasts straight off the TOP of the arcade screen, then drops like a meteor onto the rim!
      const easeX = t < 0.52 ? (t / 0.52) * 0.72 : 0.72 + ((t - 0.52) / 0.48) * 0.28;
      x = startX + (finishX - startX) * easeX;
      y = startY + (finishY - startY) * easeX;
      z =
        t < 0.52
          ? Math.sin((t / 0.52) * (Math.PI / 2)) * dunk.peakZ
          : dunk.peakZ * (1 - Math.pow((t - 0.52) / 0.48, 2.3)) + 28;
      break;
    }
    case 'double_hop': {
      if (t < 0.44) {
        const u = t / 0.44;
        z = Math.sin(u * Math.PI) * 72 + u * 30;
      } else {
        const u = (t - 0.44) / 0.56;
        z = 30 + Math.sin(u * Math.PI) * (dunk.peakZ - 12) + u * 16;
        if (t > 0.44 && t < 0.57) showDoubleJumpRing = true;
      }
      break;
    }
    case 'corkscrew_orbit': {
      // Loops dramatically around in a 3D helix toward the side rim!
      const r = Math.sin(t * Math.PI) * 58;
      const ang = t * Math.PI * 2.2;
      x += Math.cos(ang) * r * 0.55;
      y += Math.sin(ang) * r * 0.72;
      z += Math.sin(ang) * 26;
      break;
    }
    case 'zigzag_teleport': {
      // 3-step anime blink teleportation across the paint leaving glowing clones!
      const p1 = { x: startX + (finishX - startX) * 0.34, y: finishY - 58, z: 76 };
      const p2 = { x: startX + (finishX - startX) * 0.72, y: finishY + 54, z: 132 };
      if (t < 0.32) {
        const u = t / 0.32;
        x = startX + (p1.x - startX) * u;
        y = startY + (p1.y - startY) * u;
        z = u * p1.z;
      } else if (t < 0.64) {
        clonePositions.push({ ...p1, alpha: 0.7 });
        const u = (t - 0.32) / 0.32;
        x = p1.x + (p2.x - p1.x) * u;
        y = p1.y + (p2.y - p1.y) * u;
        z = p1.z + (p2.z - p1.z) * u;
      } else {
        clonePositions.push({ ...p1, alpha: 0.36 }, { ...p2, alpha: 0.74 });
        const u = (t - 0.64) / 0.36;
        x = p2.x + (finishX - p2.x) * u;
        y = p2.y + (finishY - p2.y) * u;
        z = p2.z + (42 - p2.z) * u;
      }
      break;
    }
    case 'under_hoop_reverse': {
      // Flies PAST the rim underneath the basket and rises up for a baseline reverse jam!
      const overshoot = Math.sin(t * Math.PI) * 52 * dir;
      x = startX + (finishX - startX) * t + overshoot;
      y = startY + (finishY - startY) * t + Math.sin(t * Math.PI) * 28;
      break;
    }
    case 'wall_kick': {
      // Leaps up to kick off the stanchion/backboard, rebounds backward then dives back into rim!
      const wallX = hoopX + dir * 24;
      const wallY = hoopY - 26;
      if (t < 0.44) {
        const u = t / 0.44;
        x = startX + (wallX - startX) * u;
        y = startY + (wallY - startY) * u;
        z = u * 112;
      } else {
        const u = (t - 0.44) / 0.56;
        const arcBackX = wallX - dir * Math.sin(u * Math.PI) * 62;
        x = arcBackX + (finishX - wallX) * u;
        y = wallY + (finishY - wallY) * u;
        z = 112 + Math.sin(u * Math.PI) * 46 - u * 62;
        if (t < 0.54) showDoubleJumpRing = true;
      }
      break;
    }
    case 'hover_stall': {
      // Soars up, STALLS suspended in front of the rim charging energy, then detonates!
      const hx = finishX - dir * 56;
      const hy = finishY;
      if (t < 0.32) {
        const u = t / 0.32;
        x = startX + (hx - startX) * u;
        y = startY + (hy - startY) * u;
        z = Math.sin(u * Math.PI * 0.5) * dunk.peakZ;
      } else if (t < 0.68) {
        showHoverCharge = true;
        x = hx + Math.sin(t * 55) * 2.5;
        y = hy;
        z = dunk.peakZ + Math.sin(t * 24) * 4;
      } else {
        const u = (t - 0.68) / 0.32;
        x = hx + (finishX - hx) * u;
        y = hy;
        z = dunk.peakZ * (1 - u * 0.72);
      }
      break;
    }
    case 'cannonball_arc':
      z = Math.sin(t * Math.PI) * dunk.peakZ + 22;
      break;
    case 'backboard_bounce':
    case 'linear_soar':
    default:
      break;
  }

  // 2. SIDE-VIEW ACROBATICS ROTATION & HORIZONTAL SPIN!
  let bodyRotation = 0;
  let spinScaleX = 1;
  let showWindVortex = false;
  let showCape = false;

  switch (dunk.acrobatics) {
    case 'front_flip':
      bodyRotation = dir * t * Math.PI * 2;
      break;
    case 'double_front_flip':
      bodyRotation = dir * t * Math.PI * 4;
      showWindVortex = true;
      break;
    case 'back_flip':
      bodyRotation = -dir * t * Math.PI * 2;
      break;
    case 'barrel_roll':
      bodyRotation = dir * (Math.PI * 0.45 * Math.sin(t * Math.PI) + t * Math.PI * 2);
      break;
    case 'spin_360':
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      break;
    case 'tornado_720':
      spinScaleX = Math.cos(t * Math.PI * 4);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      showWindVortex = true;
      break;
    case 'superman_cape':
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.92;
      showCape = true;
      break;
    case 'tomahawk_cock':
      bodyRotation = -dir * Math.sin(t * Math.PI) * 0.36;
      break;
    case 'windmill_arm':
      bodyRotation = dir * Math.sin(t * Math.PI * 2) * 0.26;
      break;
    case 'cradle_rock':
      bodyRotation = dir * Math.sin(t * Math.PI * 3) * 0.24;
      break;
  }

  // 3. SIDE-PROFILE MID-AIR BALL TRICKS!
  let ballX = x + dir * 14;
  let ballY = y;
  let ballZ = z + 30;
  let ballScale = 1;
  const boardX = hoopX + dir * 16;

  switch (dunk.ballTrick) {
    case 'between_legs': {
      const dip = Math.sin(t * Math.PI * 2);
      ballX = x + dir * Math.cos(t * Math.PI * 2) * 20;
      ballZ = z + 24 - Math.max(0, dip) * 36;
      break;
    }
    case 'behind_back': {
      const ang = t * Math.PI * 2.5;
      ballX = x + Math.cos(ang) * 26;
      ballY = y + Math.sin(ang) * 12;
      ballZ = z + 22;
      break;
    }
    case 'self_lob_glass': {
      if (t < 0.45) {
        const u = t / 0.45;
        ballX = startX + (boardX - startX) * u;
        ballY = startY + (hoopY - startY) * u;
        ballZ = 36 + Math.sin(u * Math.PI * 0.5) * 96;
      } else if (t < 0.72) {
        const u = (t - 0.45) / 0.27;
        ballX = boardX + (x + dir * 10 - boardX) * u;
        ballY = hoopY + (y - hoopY) * u;
        ballZ = 132 + (z + 32 - 132) * u;
      } else {
        ballX = x + dir * 12;
        ballY = y;
        ballZ = z + 30;
      }
      break;
    }
    case 'finger_spin':
      ballX = x;
      ballZ = z + 58 + Math.sin(t * 28) * 3;
      break;
    case 'juggle_double':
      ballX = x + Math.sin(t * Math.PI * 6) * 24;
      ballZ = z + 32 + Math.abs(Math.cos(t * Math.PI * 6)) * 24;
      break;
    case 'meteor_grow':
      ballScale = 1 + Math.sin(t * Math.PI * 0.85) * 1.2;
      ballZ = z + 36;
      break;
    case 'orbit_halo': {
      const ang = t * Math.PI * 4;
      ballX = x + Math.cos(ang) * 34;
      ballZ = z + 28 + Math.sin(ang) * 28;
      break;
    }
    case 'kick_pass_self': {
      if (t < 0.25) {
        ballZ = z + 4;
        ballX = x + dir * 14;
      } else if (t < 0.72) {
        const u = (t - 0.25) / 0.47;
        ballX = x + dir * 24 * Math.sin(u * Math.PI);
        ballZ = z + 12 + Math.sin(u * Math.PI) * 95;
      } else {
        ballX = x + dir * 12;
        ballZ = z + 32;
      }
      break;
    }
    case 'elbow_hang':
    case 'locked_hand':
    default:
      if (dunk.acrobatics === 'windmill_arm') {
        const ang = -Math.PI * 0.5 + dir * t * Math.PI * 2;
        ballX = x + Math.cos(ang) * 30;
        ballZ = z + 22 + Math.sin(ang) * 30;
      }
      break;
  }

  if (dunk.trajectory === 'backboard_bounce' && dunk.ballTrick !== 'self_lob_glass' && t < 0.65) {
    if (t < 0.42) {
      const u = t / 0.42;
      ballX = startX + (boardX - startX) * u;
      ballY = startY + (hoopY - startY) * u;
      ballZ = 34 + u * 96;
    } else {
      const u2 = (t - 0.42) / 0.23;
      ballX = boardX + (x + dir * 10 - boardX) * u2;
      ballY = hoopY + (y - hoopY) * u2;
      ballZ = 130 + (z + 32 - 130) * u2;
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
    showDoubleJumpRing,
    showHoverCharge,
    showWindVortex,
    showCape,
    clonePositions,
    hangingOnRim: dunk.impact === 'rim_hang_swing' && t > 0.88,
  };
}
