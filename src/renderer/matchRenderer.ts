import { isPlayerOnFire } from '../engine/ai';
import { evaluateBlockChoreography, getBlockById } from '../engine/blockCatalog';
import {
  ARC_RADIUS,
  ARENA_MARGIN_X,
  ARENA_MARGIN_Y,
  BALL_RADIUS,
  COURT_H,
  COURT_W,
  getAttackDir,
  getTargetHoopX,
  HOOP_Y,
  LEFT_HOOP_X,
  PAINT_BOTTOM,
  PAINT_DEPTH,
  PAINT_TOP,
  RIGHT_HOOP_X,
  RIM_RADIUS,
  RIM_Z,
} from '../engine/constants';
import { evaluateCrossoverChoreography, getCrossoverById } from '../engine/crossoverCatalog';
import { evaluateDunkChoreography, getDunkById } from '../engine/dunkCatalog';
import { getDuoById } from '../engine/duoCatalog';
import { evaluatePasserPose, getPassById } from '../engine/passCatalog';
import { evaluateStealChoreography, getStealById } from '../engine/stealCatalog';
import { evaluateThreeShooterPose, getThreeById } from '../engine/threeCatalog';
import type { EngineVisualEvent, MatchEngine } from '../engine/matchEngine';
import type { HoopSpringState } from '../engine/physics';
import type { CourtPlayerState, CourtTheme, TeamKit } from '../game/types';
import { CourtCamera } from './camera';
import { sharedSpriteBank, type FaceMood, type PlayerSpriteSet, type SpritePoseKey } from './spriteBaker';
import { VfxSystem } from './vfx';

interface Spectator {
  x: number;
  y: number;
  shirt: string;
  skin: string;
  phase: number;
}

interface CourtPalette {
  outerBg: string;
  floorA: string;
  floorB: string;
  paintFill: string;
  lineColor: string;
  arcGlow: string;
  spotlightColor: string;
  spotlightAlpha: number;
}

const COURT_PALETTES: Record<CourtTheme, CourtPalette> = {
  sunset_cage: {
    outerBg: '#1c1512',
    floorA: '#433d38',
    floorB: '#3a3531',
    paintFill: '#b45309',
    lineColor: 'rgba(254, 243, 199, 0.9)',
    arcGlow: '#f97316',
    spotlightColor: 'rgba(251, 191, 36, 0.18)',
    spotlightAlpha: 0.2,
  },
  neon_rooftop: {
    outerBg: '#090617',
    floorA: '#1e1b4b',
    floorB: '#17153d',
    paintFill: '#6d28d9',
    lineColor: '#22d3ee',
    arcGlow: '#ec4899',
    spotlightColor: 'rgba(236, 72, 153, 0.22)',
    spotlightAlpha: 0.26,
  },
  harbor_storm: {
    outerBg: '#040914',
    floorA: '#1e293b',
    floorB: '#162030',
    paintFill: '#0369a1',
    lineColor: 'rgba(186, 230, 253, 0.9)',
    arcGlow: '#38bdf8',
    spotlightColor: 'rgba(125, 211, 252, 0.24)',
    spotlightAlpha: 0.28,
  },
  underground: {
    outerBg: '#081715',
    floorA: '#173835',
    floorB: '#153330',
    paintFill: '#087567',
    lineColor: '#fee7ae',
    arcGlow: '#ffaf30',
    spotlightColor: 'rgba(255, 184, 71, 0.27)',
    spotlightAlpha: 0.26,
  },
  starlight_dome: {
    outerBg: '#060a18',
    floorA: '#c68e50',
    floorB: '#b77f42',
    paintFill: '#1e3a8a',
    lineColor: '#ffffff',
    arcGlow: '#facc15',
    spotlightColor: 'rgba(254, 249, 195, 0.28)',
    spotlightAlpha: 0.34,
  },
};

// The disused metro platform runs along the upper sideline, behind the fans.
function paintStation(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.save();
  ctx.fillStyle = '#0c2322';
  ctx.fillRect(0, 0, width, ARENA_MARGIN_Y);
  for (let x = 0; x < width; x += 32) {
    for (let y = 0; y < ARENA_MARGIN_Y; y += 12) {
      ctx.fillStyle = y % 24 ? '#294442' : '#25403e';
      ctx.fillRect(x - (y % 24), y, 31, 11);
    }
  }
  ctx.fillStyle = '#db8920';
  ctx.fillRect(0, 49, width, 5);
  ctx.fillStyle = '#061514';
  ctx.fillRect(0, 60, width, 36);
  ctx.font = '900 12px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (let bay = -4; bay <= 4; bay++) {
    const x = width / 2 + bay * 184;
    ctx.fillStyle = '#091b1d';
    ctx.fillRect(x - 92, 0, 15, 96);
    ctx.fillRect(x - 46, 26, 92, 21);
    ctx.fillStyle = '#4a6461';
    ctx.fillRect(x - 92, 0, 3, 96);
    ctx.fillRect(x - 83, 0, 2, 96);
    ctx.fillStyle = '#ffc047';
    if (bay % 2 === 0) {
      ctx.fillRect(x + 26, 28, 18, 17);
      ctx.fillText('PLATFORM', x - 9, 37);
      ctx.fillStyle = '#132a27';
      ctx.fillText('0', x + 35, 37);
    } else {
      ctx.fillText(x < width / 2 ? '<<<  EXIT' : 'EXIT  >>>', x, 37);
    }
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ffad32';
    ctx.fillStyle = '#fff0ae';
    ctx.fillRect(x - 75, 18, 150, 4);
    ctx.restore();
    // Recessed platform screen doors and vertical handles.
    for (const dx of [-76, 49]) {
      ctx.fillStyle = '#0c2322';
      ctx.fillRect(x + dx, 25, 28, 58);
      ctx.fillStyle = '#557975';
      ctx.fillRect(x + dx + 3, 29, 22, 25);
      ctx.fillStyle = '#091716';
      ctx.fillRect(x + dx + 13, 25, 2, 58);
    }
  }
  ctx.restore();
}

function paintPlatformFloor(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
  ctx.save();
  ctx.translate(ox, oy);
  // Concrete slabs, brass expansion joints and chevrons on the platform edges.
  for (let x = 20; x < COURT_W - 20; x += 90) {
    ctx.fillStyle = 'rgba(0,12,12,0.28)';
    ctx.fillRect(x, 0, 1, COURT_H);
    ctx.fillStyle = 'rgba(255,219,145,0.24)';
    for (let y = 0; y < COURT_H; y += COURT_H / 8) {
      ctx.fillRect(x + 5, y + 5, 2, 2);
      ctx.fillRect(x + 83, y + 5, 2, 2);
    }
  }
  for (const x of [0, COURT_W - 14]) {
    ctx.fillStyle = '#071615';
    ctx.fillRect(x, 0, 14, COURT_H);
    ctx.fillStyle = '#e4a735';
    for (let y = 2; y < COURT_H - 8; y += 18) {
      for (let i = 0; i < 7; i++) ctx.fillRect(x + i * 2, y + i, 2, 8);
    }
  }
  ctx.fillStyle = '#f5ad2a';
  ctx.fillRect(20, COURT_H + 3, COURT_W - 40, 3);
  for (let x = 20; x < COURT_W - 20; x += 12) ctx.fillRect(x, COURT_H + 9, 8, 3);
  ctx.restore();
}

