import type { AppearanceGene, PlayerAction, PlayerData, TeamKit } from '../game/types';

export type SpritePoseKey =
  | 'idle'
  | 'run0'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'kick'
  | 'slide'
  | 'header'
  | 'dive'
  | 'celebrate'
  | 'knockback';

export interface PlayerSpriteSet {
  poses: Record<SpritePoseKey, HTMLCanvasElement>;
  portrait: HTMLCanvasElement;
}

const SPRITE_W = 16;
const SPRITE_H = 24;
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

function drawHair(
  ctx: CanvasRenderingContext2D,
  gene: AppearanceGene,
  ox: number,
  oy: number,
): void {
  const h = gene.hair;
  const hi = shadeHex(h, 1.25);

  switch (gene.hairStyle) {
    case 'spiky':
      px(ctx, ox + 4, oy + 1, 8, 3, h);
      px(ctx, ox + 3, oy + 2, 2, 2, h);
      px(ctx, ox + 6, oy + 0, 2, 2, hi);
      px(ctx, ox + 9, oy + 0, 2, 2, h);
      px(ctx, ox + 11, oy + 1, 2, 2, hi);
      break;
    case 'headband':
      px(ctx, ox + 4, oy + 1, 8, 3, h);
      px(ctx, ox + 5, oy + 0, 5, 2, hi);
      px(ctx, ox + 4, oy + 3, 8, 1, gene.accent);
      px(ctx, ox + 2, oy + 3, 2, 2, gene.accent); // fluttering headband tail!
      break;
    case 'mohawk':
      px(ctx, ox + 6, oy + 0, 4, 3, h);
      px(ctx, ox + 7, oy + 0, 2, 2, hi);
      px(ctx, ox + 5, oy + 2, 6, 1, shadeHex(h, 0.7));
      break;
    case 'ponytail':
      px(ctx, ox + 4, oy + 1, 8, 3, h);
      px(ctx, ox + 2, oy + 3, 2, 4, h);
      px(ctx, ox + 1, oy + 5, 2, 3, hi);
      px(ctx, ox + 3, oy + 3, 1, 1, gene.accent);
      break;
    case 'afro':
      px(ctx, ox + 3, oy + 0, 10, 4, h);
      px(ctx, ox + 2, oy + 1, 12, 3, h);
      px(ctx, ox + 5, oy + 1, 3, 1, hi);
      break;
    case 'visor':
      px(ctx, ox + 4, oy + 1, 8, 3, h);
      px(ctx, ox + 6, oy + 4, 6, 2, gene.accent); // cool neon visor!
      px(ctx, ox + 8, oy + 4, 2, 1, '#ffffff');
      break;
    case 'bob':
      px(ctx, ox + 3, oy + 1, 10, 3, h);
      px(ctx, ox + 3, oy + 3, 2, 4, h);
      px(ctx, ox + 11, oy + 3, 1, 3, h);
      break;
    case 'slick':
    default:
      px(ctx, ox + 4, oy + 1, 8, 2, h);
      px(ctx, ox + 3, oy + 2, 3, 2, h);
      px(ctx, ox + 7, oy + 1, 4, 1, hi);
      break;
  }
}

function drawJerseyPattern(
  ctx: CanvasRenderingContext2D,
  kit: TeamKit,
  isGk: boolean,
  tx: number,
  ty: number,
  tw: number,
  th: number,
): void {
  const pri = isGk ? kit.gkPrimary : kit.primary;
  const sec = isGk ? kit.gkSecondary : kit.secondary;
  px(ctx, tx, ty, tw, th, pri);

  if (isGk) {
    px(ctx, tx, ty + 1, tw, 1, sec);
    px(ctx, tx + 2, ty + 3, 2, 2, sec);
    return;
  }

  switch (kit.pattern) {
    case 'stripes':
      px(ctx, tx + 1, ty, 2, th, sec);
      px(ctx, tx + 5, ty, 1, th, sec);
      break;
    case 'hoops':
      px(ctx, tx, ty + 1, tw, 2, sec);
      px(ctx, tx, ty + 4, tw, 1, sec);
      break;
    case 'sash':
      for (let i = 0; i < Math.min(tw, th); i++) {
        px(ctx, tx + i, ty + i, 2, 1, sec);
      }
      break;
    case 'chevron':
      px(ctx, tx, ty + 1, 2, 1, sec);
      px(ctx, tx + 2, ty + 2, 3, 1, sec);
      px(ctx, tx + 5, ty + 1, 2, 1, sec);
      break;
    case 'solid':
    default:
      px(ctx, tx, ty, tw, 1, sec);
      break;
  }
}

