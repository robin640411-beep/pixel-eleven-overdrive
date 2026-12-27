import {
  BALL_RADIUS,
  GOAL_BOTTOM,
  GOAL_DEPTH,
  GOAL_H,
  GOAL_TOP,
  NET_NODES,
  PENALTY_BOTTOM,
  PENALTY_DEPTH,
  PENALTY_TOP,
  PITCH_H,
  PITCH_W,
  STADIUM_MARGIN_X,
  STADIUM_MARGIN_Y,
} from '../engine/constants';
import type { MatchEngine } from '../engine/matchEngine';
import type { PitchPlayerState, ReplayFrame, StadiumTheme, TeamKit } from '../game/types';
import { BroadcastCamera } from './camera';
import { sharedSpriteBank } from './spriteBaker';
import { VfxSystem } from './vfx';

interface CrowdFan {
  x: number;
  y: number;
  shirt: string;
  skin: string;
  phase: number;
  hasScarf: boolean;
}

interface ThemeColors {
  outerBg: string;
  standBg: string;
  turfA: string;
  turfB: string;
  lineColor: string;
  ambientTint: string;
  floodlightColor: string;
  floodlightAlpha: number;
}

const THEME_PALETTES: Record<StadiumTheme, ThemeColors> = {
  street_noon: {
    outerBg: '#1c1917',
    standBg: '#292524',
    turfA: '#2e9e4f',
    turfB: '#268a44',
    lineColor: 'rgba(255,255,255,0.88)',
    ambientTint: 'rgba(255, 226, 150, 0.06)',
    floodlightColor: 'rgba(255, 240, 180, 0.14)',
    floodlightAlpha: 0.16,
  },
  neon_dusk: {
    outerBg: '#1b112c',
    standBg: '#25173c',
    turfA: '#22874c',
    turfB: '#1c7642',
    lineColor: 'rgba(248,250,252,0.9)',
    ambientTint: 'rgba(249, 115, 22, 0.11)',
    floodlightColor: 'rgba(251, 146, 60, 0.22)',
    floodlightAlpha: 0.24,
  },
  storm_night: {
    outerBg: '#060c1a',
    standBg: '#0f172a',
    turfA: '#135c3d',
    turfB: '#0f4e34',
    lineColor: 'rgba(224,242,254,0.88)',
    ambientTint: 'rgba(14, 42, 85, 0.24)',
    floodlightColor: 'rgba(125, 211, 252, 0.24)',
    floodlightAlpha: 0.28,
  },
  starlight_final: {
    outerBg: '#050816',
    standBg: '#0d1326',
    turfA: '#1c8647',
    turfB: '#16753d',
    lineColor: 'rgba(255,255,255,0.94)',
    ambientTint: 'rgba(30, 27, 75, 0.14)',
    floodlightColor: 'rgba(254, 249, 195, 0.27)',
    floodlightAlpha: 0.34,
  },
};

export class MatchRenderer {
  readonly camera = new BroadcastCamera();
  readonly vfx: VfxSystem;
  private pitchCache: HTMLCanvasElement;
  private fans: CrowdFan[] = [];
  private time = 0;
  private goalFlashTimer = 0;

  constructor(
    private theme: StadiumTheme,
    private homeKit: TeamKit,
    private awayKit: TeamKit,
  ) {
    this.vfx = new VfxSystem(theme);
    this.pitchCache = this.bakeStaticPitch(theme);
    this.generateCrowd(homeKit, awayKit);
  }

  private bakeStaticPitch(theme: StadiumTheme): HTMLCanvasElement {
    const pal = THEME_PALETTES[theme];
    const totalW = PITCH_W + STADIUM_MARGIN_X * 2;
    const totalH = PITCH_H + STADIUM_MARGIN_Y * 2;
    const c = document.createElement('canvas');
    c.width = totalW;
    c.height = totalH;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Outer stadium floor
    ctx.fillStyle = pal.outerBg;
    ctx.fillRect(0, 0, totalW, totalH);

    // Top & Bottom stadium stand tiers
    ctx.fillStyle = pal.standBg;
    ctx.fillRect(0, 0, totalW, STADIUM_MARGIN_Y - 18);
    ctx.fillRect(0, STADIUM_MARGIN_Y + PITCH_H + 18, totalW, STADIUM_MARGIN_Y - 18);

    // Tier step lines
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(0, 14 + row * 18, totalW, 2);
      ctx.fillRect(0, STADIUM_MARGIN_Y + PITCH_H + 26 + row * 18, totalW, 2);
    }

    // Track / Perimeter border around pitch
    ctx.fillStyle = theme === 'neon_dusk' ? '#2e1a47' : '#163827';
    ctx.fillRect(
      STADIUM_MARGIN_X - 24,
      STADIUM_MARGIN_Y - 16,
      PITCH_W + 48,
      PITCH_H + 32,
    );

