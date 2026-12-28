import type {
  BodyBuild,
  EyewearId,
  FaceTrait,
  HeadgearId,
  PlayerAction,
  PlayerData,
  TeamKit,
} from '../game/types';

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

export type FaceMood = 'normal' | 'hype' | 'shocked' | 'smirk';

export interface BodyPoseFrame {
  canvas: HTMLCanvasElement;
  neckX: number; // anchor in body-canvas px (origin = center bottom)
  neckY: number;
  headTilt: number; // subtle radians
}

export interface PlayerSpriteSet {
  bodies: Record<SpritePoseKey, BodyPoseFrame>;
  heads: Record<FaceMood, HTMLCanvasElement>;
  portrait: HTMLCanvasElement;
}

const BODY_W = 32;
const BODY_H = 30;
const HEAD_W = 32;
const HEAD_H = 30;
const PORTRAIT_SIZE = 48;

// Compact 3x5 pixel bitmap font for crisp jersey chest numbers!
const DIGIT_GLYPHS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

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

function drawPixelNumber(
  ctx: CanvasRenderingContext2D,
  num: number,
  centerX: number,
  topY: number,
  color: string,
  outlineColor: string,
): void {
  const text = String(num);
  const totalW = text.length * 4 - 1;
  const startX = Math.round(centerX - totalW / 2);

  for (let i = 0; i < text.length; i++) {
    const glyph = DIGIT_GLYPHS[text[i]];
    if (!glyph) continue;
    const gx = startX + i * 4;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (glyph[r][c] === '1') {
          px(ctx, gx + c, topY + r + 1, 1, 1, outlineColor);
        }
      }
    }
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (glyph[r][c] === '1') {
          px(ctx, gx + c, topY + r, 1, 1, color);
        }
      }
    }
  }
}

function resolveBuild(player: PlayerData): BodyBuild {
  if (player.appearance.build) return player.appearance.build;
  if (player.role === 'BIG') return 'tank';
  if (player.role === 'PG') return 'lean';
  return 'athletic';
}

export function resolveFaceTrait(player: PlayerData): FaceTrait {
  return player.appearance.faceTrait ?? 'none';
}

export function resolveHeadgear(player: PlayerData): HeadgearId {
  if (player.appearance.headgear) return player.appearance.headgear;
  if (player.appearance.hairStyle === 'headband') return 'ninja_bandana';
  return 'none';
}

export function resolveEyewear(player: PlayerData): EyewearId {
  if (player.appearance.eyewear) return player.appearance.eyewear;
  const trait = resolveFaceTrait(player);
  if (trait === 'goggles') return 'rec_specs';
  if (trait === 'sunglasses') return 'dark_shades';
  if (player.appearance.hairStyle === 'visor') return 'cyber_visor';
  return 'none';
}

// ============================================================
// 1. EXPRESSIVE NBA JAM BIG-HEAD BAKER (32x30 px!)
//    Supports 22 Hairstyles + 13 Headgear + 10 Eyewear + 11 Face Traits!
// ============================================================

