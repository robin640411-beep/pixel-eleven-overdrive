export type StealTier = 'street' | 'pro' | 'insane' | 'mythic';

export type StealStyle =
  | 'viper_poke'
  | 'slide_swipe'
  | 'phantom_backstab'
  | 'twin_clone_rip'
  | 'tornado_snatch'
  | 'magnet_pull'
  | 'flash_step_steal'
  | 'sky_intercept'
  | 'judo_spin_strip'
  | 'time_freeze_pick';

export interface StealMoveDef {
  id: number; // 1..10
  code: string; // #001..#010
  name: string;
  enName: string;
  tier: StealTier;
  style: StealStyle;
  duration: number;
  trailColor: string;
  accentColor: string;
}

export interface StealPoseEval {
  offsetX: number;
  offsetY: number;
  z: number;
  bodyRotation: number;
  spinScaleX: number;
  showClone: boolean;
  showVortex: boolean;
  showMagnetBeam: boolean;
}

export const STEAL_CATALOG: StealMoveDef[] = [
  { id: 1, code: '#001', name: '毒蛇閃電快手抄', enName: 'VIPER FLASH POKE', tier: 'street', style: 'viper_poke', duration: 0.36, trailColor: '#14b8a6', accentColor: '#99f6e4' },
  { id: 2, code: '#002', name: '貼地滑鏟斷球', enName: 'HARDWOOD SLIDE RIP', tier: 'street', style: 'slide_swipe', duration: 0.42, trailColor: '#22d3ee', accentColor: '#cffafe' },
  { id: 3, code: '#003', name: '鬼影繞背神偷', enName: 'PHANTOM BACKSTAB', tier: 'pro', style: 'phantom_backstab', duration: 0.44, trailColor: '#38bdf8', accentColor: '#e0f2fe' },
  { id: 4, code: '#004', name: '分身殘影雙手夾抄', enName: 'TWIN CLONE STRIP', tier: 'insane', style: 'twin_clone_rip', duration: 0.46, trailColor: '#10b981', accentColor: '#a7f3d0' },
  { id: 5, code: '#005', name: '360° 旋風捲球斷', enName: 'CYCLONE SWEEP STEAL', tier: 'pro', style: 'tornado_snatch', duration: 0.44, trailColor: '#34d399', accentColor: '#d1fae5' },
  { id: 6, code: '#006', name: '萬磁引力吸球抄', enName: 'MAGNETIC BALL SNATCH', tier: 'insane', style: 'magnet_pull', duration: 0.45, trailColor: '#c084fc', accentColor: '#f5d0fe' },
  { id: 7, code: '#007', name: '雷光瞬移拔球', enName: 'THUNDER BLINK RIP', tier: 'insane', style: 'flash_step_steal', duration: 0.38, trailColor: '#facc15', accentColor: '#fef08a' },
  { id: 8, code: '#008', name: '飛撲空中截球', enName: 'SKY DIVE INTERCEPT', tier: 'pro', style: 'sky_intercept', duration: 0.46, trailColor: '#fb923c', accentColor: '#fed7aa' },
  { id: 9, code: '#009', name: '太極借力轉身奪球', enName: 'TAI-CHI SPIN STRIP', tier: 'mythic', style: 'judo_spin_strip', duration: 0.48, trailColor: '#22d3ee', accentColor: '#fde047' },
  { id: 10, code: '#010', name: '時間暫停神鬼抄截', enName: 'CHRONO ZERO STEAL', tier: 'mythic', style: 'time_freeze_pick', duration: 0.5, trailColor: '#a855f7', accentColor: '#22d3ee' },
];

export function getStealById(id: number): StealMoveDef {
  return STEAL_CATALOG[Math.max(0, Math.min(STEAL_CATALOG.length - 1, id - 1))];
}

export function pickRandomSteal(level: 'normal' | 'skill' | 'fire'): StealMoveDef {
  let pool = STEAL_CATALOG;
  if (level === 'fire') pool = STEAL_CATALOG.filter((m) => m.tier === 'mythic' || m.tier === 'insane');
  else if (level === 'skill') pool = STEAL_CATALOG.filter((m) => m.tier !== 'street');
  return pool[Math.floor(Math.random() * pool.length)] ?? STEAL_CATALOG[0];
}

const STEAL_UNLOCK_KEY = 'street_hoops_3v3_unlocked_steals_v1';

export function loadUnlockedStealIds(): number[] {
  try {
    const raw = localStorage.getItem(STEAL_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedSteal(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedStealIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(STEAL_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

export function evaluateStealChoreography(
  move: StealMoveDef,
  tRaw: number,
  dir: 1 | -1,
): StealPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  let offsetX = 0;
  let offsetY = 0;
  let z = 0;
  let bodyRotation = 0;
  let spinScaleX = 1;
  let showClone = false;
  let showVortex = false;
  let showMagnetBeam = false;

  switch (move.style) {
    case 'viper_poke':
      offsetX = dir * Math.sin(t * Math.PI) * 24;
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.32;
      break;
    case 'slide_swipe':
      offsetX = dir * Math.sin(t * Math.PI) * 38;
      bodyRotation = -dir * Math.sin(t * Math.PI) * 0.78;
      z = 4 * Math.sin(t * Math.PI);
      break;
    case 'phantom_backstab':
      offsetX = dir * Math.sin(t * Math.PI) * 32;
      offsetY = Math.sin(t * Math.PI * 2) * 24;
      showClone = t > 0.15 && t < 0.85;
      break;
    case 'twin_clone_rip':
      offsetX = dir * Math.sin(t * Math.PI) * 28;
      showClone = t > 0.1 && t < 0.9;
      z = Math.sin(t * Math.PI) * 18;
      break;
    case 'tornado_snatch':
      offsetX = dir * Math.sin(t * Math.PI) * 26;
      spinScaleX = Math.cos(t * Math.PI * 4);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      showVortex = t > 0.15 && t < 0.85;
      break;
    case 'magnet_pull':
      z = Math.sin(t * Math.PI) * 16;
      bodyRotation = -dir * Math.sin(t * Math.PI) * 0.22;
      showMagnetBeam = t > 0.15 && t < 0.85;
      break;
    case 'flash_step_steal':
      offsetX = t < 0.45 ? dir * (t / 0.45) * 44 : dir * (1 - (t - 0.45) / 0.55) * 44;
      showClone = true;
      break;
    case 'sky_intercept':
      offsetX = dir * Math.sin(t * Math.PI) * 36;
      z = Math.sin(t * Math.PI) * 48;
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.55;
      break;
    case 'judo_spin_strip':
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      offsetX = dir * Math.sin(t * Math.PI) * 22;
      bodyRotation = dir * Math.sin(t * Math.PI) * 0.45;
      showVortex = true;
      break;
    case 'time_freeze_pick':
      offsetX = dir * Math.sin(t * Math.PI) * 34;
      z = Math.sin(t * Math.PI) * 26;
      showClone = true;
      showMagnetBeam = t > 0.2 && t < 0.8;
      break;
  }

  return { offsetX, offsetY, z, bodyRotation, spinScaleX, showClone, showVortex, showMagnetBeam };
}