    // Mowed pixel turf stripes
    const stripes = 12;
    const stripeW = PITCH_W / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? pal.turfA : pal.turfB;
      ctx.fillRect(STADIUM_MARGIN_X + i * stripeW, STADIUM_MARGIN_Y, stripeW + 1, PITCH_H);
    }

    // Pixel grass grain texture (subtle crisp speckles)
    for (let i = 0; i < 1600; i++) {
      const gx = STADIUM_MARGIN_X + Math.floor(Math.random() * (PITCH_W / 2)) * 2;
      const gy = STADIUM_MARGIN_Y + Math.floor(Math.random() * (PITCH_H / 2)) * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Worn goalmouth turf patches
    ctx.fillStyle = 'rgba(146, 108, 60, 0.24)';
    ctx.fillRect(STADIUM_MARGIN_X + 2, STADIUM_MARGIN_Y + GOAL_TOP + 12, 28, GOAL_BOTTOM - GOAL_TOP - 24);
    ctx.fillRect(STADIUM_MARGIN_X + PITCH_W - 30, STADIUM_MARGIN_Y + GOAL_TOP + 12, 28, GOAL_BOTTOM - GOAL_TOP - 24);

    // Pitch chalk lines
    ctx.strokeStyle = pal.lineColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(STADIUM_MARGIN_X, STADIUM_MARGIN_Y, PITCH_W, PITCH_H);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(STADIUM_MARGIN_X + PITCH_W / 2, STADIUM_MARGIN_Y);
    ctx.lineTo(STADIUM_MARGIN_X + PITCH_W / 2, STADIUM_MARGIN_Y + PITCH_H);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(STADIUM_MARGIN_X + PITCH_W / 2, STADIUM_MARGIN_Y + PITCH_H / 2, 68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pal.lineColor;
    ctx.fillRect(STADIUM_MARGIN_X + PITCH_W / 2 - 3, STADIUM_MARGIN_Y + PITCH_H / 2 - 3, 6, 6);

    // Penalty Boxes & 6-yard boxes
    ctx.strokeRect(
      STADIUM_MARGIN_X,
      STADIUM_MARGIN_Y + PENALTY_TOP,
      PENALTY_DEPTH,
      PENALTY_BOTTOM - PENALTY_TOP,
    );
    ctx.strokeRect(
      STADIUM_MARGIN_X + PITCH_W - PENALTY_DEPTH,
      STADIUM_MARGIN_Y + PENALTY_TOP,
      PENALTY_DEPTH,
      PENALTY_BOTTOM - PENALTY_TOP,
    );

    ctx.strokeRect(STADIUM_MARGIN_X, STADIUM_MARGIN_Y + GOAL_TOP - 16, 48, GOAL_BOTTOM - GOAL_TOP + 32);
    ctx.strokeRect(
      STADIUM_MARGIN_X + PITCH_W - 48,
      STADIUM_MARGIN_Y + GOAL_TOP - 16,
      48,
      GOAL_BOTTOM - GOAL_TOP + 32,
    );

    // Penalty spots & D-arcs
    ctx.fillRect(STADIUM_MARGIN_X + 106, STADIUM_MARGIN_Y + PITCH_H / 2 - 2, 4, 4);
    ctx.fillRect(STADIUM_MARGIN_X + PITCH_W - 110, STADIUM_MARGIN_Y + PITCH_H / 2 - 2, 4, 4);

    ctx.beginPath();
    ctx.arc(STADIUM_MARGIN_X + 108, STADIUM_MARGIN_Y + PITCH_H / 2, 54, -0.72, 0.72);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(STADIUM_MARGIN_X + PITCH_W - 108, STADIUM_MARGIN_Y + PITCH_H / 2, 54, Math.PI - 0.72, Math.PI + 0.72);
    ctx.stroke();

    return c;
  }

  private generateCrowd(homeKit: TeamKit, awayKit: TeamKit): void {
    const skins = ['#ffdbac', '#f1c27d', '#c68642', '#8d5524'];
    const neutralShirts = ['#334155', '#475569', '#e2e8f0', '#fbbf24'];

    const addRow = (y: number, homeRatio: number) => {
      for (let x = -70; x <= PITCH_W + 70; x += 15) {
        const roll = Math.random();
        const shirt =
          roll < homeRatio
            ? homeKit.primary
            : roll < homeRatio + 0.25
              ? awayKit.primary
              : neutralShirts[Math.floor(Math.random() * neutralShirts.length)];
        this.fans.push({
          x: x + (Math.random() - 0.5) * 4,
          y,
          shirt,
          skin: skins[Math.floor(Math.random() * skins.length)],
          phase: Math.random() * Math.PI * 2,
          hasScarf: Math.random() < 0.26,
        });
      }
    };

    // Top stands (4 tiers)
    addRow(-84, 0.58);
    addRow(-66, 0.55);
    addRow(-48, 0.52);
    addRow(-32, 0.56);

    // Bottom stands (3 tiers)
    addRow(PITCH_H + 34, 0.54);
    addRow(PITCH_H + 54, 0.58);
    addRow(PITCH_H + 74, 0.52);
  }

  handleEvents(events: import('../engine/matchEngine').EngineVisualEvent[], engine: MatchEngine): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'kick':
          this.vfx.spawnKickBurst(ev.x, ev.y, ev.power, ev.skill);
          break;
        case 'pass_beam':
          this.vfx.spawnPassBeam(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.color, ev.isLaser);
          break;
        case 'tackle':
          this.vfx.spawnTackleSpray(ev.x, ev.y, ev.isSkill, engine.isRain());
          break;
        case 'phantom_burst':
          this.vfx.spawnKickBurst(ev.x, ev.y, 0.85, 'phantom_slip');
          this.vfx.spawnCallout(ev.x, ev.y - 26, '幽靈穿刺!', '#22d3ee');
          break;
        case 'save':
          this.vfx.spawnSaveFlash(ev.x, ev.y, ev.isSkill);
          break;
        case 'post_hit':
          this.vfx.spawnPostSparks(ev.x, ev.y, ev.z);
          break;
        case 'bounce':
          this.vfx.spawnBounceSplash(ev.x, ev.y, ev.intensity, engine.isRain());
          break;
        case 'goal': {
          const teamColor =
            ev.team === 'home' ? this.homeKit.primary : this.awayKit.primary;
          this.vfx.spawnGoalConfetti(ev.x, ev.y, teamColor);
          this.goalFlashTimer = 1.6;
          break;
        }
        case 'overdrive':
          this.vfx.spawnOverdriveBurst();
          this.vfx.spawnCallout(PITCH_W / 2, PITCH_H / 2 - 40, '⚡ OVERDRIVE 全隊覺醒！', '#facc15');
          break;
        case 'clutch_resolve':
          this.vfx.spawnCallout(engine.ball.x, engine.ball.y - 32, ev.label, ev.color);
          break;
        case 'header_boom':
          this.vfx.spawnKickBurst(ev.x, ev.y, 1, 'sky_thunder');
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
    if (this.goalFlashTimer > 0) this.goalFlashTimer = Math.max(0, this.goalFlashTimer - dt);

    this.vfx.update(dt, this.theme);

    const W = ctx.canvas.width;
    const H = ctx.canvas.height;

    // Determine whether rendering live world or Instant Replay frame
    const replayFrame: ReplayFrame | null =
      engine.phase === 'replay' && engine.replayPlaybackFrames.length > 0
        ? engine.replayPlaybackFrames[
            Math.min(
              engine.replayPlaybackFrames.length - 1,
              Math.floor(engine.replayCursor),
            )
          ]
        : null;

    const focusX = replayFrame ? replayFrame.ballX : engine.ball.x;
    const focusY = replayFrame ? replayFrame.ballY : engine.ball.y;
    const focusVx = replayFrame ? 0 : engine.ball.vx;
    const focusVy = replayFrame ? 0 : engine.ball.vy;

    // Dynamic Broadcast Zoom (adapts smoothly to both 16:9 desktop/landscape & 4:3 mobile portrait!)
    const isPortraitCanvas = W < 760;
    const zoomScale = isPortraitCanvas ? 0.84 : 1;
    const nearGoal = focusX < 195 || focusX > PITCH_W - 195;
    let desiredZoom = 1.15 * zoomScale;
    if (replayFrame) desiredZoom = 1.48 * zoomScale;
    else if (engine.phase === 'pk_shootout') desiredZoom = 1.42 * zoomScale;
    else if (engine.phase === 'goal_celebration') desiredZoom = 1.38 * zoomScale;
    else if (engine.cutIn?.active) desiredZoom = 1.36 * zoomScale;
    else if (engine.clutchPrompt) desiredZoom = 1.32 * zoomScale;
    else if (nearGoal || engine.ball.activeSkill) desiredZoom = 1.28 * zoomScale;

    this.camera.update(focusX, focusY, focusVx, focusVy, desiredZoom, dt, W, H);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = THEME_PALETTES[this.theme].outerBg;
    ctx.fillRect(0, 0, W, H);

    // Apply Camera Transform
    ctx.translate(W / 2 + this.camera.shakeX, H / 2 + this.camera.shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. Static Baked Stadium + Turf
    ctx.drawImage(this.pitchCache, -STADIUM_MARGIN_X, -STADIUM_MARGIN_Y);

    // 2. Animated Pixel Crowd & LED Ad-Boards
    const excitement =
      this.goalFlashTimer > 0
        ? 2.2
        : nearGoal || engine.overdriveTimer > 0
          ? 1.25
          : 0.45;
    this.drawCrowd(ctx, excitement);
    this.drawAdBoards(ctx, engine.overdriveTimer > 0);
    this.drawCornerFlags(ctx);

    // 3. Visualized Tactical Overlays on Grass (Pass Beams, Chemistry Hints, Clutch Vectors)
    this.drawTacticalGrassOverlay(ctx, engine);

    // 4. Goals Back-Net + Entities Depth-Sorted by Y
    const leftOffsets = replayFrame ? replayFrame.netLeftOffsets : engine.leftNet.offsets;
    const rightOffsets = replayFrame ? replayFrame.netRightOffsets : engine.rightNet.offsets;
    this.drawGoalBack(ctx, 'left', leftOffsets);
    this.drawGoalBack(ctx, 'right', rightOffsets);

    // Build unified render list sorted by Y for crisp 2.5D overlap
    if (replayFrame) {
      this.drawReplayEntities(ctx, engine, replayFrame);
    } else {
      this.drawLiveEntities(ctx, engine);
    }

    // 5. Goal Crossbars & Front Posts
    this.drawGoalFrontPosts(ctx, 'left');
    this.drawGoalFrontPosts(ctx, 'right');

    // 6. World VFX Particles, Rings & Floating Callouts
    this.drawVfxWorld(ctx);

    // 7. Weather & Stadium Volumetric Floodlights
    this.drawLightingAndWeather(ctx, engine.overdriveTimer > 0);

    ctx.restore();

    // 8. Screen-Space Broadcast Cinema Overlays!
    this.drawScreenOverlays(ctx, engine, W, H);
  }

  private drawCrowd(ctx: CanvasRenderingContext2D, excitement: number): void {
    const t = this.time * (3.5 + excitement * 4.2);
    for (const fan of this.fans) {
      const jump = Math.max(0, Math.sin(t + fan.phase)) * (excitement > 1.5 ? 5 : excitement > 1 ? 2.5 : 0.8);
      const fy = Math.round(fan.y - jump);
      const fx = Math.round(fan.x);
      // Pixel torso
      ctx.fillStyle = fan.shirt;
      ctx.fillRect(fx - 3, fy, 6, 6);
      // Pixel head
      ctx.fillStyle = fan.skin;
      ctx.fillRect(fx - 2, fy - 4, 4, 4);
      // Waving scarf when excited!
      if (fan.hasScarf && excitement > 0.9) {
        const wave = Math.sin(t * 1.4 + fan.phase) * 3;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(fx - 5, Math.round(fy - 5 + wave * 0.5), 10, 2);
      }
    }

    // Starlight Final camera flash sparkles in stands!
    if (this.theme === 'starlight_final' || this.goalFlashTimer > 0) {
      const flashes = this.goalFlashTimer > 0 ? 18 : 6;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < flashes; i++) {
        const seed = Math.floor(this.time * 14 + i * 73);
        const fx = ((seed * 197) % (PITCH_W + 120)) - 60;
        const top = seed % 2 === 0;
        const fy = top ? -28 - ((seed * 37) % 58) : PITCH_H + 30 + ((seed * 31) % 44);
        ctx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  private drawAdBoards(ctx: CanvasRenderingContext2D, isOverdrive: boolean): void {
    const boardY = -14;
    const flashColor =
      this.goalFlashTimer > 0
        ? Math.floor(this.time * 16) % 2 === 0
          ? '#facc15'
          : this.homeKit.primary
        : isOverdrive
          ? '#ff5526'
          : this.theme === 'neon_dusk'
            ? '#7c3aed'
            : '#0f172a';

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, boardY, PITCH_W, 10);

    const segW = 120;
    const scroll = Math.floor(this.time * 36) % segW;
    for (let x = -segW; x < PITCH_W + segW; x += segW) {
      ctx.fillStyle = flashColor;
      ctx.fillRect(x + scroll, boardY + 1, segW - 6, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(x + scroll + 8, boardY + 3, 24, 2);
      ctx.fillRect(x + scroll + 44, boardY + 5, 42, 2);
    }
  }

  private drawCornerFlags(ctx: CanvasRenderingContext2D): void {
    const corners = [
      { x: 0, y: 0 },
      { x: PITCH_W, y: 0 },
      { x: 0, y: PITCH_H },
      { x: PITCH_W, y: PITCH_H },
    ];
    const flutter = Math.round(Math.sin(this.time * 8) * 2);
    for (const c of corners) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(c.x - 1, c.y - 14, 2, 14);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(c.x + 1, c.y - 14, 7, 4);
      ctx.fillRect(c.x + 6, c.y - 13 + flutter * 0.4, 3, 3);
    }
  }

  private drawTacticalGrassOverlay(ctx: CanvasRenderingContext2D, engine: MatchEngine): void {
    // 1. Active pass beams (Laser Thread & Golden Chemistry Links)
    for (const b of this.vfx.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.isLaser ? 5 : 3;
      ctx.setLineDash(b.isLaser ? [10, 4] : [6, 6]);
      ctx.beginPath();
      ctx.moveTo(b.fromX, b.fromY);
      ctx.lineTo(b.toX, b.toY);
      ctx.stroke();

      // Target reticle ring
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(b.toX, b.toY, 10 + (1 - a) * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Subtle live chemistry connection glow when home carrier has nearby partner
    const owner = engine.ball.ownerId
      ? engine.players.find((p) => p.data.id === engine.ball.ownerId)
      : null;
    if (owner && owner.team === 'home' && owner.chemistryPartners.length > 0) {
      for (const pid of owner.chemistryPartners) {
        const mate = engine.players.find((p) => p.data.id === pid);
        if (!mate) continue;
        const d = Math.hypot(mate.x - owner.x, mate.y - owner.y);
        if (d < 290) {
          ctx.save();
          ctx.globalAlpha = 0.22 + Math.sin(this.time * 8) * 0.08;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 7]);
          ctx.beginPath();
          ctx.moveTo(owner.x, owner.y);
          ctx.lineTo(mate.x, mate.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3. Clutch Time holographic vector hints on grass!
    if (engine.clutchPrompt) {
      for (const opt of engine.clutchPrompt.options) {
        if (!opt.hintVector) continue;
        const { fromX, fromY, toX, toY } = opt.hintVector;
        ctx.save();
        ctx.strokeStyle = opt.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();
        ctx.setLineDash([]);
        // Hotkey pixel badge on pitch!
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

  private drawGoalBack(ctx: CanvasRenderingContext2D, side: 'left' | 'right', netOffsets: number[]): void {
    const isLeft = side === 'left';
    const xLine = isLeft ? 0 : PITCH_W;
    const xBack = isLeft ? -GOAL_DEPTH : PITCH_W + GOAL_DEPTH;
    const roofH = GOAL_H * 0.62;

    ctx.save();
    // Soft shadow inside goal
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(Math.min(xLine, xBack), GOAL_TOP, GOAL_DEPTH, GOAL_BOTTOM - GOAL_TOP);

    // Spring-physics animated back net lines!
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.45)';
    ctx.lineWidth = 1.5;

    // Horizontal net strands curving with spring offsets
    const stepY = (GOAL_BOTTOM - GOAL_TOP) / (NET_NODES - 1);
    for (let i = 0; i < NET_NODES; i++) {
      const y = GOAL_TOP + i * stepY;
      const bulge = netOffsets[i] ?? 0;
      ctx.beginPath();
      ctx.moveTo(xLine, y);
      ctx.lineTo(xBack + bulge, y);
      ctx.lineTo(xBack + bulge, y - roofH);
      ctx.stroke();
    }

    // Vertical net curve connecting spring nodes
    for (let frac = 0.25; frac <= 1; frac += 0.25) {
      ctx.beginPath();
      for (let i = 0; i < NET_NODES; i++) {
        const y = GOAL_TOP + i * stepY;
        const bulge = (netOffsets[i] ?? 0) * frac;
        const nx = xLine + (xBack - xLine) * frac + bulge;
        const ny = y - roofH * frac * 0.45;
        if (i === 0) ctx.moveTo(nx, ny);
        else ctx.lineTo(nx, ny);
      }
      ctx.stroke();
    }

    // Back frame bars
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xLine, GOAL_TOP - roofH);
    ctx.lineTo(xBack, GOAL_TOP - roofH * 0.72);
    ctx.lineTo(xBack, GOAL_BOTTOM - roofH * 0.72);
    ctx.lineTo(xLine, GOAL_BOTTOM - roofH);
    ctx.stroke();
    ctx.restore();
  }

  private drawGoalFrontPosts(ctx: CanvasRenderingContext2D, side: 'left' | 'right'): void {
    const xLine = side === 'left' ? 0 : PITCH_W;
    const roofH = GOAL_H * 0.62;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;

    // Top post & Bottom post
    ctx.fillRect(xLine - 3, GOAL_TOP - roofH, 6, roofH + 3);
    ctx.fillRect(xLine - 3, GOAL_BOTTOM - roofH, 6, roofH + 3);
    // Crossbar
    ctx.fillRect(xLine - 3, GOAL_TOP - roofH, 6, GOAL_BOTTOM - GOAL_TOP + 3);
    ctx.strokeRect(xLine - 3, GOAL_TOP - roofH, 6, GOAL_BOTTOM - GOAL_TOP + 3);
    ctx.restore();
  }

  private drawLiveEntities(ctx: CanvasRenderingContext2D, engine: MatchEngine): void {
    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [];

    for (const p of engine.players) {
      items.push({
        y: p.y,
        draw: () => this.drawPlayer(ctx, p, engine),
      });
    }

    items.push({
      y: engine.ball.y + 1,
      draw: () =>
        this.drawBall(
          ctx,
          engine.ball.x,
          engine.ball.y,
          engine.ball.z,
          engine.ball.rotAngle,
          engine.ball.activeSkill,
          engine.ball.shotPower,
          engine.ball.trail,
        ),
    });

    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
  }

  private drawReplayEntities(
    ctx: CanvasRenderingContext2D,
    engine: MatchEngine,
    frame: ReplayFrame,
  ): void {
    type DrawItem = { y: number; draw: () => void };
    const items: DrawItem[] = [];

    for (const snap of frame.players) {
      const refPlayer = engine.players.find((p) => p.data.id === snap.id);
      if (!refPlayer) continue;
      items.push({
        y: snap.y,
        draw: () => {
          const kit = snap.team === 'home' ? this.homeKit : this.awayKit;
          const sprites = sharedSpriteBank.getPlayerSprites(refPlayer.data, kit);
          const pose = sharedSpriteBank.resolvePose(snap.action, snap.animTime);
          const sprite = sprites.poses[pose];
          this.drawSpriteAt(ctx, sprite, snap.x, snap.y, snap.z, snap.facingX, snap.subBuff || snap.clutchBuff);
        },
      });
    }

    items.push({
      y: frame.ballY + 1,
      draw: () =>
        this.drawBall(
          ctx,
          frame.ballX,
          frame.ballY,
          frame.ballZ,
          frame.ballRot,
          frame.activeSkill,
          frame.shotPower,
          [],
        ),
    });

    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: PitchPlayerState,
    engine: MatchEngine,
  ): void {
    const kit = p.team === 'home' ? this.homeKit : this.awayKit;
    const sprites = sharedSpriteBank.getPlayerSprites(p.data, kit);
    const pose = sharedSpriteBank.resolvePose(p.action, p.animTime);
    const sprite = sprites.poses[pose];
    const isCarrier = engine.ball.ownerId === p.data.id;
    const isOverdriveHome = p.team === 'home' && engine.overdriveTimer > 0;

    // 1. Afterimage ghosts (Phantom Slip / Super-Sub / Overdrive / Slide!)
    for (const ghost of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.55;
      const gSprite = sprites.poses[sharedSpriteBank.resolvePose(ghost.action, ghost.animFrame * 0.1)];
      this.drawSpriteAt(ctx, gSprite, ghost.x, ghost.y, 0, ghost.facingX, false);
      ctx.restore();
    }

    // 2. Carrier / Aura ground ring
    if (isCarrier || p.subBuffTimer > 0 || p.clutchBuffTimer > 0 || isOverdriveHome) {
      ctx.save();
      ctx.strokeStyle =
        p.subBuffTimer > 0
          ? '#facc15'
          : isOverdriveHome
            ? '#ff5526'
            : p.clutchBuffTimer > 0
              ? '#c084fc'
              : p.team === 'home'
                ? '#38bdf8'
                : '#fb7185';
      ctx.lineWidth = isCarrier ? 2.5 : 2;
      ctx.beginPath();
      const pulse = Math.sin(this.time * 12) * 1.6;
      ctx.ellipse(p.x, p.y + 3, 13 + pulse, 6 + pulse * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Crisp 2x Pixel Sprite
    this.drawSpriteAt(
      ctx,
      sprite,
      p.x,
      p.y,
      p.z,
      p.facingX,
      p.subBuffTimer > 0 || isOverdriveHome,
    );

    // 4. Compact readable tag for carrier or home starters
    if (isCarrier || (p.team === 'home' && engine.clutchPrompt)) {
      ctx.save();
      ctx.font = 'bold 9px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      const label = p.data.name;
      const tw = Math.max(30, label.length * 9 + 8);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
      ctx.fillRect(p.x - tw / 2, p.y - 44 - p.z * 0.7, tw, 13);
      ctx.fillStyle = p.team === 'home' ? '#fde047' : '#fda4af';
      ctx.fillText(label, p.x, p.y - 34 - p.z * 0.7);
      ctx.restore();
    }

    // 5. Tiny stamina bar under home players when stamina drops < 68%
    if (p.team === 'home' && p.stamina < 68 && p.data.role !== 'GK') {
      const bw = 20;
      const ratio = p.stamina / 100;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(p.x - bw / 2, p.y + 7, bw, 3);
      ctx.fillStyle = ratio < 0.35 ? '#ef4444' : '#facc15';
      ctx.fillRect(p.x - bw / 2, p.y + 7, Math.round(bw * ratio), 3);
    }
  }

  private drawSpriteAt(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement,
    x: number,
    y: number,
    z: number,
    facingX: number,
    glowAura: boolean,
  ): void {
    const scale = 1.9;
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;

    // Ground ellipse shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    const shScale = Math.max(0.45, 1 - z / 90);
    ctx.ellipse(x, y + 3, 10 * shScale, 4.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - z * 0.72));
    if (facingX < 0) ctx.scale(-1, 1);

    if (glowAura) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -dw / 2, -dh + 6, dw, dh);
    ctx.restore();
  }

  private drawBall(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    z: number,
    rotAngle: number,
    activeSkill: string | null,
    shotPower: number,
    trail: Array<{ x: number; y: number; z: number; color: string; size: number; alpha: number }>,
  ): void {
    // 1. Dynamic Ribbon / Pixel Trail
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const py = pt.y - pt.z * 0.72;
      ctx.save();
      ctx.globalAlpha = pt.alpha * 0.85;
      ctx.fillStyle = pt.color;
      if (activeSkill) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 10;
      }
      const s = Math.max(2, Math.round(pt.size * (0.35 + (i / trail.length) * 0.75)));
      ctx.fillRect(Math.round(pt.x - s / 2), Math.round(py - s / 2), s, s);
      ctx.restore();
    }

    // 2. Ground Shadow (scales with 3D altitude!)
    const shadowScale = Math.max(0.35, 1 - z / 130);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, BALL_RADIUS * 1.15 * shadowScale, BALL_RADIUS * 0.55 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Elevated Pixel Soccer Ball
    const drawY = y - z * 0.72;
    const visualR = BALL_RADIUS + Math.min(3, z * 0.04);

    ctx.save();
    if (activeSkill || shotPower > 0.75) {
      const glowColor =
        activeSkill === 'blaze_cannon'
          ? '#ff4d2e'
          : activeSkill === 'crescent_curve'
            ? '#fbbf24'
            : activeSkill === 'sky_thunder'
              ? '#38bdf8'
              : '#fde047';
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14;
      // Outer flame halo
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x, drawY, visualR + 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // White pixel ball sphere with crisp dark outline
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(x, drawY, visualR + 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, drawY, visualR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating pentagon pixel patches
    ctx.fillStyle = '#1e293b';
    const px1 = Math.cos(rotAngle) * (visualR * 0.45);
    const py1 = Math.sin(rotAngle) * (visualR * 0.45);
    ctx.fillRect(Math.round(x + px1 - 1.5), Math.round(drawY + py1 - 1.5), 3, 3);
    ctx.fillRect(Math.round(x - px1 - 1), Math.round(drawY - py1 - 1), 2, 2);
    ctx.restore();
  }

  private drawVfxWorld(ctx: CanvasRenderingContext2D): void {
    // Expanding shockwave rings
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

    // Crisp square pixel particles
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

    // Floating arcade callouts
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
    const pal = THEME_PALETTES[this.theme];

    // Rain streaks (Storm Night!)
    if (this.theme === 'storm_night') {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const drop of this.vfx.rainDrops) {
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.25, drop.y + drop.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Ambient theme tint
    ctx.fillStyle = pal.ambientTint;
    ctx.fillRect(-STADIUM_MARGIN_X, -STADIUM_MARGIN_Y, PITCH_W + STADIUM_MARGIN_X * 2, PITCH_H + STADIUM_MARGIN_Y * 2);

    // 4 Corner Stadium Volumetric Floodlight Cones!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const corners = [
      { x: -45, y: -65, tx: 220, ty: 190 },
      { x: PITCH_W + 45, y: -65, tx: PITCH_W - 220, ty: 190 },
      { x: -45, y: PITCH_H + 65, tx: 220, ty: PITCH_H - 190 },
      { x: PITCH_W + 45, y: PITCH_H + 65, tx: PITCH_W - 220, ty: PITCH_H - 190 },
    ];
    const pulse = isOverdrive || this.goalFlashTimer > 0 ? 1.45 + Math.sin(this.time * 18) * 0.25 : 1;
    for (const c of corners) {
      const grad = ctx.createRadialGradient(c.tx, c.ty, 10, c.tx, c.ty, 270);
      grad.addColorStop(0, pal.floodlightColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.65, pal.floodlightAlpha * pulse);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c.tx, c.ty, 270, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Lightning flash!
    if (this.vfx.lightningAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${this.vfx.lightningAlpha})`;
      ctx.fillRect(-STADIUM_MARGIN_X, -STADIUM_MARGIN_Y, PITCH_W + STADIUM_MARGIN_X * 2, PITCH_H + STADIUM_MARGIN_Y * 2);
    }
  }

  private drawScreenOverlays(
    ctx: CanvasRenderingContext2D,
    engine: MatchEngine,
    W: number,
    H: number,
  ): void {
    // 1. Overdrive fiery screen border aura
    if (engine.overdriveTimer > 0) {
      const pulse = 0.25 + Math.sin(this.time * 14) * 0.1;
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.34, W / 2, H / 2, W * 0.62);
      grad.addColorStop(0, 'rgba(255, 85, 38, 0)');
      grad.addColorStop(1, `rgba(255, 110, 30, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Clutch Time dramatic vignette
    if (engine.clutchPrompt) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.65);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.58)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 3. ANIME PIXEL CUT-IN BANNER (Signature Skill Activation — responsive scale!)
    const uiScale = Math.min(1, W / 860);
    if (engine.cutIn && engine.cutIn.active) {
      const ci = engine.cutIn;
      const prog = 1 - ci.timer / ci.duration;
      const slideIn = Math.min(1, prog * 5.2);
      const slideOut = prog > 0.8 ? (1 - prog) / 0.2 : 1;
      const bandH = 114 * uiScale * slideOut;
      const cy = H * 0.48;

      ctx.save();
      // Diagonal dramatic slash band
      ctx.translate(W / 2, cy);
      ctx.rotate(-0.045);

      // Dark backing
      ctx.fillStyle = 'rgba(7, 10, 22, 0.92)';
      ctx.fillRect(-W * 0.7, -bandH / 2, W * 1.4, bandH);

      // Top & bottom glowing trim
      ctx.fillStyle = ci.color;
      ctx.fillRect(-W * 0.7, -bandH / 2, W * 1.4, Math.max(3, 5 * uiScale));
      ctx.fillRect(-W * 0.7, bandH / 2 - Math.max(3, 5 * uiScale), W * 1.4, Math.max(3, 5 * uiScale));

      // Animated anime speedlines inside band!
      ctx.fillStyle = ci.accent;
      ctx.globalAlpha = 0.28;
      for (let i = 0; i < 16; i++) {
        const ly = -bandH / 2 + 8 + ((i * 19) % Math.max(10, bandH - 16));
        const lx = (((this.time * 1200 + i * 190) % (W * 1.4)) - W * 0.7);
        ctx.fillRect(lx, ly, (120 + (i % 4) * 50) * uiScale, 3);
      }
      ctx.globalAlpha = 1;

      // Enlarged crisp Pixel Portrait sliding in from left!
      const sprites = sharedSpriteBank.getPlayerSprites(ci.player, ci.kit);
      const pSize = Math.round(96 * uiScale);
      const pxX = -W * 0.36 - (1 - slideIn) * 220 * uiScale;
      ctx.fillStyle = ci.color;
      ctx.fillRect(pxX - 4, -pSize / 2 - 4, pSize + 8, pSize + 8);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprites.portrait, pxX, -pSize / 2, pSize, pSize);

      // Skill Title Typography
      const textX = pxX + pSize + Math.round(24 * uiScale);
      ctx.textAlign = 'left';
      ctx.fillStyle = ci.accent;
      ctx.font = `bold ${Math.max(10, Math.round(13 * uiScale))}px "Press Start 2P", monospace`;
      ctx.fillText(ci.skillEnName, textX, -20 * uiScale);

      ctx.lineWidth = Math.max(4, Math.round(6 * uiScale));
      ctx.strokeStyle = '#050814';
      ctx.font = `900 ${Math.max(24, Math.round(38 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.strokeText(ci.skillName, textX, 18 * uiScale);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ci.skillName, textX, 18 * uiScale);

      ctx.font = `bold ${Math.max(11, Math.round(14 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.fillStyle = ci.color;
      ctx.fillText(`${ci.player.name}  //  ${ci.player.nickname}`, textX, 40 * uiScale);
      ctx.restore();
    }

    // 4. EPIC GOAL!!! BROADCAST SPLASH
    if (engine.goalBanner && engine.goalBanner.active && engine.phase === 'goal_celebration') {
      const gb = engine.goalBanner;
      const teamColor = gb.scoringTeam === 'home' ? this.homeKit.primary : this.awayKit.primary;
      const pop = Math.min(1, (gb.duration - gb.timer) * 6);

      ctx.save();
      ctx.translate(W / 2, H * 0.44);
      const scale = (0.75 + pop * 0.25) * uiScale;
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(6, 10, 22, 0.88)';
      ctx.fillRect(-250, -64, 500, 128);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.strokeRect(-250, -64, 500, 128);
      ctx.fillStyle = teamColor;
      ctx.fillRect(-246, -60, 12, 120);
      ctx.fillRect(234, -60, 12, 120);

      ctx.textAlign = 'center';
      ctx.font = '900 44px "Press Start 2P", monospace';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#090d16';
      ctx.strokeText('GOAL!!!', 0, -4);
      ctx.fillStyle = '#facc15';
      ctx.fillText('GOAL!!!', 0, -4);

      ctx.font = '900 20px "Noto Sans TC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(
        `${gb.minute}'  ${gb.scorerName}${gb.skillUsed ? ` 【${gb.skillUsed}】` : ''}`,
        0,
        30,
      );

      if (gb.assistName) {
        ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`助攻：${gb.assistName}`, 0, 50);
      }
      ctx.restore();
    }

    // 5. INSTANT REPLAY BROADCAST OVERLAY
    if (engine.phase === 'replay') {
      ctx.save();
      const barH = Math.round(22 * uiScale);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(0, 0, W, barH);
      ctx.fillRect(0, H - barH, W, barH);

      // Blinking ● REC REPLAY badge
      const bx = 14;
      const by = barH + 10;
      const bw = Math.round(192 * uiScale);
      const bh = Math.round(30 * uiScale);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);

      if (Math.floor(this.time * 4) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx + 15 * uiScale, by + bh / 2, 5 * uiScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(9, Math.round(11 * uiScale))}px "Press Start 2P", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('REPLAY 0.48x', bx + 28 * uiScale, by + bh * 0.64);

      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold ${Math.max(10, Math.round(11 * uiScale))}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = 'right';
      ctx.fillText('點擊畫面跳過重播', W - 14, H - Math.round(6 * uiScale));
      ctx.restore();
    }
  }
}