function drawBigHead(player: PlayerData, mood: FaceMood): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(HEAD_W, HEAD_H);
  const gene = player.appearance;
  const trait = resolveFaceTrait(player);
  const headgear = resolveHeadgear(player);
  const eyewear = resolveEyewear(player);
  const isFemale = gene.gender === 'female';

  const outline = '#090d16';
  const skinHi = shadeHex(gene.skin, 1.16);
  const skinMid = gene.skin;
  const skinSh = shadeHex(gene.skin, 0.78);
  const skinDeep = shadeHex(gene.skin, 0.62);
  const hairHi = shadeHex(gene.hair, 1.32);
  const hairMid = gene.hair;
  const hairSh = shadeHex(gene.hair, 0.68);
  const accHi = shadeHex(gene.accent, 1.24);
  const accSh = shadeHex(gene.accent, 0.7);

  const hatCoversCrown =
    headgear === 'beanie' ||
    headgear === 'bucket_hat' ||
    headgear === 'snapback_cap' ||
    headgear === 'backwards_cap' ||
    headgear === 'durag';

  // ---- LAYER 1: BACK HAIR (Behind Skull) ----
  if (gene.hairStyle === 'afro') {
    px(ctx, 4, 2, 24, 18, outline);
    px(ctx, 2, 5, 28, 12, outline);
    px(ctx, 5, 3, 22, 16, hairMid);
    px(ctx, 3, 6, 26, 10, hairMid);
    px(ctx, 7, 4, 10, 4, hairHi);
    px(ctx, 5, 7, 5, 3, hairHi);
    px(ctx, 19, 12, 7, 4, hairSh);
    px(ctx, 4, 13, 5, 3, hairSh);
  } else if (gene.hairStyle === 'ponytail') {
    px(ctx, 0, 5, 10, 17, outline);
    px(ctx, 1, 6, 8, 15, hairMid);
    px(ctx, 2, 7, 4, 9, hairHi);
    px(ctx, 4, 15, 4, 6, hairSh);
    px(ctx, 5, 6, 4, 4, outline);
    px(ctx, 6, 7, 3, 2, gene.accent);
  } else if (gene.hairStyle === 'twin_buns') {
    if (!hatCoversCrown) {
      px(ctx, 2, 1, 9, 9, outline);
      px(ctx, 3, 2, 7, 7, hairMid);
      px(ctx, 4, 3, 3, 3, hairHi);
      px(ctx, 21, 1, 9, 9, outline);
      px(ctx, 22, 2, 7, 7, hairMid);
      px(ctx, 23, 3, 3, 3, hairHi);
      px(ctx, 4, 8, 5, 2, gene.accent);
      px(ctx, 23, 8, 5, 2, gene.accent);
    }
    px(ctx, 1, 9, 3, 6, gene.accent);
  } else if (gene.hairStyle === 'twin_tails') {
    // High energetic double tails flying out on both sides!
    px(ctx, 0, 7, 9, 17, outline);
    px(ctx, 1, 8, 7, 15, hairMid);
    px(ctx, 2, 9, 3, 9, hairHi);
    px(ctx, 4, 17, 3, 5, hairSh);
    px(ctx, 23, 7, 9, 16, outline);
    px(ctx, 24, 8, 7, 14, hairMid);
    px(ctx, 25, 9, 3, 8, hairHi);
    px(ctx, 27, 16, 3, 5, hairSh);
    // Bright twin scrunchies
    px(ctx, 4, 8, 4, 3, gene.accent);
    px(ctx, 24, 8, 4, 3, gene.accent);
  } else if (gene.hairStyle === 'sleek_bob') {
    px(ctx, 4, 7, 24, 17, outline);
    px(ctx, 5, 8, 22, 15, hairMid);
    px(ctx, 6, 9, 5, 10, hairHi);
    px(ctx, 21, 13, 5, 9, hairSh);
  } else if (gene.hairStyle === 'long_waves') {
    // Flowing shoulder-length wavy hair framing both sides down to chin/collar!
    px(ctx, 2, 8, 28, 20, outline);
    px(ctx, 3, 9, 26, 18, hairMid);
    px(ctx, 4, 10, 4, 14, hairHi);
    px(ctx, 24, 10, 4, 12, hairHi);
    px(ctx, 3, 21, 5, 6, hairSh);
    px(ctx, 24, 21, 5, 6, hairSh);
    // Wavy sculpted notches
    px(ctx, 2, 16, 2, 3, outline);
    px(ctx, 28, 17, 2, 3, outline);
  } else if (gene.hairStyle === 'mullet') {
    // Feathered retro street mullet behind the neck!
    px(ctx, 2, 13, 8, 14, outline);
    px(ctx, 3, 14, 6, 12, hairMid);
    px(ctx, 4, 15, 2, 7, hairHi);
    px(ctx, 2, 22, 3, 4, hairSh);
    px(ctx, 6, 20, 3, 6, hairSh);
  } else if (gene.hairStyle === 'dreads') {
    px(ctx, 3, 8, 6, 17, outline);
    px(ctx, 23, 8, 6, 15, outline);
    px(ctx, 4, 9, 4, 15, hairMid);
    px(ctx, 24, 9, 4, 13, hairMid);
    px(ctx, 5, 11, 1, 11, hairSh);
    px(ctx, 26, 11, 1, 9, hairSh);
    px(ctx, 4, 21, 2, 2, gene.accent);
    px(ctx, 6, 22, 2, 2, '#facc15');
    px(ctx, 25, 20, 2, 2, gene.accent);
  } else if (gene.hairStyle === 'cornrows') {
    // Sleek braided rear tails with metallic beads
    px(ctx, 3, 12, 5, 13, outline);
    px(ctx, 4, 13, 3, 11, hairMid);
    px(ctx, 5, 14, 1, 9, hairSh);
    px(ctx, 4, 22, 2, 2, gene.accent);
    px(ctx, 6, 20, 2, 2, '#facc15');
  } else if (gene.hairStyle === 'braided_crown') {
    // Elegant side braid falling beside left ear
    px(ctx, 3, 11, 5, 14, outline);
    px(ctx, 4, 12, 3, 12, hairMid);
    px(ctx, 4, 14, 2, 1, hairHi);
    px(ctx, 5, 17, 2, 1, hairHi);
    px(ctx, 4, 20, 2, 1, hairHi);
    px(ctx, 4, 23, 3, 2, gene.accent);
  }

  // ---- LAYER 2: SCULPTED NBA JAM BIG-HEAD SKULL & JAW ----
  px(ctx, 7, 7, 18, 19, outline);
  px(ctx, 6, 9, 20, 15, outline);
  px(ctx, 9, 25, 14, 2, outline);

  // Left ear (with optional gold hoop earring!)
  px(ctx, 5, 15, 3, 5, outline);
  px(ctx, 6, 16, 2, 3, skinSh);
  if (trait === 'earring') {
    px(ctx, 5, 19, 3, 3, '#facc15');
    px(ctx, 6, 20, 1, 1, outline);
  }

  // Main face fill with 3-tone cel shading
  px(ctx, 8, 8, 16, 17, skinMid);
  px(ctx, 7, 10, 18, 13, skinMid);
  px(ctx, 10, 24, 12, 2, skinMid);

  // Forehead & cheek warm highlight
  px(ctx, 10, 9, 10, 3, skinHi);
  px(ctx, 19, 17, 4, 2, skinHi);
  px(ctx, 10, 17, 3, 2, skinHi);

  // Deep jawline & cheek shadow
  px(ctx, 7, 19, 3, 4, skinSh);
  px(ctx, 8, 22, 15, 2, skinSh);
  px(ctx, 10, 24, 12, 2, skinSh);
  px(ctx, 12, 25, 8, 1, skinDeep);

  // Nose bridge + highlight
  px(ctx, 17, 16, 2, 3, skinSh);
  px(ctx, 17, 16, 1, 2, skinHi);

  // ---- LAYER 3: EXPRESSIVE EYES & MOUTH PER MOOD ----
  if (mood === 'shocked') {
    px(ctx, 10, 13, 5, 5, '#ffffff');
    px(ctx, 11, 14, 1, 1, outline);
    px(ctx, 13, 14, 1, 1, outline);
    px(ctx, 12, 15, 1, 1, outline);
    px(ctx, 11, 16, 1, 1, outline);
    px(ctx, 13, 16, 1, 1, outline);
    px(ctx, 18, 13, 5, 5, '#ffffff');
    px(ctx, 19, 14, 1, 1, outline);
    px(ctx, 21, 14, 1, 1, outline);
    px(ctx, 20, 15, 1, 1, outline);
    px(ctx, 19, 16, 1, 1, outline);
    px(ctx, 21, 16, 1, 1, outline);
    px(ctx, 14, 20, 5, 4, outline);
    px(ctx, 15, 21, 3, 2, '#ef4444');
    px(ctx, 24, 11, 3, 5, '#38bdf8');
    px(ctx, 25, 12, 1, 2, '#ffffff');
  } else {
    const isHype = mood === 'hype';
    const isSmirk = mood === 'smirk';

    px(ctx, 10, 12, 5, 2, hairSh);
    px(ctx, 14, 13, 2, 1, hairSh);
    px(ctx, 18, 12, 5, 2, hairSh);
    px(ctx, 18, 13, 2, 1, hairSh);

    const eyeGlow = isHype ? '#facc15' : gene.accent;
    px(ctx, 10, 14, 5, 4, '#ffffff');
    px(ctx, 12, 14, 3, 4, outline);
    px(ctx, 13, 15, 2, 2, isHype ? '#ff4d2e' : eyeGlow);
    px(ctx, 12, 14, 1, 1, '#ffffff');

    px(ctx, 18, 14, 5, 4, '#ffffff');
    px(ctx, 20, 14, 3, 4, outline);
    px(ctx, 21, 15, 2, 2, isHype ? '#ff4d2e' : eyeGlow);
    px(ctx, 20, 14, 1, 1, '#ffffff');

    if (isFemale) {
      px(ctx, 9, 13, 2, 1, outline);
      px(ctx, 9, 14, 1, 1, outline);
      px(ctx, 23, 13, 2, 1, outline);
      px(ctx, 23, 14, 1, 1, outline);
      px(ctx, 9, 18, 3, 1, 'rgba(244, 114, 182, 0.55)');
      px(ctx, 21, 18, 3, 1, 'rgba(244, 114, 182, 0.55)');
    }

    if (isHype) {
      px(ctx, 12, 19, 9, 5, outline);
      px(ctx, 13, 20, 7, 1, '#ffffff');
      px(ctx, 13, 21, 7, 2, '#dc2626');
      px(ctx, 14, 23, 5, 1, '#ffffff');
    } else if (isSmirk) {
      px(ctx, 13, 20, 8, 3, outline);
      px(ctx, 14, 21, 6, 1, '#ffffff');
      px(ctx, 20, 20, 2, 1, outline);
    } else {
      px(ctx, 14, 21, 6, 1, '#431407');
      px(ctx, 19, 20, 2, 1, '#431407');
      px(ctx, 15, 22, 4, 1, skinDeep);
    }
  }

  // ---- LAYER 4: SIGNATURE FACIAL DETAILS ----
  if (trait === 'bandaid') {
    px(ctx, 13, 17, 7, 2, '#f8fafc');
    px(ctx, 14, 17, 1, 2, '#cbd5e1');
    px(ctx, 18, 17, 1, 2, '#cbd5e1');
  } else if (trait === 'nose_tape') {
    px(ctx, 15, 16, 5, 2, '#ffffff');
    px(ctx, 16, 17, 3, 1, '#94a3b8');
  } else if (trait === 'scar') {
    px(ctx, 9, 18, 2, 1, '#dc2626');
    px(ctx, 10, 19, 2, 1, '#dc2626');
    px(ctx, 11, 20, 2, 1, '#b91c1c');
  } else if (trait === 'cheek_stripe') {
    px(ctx, 10, 18, 4, 1, '#0f172a');
    px(ctx, 19, 18, 4, 1, '#0f172a');
  } else if (trait === 'star_tattoo') {
    px(ctx, 10, 18, 3, 1, gene.accent);
    px(ctx, 11, 17, 1, 3, gene.accent);
    px(ctx, 11, 18, 1, 1, '#ffffff');
  } else if (trait === 'goatee') {
    px(ctx, 12, 23, 9, 3, hairSh);
    px(ctx, 13, 19, 7, 1, hairSh);
    px(ctx, 11, 20, 2, 4, hairSh);
    px(ctx, 20, 20, 2, 4, hairSh);
  } else if (trait === 'mouthguard' && mood !== 'shocked') {
    px(ctx, 19, 20, 4, 2, gene.accent);
    px(ctx, 20, 20, 2, 1, '#ffffff');
  }

  // ---- LAYER 5: FRONT ICONIC HAIR SILHOUETTES (22 STYLES!) ----
  if (hatCoversCrown) {
    // Trim tall crown spikes when wearing a cap/beanie/bucket hat/durag, keeping natural bangs & side locks!
    if (gene.hairStyle !== 'bald_shine') {
      px(ctx, 7, 9, 18, 2, hairMid);
      px(ctx, 7, 10, 3, 4, hairMid);
      px(ctx, 22, 10, 3, 3, hairMid);
      if (gene.hairStyle === 'curtain_bangs' || gene.hairStyle === 'sleek_bob' || gene.hairStyle === 'long_waves') {
        px(ctx, 7, 10, 4, 6, hairMid);
        px(ctx, 21, 10, 4, 5, hairMid);
      }
    }
  } else {
    switch (gene.hairStyle) {
      case 'bald_shine':
        px(ctx, 10, 8, 8, 2, skinHi);
        px(ctx, 11, 9, 3, 1, '#ffffff');
        px(ctx, 12, 8, 1, 3, '#ffffff');
        break;

      case 'flame_crown':
        px(ctx, 5, 4, 22, 7, outline);
        px(ctx, 7, 1, 18, 5, outline);
        px(ctx, 6, 5, 20, 6, hairMid);
        px(ctx, 8, 2, 4, 6, hairMid);
        px(ctx, 13, 0, 5, 7, hairMid);
        px(ctx, 19, 2, 5, 6, hairMid);
        px(ctx, 23, 4, 4, 5, hairMid);
        px(ctx, 9, 3, 2, 3, hairHi);
        px(ctx, 14, 1, 3, 4, hairHi);
        px(ctx, 20, 3, 2, 3, hairHi);
        px(ctx, 9, 9, 3, 3, hairSh);
        px(ctx, 16, 9, 2, 2, hairSh);
        break;

      case 'mohawk':
        px(ctx, 11, 0, 10, 10, outline);
        px(ctx, 12, 1, 8, 9, hairMid);
        px(ctx, 13, 1, 4, 6, hairHi);
        px(ctx, 17, 3, 3, 6, hairSh);
        px(ctx, 7, 9, 4, 2, skinSh);
        px(ctx, 21, 9, 4, 2, skinSh);
        break;

      case 'high_top':
        // Classic 90s NBA Jam tall flat-top fade!
        px(ctx, 7, 1, 18, 10, outline);
        px(ctx, 8, 2, 16, 8, hairMid);
        px(ctx, 9, 2, 12, 2, hairHi);
        px(ctx, 8, 8, 16, 2, hairSh);
        // Sharp temple fade lines
        px(ctx, 7, 10, 2, 3, hairSh);
        px(ctx, 23, 10, 2, 3, hairSh);
        break;

      case 'buzz_fade':
        // Clean ultra-sharp athletic buzz fade with carved side lightning notch!
        px(ctx, 7, 5, 18, 6, outline);
        px(ctx, 8, 6, 16, 4, hairMid);
        px(ctx, 10, 6, 9, 2, hairHi);
        px(ctx, 7, 9, 3, 3, hairSh);
        px(ctx, 8, 10, 2, 1, skinMid); // carved fade slit!
        break;

      case 'cornrows':
        // Crisp parallel braided rows across the scalp
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        for (let row = 0; row < 5; row++) {
          px(ctx, 8 + row * 3, 5, 2, 5, hairHi);
          px(ctx, 10 + row * 3, 5, 1, 5, outline);
        }
        break;

      case 'curtain_bangs':
        // Clean middle-parted curtain hair with anime sheen
        px(ctx, 5, 3, 22, 8, outline);
        px(ctx, 6, 4, 20, 7, hairMid);
        px(ctx, 8, 4, 6, 3, hairHi);
        px(ctx, 18, 4, 6, 3, hairHi);
        // Center V-part showing forehead
        px(ctx, 15, 8, 3, 3, skinHi);
        px(ctx, 6, 9, 5, 4, hairMid);
        px(ctx, 21, 9, 5, 4, hairMid);
        px(ctx, 11, 9, 3, 3, hairSh);
        px(ctx, 18, 9, 3, 3, hairSh);
        break;

      case 'mullet':
        px(ctx, 6, 3, 20, 8, outline);
        px(ctx, 7, 4, 18, 6, hairMid);
        px(ctx, 9, 3, 4, 3, hairHi);
        px(ctx, 16, 2, 5, 4, hairHi);
        px(ctx, 7, 9, 3, 5, hairMid);
        px(ctx, 12, 9, 3, 2, hairSh);
        break;

      case 'side_shave':
        // Dramatic asymmetric punk side-sweep + shaved left temple!
        px(ctx, 10, 2, 17, 9, outline);
        px(ctx, 11, 3, 15, 7, hairMid);
        px(ctx, 13, 3, 10, 3, hairHi);
        px(ctx, 22, 6, 5, 7, hairMid);
        px(ctx, 23, 8, 3, 4, hairSh);
        px(ctx, 7, 9, 4, 3, skinSh); // shaved temple
        px(ctx, 8, 10, 2, 1, hairSh);
        break;

      case 'samurai_bun':
        // Tall topknot samurai bun + swept-back hair
        px(ctx, 11, 0, 10, 6, outline);
        px(ctx, 12, 1, 8, 4, hairMid);
        px(ctx, 13, 1, 4, 2, hairHi);
        px(ctx, 12, 4, 8, 2, gene.accent); // tied cord!
        px(ctx, 6, 5, 20, 6, outline);
        px(ctx, 7, 6, 18, 4, hairMid);
        px(ctx, 9, 6, 10, 2, hairHi);
        px(ctx, 7, 9, 2, 3, hairSh);
        px(ctx, 23, 9, 2, 3, hairSh);
        break;

      case 'braided_crown':
        // Woven halo crown braid around forehead + glossy bangs
        px(ctx, 5, 3, 22, 8, outline);
        px(ctx, 6, 4, 20, 7, hairMid);
        for (let b = 0; b < 5; b++) {
          px(ctx, 7 + b * 4, 5, 3, 3, hairHi);
          px(ctx, 9 + b * 4, 6, 1, 2, hairSh);
        }
        px(ctx, 15, 4, 2, 2, gene.accent); // crown jewel clip
        px(ctx, 6, 9, 3, 5, hairMid);
        px(ctx, 22, 9, 3, 5, hairMid);
        break;

      case 'long_waves':
        px(ctx, 5, 3, 22, 8, outline);
        px(ctx, 6, 4, 20, 7, hairMid);
        px(ctx, 9, 4, 11, 3, hairHi);
        px(ctx, 6, 9, 3, 8, hairMid);
        px(ctx, 23, 9, 3, 8, hairMid);
        px(ctx, 10, 9, 4, 2, hairSh);
        break;

      case 'twin_tails':
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        px(ctx, 10, 5, 8, 2, hairHi);
        px(ctx, 8, 9, 3, 3, hairSh);
        px(ctx, 15, 9, 3, 2, hairSh);
        px(ctx, 21, 9, 3, 3, hairMid);
        break;

      case 'headband':
        px(ctx, 6, 3, 20, 8, outline);
        px(ctx, 7, 4, 18, 7, hairMid);
        px(ctx, 10, 4, 8, 3, hairHi);
        px(ctx, 17, 2, 4, 3, hairHi);
        break;

      case 'visor':
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        px(ctx, 10, 5, 9, 2, hairHi);
        break;

      case 'afro':
        px(ctx, 7, 7, 18, 4, hairMid);
        px(ctx, 9, 7, 8, 2, hairHi);
        break;

      case 'dreads':
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        px(ctx, 9, 5, 3, 5, hairHi);
        px(ctx, 14, 5, 3, 5, hairHi);
        px(ctx, 19, 5, 3, 5, hairHi);
        if (headgear === 'none') px(ctx, 7, 10, 18, 2, gene.accent);
        break;

      case 'ponytail':
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        px(ctx, 10, 5, 8, 2, hairHi);
        px(ctx, 7, 9, 3, 6, hairMid);
        px(ctx, 21, 9, 3, 4, hairMid);
        break;

      case 'twin_buns':
        px(ctx, 6, 4, 20, 7, outline);
        px(ctx, 7, 5, 18, 6, hairMid);
        px(ctx, 9, 5, 10, 2, hairHi);
        px(ctx, 7, 9, 3, 5, hairMid);
        px(ctx, 14, 9, 3, 3, hairSh);
        px(ctx, 21, 9, 3, 5, hairMid);
        break;

      case 'sleek_bob':
        px(ctx, 5, 3, 22, 8, outline);
        px(ctx, 6, 4, 20, 7, hairMid);
        px(ctx, 9, 4, 11, 3, hairHi);
        px(ctx, 6, 9, 3, 10, hairMid);
        px(ctx, 22, 9, 3, 9, hairMid);
        px(ctx, 9, 8, 5, 3, hairSh);
        px(ctx, 19, 8, 4, 2, gene.accent);
        px(ctx, 20, 8, 2, 1, '#ffffff');
        break;

      case 'spiky':
        px(ctx, 6, 3, 20, 8, outline);
        px(ctx, 7, 4, 18, 7, hairMid);
        px(ctx, 8, 2, 4, 4, hairHi);
        px(ctx, 14, 1, 4, 5, hairHi);
        px(ctx, 20, 3, 4, 4, hairMid);
        px(ctx, 9, 9, 4, 2, hairSh);
        break;

      case 'slick':
      default:
        px(ctx, 6, 3, 21, 8, outline);
        px(ctx, 7, 4, 19, 6, hairMid);
        px(ctx, 11, 3, 12, 3, hairHi);
        px(ctx, 22, 5, 4, 4, hairMid);
        px(ctx, 7, 8, 4, 3, hairSh);
        break;
    }
  }

  // ---- LAYER 6: EYEWEAR & GLASSES (10 STYLES!) ----
  switch (eyewear) {
    case 'rec_specs':
      px(ctx, 6, 14, 20, 2, '#f8fafc');
      px(ctx, 9, 13, 7, 6, outline);
      px(ctx, 17, 13, 7, 6, outline);
      px(ctx, 10, 14, 5, 4, '#38bdf8');
      px(ctx, 18, 14, 5, 4, '#38bdf8');
      px(ctx, 11, 14, 2, 1, '#ffffff');
      px(ctx, 19, 14, 2, 1, '#ffffff');
      px(ctx, 15, 15, 3, 2, '#f8fafc');
      break;

    case 'dark_shades':
      px(ctx, 8, 13, 17, 5, outline);
      px(ctx, 9, 14, 6, 3, '#1e1b4b');
      px(ctx, 17, 14, 7, 3, '#1e1b4b');
      px(ctx, 10, 14, 2, 1, gene.accent);
      px(ctx, 11, 15, 2, 1, '#ffffff');
      px(ctx, 18, 14, 2, 1, gene.accent);
      px(ctx, 19, 15, 2, 1, '#ffffff');
      break;

    case 'cyber_visor':
      px(ctx, 8, 13, 18, 5, outline);
      px(ctx, 9, 14, 16, 3, gene.accent);
      px(ctx, 11, 14, 5, 1, '#ffffff');
      px(ctx, 18, 15, 4, 1, '#ffffff');
      break;

    case 'round_glasses':
      // Classic thin circular scholar frames (preserves visible eyes inside!)
      px(ctx, 9, 13, 6, 1, '#e2e8f0');
      px(ctx, 9, 18, 6, 1, '#e2e8f0');
      px(ctx, 9, 14, 1, 4, '#e2e8f0');
      px(ctx, 15, 14, 1, 4, '#e2e8f0');
      px(ctx, 17, 13, 6, 1, '#e2e8f0');
      px(ctx, 17, 18, 6, 1, '#e2e8f0');
      px(ctx, 17, 14, 1, 4, '#e2e8f0');
      px(ctx, 23, 14, 1, 4, '#e2e8f0');
      px(ctx, 15, 15, 3, 1, '#e2e8f0'); // nose bridge
      px(ctx, 7, 14, 2, 1, '#cbd5e1'); // temple arm
      px(ctx, 10, 14, 1, 1, 'rgba(255,255,255,0.85)');
      px(ctx, 18, 14, 1, 1, 'rgba(255,255,255,0.85)');
      break;

    case 'pixel_shades':
      // Iconic 8-bit Deal-With-It stepped pixel sunglasses!
      px(ctx, 7, 14, 19, 1, outline);
      px(ctx, 9, 13, 16, 4, outline);
      px(ctx, 10, 17, 5, 1, outline);
      px(ctx, 18, 17, 5, 1, outline);
      // Iconic stepped white pixel glints!
      px(ctx, 10, 14, 1, 1, '#ffffff');
      px(ctx, 11, 15, 1, 1, '#ffffff');
      px(ctx, 12, 16, 1, 1, '#ffffff');
      px(ctx, 18, 14, 1, 1, '#ffffff');
      px(ctx, 19, 15, 1, 1, '#ffffff');
      px(ctx, 20, 16, 1, 1, '#ffffff');
      break;

    case 'star_glasses':
      // Oversized flashy golden/accent star-shaped superstar shades!
      for (const cx of [12, 20]) {
        px(ctx, cx - 3, 14, 7, 3, '#facc15');
        px(ctx, cx - 1, 12, 3, 7, '#facc15');
        px(ctx, cx - 2, 13, 5, 5, '#facc15');
        px(ctx, cx - 1, 14, 3, 3, gene.accent);
        px(ctx, cx, 14, 1, 1, '#ffffff');
      }
      px(ctx, 15, 15, 3, 1, '#facc15');
      break;

    case 'pilot_aviators':
      // Golden teardrop pilot aviators
      px(ctx, 8, 13, 17, 1, '#facc15'); // double brow bar
      px(ctx, 9, 14, 6, 4, '#facc15');
      px(ctx, 10, 18, 4, 1, '#facc15');
      px(ctx, 17, 14, 7, 4, '#facc15');
      px(ctx, 18, 18, 5, 1, '#facc15');
      px(ctx, 10, 14, 4, 3, '#0f172a');
      px(ctx, 18, 14, 5, 3, '#0f172a');
      px(ctx, 10, 14, 2, 1, '#38bdf8');
      px(ctx, 18, 14, 2, 1, '#38bdf8');
      break;

    case 'half_rim':
      // Sharp rectangular executive / playmaker half-rim frames
      px(ctx, 7, 13, 18, 1, outline);
      px(ctx, 9, 13, 6, 2, outline);
      px(ctx, 17, 13, 7, 2, outline);
      px(ctx, 9, 15, 1, 3, '#94a3b8');
      px(ctx, 14, 15, 1, 3, '#94a3b8');
      px(ctx, 17, 15, 1, 3, '#94a3b8');
      px(ctx, 23, 15, 1, 3, '#94a3b8');
      px(ctx, 10, 17, 4, 1, '#cbd5e1');
      px(ctx, 18, 17, 5, 1, '#cbd5e1');
      px(ctx, 15, 14, 2, 1, outline);
      break;

    case 'heart_shades':
      // Stylish heart-shaped streetball sunglasses!
      for (const cx of [12, 20]) {
        px(ctx, cx - 3, 13, 3, 3, outline);
        px(ctx, cx + 1, 13, 3, 3, outline);
        px(ctx, cx - 2, 14, 5, 3, outline);
        px(ctx, cx - 1, 17, 3, 2, outline);
        px(ctx, cx - 2, 13, 2, 2, '#ec4899');
        px(ctx, cx + 1, 13, 2, 2, '#ec4899');
        px(ctx, cx - 1, 14, 3, 3, '#ec4899');
        px(ctx, cx, 17, 1, 1, '#ec4899');
        px(ctx, cx - 1, 14, 1, 1, '#ffffff');
      }
      px(ctx, 15, 15, 3, 1, '#f472b6');
      break;

    case 'none':
    default:
      break;
  }

  // ---- LAYER 7: HEADGEAR — HATS, HEADBANDS, HEADPHONES & CROWNS (13 STYLES!) ----
  switch (headgear) {
    case 'sport_headband':
      px(ctx, 6, 8, 20, 4, outline);
      px(ctx, 7, 9, 18, 3, gene.accent);
      px(ctx, 7, 10, 18, 1, '#ffffff');
      px(ctx, 15, 9, 3, 3, '#facc15'); // center emblem!
      break;

    case 'ninja_bandana':
      px(ctx, 6, 8, 20, 4, outline);
      px(ctx, 7, 9, 18, 3, gene.accent);
      px(ctx, 9, 9, 8, 1, '#ffffff');
      // Fluttering bandana tails behind head!
      px(ctx, 0, 9, 7, 3, outline);
      px(ctx, 1, 9, 6, 2, gene.accent);
      px(ctx, 0, 11, 5, 3, accSh);
      break;

    case 'sweat_band_duo':
      px(ctx, 6, 8, 20, 4, outline);
      px(ctx, 7, 9, 18, 1, gene.accent);
      px(ctx, 7, 10, 18, 1, '#0f172a');
      px(ctx, 7, 11, 18, 1, '#f8fafc');
      break;

    case 'backwards_cap':
      // Iconic backwards NBA Jam street snapback cap!
      px(ctx, 6, 2, 20, 8, outline);
      px(ctx, 7, 3, 18, 6, gene.accent);
      px(ctx, 9, 3, 10, 2, accHi);
      px(ctx, 7, 7, 18, 2, accSh);
      // White snapback rear adjuster gap + backwards brim sticking out left!
      px(ctx, 0, 7, 8, 3, outline);
      px(ctx, 1, 8, 7, 2, accSh);
      px(ctx, 2, 8, 4, 1, '#f8fafc');
      // Front badge
      px(ctx, 17, 4, 4, 3, '#ffffff');
      px(ctx, 18, 5, 2, 1, outline);
      break;

    case 'snapback_cap':
      // Bold hip-hop flat-brim cap facing forward (right)!
      px(ctx, 6, 2, 20, 8, outline);
      px(ctx, 7, 3, 18, 6, gene.accent);
      px(ctx, 9, 3, 10, 2, accHi);
      px(ctx, 16, 4, 5, 3, '#facc15'); // bold front patch!
      px(ctx, 17, 5, 3, 1, outline);
      // Long flat front visor extending right!
      px(ctx, 16, 8, 15, 3, outline);
      px(ctx, 17, 8, 13, 2, accSh);
      px(ctx, 20, 8, 9, 1, '#ffffff');
      break;

    case 'beanie':
      // Cozy ribbed street knit beanie with folded cuff!
      px(ctx, 6, 1, 20, 10, outline);
      px(ctx, 8, 2, 16, 6, gene.accent);
      px(ctx, 10, 2, 8, 2, accHi);
      // Folded ribbed cuff
      px(ctx, 5, 7, 22, 4, outline);
      px(ctx, 6, 8, 20, 2, accSh);
      for (let rx = 7; rx <= 23; rx += 3) {
        px(ctx, rx, 8, 1, 2, accHi);
      }
      // Small street brand tag on cuff
      px(ctx, 20, 8, 3, 2, '#f8fafc');
      break;

    case 'bucket_hat':
      // Wide-brim streetball bucket hat!
      px(ctx, 7, 2, 18, 7, outline);
      px(ctx, 8, 3, 16, 5, gene.accent);
      px(ctx, 10, 3, 8, 2, accHi);
      px(ctx, 8, 6, 16, 2, '#0f172a'); // contrasting hatband
      px(ctx, 14, 6, 4, 2, '#facc15');
      // Flared wide brim!
      px(ctx, 2, 8, 28, 3, outline);
      px(ctx, 3, 8, 26, 2, accSh);
      px(ctx, 5, 8, 22, 1, gene.accent);
      break;

    case 'sun_visor_cap':
      // Open-top athletic visor letting full hair poke out top!
      px(ctx, 6, 8, 20, 3, outline);
      px(ctx, 7, 9, 18, 2, '#f8fafc');
      px(ctx, 7, 9, 18, 1, gene.accent);
      px(ctx, 18, 9, 13, 3, outline);
      px(ctx, 19, 9, 11, 2, gene.accent);
      px(ctx, 22, 9, 7, 1, '#ffffff');
      break;

    case 'durag':
      // Sleek streetball durag + flowing silk cape down the back!
      px(ctx, 6, 4, 20, 7, outline);
      px(ctx, 7, 5, 18, 5, gene.accent);
      px(ctx, 10, 5, 10, 2, accHi);
      px(ctx, 15, 5, 2, 5, accSh); // iconic center ridge seam
      px(ctx, 6, 9, 20, 2, outline);
      px(ctx, 7, 9, 18, 1, accSh);
      // Flowing rear durag cape
      px(ctx, 1, 9, 6, 14, outline);
      px(ctx, 2, 10, 4, 12, gene.accent);
      px(ctx, 3, 11, 1, 10, accHi);
      break;

    case 'cyber_headphones':
      // Oversized street DJ / studio headphones!
      px(ctx, 5, 1, 22, 4, outline);
      px(ctx, 6, 2, 20, 2, '#1e293b');
      px(ctx, 10, 2, 12, 1, gene.accent);
      // Left earcup
      px(ctx, 2, 11, 6, 9, outline);
      px(ctx, 3, 12, 4, 7, '#1e293b');
      px(ctx, 3, 13, 3, 5, gene.accent);
      px(ctx, 4, 14, 1, 3, '#ffffff');
      // Right earcup edge
      px(ctx, 24, 11, 5, 8, outline);
      px(ctx, 25, 12, 3, 6, gene.accent);
      break;

    case 'cat_ears':
      // Cyberpunk neon cat-ear headband headphones!
      px(ctx, 5, 5, 22, 4, outline);
      px(ctx, 6, 6, 20, 2, '#1e293b');
      // Left cat ear
      px(ctx, 5, 0, 7, 6, outline);
      px(ctx, 6, 1, 5, 5, '#1e293b');
      px(ctx, 7, 2, 3, 3, gene.accent);
      px(ctx, 8, 3, 1, 1, '#ffffff');
      // Right cat ear
      px(ctx, 20, 0, 7, 6, outline);
      px(ctx, 21, 1, 5, 5, '#1e293b');
      px(ctx, 22, 2, 3, 3, gene.accent);
      px(ctx, 23, 3, 1, 1, '#ffffff');
      // Compact ear pods
      px(ctx, 3, 13, 4, 6, outline);
      px(ctx, 4, 14, 2, 4, gene.accent);
      break;

    case 'king_crown':
      // Gleaming royal pixel gold crown with ruby & cyan jewels!
      px(ctx, 7, 1, 18, 8, outline);
      px(ctx, 8, 5, 16, 4, '#facc15');
      px(ctx, 8, 2, 3, 4, '#facc15'); // left peak
      px(ctx, 14, 0, 4, 6, '#fde047'); // center tall peak
      px(ctx, 21, 2, 3, 4, '#facc15'); // right peak
      px(ctx, 8, 7, 16, 2, '#ca8a04'); // gold shadow rim
      px(ctx, 15, 2, 2, 2, '#ffffff'); // shine
      // Gems!
      px(ctx, 10, 6, 2, 2, '#22d3ee');
      px(ctx, 15, 6, 2, 2, '#ef4444');
      px(ctx, 20, 6, 2, 2, '#22d3ee');
      break;

    case 'none':
    default:
      break;
  }

  return canvas;
}

