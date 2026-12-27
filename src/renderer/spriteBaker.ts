import type { AppearanceGene, PlayerAction, PlayerData, TeamKit } from '../game/types';

export type SpritePoseKey =
  | 'idle'
  | 'run0'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'dribble'
  | 'crossover'
  | 'screen'
  | 'shoot'
  | 'dunk'
  | 'block'
  | 'broken'
  | 'celebrate';

export interface PlayerSpriteSet {
  poses: Record<SpritePoseKey, HTMLCanvasElement>;
  portrait: HTMLCanvasElement;
}

const SPRITE_W = 18;
const SPRITE_H = 28;
const PORTRAIT_SIZE = 24;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 0xff) * factor)));
  return `rgb(${r},${g},${b})`;
}

function drawHair(ctx: CanvasRenderingContext2D, gene: AppearanceGene, ox: number, oy: number): void {
  const h = gene.hair;
  const hi = shadeHex(h, 1.25);

  switch (gene.hairStyle) {
    case 'spiky':
      px(ctx, ox + 5, oy + 1, 8, 3, h);
      px(ctx, ox + 4, oy + 2, 2, 2, h);
      px(ctx, ox + 7, oy + 0, 2, 2, hi);
      px(ctx, ox + 10, oy + 0, 2, 2, h);
      px(ctx, ox + 12, oy + 1, 2, 2, hi);
      break;
    case 'headband':
      px(ctx, ox + 5, oy + 1, 8, 3, h);
      px(ctx, ox + 6, oy + 0, 5, 2, hi);
      px(ctx, ox + 5, oy + 3, 8, 1, gene.accent);
      px(ctx, ox + 3, oy + 3, 2, 2, gene.accent);
      break;
    case 'mohawk':
      px(ctx, ox + 7, oy + 0, 4, 3, h);
      px(ctx, ox + 8, oy + 0, 2, 2, hi);
      break;
    case 'ponytail':
      px(ctx, ox + 5, oy + 1, 8, 3, h);
      px(ctx, ox + 3, oy + 3, 2, 5, h);
      px(ctx, ox + 2, oy + 6, 2, 3, hi);
      px(ctx, ox + 4, oy + 3, 1, 1, gene.accent);
      break;
    case 'afro':
      px(ctx, ox + 3, oy + 0, 12, 4, h);
      px(ctx, ox + 4, oy + 1, 10, 3, h);
      px(ctx, ox + 6, oy + 1, 3, 1, hi);
      break;
    case 'visor':
      px(ctx, ox + 5, oy + 1, 8, 3, h);
      px(ctx, ox + 7, oy + 4, 6, 2, gene.accent);
      px(ctx, ox + 9, oy + 4, 2, 1, '#ffffff');
      break;
    case 'dreads':
      px(ctx, ox + 4, oy + 1, 10, 3, h);
      px(ctx, ox + 3, oy + 3, 2, 5, h);
      px(ctx, ox + 13, oy + 3, 2, 4, h);
      px(ctx, ox + 5, oy + 3, 8, 1, gene.accent);
      break;
    case 'slick':
    default:
      px(ctx, ox + 5, oy + 1, 8, 2, h);
      px(ctx, ox + 4, oy + 2, 3, 2, h);
      px(ctx, ox + 8, oy + 1, 4, 1, hi);
      break;
  }
}

function drawTankJersey(ctx: CanvasRenderingContext2D, kit: TeamKit, tx: number, ty: number, tw: number, th: number): void {
  px(ctx, tx, ty, tw, th, kit.primary);
  // Sleeveless tank collar cutout
  px(ctx, tx + 2, ty, tw - 4, 1, kit.trim);

  switch (kit.pattern) {
    case 'stripes':
      px(ctx, tx + 1, ty + 1, 2, th - 1, kit.secondary);
      px(ctx, tx + 5, ty + 1, 1, th - 1, kit.secondary);
      break;
    case 'sash':
      for (let i = 0; i < Math.min(tw, th); i++) {
        px(ctx, tx + i, ty + i, 2, 1, kit.secondary);
      }
      break;
    case 'flame':
      px(ctx, tx, ty + th - 2, tw, 2, kit.secondary);
      px(ctx, tx + 2, ty + th - 3, 4, 1, kit.secondary);
      break;
    case 'trim':
    case 'solid':
    default:
      px(ctx, tx, ty, 1, th, kit.secondary);
      px(ctx, tx + tw - 1, ty, 1, th, kit.secondary);
      break;
  }
}