function drawPlayerPose(
  player: PlayerData,
  kit: TeamKit,
  pose: SpritePoseKey,
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(SPRITE_W, SPRITE_H);
  const gene = player.appearance;
  const isGk = player.role === 'GK';
  const outline = '#090d16';
  const skinShadow = shadeHex(gene.skin, 0.82);
  const pri = isGk ? kit.gkPrimary : kit.primary;

  // Horizontal diving pose for GK or Slide Tackle!
  if (pose === 'dive' || pose === 'slide') {
    const isDive = pose === 'dive';
    // Outstretched horizontal body
    px(ctx, 1, 11, 14, 7, outline);
    // Boots/Legs left
    px(ctx, 1, 13, 3, 3, gene.boots);
    px(ctx, 4, 13, 2, 3, kit.shorts);
    // Torso
    drawJerseyPattern(ctx, kit, isGk, 6, 12, 5, 5);
    // Head right
    px(ctx, 10, 9, 5, 5, gene.skin);
    px(ctx, 13, 11, 1, 1, outline); // eye
    px(ctx, 10, 8, 5, 2, gene.hair);
    // Outstretched arms/gloves or sliding leg
    if (isDive) {
      px(ctx, 13, 12, 3, 3, '#ffffff'); // goalkeeper gloves!
      px(ctx, 14, 12, 2, 2, kit.gkSecondary);
    } else {
      // Extended forward tackling boot!
      px(ctx, 11, 15, 4, 2, kit.socks);
      px(ctx, 13, 14, 3, 3, gene.boots);
    }
    return canvas;
  }

  // Standard vertical pose offsets
  let bobY = 0;
  let leftLegX = 5;
  let leftLegY = 17;
  let rightLegX = 9;
  let rightLegY = 17;
  let armOffsetY = 0;
  let kickFront = false;
  let armsUp = false;

  switch (pose) {
    case 'run0':
      bobY = -1;
      leftLegX = 3;
      leftLegY = 17;
      rightLegX = 10;
      rightLegY = 16;
      armOffsetY = -1;
      break;
    case 'run1':
      bobY = 0;
      leftLegX = 5;
      leftLegY = 17;
      rightLegX = 8;
      rightLegY = 17;
      break;
    case 'run2':
      bobY = -1;
      leftLegX = 9;
      leftLegY = 16;
      rightLegX = 4;
      rightLegY = 17;
      armOffsetY = 1;
      break;
    case 'run3':
      bobY = 0;
      leftLegX = 6;
      leftLegY = 17;
      rightLegX = 8;
      rightLegY = 17;
      break;
    case 'kick':
      bobY = -1;
      leftLegX = 4;
      leftLegY = 17;
      rightLegX = 11;
      rightLegY = 14;
      kickFront = true;
      break;
    case 'header':
      bobY = -3;
      leftLegX = 4;
      leftLegY = 15;
      rightLegX = 9;
      rightLegY = 16;
      armsUp = true;
      break;
    case 'celebrate':
      bobY = -2;
      armsUp = true;
      break;
    case 'knockback':
      bobY = 1;
      leftLegX = 4;
      rightLegX = 10;
      armsUp = true;
      break;
    case 'idle':
    default:
      break;
  }

  // Soft pixel outline silhouette behind head + body
  px(ctx, 3, 2 + bobY, 10, 8, outline);
  px(ctx, 3, 9 + bobY, 10, 9, outline);

  // Back leg
  px(ctx, leftLegX, leftLegY + bobY, 3, 3, kit.socks);
  px(ctx, leftLegX, leftLegY + 3 + bobY, 3, 2, gene.boots);
  // Front leg
  px(ctx, rightLegX, rightLegY + bobY, 3, 3, kit.socks);
  px(ctx, rightLegX + (kickFront ? 1 : 0), rightLegY + 3 + bobY, 3, 2, gene.boots);

  // Shorts
  px(ctx, 4, 15 + bobY, 8, 3, kit.shorts);

  // Torso jersey
  drawJerseyPattern(ctx, kit, isGk, 4, 9 + bobY, 8, 6);

  // Arms
  if (armsUp) {
    px(ctx, 2, 5 + bobY, 2, 5, pri);
    px(ctx, 2, 4 + bobY, 2, 2, isGk ? '#ffffff' : gene.skin);
    px(ctx, 12, 5 + bobY, 2, 5, pri);
    px(ctx, 12, 4 + bobY, 2, 2, isGk ? '#ffffff' : gene.skin);
  } else {
    px(ctx, 2, 10 + bobY + armOffsetY, 2, 4, pri);
    px(ctx, 2, 13 + bobY + armOffsetY, 2, 2, isGk ? '#ffffff' : gene.skin);
    px(ctx, 12, 10 + bobY - armOffsetY, 2, 4, pri);
    px(ctx, 12, 13 + bobY - armOffsetY, 2, 2, isGk ? '#ffffff' : gene.skin);
  }

  // Head
  px(ctx, 4, 3 + bobY, 8, 6, gene.skin);
  px(ctx, 4, 8 + bobY, 8, 1, skinShadow);

  // Fierce pixel anime eyes (facing right by default!)
  if (gene.hairStyle !== 'visor') {
    px(ctx, 7, 5 + bobY, 1, 2, '#0f172a');
    px(ctx, 10, 5 + bobY, 1, 2, '#0f172a');
    px(ctx, 7, 5 + bobY, 1, 1, '#ffffff');
    px(ctx, 10, 5 + bobY, 1, 1, '#ffffff');
  }

  // Hair & accessories
  drawHair(ctx, gene, 0, bobY);

  // Knockback comic star!
  if (pose === 'knockback') {
    px(ctx, 12, 1, 2, 2, '#facc15');
    px(ctx, 1, 2, 2, 2, '#38bdf8');
  }

  return canvas;
}

