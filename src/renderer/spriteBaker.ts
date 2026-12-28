import type {
  BodyBuild,
  FaceTrait,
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
    // Shadow/outline pixel below for ultra-legible sports jersey print!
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

function resolveFaceTrait(player: PlayerData): FaceTrait {
  return player.appearance.faceTrait ?? 'none';
}

// ============================================================
// 1. EXPRESSIVE NBA JAM BIG-HEAD BAKER (32x30 px!)
// ============================================================

function drawBigHead(
  player: PlayerData,
  mood: FaceMood,
): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(HEAD_W, HEAD_H);
  const gene = player.appearance;
  const trait = resolveFaceTrait(player);
  const isFemale = gene.gender === 'female';

  const outline = '#090d16';
  const skinHi = shadeHex(gene.skin, 1.16);
  const skinMid = gene.skin;
  const skinSh = shadeHex(gene.skin, 0.78);
  const skinDeep = shadeHex(gene.skin, 0.62);
  const hairHi = shadeHex(gene.hair, 1.32);
  const hairMid = gene.hair;
  const hairSh = shadeHex(gene.hair, 0.68);

  // Back hair layer (afro / dreads / ponytail / twin_buns / sleek_bob)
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
    // Lush sweeping high streetball ponytail flying dynamically behind head!
    px(ctx, 0, 5, 10, 17, outline);
    px(ctx, 1, 6, 8, 15, hairMid);
    px(ctx, 2, 7, 4, 9, hairHi);
    px(ctx, 4, 15, 4, 6, hairSh);
    // Bright scrunchy ribbon tie!
    px(ctx, 5, 6, 4, 4, outline);
    px(ctx, 6, 7, 3, 2, gene.accent);
  } else if (gene.hairStyle === 'twin_buns') {
    // Iconic cyber/streetball double space-buns with fluttering ribbons!
    px(ctx, 2, 1, 9, 9, outline);
    px(ctx, 3, 2, 7, 7, hairMid);
    px(ctx, 4, 3, 3, 3, hairHi);
    px(ctx, 21, 1, 9, 9, outline);
    px(ctx, 22, 2, 7, 7, hairMid);
    px(ctx, 23, 3, 3, 3, hairHi);
    // Ribbon bands around both buns!
    px(ctx, 4, 8, 5, 2, gene.accent);
    px(ctx, 23, 8, 5, 2, gene.accent);
    px(ctx, 1, 9, 3, 6, gene.accent); // fluttering ribbon tail!
  } else if (gene.hairStyle === 'sleek_bob') {
    // Stylish layered street-anime bob silhouette framing cheeks!
    px(ctx, 4, 7, 24, 17, outline);
    px(ctx, 5, 8, 22, 15, hairMid);
    px(ctx, 6, 9, 5, 10, hairHi);
    px(ctx, 21, 13, 5, 9, hairSh);
  } else if (gene.hairStyle === 'dreads') {
    px(ctx, 3, 8, 6, 17, outline);
    px(ctx, 23, 8, 6, 15, outline);
    px(ctx, 4, 9, 4, 15, hairMid);
    px(ctx, 24, 9, 4, 13, hairMid);
    px(ctx, 5, 11, 1, 11, hairSh);
    px(ctx, 26, 11, 1, 9, hairSh);
    // Gold/accent dread beads!
    px(ctx, 4, 21, 2, 2, gene.accent);
    px(ctx, 6, 22, 2, 2, '#facc15');
    px(ctx, 25, 20, 2, 2, gene.accent);
  }

  // Sculpted NBA Jam Big-Head Skull & Jaw (18x17 core facing slightly right!)
  // Crisp rounded pixel outline
  px(ctx, 7, 7, 18, 19, outline);
  px(ctx, 6, 9, 20, 15, outline);
  px(ctx, 9, 25, 14, 2, outline); // sculpted chin outline

  // Left ear (with optional gold hoop earring!)
  px(ctx, 5, 15, 3, 5, outline);
  px(ctx, 6, 16, 2, 3, skinSh);
  if (trait === 'earring') {
    px(ctx, 5, 19, 3, 3, '#facc15');
    px(ctx, 6, 20, 1, 1, '#090d16'); // hoop hole!
  }

  // Main face fill with 3-tone cel shading!
  px(ctx, 8, 8, 16, 17, skinMid);
  px(ctx, 7, 10, 18, 13, skinMid);
  px(ctx, 10, 24, 12, 2, skinMid);

  // Forehead & cheek warm highlight (makes faces POP on dark courts!)
  px(ctx, 10, 9, 10, 3, skinHi);
  px(ctx, 19, 17, 4, 2, skinHi);
  px(ctx, 10, 17, 3, 2, skinHi);

  // Deep jawline & cheek shadow (gives 3D anime volume!)
  px(ctx, 7, 19, 3, 4, skinSh);
  px(ctx, 8, 22, 15, 2, skinSh);
  px(ctx, 10, 24, 12, 2, skinSh);
  px(ctx, 12, 25, 8, 1, skinDeep);

  // Nose bridge + highlight
  px(ctx, 17, 16, 2, 3, skinSh);
  px(ctx, 17, 16, 1, 2, skinHi);

  // ============================================================
  // EXPRESSIVE EYES & MOUTH PER MOOD!
  // ============================================================
  if (mood === 'shocked') {
    // Hilarious ANKLE-BROKEN X_X / O_O shocked face!
    // Left eye wide comic swirl/X
    px(ctx, 10, 13, 5, 5, '#ffffff');
    px(ctx, 11, 14, 1, 1, '#090d16');
    px(ctx, 13, 14, 1, 1, '#090d16');
    px(ctx, 12, 15, 1, 1, '#090d16');
    px(ctx, 11, 16, 1, 1, '#090d16');
    px(ctx, 13, 16, 1, 1, '#090d16');
    // Right eye
    px(ctx, 18, 13, 5, 5, '#ffffff');
    px(ctx, 19, 14, 1, 1, '#090d16');
    px(ctx, 21, 14, 1, 1, '#090d16');
    px(ctx, 20, 15, 1, 1, '#090d16');
    px(ctx, 19, 16, 1, 1, '#090d16');
    px(ctx, 21, 16, 1, 1, '#090d16');
    // Screaming shocked 'O' mouth!
    px(ctx, 14, 20, 5, 4, '#090d16');
    px(ctx, 15, 21, 3, 2, '#ef4444');
    // Blue anime sweat drop!
    px(ctx, 24, 11, 3, 5, '#38bdf8');
    px(ctx, 25, 12, 1, 2, '#ffffff');
  } else {
    const isHype = mood === 'hype';
    const isSmirk = mood === 'smirk';

    // Fierce angled eyebrows
    px(ctx, 10, 12, 5, 2, hairSh);
    px(ctx, 14, 13, 2, 1, hairSh);
    px(ctx, 18, 12, 5, 2, hairSh);
    px(ctx, 18, 13, 2, 1, hairSh);

    // Big Expressive Anime / Arcade Eyes (4x4 each!)
    const eyeGlow = isHype ? '#facc15' : gene.accent;
    // Left eye
    px(ctx, 10, 14, 5, 4, '#ffffff');
    px(ctx, 12, 14, 3, 4, '#090d16');
    px(ctx, 13, 15, 2, 2, isHype ? '#ff4d2e' : eyeGlow);
    px(ctx, 12, 14, 1, 1, '#ffffff'); // bright eye sparkle!
    // Right eye
    px(ctx, 18, 14, 5, 4, '#ffffff');
    px(ctx, 20, 14, 3, 4, '#090d16');
    px(ctx, 21, 15, 2, 2, isHype ? '#ff4d2e' : eyeGlow);
    px(ctx, 20, 14, 1, 1, '#ffffff');

    // Stylish anime eyelashes & subtle rosy cheek glow for female stars!
    if (isFemale) {
      px(ctx, 9, 13, 2, 1, '#090d16');
      px(ctx, 9, 14, 1, 1, '#090d16');
      px(ctx, 23, 13, 2, 1, '#090d16');
      px(ctx, 23, 14, 1, 1, '#090d16');
      // Soft rose cheek highlight
      px(ctx, 9, 18, 3, 1, 'rgba(244, 114, 182, 0.55)');
      px(ctx, 21, 18, 3, 1, 'rgba(244, 114, 182, 0.55)');
    }

    // Dynamic Mouth Expression!
    if (isHype) {
      // ROARING BATTLE MOUTH (Dunking / ON FIRE / Skills!)
      px(ctx, 12, 19, 9, 5, '#090d16');
      px(ctx, 13, 20, 7, 1, '#ffffff'); // top clenched teeth!
      px(ctx, 13, 21, 7, 2, '#dc2626'); // roaring mouth interior!
      px(ctx, 14, 23, 5, 1, '#ffffff'); // bottom teeth
    } else if (isSmirk) {
      // Cocky NBA Jam superstar grin!
      px(ctx, 13, 20, 8, 3, '#090d16');
      px(ctx, 14, 21, 6, 1, '#ffffff');
      px(ctx, 20, 20, 2, 1, '#090d16');
    } else {
      // Confident athletic smirk
      px(ctx, 14, 21, 6, 1, '#431407');
      px(ctx, 19, 20, 2, 1, '#431407');
      px(ctx, 15, 22, 4, 1, skinDeep);
    }
  }

  // ============================================================
  // SIGNATURE FACIAL TRAITS (Instant Recognizability!)
  // ============================================================
  if (trait === 'bandaid') {
    px(ctx, 13, 17, 7, 2, '#f8fafc');
    px(ctx, 14, 17, 1, 2, '#cbd5e1');
    px(ctx, 18, 17, 1, 2, '#cbd5e1');
  } else if (trait === 'scar') {
    px(ctx, 9, 18, 2, 1, '#dc2626');
    px(ctx, 10, 19, 2, 1, '#dc2626');
    px(ctx, 11, 20, 2, 1, '#b91c1c');
  } else if (trait === 'cheek_stripe') {
    px(ctx, 10, 18, 4, 1, '#0f172a');
    px(ctx, 19, 18, 4, 1, '#0f172a');
  } else if (trait === 'goatee') {
    px(ctx, 12, 23, 9, 3, hairSh);
    px(ctx, 13, 19, 7, 1, hairSh); // rugged mustache
    px(ctx, 11, 20, 2, 4, hairSh);
    px(ctx, 20, 20, 2, 4, hairSh);
  } else if (trait === 'mouthguard' && mood !== 'shocked') {
    px(ctx, 19, 20, 4, 2, gene.accent);
    px(ctx, 20, 20, 2, 1, '#ffffff');
  } else if (trait === 'goggles') {
    // Classic retro basketball Rec-Specs!
    px(ctx, 6, 14, 20, 2, '#f8fafc'); // strap
    px(ctx, 9, 13, 7, 6, outline);
    px(ctx, 17, 13, 7, 6, outline);
    px(ctx, 10, 14, 5, 4, '#38bdf8');
    px(ctx, 18, 14, 5, 4, '#38bdf8');
    px(ctx, 11, 14, 2, 1, '#ffffff'); // lens shine
    px(ctx, 19, 14, 2, 1, '#ffffff');
    px(ctx, 15, 15, 3, 2, '#f8fafc'); // nose bridge
  } else if (trait === 'sunglasses') {
    px(ctx, 8, 13, 17, 5, outline);
    px(ctx, 9, 14, 6, 3, '#1e1b4b');
    px(ctx, 17, 14, 7, 3, '#1e1b4b');
    px(ctx, 10, 14, 2, 1, gene.accent); // neon glint!
    px(ctx, 11, 15, 2, 1, '#ffffff');
    px(ctx, 18, 14, 2, 1, gene.accent);
    px(ctx, 19, 15, 2, 1, '#ffffff');
  }

  // ============================================================
  // FRONT ICONIC OVERSIZED HAIR SILHOUETTES!
  // ============================================================
  switch (gene.hairStyle) {
    case 'bald_shine':
      // Iconic Jordan / Shaq gleaming chrome scalp + sparkle!
      px(ctx, 10, 8, 8, 2, skinHi);
      px(ctx, 11, 9, 3, 1, '#ffffff');
      px(ctx, 12, 8, 1, 3, '#ffffff');
      break;

    case 'flame_crown':
      // Wild Sakuragi / Super-Anime giant spikes!
      px(ctx, 5, 4, 22, 7, outline);
      px(ctx, 7, 1, 18, 5, outline);
      px(ctx, 6, 5, 20, 6, hairMid);
      px(ctx, 8, 2, 4, 6, hairMid);
      px(ctx, 13, 0, 5, 7, hairMid);
      px(ctx, 19, 2, 5, 6, hairMid);
      px(ctx, 23, 4, 4, 5, hairMid);
      // Bright flame-spike highlights
      px(ctx, 9, 3, 2, 3, hairHi);
      px(ctx, 14, 1, 3, 4, hairHi);
      px(ctx, 20, 3, 2, 3, hairHi);
      // Forehead bangs
      px(ctx, 9, 9, 3, 3, hairSh);
      px(ctx, 16, 9, 2, 2, hairSh);
      break;

    case 'mohawk':
      // Towering razor punk mohawk!
      px(ctx, 11, 0, 10, 10, outline);
      px(ctx, 12, 1, 8, 9, hairMid);
      px(ctx, 13, 1, 4, 6, hairHi);
      px(ctx, 17, 3, 3, 6, hairSh);
      // Shaved side temple fade
      px(ctx, 7, 9, 4, 2, skinSh);
      px(ctx, 21, 9, 4, 2, skinSh);
      break;

    case 'headband':
      // Big anime hair + wide glowing headband with flowing side tails!
      px(ctx, 6, 3, 20, 8, outline);
      px(ctx, 7, 4, 18, 7, hairMid);
      px(ctx, 10, 4, 8, 3, hairHi);
      px(ctx, 17, 2, 4, 3, hairHi);
      // Wide vibrant headband!
      px(ctx, 6, 9, 20, 3, outline);
      px(ctx, 7, 9, 18, 3, gene.accent);
      px(ctx, 9, 9, 8, 1, '#ffffff');
      // Fluttering headband tails behind head!
      px(ctx, 1, 9, 6, 3, gene.accent);
      px(ctx, 0, 11, 4, 3, shadeHex(gene.accent, 0.8));
      break;

    case 'visor':
      // Sleek cyber hair + glowing wrap-around neon visor!
      px(ctx, 6, 4, 20, 7, outline);
      px(ctx, 7, 5, 18, 6, hairMid);
      px(ctx, 10, 5, 9, 2, hairHi);
      if (trait !== 'goggles' && trait !== 'sunglasses') {
        px(ctx, 8, 13, 18, 5, outline);
        px(ctx, 9, 14, 16, 3, gene.accent);
        px(ctx, 11, 14, 5, 1, '#ffffff');
        px(ctx, 18, 15, 4, 1, '#ffffff');
      }
      break;

    case 'afro':
      // Front hairline curve over forehead
      px(ctx, 7, 7, 18, 4, hairMid);
      px(ctx, 9, 7, 8, 2, hairHi);
      break;

    case 'dreads':
      // Front crown dreads + headband
      px(ctx, 6, 4, 20, 7, outline);
      px(ctx, 7, 5, 18, 6, hairMid);
      px(ctx, 9, 5, 3, 5, hairHi);
      px(ctx, 14, 5, 3, 5, hairHi);
      px(ctx, 19, 5, 3, 5, hairHi);
      px(ctx, 7, 10, 18, 2, gene.accent);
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
      // Cute jagged anime bangs + cheek locks
      px(ctx, 7, 9, 3, 5, hairMid);
      px(ctx, 14, 9, 3, 3, hairSh);
      px(ctx, 21, 9, 3, 5, hairMid);
      break;

    case 'sleek_bob':
      px(ctx, 5, 3, 22, 8, outline);
      px(ctx, 6, 4, 20, 7, hairMid);
      px(ctx, 9, 4, 11, 3, hairHi);
      // Asymmetric swept bangs + glowing hairpin!
      px(ctx, 6, 9, 3, 10, hairMid);
      px(ctx, 22, 9, 3, 9, hairMid);
      px(ctx, 9, 8, 5, 3, hairSh);
      px(ctx, 19, 8, 4, 2, gene.accent); // glowing neon hairpin!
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
      // Swept stylish anime pompadour!
      px(ctx, 6, 3, 21, 8, outline);
      px(ctx, 7, 4, 19, 6, hairMid);
      px(ctx, 11, 3, 12, 3, hairHi);
      px(ctx, 22, 5, 4, 4, hairMid);
      px(ctx, 7, 8, 4, 3, hairSh);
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

  // Distinct torso width per body build!
  const torsoW = build === 'tank' ? 14 : build === 'athletic' ? 12 : 10;
  const torsoX = Math.round((BODY_W - torsoW) / 2);

  // Ankle-Broken sitting-on-floor body!
  if (pose === 'broken') {
    // Outstretched legs sitting on hardwood
    px(ctx, 14, 20, 14, 8, outline);
    px(ctx, 15, 21, 6, 5, kit.shorts);
    px(ctx, 20, 22, 5, 4, skinMid);
    px(ctx, 23, 21, 5, 6, gene.shoes);
    px(ctx, 23, 25, 5, 2, '#ffffff');
    // Sitting torso leaning back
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

  // ---- LEGS & FLASHY HIGH-TOP SNEAKERS ----
  const drawLeg = (lx: number, ly: number, isBack: boolean) => {
    px(ctx, lx - 1, ly - 1, 6, 11, outline);
    px(ctx, lx, ly, 4, 4, isBack ? skinSh : skinMid);
    // Athletic calf sleeve on front leg for athletic/lean builds!
    if (!isBack && build !== 'tank') {
      px(ctx, lx, ly + 1, 4, 2, gene.accent);
    }
    // White crew sock
    px(ctx, lx, ly + 4, 4, 2, '#f8fafc');
    // Detailed Jordan-style High-Top Sneaker!
    px(ctx, lx - 1, ly + 6, 7, 4, outline);
    px(ctx, lx, ly + 6, 5, 3, gene.shoes);
    px(ctx, lx + 1, ly + 6, 2, 1, shoeHi);
    px(ctx, lx, ly + 8, 6, 1, '#ffffff'); // crisp white midsole!
  };

  drawLeg(lLegX, lLegY + bobY, true);
  drawLeg(rLegX, rLegY + bobY, false);

  // ---- BAGGY STREETBALL SHORTS ----
  const shortsW = torsoW + 2;
  const shortsX = torsoX - 1 + leanX;
  px(ctx, shortsX - 1, 15 + bobY, shortsW + 2, 8, outline);
  px(ctx, shortsX, 16 + bobY, shortsW, 6, kit.shorts);
  px(ctx, shortsX, 19 + bobY, shortsW, 3, shortsSh);
  // Side racing stripes!
  px(ctx, shortsX, 16 + bobY, 2, 6, kit.secondary);
  px(ctx, shortsX + shortsW - 2, 16 + bobY, 2, 6, kit.secondary);

  // ---- SLEEVELESS BASKETBALL TANK JERSEY ----
  const tx = torsoX + leanX;
  const ty = 6 + bobY;
  px(ctx, tx - 1, ty - 1, torsoW + 2, 12, outline);
  px(ctx, tx, ty, torsoW, 10, priMid);
  px(ctx, tx, ty, torsoW, 2, priHi);
  px(ctx, tx, ty + 8, torsoW, 2, priSh);

  // Pattern details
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
  // V-neck collar trim
  px(ctx, tx + 3, ty, torsoW - 6, 1, kit.trim);

  // CRISP READABLE JERSEY NUMBER ON CHEST!
  drawPixelNumber(ctx, gene.number, tx + torsoW / 2, ty + 2, '#ffffff', outline);

  // ---- SCULPTED ARMS + SHOOTING SLEEVES / WRISTBANDS ----
  const drawArm = (ax: number, mode: 'down' | 'up' | 'dribble' | 'cross', hasSleeve: boolean) => {
    const armW = build === 'tank' ? 4 : 3;
    if (mode === 'cross') return;
    if (mode === 'up') {
      px(ctx, ax - 1, 0 + bobY, armW + 2, 11, outline);
      px(ctx, ax, 1 + bobY, armW, 9, skinMid);
      px(ctx, ax, 1 + bobY, 1, 4, skinHi);
      if (hasSleeve) px(ctx, ax, 4 + bobY, armW, 5, gene.accent);
      else px(ctx, ax, 3 + bobY, armW, 2, gene.accent); // wristband!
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
    // Classic Pick & Roll crossed arms across chest!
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

  // Dramatic Streetball Comic Backdrop!
  px(ctx, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, '#0b1124');
  // Diagonal energetic stripes in team primary color
  for (let i = -PORTRAIT_SIZE; i < PORTRAIT_SIZE * 2; i += 8) {
    ctx.fillStyle = shadeHex(kit.primary, 0.36);
    for (let y = 0; y < PORTRAIT_SIZE; y++) {
      ctx.fillRect(i + Math.floor(y * 0.55), y, 4, 1);
    }
  }
  // Glowing rim aura behind head
  ctx.fillStyle = shadeHex(gene.accent, 0.28);
  ctx.fillRect(8, 6, 32, 32);

  // Broad Shoulders + Sleeveless Tank Collar
  px(ctx, 4, 34, 40, 14, '#090d16');
  px(ctx, 6, 36, 9, 12, gene.skin);
  px(ctx, 33, 36, 9, 12, gene.skin);
  px(ctx, 13, 35, 22, 13, kit.primary);
  px(ctx, 13, 35, 3, 13, kit.secondary);
  px(ctx, 32, 35, 3, 13, kit.secondary);
  px(ctx, 18, 35, 12, 3, kit.trim);
  // Crisp chest number right on the portrait!
  drawPixelNumber(ctx, gene.number, 24, 40, '#ffffff', '#090d16');

  // Neck
  px(ctx, 19, 31, 10, 6, shadeHex(gene.skin, 0.8));

  // Stamp the full high-detail 32x30 Big Head centered prominently!
  const head = drawBigHead(player, 'normal');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(head, 8, 4, 32, 30);

  return canvas;
}

export class SpriteBank {
  private cache = new Map<string, PlayerSpriteSet>();

  getPlayerSprites(player: PlayerData, kit: TeamKit): PlayerSpriteSet {
    const key = `${player.id}_${kit.primary}_${kit.secondary}_${kit.pattern}_${player.appearance.shoes}_${player.appearance.accent}_v3`;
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