function drawPlayerPose(player: PlayerData, kit: TeamKit, pose: SpritePoseKey): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(SPRITE_W, SPRITE_H);
  const gene = player.appearance;
  const outline = '#090d16';
  const skinDark = shadeHex(gene.skin, 0.82);

  // Hilarious ANKLE BROKEN pose (sitting flat on court with stars above head!)
  if (pose === 'broken') {
    px(ctx, 2, 16, 14, 10, outline);
    // Outstretched legs sitting on floor
    px(ctx, 10, 21, 5, 3, kit.shorts);
    px(ctx, 13, 22, 4, 3, gene.shoes);
    // Leaning torso
    drawTankJersey(ctx, kit, 4, 17, 7, 6);
    // Shocked head
    px(ctx, 4, 11, 8, 6, gene.skin);
    drawHair(ctx, gene, -1, 8);
    px(ctx, 8, 13, 1, 2, '#090d16');
    px(ctx, 10, 13, 1, 2, '#090d16');
    // Spinning dizzy stars!
    px(ctx, 3, 6, 2, 2, '#facc15');
    px(ctx, 8, 4, 2, 2, '#22d3ee');
    px(ctx, 13, 7, 2, 2, '#facc15');
    return canvas;
  }

  let bobY = 0;
  let lLegX = 5;
  let lLegY = 20;
  let rLegX = 10;
  let rLegY = 20;
  let leftArmUp = false;
  let rightArmUp = false;
  let armCrossed = false;
  let leanX = 0;

  switch (pose) {
    case 'run0':
      bobY = -1;
      lLegX = 3;
      rLegX = 11;
      rLegY = 19;
      break;
    case 'run1':
      bobY = 0;
      lLegX = 6;
      rLegX = 9;
      break;
    case 'run2':
      bobY = -1;
      lLegX = 10;
      lLegY = 19;
      rLegX = 4;
      break;
    case 'run3':
      bobY = 0;
      lLegX = 6;
      rLegX = 9;
      break;
    case 'dribble':
      bobY = 2; // athletic low streetball crouch!
      lLegX = 4;
      rLegX = 11;
      break;
    case 'crossover':
      bobY = 2;
      leanX = 2;
      lLegX = 3;
      rLegX = 12;
      break;
    case 'screen':
      bobY = 1;
      lLegX = 3;
      rLegX = 12;
      armCrossed = true;
      break;
    case 'shoot':
      bobY = -2;
      lLegX = 6;
      rLegX = 9;
      rightArmUp = true;
      break;
    case 'dunk':
      bobY = -3;
      lLegX = 3;
      lLegY = 19;
      rLegX = 11;
      rLegY = 18;
      leftArmUp = true;
      rightArmUp = true;
      break;
    case 'block':
      bobY = -3;
      lLegX = 5;
      rLegX = 10;
      leftArmUp = true;
      rightArmUp = true;
      break;
    case 'celebrate':
      bobY = -2;
      leftArmUp = true;
      rightArmUp = true;
      break;
    case 'idle':
    default:
      break;
  }

  // Dark silhouette outline
  px(ctx, 4 + leanX, 2 + bobY, 10, 9, outline);
  px(ctx, 4 + leanX, 10 + bobY, 10, 12, outline);

  // Legs + High-top Sneakers!
  px(ctx, lLegX, lLegY + bobY, 3, 4, gene.skin);
  px(ctx, lLegX, lLegY + 3 + bobY, 3, 1, '#ffffff'); // crew sock
  px(ctx, lLegX - 1, lLegY + 4 + bobY, 4, 3, gene.shoes);
  px(ctx, lLegX - 1, lLegY + 6 + bobY, 4, 1, '#ffffff'); // sole

  px(ctx, rLegX, rLegY + bobY, 3, 4, gene.skin);
  px(ctx, rLegX, rLegY + 3 + bobY, 3, 1, '#ffffff');
  px(ctx, rLegX, rLegY + 4 + bobY, 4, 3, gene.shoes);
  px(ctx, rLegX, rLegY + 6 + bobY, 4, 1, '#ffffff');

  // Baggy Streetball Shorts
  px(ctx, 4 + leanX, 16 + bobY, 10, 5, kit.shorts);
  px(ctx, 4 + leanX, 16 + bobY, 1, 5, kit.secondary);
  px(ctx, 13 + leanX, 16 + bobY, 1, 5, kit.secondary);

  // Sleeveless Basketball Jersey
  drawTankJersey(ctx, kit, 5 + leanX, 10 + bobY, 8, 7);

  // Arms (with optional shooting sleeve in accent color!)
  if (armCrossed) {
    px(ctx, 4, 12 + bobY, 10, 3, gene.skin);
    px(ctx, 6, 12 + bobY, 6, 2, gene.accent);
  } else {
    // Left arm
    if (leftArmUp) {
      px(ctx, 3 + leanX, 3 + bobY, 2, 8, gene.skin);
      px(ctx, 3 + leanX, 6 + bobY, 2, 3, gene.accent);
    } else {
      px(ctx, 3 + leanX, 11 + bobY, 2, 6, gene.skin);
      px(ctx, 3 + leanX, 13 + bobY, 2, 3, gene.accent);
    }
    // Right arm
    if (rightArmUp) {
      px(ctx, 13 + leanX, 2 + bobY, 2, 9, gene.skin);
      px(ctx, 13 + leanX, 5 + bobY, 2, 3, gene.accent);
    } else {
      px(ctx, 13 + leanX, 11 + bobY, 2, 6, gene.skin);
      if (pose === 'dribble') {
        px(ctx, 14 + leanX, 15 + bobY, 2, 2, gene.skin);
      }
    }
  }

  // Head
  px(ctx, 5 + leanX, 3 + bobY, 8, 7, gene.skin);
  px(ctx, 5 + leanX, 9 + bobY, 8, 1, skinDark);

  // Fierce eyes
  if (gene.hairStyle !== 'visor') {
    px(ctx, 8 + leanX, 5 + bobY, 1, 2, '#090d16');
    px(ctx, 11 + leanX, 5 + bobY, 1, 2, '#090d16');
    px(ctx, 8 + leanX, 5 + bobY, 1, 1, '#ffffff');
    px(ctx, 11 + leanX, 5 + bobY, 1, 1, '#ffffff');
  }

  drawHair(ctx, gene, leanX, bobY);
  return canvas;
}

