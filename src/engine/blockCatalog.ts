export type BlockTier = 'street' | 'pro' | 'insane' | 'mythic';

export type BlockStyle =
  | 'volleyball_spike'
  | 'two_hand_snatch'
  | 'cyclone_360_swat'
  | 'meteor_hammer_swat'
  | 'jetpack_chasedown'
  | 'thunder_palm'
  | 'vault_over_reject'
  | 'twin_mirage_wall'
  | 'blackhole_absorb'
  | 'backboard_shatter_block';

export interface BlockMoveDef {
  id: number; // 1..10
  code: string; // #001..#010
  name: string;
  enName: string;
  tier: BlockTier;
  style: BlockStyle;
  duration: number;
  trailColor: string;
  accentColor: string;
}

export interface BlockPoseEval {
  offsetX: number;
  z: number;
  bodyRotation: number;
  spinScaleX: number;
  showShockRing: boolean;
  showClone: boolean;
  showVortex: boolean;
  showLightning: boolean;
}

export const BLOCK_CATALOG: BlockMoveDef[] = [
  { id: 1, code: '#001', name: '排球扣殺釘板帽', enName: 'VOLLEYBALL SPIKE SWAT', tier: 'street', style: 'volleyball_spike', duration: 0.48, trailColor: '#10b981', accentColor: '#a7f3d0' },
  { id: 2, code: '#002', name: '雙手空中直接抓帽', enName: 'MIDAIR SNATCH BLOCK', tier: 'pro', style: 'two_hand_snatch', duration: 0.5, trailColor: '#34d399', accentColor: '#ffffff' },
  { id: 3, code: '#003', name: '360° 旋風迴旋扇飛', enName: '360 CYCLONE REJECT', tier: 'pro', style: 'cyclone_360_swat', duration: 0.52, trailColor: '#22d3ee', accentColor: '#cffafe' },
  { id: 4, code: '#004', name: '流星重錘砸帽', enName: 'METEOR HAMMER BLOCK', tier: 'insane', style: 'meteor_hammer_swat', duration: 0.54, trailColor: '#f97316', accentColor: '#fde047' },
  { id: 5, code: '#005', name: '噴射追魂飛天帽', enName: 'JETPACK CHASEDOWN', tier: 'insane', style: 'jetpack_chasedown', duration: 0.54, trailColor: '#38bdf8', accentColor: '#e0f2fe' },
  { id: 6, code: '#006', name: '雷霆神掌電光封蓋', enName: 'THUNDER PALM REJECT', tier: 'insane', style: 'thunder_palm', duration: 0.52, trailColor: '#facc15', accentColor: '#fef08a' },
  { id: 7, code: '#007', name: '凌空翻越頭頂大帽', enName: 'SKY VAULT REJECTION', tier: 'pro', style: 'vault_over_reject', duration: 0.56, trailColor: '#14b8a6', accentColor: '#99f6e4' },
  { id: 8, code: '#008', name: '雙重殘影銅牆鐵帽', enName: 'TWIN MIRAGE FORTRESS', tier: 'insane', style: 'twin_mirage_wall', duration: 0.52, trailColor: '#059669', accentColor: '#6ee7b7' },
  { id: 9, code: '#009', name: '黑洞引力吞噬封蓋', enName: 'BLACKHOLE GRAVITY BLOCK', tier: 'mythic', style: 'blackhole_absorb', duration: 0.58, trailColor: '#a855f7', accentColor: '#f0abfc' },
  { id: 10, code: '#010', name: '震碎籃板天帝大帽', enName: 'SHATTER SKY REJECTION', tier: 'mythic', style: 'backboard_shatter_block', duration: 0.6, trailColor: '#ef4444', accentColor: '#fde047' },
];

export function getBlockById(id: number): BlockMoveDef {
  return BLOCK_CATALOG[Math.max(0, Math.min(BLOCK_CATALOG.length - 1, id - 1))];
}

export function pickRandomBlock(level: 'normal' | 'skill' | 'fire'): BlockMoveDef {
  let pool = BLOCK_CATALOG;
  if (level === 'fire') pool = BLOCK_CATALOG.filter((m) => m.tier === 'mythic' || m.tier === 'insane');
  else if (level === 'skill') pool = BLOCK_CATALOG.filter((m) => m.tier !== 'street');
  return pool[Math.floor(Math.random() * pool.length)] ?? BLOCK_CATALOG[0];
}

const BLOCK_UNLOCK_KEY = 'street_hoops_3v3_unlocked_blocks_v1';

export function loadUnlockedBlockIds(): number[] {
  try {
    const raw = localStorage.getItem(BLOCK_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedBlock(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedBlockIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(BLOCK_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

export function evaluateBlockChoreography(
  move: BlockMoveDef,
  tRaw: number,
  dir: 1 | -1,
): BlockPoseEval {
  const t = Math.max(0, Math.min(1, tRaw));
  const arc = Math.sin(t * Math.PI);
  let offsetX = 0;
  let z = arc * 68;
  let bodyRotation = 0;
  let spinScaleX = 1;
  let showShockRing = t > 0.35 && t < 0.72;
  let showClone = false;
  let showVortex = false;
  let showLightning = false;

  switch (move.style) {
    case 'volleyball_spike':
      z = arc * 78;
      bodyRotation = dir * arc * 0.42;
      break;
    case 'two_hand_snatch':
      z = arc * 86;
      bodyRotation = -dir * arc * 0.18;
      break;
    case 'cyclone_360_swat':
      z = arc * 82;
      spinScaleX = Math.cos(t * Math.PI * 2);
      if (Math.abs(spinScaleX) < 0.22) spinScaleX = spinScaleX >= 0 ? 0.22 : -0.22;
      showVortex = true;
      break;
    case 'meteor_hammer_swat':
      z = arc * 104;
      bodyRotation = dir * Math.sin(t * Math.PI * 1.4) * 0.58;
      break;
    case 'jetpack_chasedown':
      offsetX = dir * arc * 42;
      z = arc * 96;
      bodyRotation = dir * arc * 0.48;
      showClone = true;
      break;
    case 'thunder_palm':
      z = arc * 88;
      showLightning = t > 0.3 && t < 0.75;
      break;
    case 'vault_over_reject':
      offsetX = dir * arc * 32;
      z = arc * 112;
      bodyRotation = dir * t * Math.PI * 2;
      break;
    case 'twin_mirage_wall':
      z = arc * 84;
      showClone = true;
      break;
    case 'blackhole_absorb':
      z = arc * 92;
      showVortex = true;
      showShockRing = true;
      break;
    case 'backboard_shatter_block':
      z = arc * 118;
      bodyRotation = dir * arc * 0.5;
      showLightning = t > 0.28 && t < 0.78;
      showShockRing = true;
      break;
  }

  return { offsetX, z, bodyRotation, spinScaleX, showShockRing, showClone, showVortex, showLightning };
}