// ============================================================
// 2. ATHLETIC 32x30 BODY POSES WITH READABLE CHEST NUMBERS!
// ============================================================

function drawBodyPose(player: PlayerData, kit: TeamKit, pose: SpritePoseKey): BodyPoseFrame {
  const [canvas, ctx] = makeCanvas(BODY_W, BODY_H);
  const gene = player.appearance;
  const build = resolveBuild(player);

  const outline = '#090d16';
  const skinHi = shadeHex(gene.skin, 1.14);
  const skinMid = gene.skin;
  const skinSh = shadeHex(gene.skin, 0.78);
  const priHi = shadeHex(kit.primary, 1.2);
  const priMid = kit.primary;
  const priSh = shadeHex(kit.primary, 0.72);
  const shortsSh = shadeHex(kit.shorts, 0.72);
  const shoeHi = shadeHex(gene.shoes, 1.25);

  const torsoW = build === 'tank' ? 14 : build === 'athletic' ? 12 : 10;
  const torsoX = Math.round((BODY_W - torsoW) / 2);

  if (pose === 'broken') {
    px(ctx, 14, 20, 14, 8, outline);
    px(ctx, 15, 21, 6, 5, kit.shorts);
    px(ctx, 20, 22, 5, 4, skinMid);
    px(ctx, 23, 21, 5, 6, gene.shoes);
    px(ctx, 23, 25, 5, 2, '#ffffff');
    px(ctx, 7, 13, torsoW + 2, 13, outline);
    px(ctx, 8, 14, torsoW, 10, priMid);
    drawPixelNumber(ctx, gene.number, 8 + torsoW / 2, 16, kit.secondary, outline);
    return { canvas, neckX: 13, neckY: 13, headTilt: -0.22 };
  }

  let bobY = 0;
  let leanX = 0;
  let lLegX = 10;
  let lLegY = 20;
  let rLegX = 18;
  let rLegY = 20;
  let lArmMode: 'down' | 'up' | 'dribble' | 'cross' = 'down';
  let rArmMode: 'down' | 'up' | 'dribble' | 'cross' = 'down';
  let headTilt = 0;

  switch (pose) {
    case 'run0':
      bobY = -1;
      lLegX = 7;
      lLegY = 20;
      rLegX = 20;
      rLegY = 18;
      headTilt = 0.06;
      break;
    case 'run1':
      lLegX = 11;
      rLegX = 17;
      break;
    case 'run2':
      bobY = -1;
      lLegX = 19;
      lLegY = 18;
      rLegX = 8;
      rLegY = 20;
      headTilt = -0.05;
      break;
    case 'run3':
      lLegX = 11;
      rLegX = 17;
      break;
    case 'dribble':
      bobY = 2;
      leanX = 1;
      lLegX = 8;
      rLegX = 20;
      rArmMode = 'dribble';
      headTilt = 0.08;
      break;
    case 'crossover':
      bobY = 2;
      leanX = 3;
      lLegX = 7;
      rLegX = 21;
      lArmMode = 'dribble';
      rArmMode = 'dribble';
      headTilt = 0.18;
      break;
    case 'screen':
      bobY = 1;
      lLegX = 7;
      rLegX = 21;
      lArmMode = 'cross';
      rArmMode = 'cross';
      break;
    case 'shoot':
      bobY = -2;
      lLegX = 11;
      rLegX = 17;
      rArmMode = 'up';
      headTilt = -0.06;
      break;
    case 'dunk':
      bobY = -3;
      leanX = 2;
      lLegX = 7;
      lLegY = 19;
      rLegX = 21;
      rLegY = 17;
      lArmMode = 'up';
      rArmMode = 'up';
      headTilt = -0.14;
      break;
    case 'block':
      bobY = -3;
      lLegX = 10;
      rLegX = 18;
      lArmMode = 'up';
      rArmMode = 'up';
      break;
    case 'celebrate':
      bobY = -2;
      lLegX = 9;
      rLegX = 19;
      lArmMode = 'up';
      rArmMode = 'up';
      break;
    case 'idle':
    default:
      break;
  }

  const drawLeg = (lx: number, ly: number, isBack: boolean) => {
    px(ctx, lx - 1, ly - 1, 6, 11, outline);
    px(ctx, lx, ly, 4, 4, isBack ? skinSh : skinMid);
    if (!isBack && build !== 'tank') {
      px(ctx, lx, ly + 1, 4, 2, gene.accent);
    }
    px(ctx, lx, ly + 4, 4, 2, '#f8fafc');
    px(ctx, lx - 1, ly + 6, 7, 4, outline);
    px(ctx, lx, ly + 6, 5, 3, gene.shoes);
    px(ctx, lx + 1, ly + 6, 2, 1, shoeHi);
    px(ctx, lx, ly + 8, 6, 1, '#ffffff');
  };

  drawLeg(lLegX, lLegY + bobY, true);
  drawLeg(rLegX, rLegY + bobY, false);

  const shortsW = torsoW + 2;
  const shortsX = torsoX - 1 + leanX;
  px(ctx, shortsX - 1, 15 + bobY, shortsW + 2, 8, outline);
  px(ctx, shortsX, 16 + bobY, shortsW, 6, kit.shorts);
  px(ctx, shortsX, 19 + bobY, shortsW, 3, shortsSh);
  px(ctx, shortsX, 16 + bobY, 2, 6, kit.secondary);
  px(ctx, shortsX + shortsW - 2, 16 + bobY, 2, 6, kit.secondary);

  const tx = torsoX + leanX;
  const ty = 6 + bobY;
  px(ctx, tx - 1, ty - 1, torsoW + 2, 12, outline);
  px(ctx, tx, ty, torsoW, 10, priMid);
  px(ctx, tx, ty, torsoW, 2, priHi);
  px(ctx, tx, ty + 8, torsoW, 2, priSh);

  if (kit.pattern === 'flame') {
    px(ctx, tx, ty + 7, torsoW, 3, kit.secondary);
    px(ctx, tx + 2, ty + 6, torsoW - 4, 1, kit.secondary);
  } else if (kit.pattern === 'stripes') {
    px(ctx, tx + 1, ty, 1, 10, kit.secondary);
    px(ctx, tx + torsoW - 2, ty, 1, 10, kit.secondary);
  } else if (kit.pattern === 'sash') {
    for (let i = 0; i < 8; i++) px(ctx, tx + Math.min(torsoW - 2, i), ty + i, 2, 1, kit.secondary);
  } else {
    px(ctx, tx, ty, 1, 10, kit.secondary);
    px(ctx, tx + torsoW - 1, ty, 1, 10, kit.secondary);
  }
  px(ctx, tx + 3, ty, torsoW - 6, 1, kit.trim);

  drawPixelNumber(ctx, gene.number, tx + torsoW / 2, ty + 2, '#ffffff', outline);

  const drawArm = (ax: number, mode: 'down' | 'up' | 'dribble' | 'cross', hasSleeve: boolean) => {
    const armW = build === 'tank' ? 4 : 3;
    if (mode === 'cross') return;
    if (mode === 'up') {
      px(ctx, ax - 1, 0 + bobY, armW + 2, 11, outline);
      px(ctx, ax, 1 + bobY, armW, 9, skinMid);
      px(ctx, ax, 1 + bobY, 1, 4, skinHi);
      if (hasSleeve) px(ctx, ax, 4 + bobY, armW, 5, gene.accent);
      else px(ctx, ax, 3 + bobY, armW, 2, gene.accent);
    } else if (mode === 'dribble') {
      px(ctx, ax - 1, 7 + bobY, armW + 3, 9, outline);
      px(ctx, ax, 8 + bobY, armW, 7, skinMid);
      px(ctx, ax + 1, 13 + bobY, armW, 2, skinHi);
      if (hasSleeve) px(ctx, ax, 9 + bobY, armW, 4, gene.accent);
    } else {
      px(ctx, ax - 1, 7 + bobY, armW + 2, 10, outline);
      px(ctx, ax, 8 + bobY, armW, 8, skinMid);
      px(ctx, ax, 8 + bobY, 1, 3, skinHi);
      if (hasSleeve) px(ctx, ax, 10 + bobY, armW, 4, gene.accent);
      else px(ctx, ax, 13 + bobY, armW, 2, gene.accent);
    }
  };

  if (lArmMode === 'cross') {
    px(ctx, tx - 2, ty + 3, torsoW + 4, 5, outline);
    px(ctx, tx - 1, ty + 4, torsoW + 2, 3, skinMid);
    px(ctx, tx + 2, ty + 4, torsoW - 4, 2, gene.accent);
  } else {
    drawArm(tx - (build === 'tank' ? 4 : 3), lArmMode, true);
    drawArm(tx + torsoW, rArmMode, build === 'tank');
  }

  return {
    canvas,
    neckX: Math.round(BODY_W / 2 + leanX),
    neckY: 7 + bobY,
    headTilt,
  };
}