export function bakePortraitCanvas(player: PlayerData, kit: TeamKit): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE);
  const gene = player.appearance;
  const skinDark = shadeHex(gene.skin, 0.82);

  px(ctx, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, '#0f172a');
  for (let i = 0; i < PORTRAIT_SIZE; i++) {
    px(ctx, i, (i + 5) % PORTRAIT_SIZE, 3, 2, shadeHex(kit.primary, 0.45));
  }

  // Sleeveless tank shoulders
  px(ctx, 2, 17, 20, 7, '#090d16');
  px(ctx, 3, 18, 4, 6, gene.skin);
  px(ctx, 17, 18, 4, 6, gene.skin);
  px(ctx, 6, 18, 12, 6, kit.primary);
  px(ctx, 9, 18, 6, 6, kit.secondary);
  px(ctx, 9, 17, 6, 3, gene.skin);
  px(ctx, 9, 18, 6, 1, skinDark);

  // Head
  px(ctx, 5, 4, 14, 14, '#090d16');
  px(ctx, 6, 5, 12, 12, gene.skin);
  px(ctx, 6, 15, 12, 2, skinDark);

  if (gene.hairStyle === 'visor') {
    px(ctx, 6, 9, 12, 4, '#090d16');
    px(ctx, 7, 10, 10, 2, gene.accent);
    px(ctx, 8, 10, 4, 1, '#ffffff');
  } else {
    px(ctx, 7, 9, 4, 1, gene.hair);
    px(ctx, 13, 9, 4, 1, gene.hair);
    px(ctx, 8, 10, 3, 3, '#ffffff');
    px(ctx, 13, 10, 3, 3, '#ffffff');
    px(ctx, 9, 10, 2, 3, '#0f172a');
    px(ctx, 14, 10, 2, 3, '#0f172a');
    px(ctx, 9, 10, 1, 1, gene.accent);
    px(ctx, 14, 10, 1, 1, gene.accent);
  }

  px(ctx, 10, 14, 4, 1, '#7c2d12');
  px(ctx, 13, 13, 1, 1, '#7c2d12');

  const h = gene.hair;
  const hi = shadeHex(h, 1.28);
  px(ctx, 5, 3, 14, 5, h);
  px(ctx, 7, 2, 10, 2, h);
  px(ctx, 8, 3, 5, 2, hi);

  if (gene.hairStyle === 'spiky') {
    px(ctx, 4, 1, 3, 4, h);
    px(ctx, 9, 0, 3, 4, hi);
    px(ctx, 14, 1, 3, 4, h);
    px(ctx, 17, 2, 3, 3, hi);
  } else if (gene.hairStyle === 'headband') {
    px(ctx, 5, 6, 14, 2, gene.accent);
    px(ctx, 18, 6, 4, 2, gene.accent);
  } else if (gene.hairStyle === 'mohawk') {
    px(ctx, 5, 4, 14, 2, gene.skin);
    px(ctx, 9, 0, 6, 6, h);
    px(ctx, 11, 1, 2, 4, hi);
  } else if (gene.hairStyle === 'ponytail') {
    px(ctx, 2, 6, 4, 10, h);
    px(ctx, 1, 10, 3, 6, hi);
  } else if (gene.hairStyle === 'afro') {
    px(ctx, 3, 1, 18, 7, h);
    px(ctx, 2, 3, 20, 6, h);
    px(ctx, 6, 2, 6, 2, hi);
  } else if (gene.hairStyle === 'dreads') {
    px(ctx, 3, 5, 3, 11, h);
    px(ctx, 18, 5, 3, 11, h);
    px(ctx, 5, 6, 14, 2, gene.accent);
  }

  return canvas;
}