// Pixel-art front of the last train, painted inside the center circle.
function paintMetroEmblem(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#082c2b';
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#faba42';
  ctx.fillRect(-22, -26, 44, 44);
  ctx.fillRect(-18, -30, 36, 52);
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(-14 - 2 * i, 22 + 3 * i, 6, 3);
    ctx.fillRect(8 + 2 * i, 22 + 3 * i, 6, 3);
  }
  ctx.fillStyle = '#082c2b';
  ctx.fillRect(-8, -26, 16, 4);
  ctx.fillRect(-18, -18, 16, 19);
  ctx.fillRect(2, -18, 16, 19);
  ctx.fillRect(-18, 7, 36, 9);
  ctx.fillStyle = '#ffefbb';
  ctx.fillRect(-15, 9, 5, 5);
  ctx.fillRect(10, 9, 5, 5);
  ctx.restore();
}

export class MatchRenderer {
  readonly camera = new CourtCamera();
  readonly vfx: VfxSystem;
  private courtCache: HTMLCanvasElement;
  private crowd: Spectator[] = [];
  private time = 0;
  private hypeFlashTimer = 0;
  megaHeadMode = true;

  constructor(
    private theme: CourtTheme,
    private homeKit: TeamKit,
    private awayKit: TeamKit,
  ) {
    this.vfx = new VfxSystem(theme);
    this.courtCache = this.bakeStaticFullCourt(theme);
    this.generateCrowd(homeKit, awayKit);
  }