// ============================================================
// 3. HIGH-DETAIL 48x48 CARICATURE PORTRAIT BAKER!
// ============================================================

export function bakePortraitCanvas(player: PlayerData, kit: TeamKit): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE);
  const gene = player.appearance;

  px(ctx, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, '#0b1124');
  for (let i = -PORTRAIT_SIZE; i < PORTRAIT_SIZE * 2; i += 8) {
    ctx.fillStyle = shadeHex(kit.primary, 0.36);
    for (let y = 0; y < PORTRAIT_SIZE; y++) {
      ctx.fillRect(i + Math.floor(y * 0.55), y, 4, 1);
    }
  }
  ctx.fillStyle = shadeHex(gene.accent, 0.28);
  ctx.fillRect(8, 6, 32, 32);

  px(ctx, 4, 34, 40, 14, '#090d16');
  px(ctx, 6, 36, 9, 12, gene.skin);
  px(ctx, 33, 36, 9, 12, gene.skin);
  px(ctx, 13, 35, 22, 13, kit.primary);
  px(ctx, 13, 35, 3, 13, kit.secondary);
  px(ctx, 32, 35, 3, 13, kit.secondary);
  px(ctx, 18, 35, 12, 3, kit.trim);
  drawPixelNumber(ctx, gene.number, 24, 40, '#ffffff', '#090d16');

  px(ctx, 19, 31, 10, 6, shadeHex(gene.skin, 0.8));

  const head = drawBigHead(player, 'normal');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(head, 8, 4, 32, 30);

  return canvas;
}