export class SpriteBank {
  private cache = new Map<string, PlayerSpriteSet>();

  getPlayerSprites(player: PlayerData, kit: TeamKit): PlayerSpriteSet {
    const key = `${player.id}_${kit.primary}_${kit.secondary}_${kit.pattern}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const poses: Record<SpritePoseKey, HTMLCanvasElement> = {
      idle: drawPlayerPose(player, kit, 'idle'),
      run0: drawPlayerPose(player, kit, 'run0'),
      run1: drawPlayerPose(player, kit, 'run1'),
      run2: drawPlayerPose(player, kit, 'run2'),
      run3: drawPlayerPose(player, kit, 'run3'),
      dribble: drawPlayerPose(player, kit, 'dribble'),
      crossover: drawPlayerPose(player, kit, 'crossover'),
      screen: drawPlayerPose(player, kit, 'screen'),
      shoot: drawPlayerPose(player, kit, 'shoot'),
      dunk: drawPlayerPose(player, kit, 'dunk'),
      block: drawPlayerPose(player, kit, 'block'),
      broken: drawPlayerPose(player, kit, 'broken'),
      celebrate: drawPlayerPose(player, kit, 'celebrate'),
    };
    const portrait = bakePortraitCanvas(player, kit);
    const set: PlayerSpriteSet = { poses, portrait };
    this.cache.set(key, set);
    return set;
  }

  resolvePose(action: PlayerAction, animTime: number): SpritePoseKey {
    switch (action) {
      case 'run': {
        const frame = Math.floor(animTime * 11) % 4;
        return (`run${frame}`) as SpritePoseKey;
      }
      case 'dribble':
        return Math.floor(animTime * 9) % 2 === 0 ? 'dribble' : 'run0';
      case 'crossover':
        return 'crossover';
      case 'screen_set':
        return 'screen';
      case 'jump_shot':
        return 'shoot';
      case 'dunk_flight':
        return 'dunk';
      case 'block_jump':
      case 'steal_swipe':
        return 'block';
      case 'ankle_broken':
        return 'broken';
      case 'celebrate':
        return Math.floor(animTime * 8) % 2 === 0 ? 'celebrate' : 'run0';
      case 'idle':
      default:
        return Math.floor(animTime * 2.5) % 2 === 0 ? 'idle' : 'run1';
    }
  }
}

export const sharedSpriteBank = new SpriteBank();
