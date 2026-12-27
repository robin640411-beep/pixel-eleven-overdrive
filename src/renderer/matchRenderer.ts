import {
  ARC_RADIUS,
  ARENA_MARGIN_X,
  ARENA_MARGIN_Y,
  BALL_RADIUS,
  COURT_H,
  COURT_W,
  HOOP_X,
  HOOP_Y,
  PAINT_BOTTOM,
  PAINT_LEFT,
  PAINT_RIGHT,
  PAINT_TOP,
  RIM_RADIUS,
  RIM_Z,
} from '../engine/constants';
import { isPlayerOnFire } from '../engine/ai';
import { evaluateDunkChoreography, getDunkById } from '../engine/dunkCatalog';
import type { EngineVisualEvent, MatchEngine } from '../engine/matchEngine';
import type { CourtPlayerState, CourtTheme, TeamKit } from '../game/types';
import { CourtCamera } from './camera';
import { sharedSpriteBank } from './spriteBaker';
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
    floorA: '#3f3b38',
    floorB: '#383431',
    paintFill: '#b45309',
    lineColor: 'rgba(254, 243, 199, 0.9)',
    arcGlow: '#f97316',
    spotlightColor: 'rgba(251, 191, 36, 0.18)',
    spotlightAlpha: 0.2,
  },
  neon_rooftop: {
    outerBg: '#0b081a',
    floorA: '#1e1b4b',
    floorB: '#18163e',
    paintFill: '#6d28d9',
    lineColor: '#22d3ee',
    arcGlow: '#ec4899',
    spotlightColor: 'rgba(236, 72, 153, 0.22)',
    spotlightAlpha: 0.26,
  },
  harbor_storm: {
    outerBg: '#040914',
    floorA: '#1e293b',
    floorB: '#172030',
    paintFill: '#0369a1',
    lineColor: 'rgba(186, 230, 253, 0.9)',
    arcGlow: '#38bdf8',
    spotlightColor: 'rgba(125, 211, 252, 0.24)',
    spotlightAlpha: 0.28,
  },
  starlight_dome: {
    outerBg: '#060a18',
    floorA: '#c28b4e',
    floorB: '#b57d42',
    paintFill: '#1e3a8a',
    lineColor: '#ffffff',
    arcGlow: '#facc15',
    spotlightColor: 'rgba(254, 249, 195, 0.28)',
    spotlightAlpha: 0.34,
  },
};

export class MatchRenderer {
  readonly camera = new CourtCamera();
  readonly vfx: VfxSystem;
  private courtCache: HTMLCanvasElement;
  private crowd: Spectator[] = [];
  private time = 0;
  private hypeFlashTimer = 0;
  megaHeadMode = false; // default is already heroic NBA Jam big-head; true = hilarious MAX cheat-code giant head!

  constructor(
    private theme: CourtTheme,
    private homeKit: TeamKit,
    private awayKit: TeamKit,
  ) {
    this.vfx = new VfxSystem(theme);
    this.courtCache = this.bakeStaticCourt(theme);
    this.generateCrowd(homeKit, awayKit);
  }