  private bakeStaticFullCourt(theme: CourtTheme): HTMLCanvasElement {
    const pal = COURT_PALETTES[theme];
    const totalW = COURT_W + ARENA_MARGIN_X * 2;
    const totalH = COURT_H + ARENA_MARGIN_Y * 2;
    const c = document.createElement('canvas');
    c.width = totalW;
    c.height = totalH;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = pal.outerBg;
    ctx.fillRect(0, 0, totalW, totalH);

    // Rich NBA Jam Upper Scenery / Bleachers Band!
    if (theme === 'sunset_cage') {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 12);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x < totalW; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 36, ARENA_MARGIN_Y + 12);
        ctx.moveTo(x + 36, 0);
        ctx.lineTo(x, ARENA_MARGIN_Y + 12);
        ctx.stroke();
      }
    } else if (theme === 'neon_rooftop') {
      ctx.fillStyle = '#120a2c';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 14);
      for (let i = 0; i < 24; i++) {
        const bx = i * 56;
        const bh = 32 + ((i * 23) % 52);
        ctx.fillStyle = i % 2 === 0 ? '#1e1b4b' : '#311054';
        ctx.fillRect(bx, ARENA_MARGIN_Y + 14 - bh, 50, bh);
        ctx.fillStyle = i % 2 === 0 ? '#22d3ee' : '#ec4899';
        ctx.fillRect(bx + 8, ARENA_MARGIN_Y + 14 - bh + 8, 26, 4);
      }
    } else if (theme === 'harbor_storm') {
      ctx.fillStyle = '#0a1428';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 14);
      const cont = ['#0f766e', '#9a3412', '#1d4ed8'];
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = cont[i % cont.length];
        ctx.fillRect(10 + i * 118, 22, 108, 66);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        for (let r = 0; r < 6; r++) ctx.fillRect(16 + i * 118 + r * 16, 26, 5, 58);
      }
    } else if (theme === 'underground') {
      paintStation(ctx, totalW);
    } else {
      ctx.fillStyle = '#0d152a';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 16);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(0, ARENA_MARGIN_Y + 4, totalW, 4);
    }

    const ox = ARENA_MARGIN_X;
    const oy = ARENA_MARGIN_Y;

    // Apron border
    ctx.fillStyle = theme === 'starlight_dome' ? '#1e1b4b' : '#111827';
    ctx.fillRect(ox - 24, oy - 8, COURT_W + 48, COURT_H + 20);

    // Horizontal Hardwood Planks / Asphalt Strips!
    const rows = theme === 'starlight_dome' ? 14 : 8;
    const rowH = COURT_H / rows;
    for (let i = 0; i < rows; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(ox + 20, oy + i * rowH, COURT_W - 40, rowH + 1);
    }
    if (theme === 'underground') paintPlatformFloor(ctx, ox, oy);

    // Subtle floor texture grain
    for (let i = 0; i < 1400; i++) {
      const gx = ox + 22 + Math.floor(Math.random() * ((COURT_W - 44) / 2)) * 2;
      const gy = oy + Math.floor(Math.random() * (COURT_H / 2)) * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // LEFT & RIGHT PAINTED KEYS!
    ctx.fillStyle = pal.paintFill;
    ctx.globalAlpha = theme === 'starlight_dome' ? 0.92 : 0.8;
    ctx.fillRect(ox + 20, oy + PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);
    ctx.fillRect(ox + COURT_W - 20 - PAINT_DEPTH, oy + PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);
    ctx.globalAlpha = 1;

    // Court Boundary & Half-Court Center Circle
    ctx.strokeStyle = pal.lineColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 20, oy + 6, COURT_W - 40, COURT_H - 12);

    ctx.beginPath();
    ctx.moveTo(ox + COURT_W / 2, oy + 6);
    ctx.lineTo(ox + COURT_W / 2, oy + COURT_H - 6);
    ctx.stroke();

    // Center court emblem circle
    ctx.fillStyle = pal.paintFill;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(ox + COURT_W / 2, oy + HOOP_Y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    if (theme === 'underground') paintMetroEmblem(ctx, ox + COURT_W / 2, oy + HOOP_Y);

    // Paint Outlines + Free-Throw Circles
    ctx.strokeRect(ox + 20, oy + PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);
    ctx.strokeRect(ox + COURT_W - 20 - PAINT_DEPTH, oy + PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);

    ctx.beginPath();
    ctx.arc(ox + 20 + PAINT_DEPTH, oy + HOOP_Y, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + COURT_W - 20 - PAINT_DEPTH, oy + HOOP_Y, 48, 0, Math.PI * 2);
    ctx.stroke();

    // LEFT & RIGHT GLOWING 3-POINT ARCS WITH AUTHENTIC STRAIGHT CORNER-3 LINES!
    ctx.save();
    if (theme === 'neon_rooftop' || theme === 'starlight_dome' || theme === 'underground') {
      ctx.shadowColor = pal.arcGlow;
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = theme === 'neon_rooftop' ? '#22d3ee' : pal.lineColor;
    ctx.lineWidth = 3.5;

    const cornerInset = 34;
    const dyCorner = HOOP_Y - cornerInset;
    const arcTheta = Math.asin(dyCorner / ARC_RADIUS);
    const dxCorner = Math.sqrt(ARC_RADIUS * ARC_RADIUS - dyCorner * dyCorner);

    // Left 3pt line (top corner -> arc -> bottom corner)
    ctx.beginPath();
    ctx.moveTo(ox + 20, oy + cornerInset);
    ctx.lineTo(ox + LEFT_HOOP_X + dxCorner, oy + cornerInset);
    ctx.arc(ox + LEFT_HOOP_X, oy + HOOP_Y, ARC_RADIUS, -arcTheta, arcTheta);
    ctx.lineTo(ox + 20, oy + COURT_H - cornerInset);
    ctx.stroke();

    // Right 3pt line (top corner -> arc -> bottom corner)
    ctx.beginPath();
    ctx.moveTo(ox + COURT_W - 20, oy + cornerInset);
    ctx.lineTo(ox + RIGHT_HOOP_X - dxCorner, oy + cornerInset);
    ctx.arc(ox + RIGHT_HOOP_X, oy + HOOP_Y, ARC_RADIUS, Math.PI + arcTheta, Math.PI - arcTheta, true);
    ctx.lineTo(ox + COURT_W - 20, oy + COURT_H - cornerInset);
    ctx.stroke();
    ctx.restore();

    return c;
  }

  private generateCrowd(homeKit: TeamKit, awayKit: TeamKit): void {
    const skins = ['#ffdbac', '#f1c27d', '#c68642', '#8d5524'];
    const neutral = ['#334155', '#e2e8f0', '#facc15', '#475569'];

    const rows = this.theme === 'underground' ? 2 : 3;
    for (let row = 0; row < rows; row++) {
      const y = -22 - row * 20;
      for (let x = -40; x <= COURT_W + 40; x += 20) {
        const r = Math.random();
        this.crowd.push({
          x: x + (row % 2) * 8,
          y,
          shirt:
            r < 0.38
              ? homeKit.primary
              : r < 0.66
                ? awayKit.primary
                : neutral[Math.floor(Math.random() * neutral.length)],
          skin: skins[Math.floor(Math.random() * skins.length)],
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  handleEvents(events: EngineVisualEvent[], engine: MatchEngine): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'dunk_slam':
          this.vfx.spawnDunkExplosion(
            ev.hoopSide,
            ev.impact,
            ev.dunkCode,
            ev.dunkName,
            ev.trailColor,
            ev.accentColor,
          );
          this.hypeFlashTimer = 1.5;
          break;
        case 'swish':
          this.vfx.spawnSwishSparkles(
            ev.hoopSide,
            ev.points,
            ev.isOnFire,
            ev.threeCode,
            ev.threeName,
            ev.swishFinish,
            ev.trailColor,
            ev.accentColor,
          );
          this.hypeFlashTimer = ev.points === 3 || ev.isOnFire ? 1.15 : 0.5;
          break;
        case 'rim_clang':
          this.vfx.spawnRimClang(ev.hoopSide);
          break;
        case 'block_swat':
          this.vfx.spawnBlockSwat(
            ev.x,
            ev.y,
            ev.isSkill,
            ev.moveCode,
            ev.moveName,
            ev.trailColor,
            ev.accentColor,
          );
          this.hypeFlashTimer = 0.95;
          break;
        case 'ankle_broken':
          this.vfx.spawnAnkleBreak(
            ev.x,
            ev.y,
            ev.moveCode,
            ev.moveName,
            ev.ballTrick,
            ev.trailColor,
            ev.accentColor,
          );
          break;
        case 'shot_release':
          this.vfx.spawnShotRelease(ev.x, ev.y, ev.skill, ev.isOnFire, ev.trailColor);
          break;
        case 'pass_beam':
          this.vfx.spawnPassBeam(
            ev.fromX,
            ev.fromY,
            ev.toX,
            ev.toY,
            ev.color,
            ev.isAlleyOop,
            ev.passCode,
            ev.passName,
          );
          break;
        case 'steal':
          this.vfx.spawnStealBurst(
            ev.x,
            ev.y,
            ev.moveCode,
            ev.moveName,
            ev.trailColor,
            ev.accentColor,
          );
          break;
        case 'duo_combo':
          this.vfx.spawnDuoCombo(ev.x, ev.y, ev.label, ev.color, ev.accentColor);
          this.camera.addTrauma(0.45);
          this.hypeFlashTimer = 1.45;
          break;
        case 'skill_counter':
          this.vfx.spawnSkillCounter(ev.x, ev.y, ev.label, ev.color);
          this.camera.addTrauma(0.32);
          break;
        case 'overdrive':
          this.vfx.spawnOverdriveBurst(engine.ball.x);
          this.hypeFlashTimer = 1.6;
          break;
        case 'clutch_resolve':
          this.vfx.spawnCallout(engine.ball.x, engine.ball.y - 36, ev.label, ev.color);
          break;
        case 'camera_shake':
          this.camera.addTrauma(ev.trauma);
          break;
        default:
          break;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, engine: MatchEngine, dt: number): void {
    this.time += dt;
    if (this.hypeFlashTimer > 0) this.hypeFlashTimer = Math.max(0, this.hypeFlashTimer - dt);
    this.vfx.update(dt, this.theme);

    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    const isPortraitCanvas = W < 640;

    // Dynamic NBA Jam Side-Scrolling Camera Zoom!
    // Tuned so upper crowd + scrolling LED board + full court + bottom sideline stay cleanly framed!
    const baseZoom = isPortraitCanvas ? 0.88 : 1.14;
    let zoomMult = 1;
    if (engine.phase === 'score_celebration') zoomMult = 1.12;
    else if (engine.cutIn?.active) zoomMult = 1.15;
    else if (engine.ball.isBuzzerShot && engine.ball.flightMode === 'shot') zoomMult = 1.13;
    else if (engine.players.some((p) => p.action === 'dunk_flight')) zoomMult = 1.11;

    this.camera.update(
      engine.ball.x,
      engine.ball.y,
      engine.ball.vx,
      baseZoom * zoomMult,
      dt,
      W,
      H,
    );

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = COURT_PALETTES[this.theme].outerBg;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(W / 2 + this.camera.shakeX, H / 2 + this.camera.shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Static Full Court & Upper Arena
    ctx.drawImage(this.courtCache, -ARENA_MARGIN_X, -ARENA_MARGIN_Y);

    // 2. Cheering Pixel Crowd & Scrolling LED Boards
    const crowdExcite = this.hypeFlashTimer > 0 ? 2.2 : engine.anyZone ? 1.35 : 0.55;
    this.drawCrowd(ctx, crowdExcite);
    this.drawLedBoards(ctx, engine.anyZone);

    // 3. Floor Craters & Pass Beams
    this.drawFloorOverlays(ctx);

    // 4. Depth-Sorted Entities + Side-View Left & Right Hoops!
    this.drawEntitiesAndDualHoops(ctx, engine);

    // 5. World VFX (Zeus Bolts, Fire Pillars, Blackholes, Particles, Callouts)
    this.drawVfxWorld(ctx);

    // 6. Lighting, Rain & Lightning
    this.drawLightingAndWeather(ctx, engine.anyZone);

    ctx.restore();

    // 7. Screen-Space Anime Cut-In & Score Splash!
    this.drawScreenOverlays(ctx, engine, W, H);
  }

  private drawCrowd(ctx: CanvasRenderingContext2D, excitement: number): void {
    const t = this.time * (3.8 + excitement * 4.4);
    for (const fan of this.crowd) {
      const jump = Math.max(0, Math.sin(t + fan.phase)) * (excitement > 1.5 ? 6 : 1.5);
      const fx = Math.round(fan.x);
      const fy = Math.round(fan.y - jump);
      ctx.fillStyle = fan.shirt;
      ctx.fillRect(fx - 4, fy, 8, 7);
      ctx.fillStyle = fan.skin;
      ctx.fillRect(fx - 3, fy - 5, 6, 5);
    }
    if (this.theme === 'starlight_dome' || this.hypeFlashTimer > 0) {
      ctx.fillStyle = '#ffffff';
      const n = this.hypeFlashTimer > 0 ? 22 : 8;
      for (let i = 0; i < n; i++) {
        const seed = Math.floor(this.time * 15 + i * 97);
        const fx = ((seed * 173) % (COURT_W + 80)) - 40;
        const fy = -20 - ((seed * 29) % 52);
        ctx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  private drawLedBoards(ctx: CanvasRenderingContext2D, isOverdrive: boolean): void {
    const y = -11;
    const station = this.theme === 'underground';
    const bgCol =
      this.hypeFlashTimer > 0
        ? Math.floor(this.time * 14) % 2 === 0
          ? '#7c2d12'
          : '#1e1b4b'
        : isOverdrive
          ? '#7f1d1d'
          : '#090d16';
    const textCol =
      this.hypeFlashTimer > 0
        ? '#fef08a'
        : isOverdrive
          ? '#fde047'
          : station ? '#ffd580' : '#38bdf8';

    ctx.save();
    ctx.beginPath();
    ctx.rect(20, y, COURT_W - 40, 13);
    ctx.clip();

    ctx.fillStyle = bgCol;
    ctx.fillRect(20, y, COURT_W - 40, 13);
    ctx.fillStyle = isOverdrive ? '#ff4d2e' : station ? '#de9a33' : '#1e3a8a';
    ctx.fillRect(20, y, COURT_W - 40, 1);
    ctx.fillRect(20, y + 12, COURT_W - 40, 1);

    const tickerText = isOverdrive
      ? '  🔥 ZONE OVERDRIVE ACTIVE!!  ★  HE IS ON FIRE!!  ★  BOOMSHAKALAKA!!  '
      : station
        ? '  >>>  UNDERGROUND  ///  PLATFORM 0  >>>  LAST TRAIN  ///  NEXT STOP : WORLD DOME  '
        : '  ★ STREET HOOPS 3v3 ★  BOOMSHAKALAKA!!  ★  100 EXTREME DUNKS  ★  NBA JAM OVERDRIVE  ';
    ctx.font = 'bold 8px monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = textCol;

    const segW = 420;
    const scroll = (this.time * 48) % segW;
    for (let x = 20 - scroll; x < COURT_W - 20; x += segW) {
      ctx.fillText(tickerText, Math.round(x), y + 7);
    }
    ctx.restore();
  }

  private drawFloorOverlays(ctx: CanvasRenderingContext2D): void {
    // Impact craters under Left / Right hoops!
    for (const side of ['left', 'right'] as const) {
      const dest = this.vfx.getDestruct(side);
      if (dest.craterTimer <= 0) continue;
      const hx = side === 'left' ? LEFT_HOOP_X : RIGHT_HOOP_X;
      ctx.save();
      ctx.globalAlpha = Math.min(1, dest.craterTimer / 1.2) * 0.85;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(hx, HOOP_Y + 8, 44, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(hx + Math.cos(ang) * 16, HOOP_Y + 8 + Math.sin(ang) * 7);
        ctx.lineTo(hx + Math.cos(ang) * 58, HOOP_Y + 8 + Math.sin(ang) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const b of this.vfx.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.isAlleyOop ? 5 : 3;
      ctx.setLineDash(b.isAlleyOop ? [10, 5] : [6, 6]);
      ctx.beginPath();
      ctx.moveTo(b.fromX, b.fromY);
      ctx.lineTo(b.toX, b.toY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(b.toX, b.toY, 10 + (1 - a) * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSideHoop(
    ctx: CanvasRenderingContext2D,
    side: 'left' | 'right',
    hoop: HoopSpringState,
    shotClockInt: number,
    redLight: boolean,
    shattered: boolean,
    burningNet: boolean,
  ): void {
    const isLeft = side === 'left';
    const hx = isLeft ? LEFT_HOOP_X : RIGHT_HOOP_X;
    const outDir = isLeft ? -1 : 1; // direction toward baseline stanchion
    const sx = (Math.random() - 0.5) * hoop.boardShake * 6;
    const sy = (Math.random() - 0.5) * hoop.boardShake * 4;

    const rimScreenY = HOOP_Y - RIM_Z * 0.72 + hoop.rimFlex * 0.55;
    const baseScreenX = hx + outDir * 52;
    const boardX = hx + outDir * 15 + sx;
    const boardTopY = rimScreenY - 38 + sy;

    ctx.save();
    // Stanchion ground base pad & vertical heavy post
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(baseScreenX - 10, HOOP_Y - 10, 20, 22);
    ctx.fillStyle = '#334155';
    ctx.fillRect(baseScreenX - 5, boardTopY + 12, 10, HOOP_Y - (boardTopY + 12) + 4);
    // Angled neck boom connecting stanchion to backboard
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(baseScreenX, boardTopY + 18);
    ctx.lineTo(boardX, boardTopY + 26);
    ctx.stroke();

    // Shot Clock Box perched right above backboard!
    ctx.fillStyle = '#090d16';
    ctx.fillRect(boardX - 14, boardTopY - 20, 28, 16);
    ctx.strokeStyle = redLight ? '#ef4444' : '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(boardX - 14, boardTopY - 20, 28, 16);
    ctx.fillStyle = redLight ? '#ff4d2e' : '#facc15';
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, shotClockInt)).padStart(2, '0'), boardX, boardTopY - 9);

    // Side-Perspective Angled Glass Backboard (parallelogram for authentic 2.5D NBA Jam depth!)
    ctx.beginPath();
    ctx.moveTo(boardX - outDir * 5, boardTopY - 8);
    ctx.lineTo(boardX + outDir * 7, boardTopY + 4);
    ctx.lineTo(boardX + outDir * 7, boardTopY + 50);
    ctx.lineTo(boardX - outDir * 5, boardTopY + 38);
    ctx.closePath();
    ctx.fillStyle = shattered ? 'rgba(186, 230, 253, 0.14)' : 'rgba(226, 232, 240, 0.34)';
    ctx.fill();
    ctx.strokeStyle = redLight ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = redLight ? 3.5 : 2.5;
    if (redLight) {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Shattered spiderweb cracks on side backboard!
    if (shattered) {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(boardX, boardTopY + 24);
        ctx.lineTo(boardX + (Math.random() - 0.5) * 14, boardTopY + 4 + i * 7);
        ctx.stroke();
      }
    }

    // Swishing pixel net mesh
    ctx.strokeStyle = burningNet ? '#fb923c' : 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 1.6;
    if (burningNet) {
      ctx.shadowColor = '#ff4d2e';
      ctx.shadowBlur = 10;
    }
    const netH = 22;
    for (let i = -3; i <= 3; i++) {
      const topX = hx + (i / 3) * (RIM_RADIUS - 1);
      const botX = hx + (i / 3) * (RIM_RADIUS * 0.58) + hoop.netSwing * 0.65;
      ctx.beginPath();
      ctx.moveTo(topX, rimScreenY + 2);
      ctx.lineTo(botX, rimScreenY + netH);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(hx - RIM_RADIUS + 2 + hoop.netSwing * 0.25, rimScreenY + 9);
    ctx.lineTo(hx + RIM_RADIUS - 2 + hoop.netSwing * 0.25, rimScreenY + 9);
    ctx.moveTo(hx - RIM_RADIUS * 0.75 + hoop.netSwing * 0.5, rimScreenY + 16);
    ctx.lineTo(hx + RIM_RADIUS * 0.75 + hoop.netSwing * 0.5, rimScreenY + 16);
    ctx.stroke();

    // Orange iron rim bracket + ellipse
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(hx + outDir * RIM_RADIUS, rimScreenY);
    ctx.lineTo(boardX, rimScreenY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(hx, rimScreenY, RIM_RADIUS, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawEntitiesAndDualHoops(ctx: CanvasRenderingContext2D, engine: MatchEngine): void {
    const burningNet = engine.ball.isOnFireBall || engine.anyZone;
    const redBuzzer = engine.shotClock <= 2.5 || engine.clockSec <= 3 || engine.ball.isBuzzerShot;

    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [
      {
        y: HOOP_Y - 1,
        draw: () =>
          this.drawSideHoop(
            ctx,
            'left',
            engine.leftHoop,
            Math.ceil(engine.shotClock),
            redBuzzer,
            this.vfx.leftDestruct.shatteredGlassTimer > 0,
            burningNet && engine.offenseTeam === 'away',
          ),
      },
      {
        y: HOOP_Y - 1,
        draw: () =>
          this.drawSideHoop(
            ctx,
            'right',
            engine.rightHoop,
            Math.ceil(engine.shotClock),
            redBuzzer,
            this.vfx.rightDestruct.shatteredGlassTimer > 0,
            burningNet && engine.offenseTeam === 'home',
          ),
      },
    ];

    for (const p of engine.players) {
      items.push({ y: p.y, draw: () => this.drawPlayer(ctx, p, engine) });
    }

    const dunker = engine.players.find((p) => p.action === 'dunk_flight');
    const activeBallScale = dunker ? dunker.dunkBallScale : (engine.ball.ballScale ?? 1);

    items.push({
      y: engine.ball.y + (engine.ball.flightMode === 'shot' ? 8 : 2),
      draw: () =>
        this.drawBall(
          ctx,
          engine.ball.x,
          engine.ball.y,
          engine.ball.z,
          engine.ball.rotAngle,
          engine.ball.activeSkill,
          engine.ball.isOnFireBall,
          engine.ball.trail,
          activeBallScale,
          engine.ball.ballVisible !== false,
          engine.ball.tetherFrom ?? null,
          engine.ball.portalEntry ?? null,
          engine.ball.portalExit ?? null,
        ),
    });

    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, p: CourtPlayerState, engine: MatchEngine): void {
    const kit = p.team === 'home' ? this.homeKit : this.awayKit;
    const sprites = sharedSpriteBank.getPlayerSprites(p.data, kit);
    const pose = sharedSpriteBank.resolvePose(p.action, p.animTime);
    const isCarrier = engine.ball.ownerId === p.data.id;
    const onFire = isPlayerOnFire(p);
    const mood = sharedSpriteBank.resolveMood(p.action, onFire);
    const blueHeat = !onFire && p.streak >= 2;
    const isOverdrive = engine.inZone(p.team);

    for (const ghost of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.45;
      const gPose = sharedSpriteBank.resolvePose(ghost.action, p.animTime);
      this.drawCharacterAt(
        ctx,
        sprites,
        gPose,
        'hype',
        ghost.x,
        ghost.y,
        ghost.z,
        ghost.facingX,
        p.data.appearance.heightScale,
        p.animTime,
        ghost.color,
      );
      ctx.restore();
    }

    // Team ground ring & ball-carrier pointer
    ctx.save();
    const baseRing = p.team === 'home' ? 'rgba(56, 189, 248, 0.55)' : 'rgba(251, 113, 133, 0.48)';
    const ringColor = onFire
      ? '#ff4d2e'
      : p.action === 'screen_set'
        ? '#f59e0b'
        : isOverdrive
          ? '#facc15'
          : blueHeat
            ? '#38bdf8'
            : isCarrier
              ? p.team === 'home'
                ? '#facc15'
                : '#fb7185'
              : baseRing;
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = isCarrier || onFire || p.action === 'screen_set' ? 3 : 1.8;
    const pulse = isCarrier || onFire ? Math.sin(this.time * 13) * 2 : 0;
    ctx.beginPath();
    ctx.ellipse(
      p.x,
      p.y + 4,
      (p.action === 'screen_set' ? 24 : 18) + pulse,
      (p.action === 'screen_set' ? 11 : 7.5) + pulse * 0.4,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    if (isCarrier) {
      ctx.fillStyle = p.team === 'home' ? '#facc15' : '#fb7185';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 15);
      ctx.lineTo(p.x - 5, p.y + 9);
      ctx.lineTo(p.x + 5, p.y + 9);
      ctx.closePath();
      ctx.fill();
    }

    if (onFire) {
      for (let i = 0; i < 5; i++) {
        const fx = p.x + Math.cos(this.time * 10 + i * 1.3) * 14;
        const fy = p.y - 6 - ((this.time * 44 + i * 11) % 24);
        ctx.fillStyle = i % 2 === 0 ? '#ff4d2e' : '#facc15';
        ctx.fillRect(Math.round(fx), Math.round(fy), 4, 4);
      }
    }
    ctx.restore();

    // Side-profile 100-dunk, 40-crossover, and 30-three-point visual props!
    let showCape = false;
    let showWindVortex = false;
    let showHoverCharge = false;
    let dunkTrailColor = '#ff4d2e';
    let moveAuraColor: string | null = null;
    if (p.action === 'dunk_flight' && p.activeDunkId !== null) {
      const dDef = getDunkById(p.activeDunkId);
      dunkTrailColor = dDef.trailColor;
      moveAuraColor = dDef.trailColor;
      const ev = evaluateDunkChoreography(
        dDef,
        p.dunkProgress,
        p.dunkStartX,
        p.dunkStartY,
        getTargetHoopX(p.team),
        HOOP_Y,
      );
      showCape = ev.showCape;
      showWindVortex = ev.showWindVortex;
      showHoverCharge = ev.showHoverCharge;

      for (const cl of ev.clonePositions) {
        ctx.save();
        ctx.globalAlpha = cl.alpha;
        this.drawCharacterAt(
          ctx,
          sprites,
          'dunk',
          'hype',
          cl.x,
          cl.y,
          cl.z,
          p.facingX,
          p.data.appearance.heightScale,
          p.animTime,
          dDef.accentColor,
        );
        ctx.restore();
      }
      if (ev.showDoubleJumpRing) {
        ctx.save();
        ctx.strokeStyle = dDef.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - p.z * 0.72 + 8, 24, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (p.action === 'crossover' && p.activeCrossoverId !== null) {
      const cDef = getCrossoverById(p.activeCrossoverId);
      moveAuraColor = cDef.trailColor;
      const ev = evaluateCrossoverChoreography(
        cDef,
        p.crossoverProgress,
        p.crossoverStartX,
        p.crossoverStartY,
        p.crossoverVictimX,
        p.crossoverVictimY,
        getAttackDir(p.team),
      );
      showWindVortex = ev.showVortex;

      for (const cl of ev.clonePositions) {
        ctx.save();
        ctx.globalAlpha = cl.alpha;
        this.drawCharacterAt(
          ctx,
          sprites,
          'crossover',
          'hype',
          cl.x,
          cl.y,
          cl.z,
          p.facingX,
          p.data.appearance.heightScale,
          p.animTime,
          cDef.accentColor,
        );
        ctx.restore();
      }
      if (ev.showBoostRing) {
        ctx.save();
        ctx.strokeStyle = cDef.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 24, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (ev.showVanishSparks) {
        ctx.save();
        ctx.fillStyle = cDef.accentColor;
        for (let i = 0; i < 6; i++) {
          const ang = this.time * 18 + (i * Math.PI) / 3;
          ctx.fillRect(
            Math.round(p.x + p.facingX * 14 + Math.cos(ang) * 14),
            Math.round(p.y - p.z * 0.72 - 14 + Math.sin(ang) * 12),
            4,
            4,
          );
        }
        ctx.restore();
      }
    } else if (p.action === 'jump_shot' && p.activeThreeReleaseId !== null) {
      const tDef = getThreeById(p.activeThreeReleaseId);
      moveAuraColor = tDef.trailColor;
      const poseEval = evaluateThreeShooterPose(tDef, p.threeReleaseProgress, getAttackDir(p.team));
      showHoverCharge = poseEval.showChargeAura;
      if (poseEval.showStepbackDust) {
        ctx.save();
        ctx.strokeStyle = tDef.accentColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x + p.facingX * 12, p.y + 4, 22, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (p.activePassReleaseId !== null) {
      const pDef = getPassById(p.activePassReleaseId);
      moveAuraColor = pDef.trailColor;
      const pPose = evaluatePasserPose(pDef, p.passReleaseProgress, getAttackDir(p.team));
      showWindVortex = pPose.showSpinVortex;
      if (pPose.showElbowRing) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x + p.facingX * 12, p.y - p.z * 0.72 - 18, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (p.activeStealId !== null) {
      const sDef = getStealById(p.activeStealId);
      moveAuraColor = sDef.trailColor;
      const sPose = evaluateStealChoreography(sDef, p.stealProgress, p.facingX >= 0 ? 1 : -1);
      showWindVortex = sPose.showVortex;
      if (sPose.showClone) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        this.drawCharacterAt(
          ctx,
          sprites,
          'crossover',
          'hype',
          p.x - p.facingX * 22,
          p.y - 6,
          p.z,
          p.facingX,
          p.data.appearance.heightScale,
          p.animTime,
          sDef.accentColor,
        );
        ctx.restore();
      }
      if (sPose.showMagnetBeam) {
        ctx.save();
        ctx.strokeStyle = sDef.trailColor;
        ctx.shadowColor = sDef.accentColor;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.z * 0.72 - 16);
        ctx.lineTo(engine.ball.x, engine.ball.y - engine.ball.z * 0.72);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    } else if (p.activeBlockId !== null) {
      const bDef = getBlockById(p.activeBlockId);
      moveAuraColor = bDef.trailColor;
      const bPose = evaluateBlockChoreography(bDef, p.blockProgress, p.facingX >= 0 ? 1 : -1);
      showWindVortex = bPose.showVortex;
      if (bPose.showClone) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        this.drawCharacterAt(
          ctx,
          sprites,
          'block',
          'hype',
          p.x - p.facingX * 18,
          p.y,
          p.z * 0.85,
          p.facingX,
          p.data.appearance.heightScale,
          p.animTime,
          bDef.accentColor,
        );
        ctx.restore();
      }
      if (bPose.showShockRing) {
        ctx.save();
        ctx.strokeStyle = bDef.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.z * 0.72 - 22, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (bPose.showLightning) {
        ctx.save();
        ctx.strokeStyle = '#fef08a';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.z * 0.72 - 72);
        ctx.lineTo(p.x + 8, p.y - p.z * 0.72 - 42);
        ctx.lineTo(p.x - 6, p.y - p.z * 0.72 - 18);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Golden Bond Tether Beam connecting Duo Combo teammates!
    if (p.activeDuoId !== null) {
      const duo = getDuoById(p.activeDuoId);
      moveAuraColor = duo.trailColor;
      if (p.duoRole === 'lead' && p.duoPartnerId) {
        const partner = engine.players.find((pl) => pl.data.id === p.duoPartnerId);
        if (partner) {
          ctx.save();
          ctx.strokeStyle = duo.accentColor;
          ctx.shadowColor = duo.trailColor;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.z * 0.72 - 20);
          ctx.lineTo(partner.x, partner.y - partner.z * 0.72 - 20);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - p.z * 0.72 - 20);
          ctx.lineTo(partner.x, partner.y - partner.z * 0.72 - 20);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    const auraColor = onFire
      ? '#ff4d2e'
      : moveAuraColor
        ? moveAuraColor
        : isOverdrive || p.subBuffTimer > 0
          ? '#facc15'
          : null;

    if (showCape) {
      ctx.save();
      ctx.fillStyle = dunkTrailColor;
      ctx.globalAlpha = 0.85;
      const py = p.y - p.z * 0.72 - 18;
      ctx.beginPath();
      ctx.moveTo(p.x, py);
      ctx.lineTo(p.x - p.facingX * 48, py + 8 + Math.sin(this.time * 24) * 5);
      ctx.lineTo(p.x - p.facingX * 40, py + 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    this.drawCharacterAt(
      ctx,
      sprites,
      pose,
      mood,
      p.x,
      p.y,
      p.z,
      p.facingX,
      p.data.appearance.heightScale,
      p.animTime,
      auraColor,
      p.dunkBodyRotation,
      p.dunkSpinScaleX,
    );

    if (showWindVortex) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 2.5;
      const cy = p.y - p.z * 0.72 - 18;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(p.x, cy - 12 + i * 14, 24 - i * 4, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (showHoverCharge) {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z * 0.72 - 18, 28 + Math.sin(this.time * 32) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Name + Jersey Number Tag
    const headBonus = this.megaHeadMode ? 12 : 4;
    ctx.save();
    const label = onFire
      ? `🔥#${p.data.appearance.number} ${p.data.name}`
      : p.action === 'screen_set'
        ? `🧱擋拆`
        : `#${p.data.appearance.number} ${p.data.name}`;
    ctx.font = 'bold 9.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const tw = Math.max(40, label.length * 7.6 + 10);
    const ty = p.y - (64 + headBonus) * p.data.appearance.heightScale - p.z * 0.72;
    ctx.fillStyle = p.team === 'home' ? 'rgba(7, 17, 36, 0.85)' : 'rgba(36, 10, 20, 0.85)';
    ctx.fillRect(p.x - tw / 2, ty - 11, tw, 13);
    ctx.fillStyle = p.team === 'home' ? this.homeKit.primary : this.awayKit.primary;
    ctx.fillRect(p.x - tw / 2, ty - 11, 3, 13);
    ctx.fillStyle = onFire ? '#fde047' : p.team === 'home' ? '#f8fafc' : '#ffe4e6';
    ctx.fillText(label, p.x + 1, ty - 1);
    ctx.restore();
  }

  private drawCharacterAt(
    ctx: CanvasRenderingContext2D,
    sprites: PlayerSpriteSet,
    pose: SpritePoseKey,
    mood: FaceMood,
    x: number,
    y: number,
    z: number,
    facingX: number,
    heightScale: number,
    animTime: number,
    glowColor: string | null,
    extraRotation = 0,
    extraSpinX = 1,
  ): void {
    const bodyFrame = sprites.bodies[pose];
    const headCanvas = sprites.heads[mood];
    const bodyScale = 1.32 * heightScale;
    const headScale = (this.megaHeadMode ? 1.72 : 1.34) * (0.94 + (heightScale - 1) * 0.4);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    const sh = Math.max(0.28, 1 - z / 170);
    ctx.ellipse(x, y + 4, 15 * sh, 6 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - z * 0.72));
    if (extraRotation !== 0) {
      ctx.translate(0, -24);
      ctx.rotate(extraRotation);
      ctx.translate(0, 24);
    }
    ctx.scale((facingX < 0 ? -1 : 1) * extraSpinX, 1);

    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14;
    }
    ctx.imageSmoothingEnabled = false;

    const bw = bodyFrame.canvas.width * bodyScale;
    const bh = bodyFrame.canvas.height * bodyScale;
    const bodyLeft = -bw / 2;
    const bodyTop = -bh + 5;
    ctx.drawImage(bodyFrame.canvas, bodyLeft, bodyTop, bw, bh);

    const neckWorldX = bodyLeft + bodyFrame.neckX * bodyScale;
    const strideBob = pose.startsWith('run') || pose === 'dribble' ? Math.sin(animTime * 16) * 1.6 : 0;
    const neckWorldY = bodyTop + bodyFrame.neckY * bodyScale + strideBob;

    const hw = headCanvas.width * headScale;
    const hh = headCanvas.height * headScale;

    ctx.save();
    ctx.translate(neckWorldX, neckWorldY);
    if (bodyFrame.headTilt !== 0) ctx.rotate(bodyFrame.headTilt);
    ctx.drawImage(headCanvas, -hw * 0.5, -hh * 0.84, hw, hh);
    ctx.restore();

    if (pose === 'broken') {
      ctx.shadowBlur = 0;
      for (let i = 0; i < 3; i++) {
        const ang = this.time * 7 + (i * Math.PI * 2) / 3;
        const sx = neckWorldX + Math.cos(ang) * 18;
        const sy = neckWorldY - hh * 0.92 + Math.sin(ang) * 5;
        ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#22d3ee';
        ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
      }
    }

    ctx.restore();
  }

  private drawBall(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    z: number,
    rotAngle: number,
    activeSkill: string | null,
    isOnFireBall: boolean,
    trail: Array<{ x: number; y: number; z: number; color: string; size: number; alpha: number }>,
    ballScale = 1,
    ballVisible = true,
    tetherFrom: { x: number; y: number; z: number } | null = null,
    portalEntry: { x: number; y: number; z: number; alpha: number } | null = null,
    portalExit: { x: number; y: number; z: number; alpha: number } | null = null,
  ): void {
    // Swirling Wormhole Portals for Wormhole Portal 3-Pointers!
    for (const portal of [portalEntry, portalExit]) {
      if (!portal) continue;
      const py = portal.y - portal.z * 0.72;
      ctx.save();
      ctx.globalAlpha = portal.alpha;
      ctx.fillStyle = '#09051a';
      ctx.strokeStyle = '#a855f7';
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(portal.x, py, 16 + Math.sin(this.time * 24) * 3, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(portal.x, py, 9, 13, this.time * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Glowing Yo-Yo Energy Tether for Yo-Yo Crossover Tricks!
    if (tetherFrom && ballVisible) {
      ctx.save();
      ctx.strokeStyle = '#e879f9';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tetherFrom.x, tetherFrom.y - tetherFrom.z * 0.72);
      ctx.lineTo(x, y - z * 0.72);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const py = pt.y - pt.z * 0.72;
      ctx.save();
      ctx.globalAlpha = pt.alpha * 0.88;
      ctx.fillStyle = pt.color;
      if (isOnFireBall || activeSkill) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 12;
      }
      const s = Math.max(2, Math.round(pt.size * (0.35 + (i / trail.length) * 0.75)));
      ctx.fillRect(Math.round(pt.x - s / 2), Math.round(py - s / 2), s, s);
      ctx.restore();
    }

    if (!ballVisible) return;

    const sh = Math.max(0.3, 1 - z / 150);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * sh})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, BALL_RADIUS * 1.2 * sh, BALL_RADIUS * 0.55 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawY = y - z * 0.72;
    const r = (BALL_RADIUS + Math.min(3, z * 0.025)) * ballScale;

    ctx.save();
    if (isOnFireBall || activeSkill) {
      const glow = isOnFireBall ? '#ff4d2e' : activeSkill === 'stepback_three' ? '#c084fc' : '#facc15';
      ctx.shadowColor = glow;
      ctx.shadowBlur = 16;
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(x, drawY, r + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(x, drawY, r + 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isOnFireBall ? '#fbbf24' : '#f97316';
    ctx.beginPath();
    ctx.arc(x, drawY, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isOnFireBall ? '#dc2626' : '#431407';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(rotAngle) * r, drawY + Math.sin(rotAngle) * r);
    ctx.lineTo(x - Math.cos(rotAngle) * r, drawY - Math.sin(rotAngle) * r);
    ctx.moveTo(x - Math.sin(rotAngle) * r, drawY + Math.cos(rotAngle) * r);
    ctx.lineTo(x + Math.sin(rotAngle) * r, drawY - Math.cos(rotAngle) * r);
    ctx.stroke();

    ctx.fillStyle = '#ffedd5';
    ctx.fillRect(Math.round(x - r * 0.45), Math.round(drawY - r * 0.45), 2, 2);
    ctx.restore();
  }

  private drawVfxWorld(ctx: CanvasRenderingContext2D): void {
    const rimScreenY = HOOP_Y - RIM_Z * 0.72;

    for (const side of ['left', 'right'] as const) {
      const hx = side === 'left' ? LEFT_HOOP_X : RIGHT_HOOP_X;
      const dest = this.vfx.getDestruct(side);

      if (dest.zeusBoltTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#fef08a';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 7 * (dest.zeusBoltTimer / 0.65);
        ctx.beginPath();
        ctx.moveTo(hx + (Math.random() - 0.5) * 18, -110);
        for (let sy = -70; sy <= rimScreenY + 35; sy += 28) {
          ctx.lineTo(hx + (Math.random() - 0.5) * 26, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (dest.infernoPillarTimer > 0) {
        const a = Math.min(1, dest.infernoPillarTimer / 0.5);
        ctx.save();
        ctx.globalAlpha = a * 0.85;
        const w = 34 + Math.sin(this.time * 30) * 6;
        const grad = ctx.createLinearGradient(hx, HOOP_Y + 10, hx, rimScreenY - 110);
        grad.addColorStop(0, '#ff4d2e');
        grad.addColorStop(0.55, '#facc15');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(hx - w / 2, rimScreenY - 110, w, 175);
        ctx.restore();
      }

      if (dest.blackholeTimer > 0) {
        const p = dest.blackholeTimer / 0.95;
        ctx.save();
        ctx.fillStyle = '#09051a';
        ctx.strokeStyle = '#a855f7';
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(hx, rimScreenY, 34 * p, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const r of this.vfx.rings) {
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.vfx.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
      }
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.z * 0.72 - p.size / 2), p.size, p.size);
      ctx.restore();
    }

    for (const c of this.vfx.callouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life / 0.4);
      ctx.font = '900 13px "Noto Sans TC", "Press Start 2P", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090d16';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }

  private drawLightingAndWeather(ctx: CanvasRenderingContext2D, isOverdrive: boolean): void {
    const pal = COURT_PALETTES[this.theme];

    if (this.theme === 'harbor_storm') {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const drop of this.vfx.rainDrops) {
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.24, drop.y + drop.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [
      { tx: 220, ty: 180 },
      { tx: COURT_W / 2, ty: 180 },
      { tx: COURT_W - 220, ty: 180 },
    ];
    const pulse = isOverdrive || this.hypeFlashTimer > 0 ? 1.45 + Math.sin(this.time * 16) * 0.2 : 1;
    for (const l of lights) {
      const grad = ctx.createRadialGradient(l.tx, l.ty, 10, l.tx, l.ty, 260);
      grad.addColorStop(0, pal.spotlightColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.6, pal.spotlightAlpha * pulse);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.tx, l.ty, 260, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.vfx.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.vfx.lightningAlpha})`;
      ctx.fillRect(-ARENA_MARGIN_X, -ARENA_MARGIN_Y, COURT_W + ARENA_MARGIN_X * 2, COURT_H + ARENA_MARGIN_Y * 2);
    }
  }

  private drawScreenOverlays(ctx: CanvasRenderingContext2D, engine: MatchEngine, W: number, H: number): void {
    const uiScale = Math.min(1, W / 820);

    if (engine.anyZone) {
      const pulse = 0.25 + Math.sin(this.time * 14) * 0.1;
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, W * 0.62);
      grad.addColorStop(0, 'rgba(255, 85, 38, 0)');
      grad.addColorStop(1, `rgba(255, 90, 30, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (engine.cutIn && engine.cutIn.active) {
      const ci = engine.cutIn;
      const prog = 1 - ci.timer / ci.duration;
      const slideIn = Math.min(1, prog * 5.2);
      const slideOut = prog > 0.8 ? (1 - prog) / 0.2 : 1;
      const bandH = 112 * uiScale * slideOut;

      ctx.save();
      ctx.translate(W / 2, H * 0.48);
      ctx.rotate(-0.045);

      ctx.fillStyle = 'rgba(7, 10, 22, 0.93)';
      ctx.fillRect(-W * 0.7, -bandH / 2, W * 1.4, bandH);
      ctx.fillStyle = ci.color;
      ctx.fillRect(-W * 0.7, -bandH / 2, W * 1.4, Math.max(3, 5 * uiScale));
      ctx.fillRect(-W * 0.7, bandH / 2 - Math.max(3, 5 * uiScale), W * 1.4, Math.max(3, 5 * uiScale));

      ctx.fillStyle = ci.accent;
      ctx.globalAlpha = 0.28;
      for (let i = 0; i < 14; i++) {
        const ly = -bandH / 2 + 8 + ((i * 19) % Math.max(10, bandH - 16));
        const lx = (((this.time * 1200 + i * 190) % (W * 1.4)) - W * 0.7);
        ctx.fillRect(lx, ly, (110 + (i % 4) * 45) * uiScale, 3);
      }
      ctx.globalAlpha = 1;

      const sprites = sharedSpriteBank.getPlayerSprites(ci.player, ci.kit);
      const isDuo = Boolean(ci.partner);
      const pSize = Math.round((isDuo ? 84 : 98) * uiScale);
      const pxX = -W * (isDuo ? 0.42 : 0.37) - (1 - slideIn) * 200 * uiScale;
      ctx.fillStyle = ci.color;
      ctx.fillRect(pxX - 4, -pSize / 2 - 4, pSize + 8, pSize + 8);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprites.portrait, pxX, -pSize / 2, pSize, pSize);
      const hypeHead = sprites.heads.hype;
      ctx.drawImage(
        hypeHead,
        pxX + pSize * (8 / 48),
        -pSize / 2 + pSize * (4 / 48),
        pSize * (32 / 48),
        pSize * (30 / 48),
      );

      let textX = pxX + pSize + Math.round(20 * uiScale);
      if (ci.partner) {
        const p2X = pxX + pSize + Math.round(14 * uiScale);
        const p2Sprites = sharedSpriteBank.getPlayerSprites(ci.partner, ci.kit);
        ctx.fillStyle = ci.accent;
        ctx.fillRect(p2X - 4, -pSize / 2 - 4, pSize + 8, pSize + 8);
        ctx.drawImage(p2Sprites.portrait, p2X, -pSize / 2, pSize, pSize);
        ctx.drawImage(
          p2Sprites.heads.hype,
          p2X + pSize * (8 / 48),
          -pSize / 2 + pSize * (4 / 48),
          pSize * (32 / 48),
          pSize * (30 / 48),
        );
        // Glowing × link badge between portraits
        const midX = pxX + pSize + Math.round(7 * uiScale);
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(midX, 0, Math.max(10, Math.round(14 * uiScale)), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.max(12, Math.round(16 * uiScale))}px "Press Start 2P", monospace`;
        ctx.fillText('×', midX, Math.round(6 * uiScale));
        textX = p2X + pSize + Math.round(18 * uiScale);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = ci.accent;
      ctx.font = `bold ${Math.max(9, Math.round(12 * uiScale))}px "Press Start 2P", monospace`;
      ctx.fillText(ci.skillEnName, textX, -19 * uiScale);

      ctx.lineWidth = Math.max(4, Math.round(6 * uiScale));
      ctx.strokeStyle = '#050814';
      ctx.font = `900 ${Math.max(20, Math.round((isDuo ? 30 : 36) * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.strokeText(ci.skillName, textX, 17 * uiScale);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ci.skillName, textX, 17 * uiScale);

      ctx.font = `bold ${Math.max(11, Math.round(13 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.fillStyle = ci.color;
      const subLine = ci.partner
        ? `🤝 #${ci.player.appearance.number} ${ci.player.name} × #${ci.partner.appearance.number} ${ci.partner.name}`
        : `#${ci.player.appearance.number} ${ci.player.name} "${ci.player.nickname}"`;
      ctx.fillText(subLine, textX, 38 * uiScale);
      ctx.restore();
    }

    if (engine.scoreBanner && engine.scoreBanner.active && engine.phase === 'score_celebration') {
      const sb = engine.scoreBanner;
      const teamColor = sb.scoringTeam === 'home' ? this.homeKit.primary : this.awayKit.primary;
      const pop = Math.min(1, (sb.duration - sb.timer) * 6);
      const headline =
        sb.playType === 'DUO'
          ? 'DUO COMBO!!'
          : sb.playType === 'ALLEY-OOP'
            ? 'ALLEY-OOP!!'
            : sb.playType === 'DUNK'
              ? 'SLAM DUNK!!'
              : sb.playType === 'BUZZER'
                ? 'BUZZER!!'
                : sb.pointsAdded === 3
                  ? 'SPLASH +3!!'
                  : 'BUCKET +2!';

      ctx.save();
      ctx.translate(W / 2, H * 0.44);
      const scale = (0.76 + pop * 0.24) * uiScale;
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(6, 10, 22, 0.9)';
      ctx.fillRect(-240, -58, 480, 116);
      ctx.strokeStyle = sb.isOnFire ? '#ff4d2e' : '#facc15';
      ctx.lineWidth = 4;
      ctx.strokeRect(-240, -58, 480, 116);
      ctx.fillStyle = teamColor;
      ctx.fillRect(-236, -54, 12, 108);
      ctx.fillRect(224, -54, 12, 108);

      ctx.textAlign = 'center';
      ctx.font = '900 34px "Press Start 2P", monospace';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#090d16';
      ctx.strokeText(headline, 0, -4);
      ctx.fillStyle = sb.isOnFire ? '#ff5a36' : '#facc15';
      ctx.fillText(headline, 0, -4);

      ctx.font = '900 18px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${sb.scorerName} "${sb.scorerNickname}" (+${sb.pointsAdded})`, 0, 24);

      if (sb.dunkCode && sb.dunkName) {
        ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
        ctx.fillStyle = sb.isNewDunkUnlock ? '#4ade80' : '#fde047';
        ctx.fillText(
          `${sb.isNewDunkUnlock ? '🆕 新解鎖 ' : ''}${sb.dunkCode} ${sb.dunkName}`,
          0,
          46,
        );
      } else if (sb.isOnFire) {
        ctx.font = 'bold 12px "Press Start 2P", monospace';
        ctx.fillStyle = '#fb923c';
        ctx.fillText('🔥 ON FIRE!! 🔥', 0, 48);
      }
      ctx.restore();
    }
  }
}