export class SpriteBank {
  private cache = new Map<string, PlayerSpriteSet>();

  getPlayerSprites(player: PlayerData, kit: TeamKit): PlayerSpriteSet {
    const g = player.appearance;
    const key = `${player.id}_${kit.primary}_${kit.secondary}_${kit.pattern}_${g.hairStyle}_${g.hair}_${g.headgear ?? ''}_${g.eyewear ?? ''}_${g.faceTrait ?? ''}_${g.shoes}_${g.accent}_v4`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const poses: SpritePoseKey[] = [
      'idle',
      'run0',
      'run1',
      'run2',
      'run3',
      'dribble',
      'crossover',
      'screen',
      'shoot',
      'dunk',
      'block',
      'broken',
      'celebrate',
    ];
    const bodies = {} as Record<SpritePoseKey, BodyPoseFrame>;
    for (const p of poses) {
      bodies[p] = drawBodyPose(player, kit, p);
    }

    const heads: Record<FaceMood, HTMLCanvasElement> = {
      normal: drawBigHead(player, 'normal'),
      hype: drawBigHead(player, 'hype'),
      shocked: drawBigHead(player, 'shocked'),
      smirk: drawBigHead(player, 'smirk'),
    };

    const portrait = bakePortraitCanvas(player, kit);
    const set: PlayerSpriteSet = { bodies, heads, portrait };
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

  resolveMood(action: PlayerAction, onFire: boolean): FaceMood {
    if (action === 'ankle_broken') return 'shocked';
    if (action === 'dunk_flight' || action === 'block_jump' || action === 'jump_shot' || onFire) {
      return 'hype';
    }
    if (action === 'celebrate' || action === 'crossover') return 'smirk';
    return 'normal';
  }
}

export const sharedSpriteBank = new SpriteBank();