  private bakeStaticCourt(theme: CourtTheme): HTMLCanvasElement {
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

    // Top background scenery (chainlink fence / neon rooftop skyline / harbor containers / arena stands)
    if (theme === 'sunset_cage') {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 26);
      // Chainlink fence pattern
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x < totalW; x += 14) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 36, ARENA_MARGIN_Y + 26);
        ctx.moveTo(x + 36, 0);
        ctx.lineTo(x, ARENA_MARGIN_Y + 26);
        ctx.stroke();
      }
    } else if (theme === 'neon_rooftop') {
      ctx.fillStyle = '#130b2e';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 28);
      // Neon city skyline blocks & glowing signs
      const bldColors = ['#312e81', '#1e1b4b', '#3b0764'];
      for (let i = 0; i < 14; i++) {
        const bx = i * 52;
        const bh = 30 + ((i * 23) % 44);
        ctx.fillStyle = bldColors[i % bldColors.length];
        ctx.fillRect(bx, ARENA_MARGIN_Y + 28 - bh, 46, bh);
        ctx.fillStyle = i % 2 === 0 ? '#22d3ee' : '#ec4899';
        ctx.fillRect(bx + 8, ARENA_MARGIN_Y + 28 - bh + 8, 22, 4);
      }
    } else if (theme === 'harbor_storm') {
      ctx.fillStyle = '#0a1428';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 28);
      // Shipping containers
      const cont = ['#0f766e', '#9a3412', '#1d4ed8'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cont[i % cont.length];
        ctx.fillRect(14 + i * 110, 26, 98, 56);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        for (let r = 0; r < 6; r++) ctx.fillRect(20 + i * 110 + r * 14, 30, 5, 48);
      }
    } else {
      // Starlight Dome arena seating tiers
      ctx.fillStyle = '#0d152a';
      ctx.fillRect(0, 0, totalW, ARENA_MARGIN_Y + 30);
      ctx.fillStyle = 'rgba(250,204,21,0.25)';
      ctx.fillRect(0, ARENA_MARGIN_Y + 18, totalW, 4);
    }

    const ox = ARENA_MARGIN_X;
    const oy = ARENA_MARGIN_Y;

    // Apron around court
    ctx.fillStyle = theme === 'starlight_dome' ? '#1e1b4b' : '#111827';
    ctx.fillRect(ox - 16, oy + 20, COURT_W + 32, COURT_H - 4);

    // Court floor stripes / hardwood planks!
    const strips = theme === 'starlight_dome' ? 18 : 10;
    const stripW = COURT_W / strips;
    for (let i = 0; i < strips; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(ox + i * stripW, oy + 36, stripW + 1, COURT_H - 36);
    }

    // Subtle pixel floor grain / asphalt speckles / rain sheen
    for (let i = 0; i < 950; i++) {
      const gx = ox + Math.floor(Math.random() * (COURT_W / 2)) * 2;
      const gy = oy + 36 + Math.floor(Math.random() * ((COURT_H - 36) / 2)) * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Painted Key / Lane
    ctx.fillStyle = pal.paintFill;
    ctx.globalAlpha = theme === 'starlight_dome' ? 0.92 : 0.78;
    ctx.fillRect(ox + PAINT_LEFT, oy + PAINT_TOP, PAINT_RIGHT - PAINT_LEFT, PAINT_BOTTOM - PAINT_TOP);
    ctx.globalAlpha = 1;

    // Center logo circle in paint / half-court
    ctx.strokeStyle = pal.lineColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 10, oy + 36, COURT_W - 20, COURT_H - 46);

    // Key outline & free-throw circle
    ctx.strokeRect(ox + PAINT_LEFT, oy + PAINT_TOP, PAINT_RIGHT - PAINT_LEFT, PAINT_BOTTOM - PAINT_TOP);
    ctx.beginPath();
    ctx.arc(ox + HOOP_X, oy + PAINT_BOTTOM, 54, 0, Math.PI * 2);
    ctx.stroke();

    // Restricted area semi-circle under basket
    ctx.beginPath();
    ctx.arc(ox + HOOP_X, oy + HOOP_Y, 44, 0, Math.PI);
    ctx.stroke();

    // Glowing 3-Point Arc!
    ctx.save();
    if (theme === 'neon_rooftop' || theme === 'starlight_dome') {
      ctx.shadowColor = pal.arcGlow;
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = theme === 'neon_rooftop' ? '#22d3ee' : pal.lineColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ox + 74, oy + 36);
    ctx.lineTo(ox + 74, oy + 115);
    const startAng = Math.acos((74 - HOOP_X) / ARC_RADIUS);
    const endAng = Math.acos((COURT_W - 74 - HOOP_X) / ARC_RADIUS);
    ctx.arc(ox + HOOP_X, oy + HOOP_Y, ARC_RADIUS, endAng, startAng);
    ctx.lineTo(ox + COURT_W - 74, oy + 36);
    ctx.stroke();
    ctx.restore();

    // Top-of-key Check Ball circle
    ctx.beginPath();
    ctx.arc(ox + HOOP_X, oy + COURT_H - 10, 48, Math.PI, Math.PI * 2);
    ctx.stroke();

    return c;
  }

  private generateCrowd(homeKit: TeamKit, awayKit: TeamKit): void {
    const skins = ['#ffdbac', '#f1c27d', '#c68642', '#8d5524'];
    const neutral = ['#334155', '#e2e8f0', '#facc15', '#475569'];

    const addFan = (x: number, y: number) => {
      const r = Math.random();
      this.crowd.push({
        x,
        y,
        shirt: r < 0.4 ? homeKit.primary : r < 0.65 ? awayKit.primary : neutral[Math.floor(Math.random() * neutral.length)],
        skin: skins[Math.floor(Math.random() * skins.length)],
        phase: Math.random() * Math.PI * 2,
      });
    };

    // Baseline cheering streetball spectators (left & right of hoop stanchion!)
    for (let x = -36; x <= COURT_W + 36; x += 18) {
      if (Math.abs(x - HOOP_X) < 58) continue;
      addFan(x, 12);
      addFan(x + 7, -8);
    }
    // Sideline spectators
    for (let y = 70; y <= COURT_H - 30; y += 26) {
      addFan(-26, y);
      addFan(COURT_W + 26, y);
    }
  }

  handleEvents(events: EngineVisualEvent[], engine: MatchEngine): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'dunk_slam':
          this.vfx.spawnDunkExplosion(
            ev.impact,
            ev.dunkCode,
            ev.dunkName,
            ev.trailColor,
            ev.accentColor,
          );
          this.hypeFlashTimer = 1.5;
          break;
        case 'swish':
          this.vfx.spawnSwishSparkles(ev.points, ev.isOnFire);
          this.hypeFlashTimer = ev.points === 3 || ev.isOnFire ? 1.1 : 0.5;
          break;
        case 'rim_clang':
          this.vfx.spawnRimClang();
          break;
        case 'block_swat':
          this.vfx.spawnBlockSwat(ev.x, ev.y, ev.isSkill);
          this.hypeFlashTimer = 0.9;
          break;
        case 'ankle_broken':
          this.vfx.spawnAnkleBreak(ev.x, ev.y);
          break;
        case 'shot_release':
          this.vfx.spawnShotRelease(ev.x, ev.y, ev.skill, ev.isOnFire);
          break;
        case 'pass_beam':
          this.vfx.spawnPassBeam(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.color, ev.isAlleyOop);
          break;
        case 'steal':
          this.vfx.spawnCallout(ev.x, ev.y - 34, '💨 STEAL!', '#22d3ee');
          break;
        case 'overdrive':
          this.vfx.spawnOverdriveBurst();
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
    const isPortraitCanvas = W < 620;

    const focusX = engine.ball.x;
    const focusY = engine.ball.y;

    // Fit entire gorgeous half-court crisply, zooming in on dunks & buzzer-beaters!
    const baseFit = Math.min(W / (COURT_W + 30), H / (COURT_H + 40));
    let zoomMult = isPortraitCanvas ? 1.04 : 1.06;
    if (engine.phase === 'score_celebration') zoomMult = 1.22;
    else if (engine.cutIn?.active) zoomMult = 1.24;
    else if (engine.ball.isBuzzerShot && engine.ball.flightMode === 'shot') zoomMult = 1.22;
    else if (engine.players.some((p) => p.action === 'dunk_flight')) zoomMult = 1.22;

    this.camera.update(focusX, focusY, baseFit * zoomMult, dt, W, H);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = COURT_PALETTES[this.theme].outerBg;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(W / 2 + this.camera.shakeX, H / 2 + this.camera.shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Static Court & Scenery
    ctx.drawImage(this.courtCache, -ARENA_MARGIN_X, -ARENA_MARGIN_Y);

    // 2. Animated Streetball Crowd
    const crowdExcite = this.hypeFlashTimer > 0 ? 2.2 : engine.overdriveTimer > 0 ? 1.35 : 0.55;
    this.drawCrowd(ctx, crowdExcite);

    // 3. Tactical Floor Overlays (Crater, Clear-the-Arc Glow, Pass Beams, Clutch Vectors)
    this.drawFloorOverlays(ctx, engine);

    // 4. Hoop Stanchion & Glass Backboard (behind players in paint)
    const rimFlex = engine.hoop.rimFlex;
    const netSwing = engine.hoop.netSwing;
    const boardShake = engine.hoop.boardShake;
    const redBuzzerLight =
      engine.shotClock <= 2.5 || engine.clockSec <= 3 || engine.ball.isBuzzerShot;
    this.drawBackboard(ctx, Math.ceil(engine.shotClock), redBuzzerLight, boardShake);

    // 5. Entities sorted by Y + Rim/Net layered cleanly with elevated ball/dunkers
    this.drawLiveEntities(ctx, engine, rimFlex, netSwing);

    // 6. World VFX Particles, Shockwaves & Arcade Callouts
    this.drawVfxWorld(ctx);

    // 7. Spotlights, Rain & Lightning
    this.drawLightingAndWeather(ctx, engine.overdriveTimer > 0);

    ctx.restore();

    // 8. Screen-Space Anime Cut-In, Score Splash & Replay Overlay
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
      const n = this.hypeFlashTimer > 0 ? 14 : 5;
      for (let i = 0; i < n; i++) {
        const seed = Math.floor(this.time * 15 + i * 97);
        const fx = ((seed * 173) % (COURT_W + 90)) - 45;
        const fy = -22 + ((seed * 29) % 45);
        ctx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  private drawFloorOverlays(ctx: CanvasRenderingContext2D, engine: MatchEngine): void {
    // 0. Dragon-Ball style Court Impact Crater under the basket!
    if (this.vfx.craterTimer > 0) {
      const a = Math.min(1, this.vfx.craterTimer / 1.2);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(HOOP_X, HOOP_Y + 14, 42, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(HOOP_X + Math.cos(ang) * 16, HOOP_Y + 14 + Math.sin(ang) * 8);
        ctx.lineTo(HOOP_X + Math.cos(ang) * 58, HOOP_Y + 14 + Math.sin(ang) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1. CLEAR-THE-ARC glowing reminder ring!
    if (engine.needsClearArc && engine.phase === 'playing') {
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.45 + Math.sin(this.time * 14) * 0.25;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(HOOP_X, HOOP_Y, ARC_RADIUS, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('▲ 退至三分線外啟動進攻 CLEAR ARC ▲', HOOP_X, HOOP_Y + ARC_RADIUS + 20);
      ctx.restore();
    }

    // 2. Active Pass & Alley-Oop Beams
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

    // 3. Clutch Time holographic floor vectors
    if (engine.clutchPrompt) {
      for (const opt of engine.clutchPrompt.options) {
        if (!opt.hintVector) continue;
        const { fromX, fromY, toX, toY } = opt.hintVector;
        ctx.save();
        ctx.strokeStyle = opt.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.9;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();
        ctx.setLineDash([]);
        const mx = (fromX + toX) * 0.5;
        const my = (fromY + toY) * 0.5;
        ctx.fillStyle = '#090d16';
        ctx.fillRect(mx - 10, my - 10, 20, 20);
        ctx.strokeStyle = opt.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(mx - 10, my - 10, 20, 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(opt.hotkey, mx, my + 1);
        ctx.restore();
      }
    }
  }

  private drawBackboard(
    ctx: CanvasRenderingContext2D,
    shotClockInt: number,
    redLight: boolean,
    shake: number,
  ): void {
    const sx = (Math.random() - 0.5) * shake * 6;
    const sy = (Math.random() - 0.5) * shake * 4;
    const rimScreenY = HOOP_Y - RIM_Z * 0.72;
    const boardW = 74;
    const boardH = 44;
    const bx = HOOP_X - boardW / 2 + sx;
    const by = rimScreenY - boardH + 8 + sy;

    ctx.save();
    // Stanchion support pole
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(HOOP_X - 7, 16, 14, 38);
    ctx.fillStyle = '#334155';
    ctx.fillRect(HOOP_X - 4, rimScreenY - 18, 8, HOOP_Y - (rimScreenY - 18) - 24);

    // Shot Clock Box above backboard!
    ctx.fillStyle = '#090d16';
    ctx.fillRect(HOOP_X - 18 + sx, by - 20, 36, 18);
    ctx.strokeStyle = redLight ? '#ef4444' : '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(HOOP_X - 18 + sx, by - 20, 36, 18);
    ctx.fillStyle = redLight ? '#ff4d2e' : '#facc15';
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, shotClockInt)).padStart(2, '0'), HOOP_X + sx, by - 7);

    // Translucent Glass Backboard
    ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.fillRect(bx, by, boardW, boardH);
    ctx.strokeStyle = redLight ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = redLight ? 4 : 3;
    if (redLight) {
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 14;
    }
    ctx.strokeRect(bx, by, boardW, boardH);
    ctx.shadowBlur = 0;

    // Inner shooter's square (or SHATTERED SPIDERWEB GLASS CRACKS!)
    if (this.vfx.shatteredGlassTimer > 0) {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const ang = (i * Math.PI * 2) / 9;
        ctx.beginPath();
        ctx.moveTo(HOOP_X + sx, by + boardH * 0.6);
        ctx.lineTo(
          HOOP_X + sx + Math.cos(ang) * 35,
          by + boardH * 0.6 + Math.sin(ang) * 20,
        );
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(HOOP_X - 15 + sx, by + boardH - 22, 30, 18);
    }
    ctx.restore();
  }

  private drawRimAndNet(
    ctx: CanvasRenderingContext2D,
    rimFlex: number,
    netSwing: number,
    burningNet: boolean,
  ): void {
    const rimY = HOOP_Y - RIM_Z * 0.72 + rimFlex * 0.55;
    const netH = 22;

    ctx.save();
    // Swishing pixel net mesh
    ctx.strokeStyle = burningNet ? '#fb923c' : 'rgba(248, 250, 252, 0.85)';
    ctx.lineWidth = 1.6;
    if (burningNet) {
      ctx.shadowColor = '#ff4d2e';
      ctx.shadowBlur = 10;
    }
    for (let i = -3; i <= 3; i++) {
      const topX = HOOP_X + (i / 3) * (RIM_RADIUS - 1);
      const botX = HOOP_X + (i / 3) * (RIM_RADIUS * 0.58) + netSwing * 0.65;
      ctx.beginPath();
      ctx.moveTo(topX, rimY + 2);
      ctx.lineTo(botX, rimY + netH);
      ctx.stroke();
    }
    // Cross net rings
    ctx.beginPath();
    ctx.moveTo(HOOP_X - RIM_RADIUS + 2 + netSwing * 0.25, rimY + 9);
    ctx.lineTo(HOOP_X + RIM_RADIUS - 2 + netSwing * 0.25, rimY + 9);
    ctx.moveTo(HOOP_X - RIM_RADIUS * 0.75 + netSwing * 0.5, rimY + 16);
    ctx.lineTo(HOOP_X + RIM_RADIUS * 0.75 + netSwing * 0.5, rimY + 16);
    ctx.stroke();

    // Orange iron rim ellipse
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(HOOP_X, rimY, RIM_RADIUS, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawLiveEntities(
    ctx: CanvasRenderingContext2D,
    engine: MatchEngine,
    rimFlex: number,
    netSwing: number,
  ): void {
    const burningNet = engine.ball.isOnFireBall || engine.overdriveTimer > 0;
    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [];

    items.push({
      y: HOOP_Y - 2,
      draw: () => this.drawRimAndNet(ctx, rimFlex, netSwing, burningNet),
    });

    for (const p of engine.players) {
      items.push({
        y: p.y,
        draw: () => this.drawPlayer(ctx, p, engine),
      });
    }

    const dunker = engine.players.find((p) => p.action === 'dunk_flight');
    const activeBallScale = dunker ? dunker.dunkBallScale : 1;

    items.push({
      y: engine.ball.y + (engine.ball.flightMode === 'shot' ? 6 : 2),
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
        ),
    });

    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: CourtPlayerState,
    engine: MatchEngine,
  ): void {
    const kit = p.team === 'home' ? this.homeKit : this.awayKit;
    const sprites = sharedSpriteBank.getPlayerSprites(p.data, kit);
    const pose = sharedSpriteBank.resolvePose(p.action, p.animTime);
    const isCarrier = engine.ball.ownerId === p.data.id;
    const onFire = isPlayerOnFire(p, engine.homeRelics);
    const mood = sharedSpriteBank.resolveMood(p.action, onFire);
    const blueHeat = !onFire && p.streak >= 2;
    const isOverdrive = p.team === 'home' && engine.overdriveTimer > 0;

    // 1. Afterimage ghosts (dunks / fire / zone!)
    for (const ghost of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.48;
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
        p.team,
      );
      ctx.restore();
    }

    // 2. Always-readable Team Foot Ring + Special Status Halo!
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

    // Active ball-handler directional pointer triangle
    if (isCarrier) {
      ctx.fillStyle = p.team === 'home' ? '#facc15' : '#fb7185';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 15);
      ctx.lineTo(p.x - 5, p.y + 9);
      ctx.lineTo(p.x + 5, p.y + 9);
      ctx.closePath();
      ctx.fill();
    }

    // Flickering ON FIRE pixel flames around feet!
    if (onFire) {
      for (let i = 0; i < 5; i++) {
        const fx = p.x + Math.cos(this.time * 10 + i * 1.3) * 14;
        const fy = p.y - 6 - ((this.time * 44 + i * 11) % 24);
        ctx.fillStyle = i % 2 === 0 ? '#ff4d2e' : '#facc15';
        ctx.fillRect(Math.round(fx), Math.round(fy), 4, 4);
      }
    }
    ctx.restore();

    // 1b. Extra outrageous dunk choreography props (teleport clones, double-jump rings, wind vortex, cape!)
    let showCape = false;
    let showWindVortex = false;
    let showHoverCharge = false;
    let dunkTrailColor = '#ff4d2e';
    if (p.action === 'dunk_flight' && p.activeDunkId !== null) {
      const dDef = getDunkById(p.activeDunkId);
      dunkTrailColor = dDef.trailColor;
      const ev = evaluateDunkChoreography(
        dDef,
        p.dunkProgress,
        p.dunkStartX,
        p.dunkStartY,
        HOOP_X,
        HOOP_Y,
      );
      showCape = ev.showCape;
      showWindVortex = ev.showWindVortex;
      showHoverCharge = ev.showHoverCharge;

      // Teleport phantom clones!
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
          p.team,
          0,
          1,
        );
        ctx.restore();
      }
      // Mid-air Mario Double-Hop / Wall-Kick shock ring!
      if (ev.showDoubleJumpRing) {
        ctx.save();
        ctx.strokeStyle = dDef.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - p.z * 0.72 + 8, 24, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Two-Layer Expressive NBA Jam Big-Head + Body Character (with full flip rotation & spin!)
    const auraColor = onFire
      ? '#ff4d2e'
      : p.action === 'dunk_flight'
        ? dunkTrailColor
        : isOverdrive || p.subBuffTimer > 0
          ? '#facc15'
          : null;

    if (showCape) {
      ctx.save();
      ctx.fillStyle = dunkTrailColor;
      ctx.globalAlpha = 0.82;
      const py = p.y - p.z * 0.72 - 18;
      ctx.beginPath();
      ctx.moveTo(p.x, py);
      ctx.lineTo(p.x - p.facingX * 42, py + 10 + Math.sin(this.time * 24) * 5);
      ctx.lineTo(p.x - p.facingX * 36, py + 24);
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
      p.team,
      p.dunkBodyRotation,
      p.dunkSpinScaleX,
    );

    if (showWindVortex) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.75;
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
      const r = 28 + Math.sin(this.time * 32) * 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z * 0.72 - 18, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Crisp Name + Jersey Number Tag perched cleanly above the giant head!
    const headBonus = this.megaHeadMode ? 12 : 4;
    ctx.save();
    const label = onFire
      ? `🔥#${p.data.appearance.number} ${p.data.name}`
      : p.action === 'screen_set'
        ? `🧱擋拆`
        : `#${p.data.appearance.number} ${p.data.name}`;
    ctx.font = 'bold 9.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const tw = Math.max(40, label.length * 7.8 + 10);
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
    sprites: import('./spriteBaker').PlayerSpriteSet,
    pose: import('./spriteBaker').SpritePoseKey,
    mood: import('./spriteBaker').FaceMood,
    x: number,
    y: number,
    z: number,
    facingX: number,
    heightScale: number,
    animTime: number,
    glowColor: string | null,
    _team: 'home' | 'away',
    extraRotation = 0,
    extraSpinX = 1,
  ): void {
    const bodyFrame = sprites.bodies[pose];
    const headCanvas = sprites.heads[mood];

    // Chunky arcade pixel scale: body ~1.32x, Big Head ~1.34x (or 1.72x in NBA Jam MAX!)
    const bodyScale = 1.32 * heightScale;
    const headScale = (this.megaHeadMode ? 1.72 : 1.34) * (0.94 + (heightScale - 1) * 0.4);

    // Dynamic ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    const sh = Math.max(0.3, 1 - z / 160);
    ctx.ellipse(x, y + 4, 15 * sh, 6 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - z * 0.72));
    if (extraRotation !== 0) {
      // Pivot flips cleanly around torso mid-air!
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

    // 1. Draw athletic 32x30 body anchored at feet!
    const bw = bodyFrame.canvas.width * bodyScale;
    const bh = bodyFrame.canvas.height * bodyScale;
    const bodyLeft = -bw / 2;
    const bodyTop = -bh + 5;
    ctx.drawImage(bodyFrame.canvas, bodyLeft, bodyTop, bw, bh);

    // 2. Draw exaggerated expressive NBA Jam Big-Head perched on neck with lively bob!
    const neckWorldX = bodyLeft + bodyFrame.neckX * bodyScale;
    const strideBob = pose.startsWith('run') || pose === 'dribble' ? Math.sin(animTime * 16) * 1.6 : 0;
    const neckWorldY = bodyTop + bodyFrame.neckY * bodyScale + strideBob;

    const hw = headCanvas.width * headScale;
    const hh = headCanvas.height * headScale;

    ctx.save();
    ctx.translate(neckWorldX, neckWorldY);
    if (bodyFrame.headTilt !== 0) ctx.rotate(bodyFrame.headTilt);
    // Anchor chin cleanly right onto the collar/neck!
    ctx.drawImage(headCanvas, -hw * 0.5, -hh * 0.84, hw, hh);
    ctx.restore();

    // Comic spinning stars over head when ankle-broken!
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
  ): void {
    // 1. Comet / Flame Trail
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

    // 2. Floor shadow
    const sh = Math.max(0.32, 1 - z / 145);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * sh})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, BALL_RADIUS * 1.2 * sh, BALL_RADIUS * 0.55 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Elevated Pixel Basketball (swells up to 2.2x during Giant Meteor Dunk!)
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

    // Crisp outline + orange leather sphere
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(x, drawY, r + 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isOnFireBall ? '#fbbf24' : '#f97316';
    ctx.beginPath();
    ctx.arc(x, drawY, r, 0, Math.PI * 2);
    ctx.fill();

    // Rotating seam lines
    ctx.strokeStyle = isOnFireBall ? '#dc2626' : '#431407';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(rotAngle) * r, drawY + Math.sin(rotAngle) * r);
    ctx.lineTo(x - Math.cos(rotAngle) * r, drawY - Math.sin(rotAngle) * r);
    ctx.moveTo(x - Math.sin(rotAngle) * r, drawY + Math.cos(rotAngle) * r);
    ctx.lineTo(x + Math.sin(rotAngle) * r, drawY - Math.cos(rotAngle) * r);
    ctx.stroke();

    // Gloss pixel
    ctx.fillStyle = '#ffedd5';
    ctx.fillRect(Math.round(x - r * 0.45), Math.round(drawY - r * 0.45), 2, 2);
    ctx.restore();
  }

  private drawVfxWorld(ctx: CanvasRenderingContext2D): void {
    const rimScreenY = HOOP_Y - RIM_Z * 0.72;

    // 1. ZEUS VERTICAL LIGHTNING BOLT!
    if (this.vfx.zeusBoltTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 7 * (this.vfx.zeusBoltTimer / 0.65);
      ctx.beginPath();
      ctx.moveTo(HOOP_X + (Math.random() - 0.5) * 18, -90);
      for (let sy = -50; sy <= rimScreenY + 35; sy += 28) {
        ctx.lineTo(HOOP_X + (Math.random() - 0.5) * 26, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. VOLCANIC INFERNO FIRE PILLAR!
    if (this.vfx.infernoPillarTimer > 0) {
      const a = Math.min(1, this.vfx.infernoPillarTimer / 0.5);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      const w = 34 + Math.sin(this.time * 30) * 6;
      const grad = ctx.createLinearGradient(HOOP_X, HOOP_Y + 10, HOOP_X, rimScreenY - 110);
      grad.addColorStop(0, '#ff4d2e');
      grad.addColorStop(0.55, '#facc15');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(HOOP_X - w / 2, rimScreenY - 110, w, 175);
      ctx.restore();
    }

    // 3. COSMIC BLACKHOLE VORTEX!
    if (this.vfx.blackholeTimer > 0) {
      const p = this.vfx.blackholeTimer / 0.95;
      ctx.save();
      ctx.fillStyle = '#09051a';
      ctx.strokeStyle = '#a855f7';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(HOOP_X, rimScreenY, 34 * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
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

    // Corner Volumetric Floodlights
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [
      { tx: 130, ty: 120 },
      { tx: COURT_W - 130, ty: 120 },
      { tx: COURT_W / 2, ty: 270 },
    ];
    const pulse = isOverdrive || this.hypeFlashTimer > 0 ? 1.45 + Math.sin(this.time * 16) * 0.2 : 1;
    for (const l of lights) {
      const grad = ctx.createRadialGradient(l.tx, l.ty, 10, l.tx, l.ty, 220);
      grad.addColorStop(0, pal.spotlightColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.6, pal.spotlightAlpha * pulse);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.tx, l.ty, 220, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.vfx.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.vfx.lightningAlpha})`;
      ctx.fillRect(-ARENA_MARGIN_X, -ARENA_MARGIN_Y, COURT_W + ARENA_MARGIN_X * 2, COURT_H + ARENA_MARGIN_Y * 2);
    }
  }

  private drawScreenOverlays(
    ctx: CanvasRenderingContext2D,
    engine: MatchEngine,
    W: number,
    H: number,
  ): void {
    const uiScale = Math.min(1, W / 780);

    // 1. Overdrive fiery screen aura
    if (engine.overdriveTimer > 0) {
      const pulse = 0.25 + Math.sin(this.time * 14) * 0.1;
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.32, W / 2, H / 2, W * 0.62);
      grad.addColorStop(0, 'rgba(255, 85, 38, 0)');
      grad.addColorStop(1, `rgba(255, 90, 30, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Anime Diagonal Pixel Cut-In Banner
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

      // Enlarged crisp 48x48 Portrait + live ROARING Big-Head overlay on Cut-In!
      const sprites = sharedSpriteBank.getPlayerSprites(ci.player, ci.kit);
      const pSize = Math.round(98 * uiScale);
      const pxX = -W * 0.37 - (1 - slideIn) * 200 * uiScale;
      ctx.fillStyle = ci.color;
      ctx.fillRect(pxX - 4, -pSize / 2 - 4, pSize + 8, pSize + 8);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprites.portrait, pxX, -pSize / 2, pSize, pSize);
      // Overlay the roaring 'hype' face right onto the portrait's head zone so they literally SCREAM on Cut-In!
      const hypeHead = sprites.heads.hype;
      const headW = pSize * (32 / 48);
      const headH = pSize * (30 / 48);
      ctx.drawImage(hypeHead, pxX + pSize * (8 / 48), -pSize / 2 + pSize * (4 / 48), headW, headH);

      const textX = pxX + pSize + Math.round(20 * uiScale);
      ctx.textAlign = 'left';
      ctx.fillStyle = ci.accent;
      ctx.font = `bold ${Math.max(9, Math.round(12 * uiScale))}px "Press Start 2P", monospace`;
      ctx.fillText(ci.skillEnName, textX, -19 * uiScale);

      ctx.lineWidth = Math.max(4, Math.round(6 * uiScale));
      ctx.strokeStyle = '#050814';
      ctx.font = `900 ${Math.max(22, Math.round(36 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.strokeText(ci.skillName, textX, 17 * uiScale);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ci.skillName, textX, 17 * uiScale);

      ctx.font = `bold ${Math.max(11, Math.round(13 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.fillStyle = ci.color;
      ctx.fillText(`#${ci.player.appearance.number} ${ci.player.name} "${ci.player.nickname}"`, textX, 38 * uiScale);
      ctx.restore();
    }

    // 3. Score Splash Banner (Dunk / Alley-Oop / Three / Buzzer!)
    if (engine.scoreBanner && engine.scoreBanner.active && engine.phase === 'score_celebration') {
      const sb = engine.scoreBanner;
      const teamColor = sb.scoringTeam === 'home' ? this.homeKit.primary : this.awayKit.primary;
      const pop = Math.min(1, (sb.duration - sb.timer) * 6);
      const headline =
        sb.playType === 'ALLEY-OOP'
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
      ctx.fillText(
        `${sb.scorerName} "${sb.scorerNickname}" (+${sb.pointsAdded})`,
        0,
        24,
      );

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