export function bakePortraitCanvas(player: PlayerData, kit: TeamKit): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE);
  const gene = player.appearance;
  const isGk = player.role === 'GK';
  const pri = isGk ? kit.gkPrimary : kit.primary;
  const sec = isGk ? kit.gkSecondary : kit.secondary;
  const skinDark = shadeHex(gene.skin, 0.82);

  // Dynamic backdrop
  px(ctx, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, '#0f172a');
  // Diagonal accent stripe in background
  for (let i = 0; i < PORTRAIT_SIZE; i++) {
    px(ctx, i, (i + 6) % PORTRAIT_SIZE, 3, 2, shadeHex(pri, 0.45));
  }

  // Shoulders / Jersey collar
  px(ctx, 2, 17, 20, 7, '#090d16');
  px(ctx, 3, 18, 18, 6, pri);
  px(ctx, 8, 18, 8, 6, sec);
  px(ctx, 9, 17, 6, 3, gene.skin); // neck
  px(ctx, 9, 18, 6, 1, skinDark);

  // Head silhouette & face
  px(ctx, 5, 4, 14, 14, '#090d16');
  px(ctx, 6, 5, 12, 12, gene.skin);
  px(ctx, 6, 15, 12, 2, skinDark);

  // Intense anime eyes + brows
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
  // Confident smirk
  px(ctx, 10, 14, 4, 1, '#7c2d12');
  px(ctx, 13, 13, 1, 1, '#7c2d12');

  // Detailed Hair on 24x24 portrait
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
    px(ctx, 19, 8, 3, 2, shadeHex(gene.accent, 0.85));
  } else if (gene.hairStyle === 'mohawk') {
    px(ctx, 5, 4, 14, 2, gene.skin);
    px(ctx, 9, 0, 6, 6, h);
    px(ctx, 11, 1, 2, 4, hi);
  } else if (gene.hairStyle === 'ponytail') {
    px(ctx, 2, 6, 4, 10, h);
    px(ctx, 1, 10, 3, 6, hi);
    px(ctx, 4, 6, 2, 2, gene.accent);
  } else if (gene.hairStyle === 'afro') {
    px(ctx, 3, 1, 18, 7, h);
    px(ctx, 2, 3, 20, 6, h);
    px(ctx, 6, 2, 6, 2, hi);
  } else if (gene.hairStyle === 'bob') {
    px(ctx, 4, 6, 3, 9, h);
    px(ctx, 17, 6, 3, 9, h);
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
      kick: drawPlayerPose(player, kit, 'kick'),
      slide: drawPlayerPose(player, kit, 'slide'),
      header: drawPlayerPose(player, kit, 'header'),
      dive: drawPlayerPose(player, kit, 'dive'),
      celebrate: drawPlayerPose(player, kit, 'celebrate'),
      knockback: drawPlayerPose(player, kit, 'knockback'),
    };
    const portrait = bakePortraitCanvas(player, kit);
    const set: PlayerSpriteSet = { poses, portrait };
    this.cache.set(key, set);
    return set;
  }

  resolvePose(action: PlayerAction, animTime: number): SpritePoseKey {
    switch (action) {
      case 'run':
      case 'dribble': {
        const frame = Math.floor(animTime * 11) % 4;
        return (`run${frame}`) as SpritePoseKey;
      }
      case 'kick_windup':
      case 'kick_strike':
        return 'kick';
      case 'slide_tackle':
        return 'slide';
      case 'header_jump':
        return 'header';
      case 'gk_dive':
        return 'dive';
      case 'celebrate':
        return Math.floor(animTime * 7) % 2 === 0 ? 'celebrate' : 'run0';
      case 'knockback':
        return 'knockback';
      case 'idle':
      default:
        return Math.floor(animTime * 2.5) % 2 === 0 ? 'idle' : 'run1';
    }
  }
}

export const sharedSpriteBank = new SpriteBank();
