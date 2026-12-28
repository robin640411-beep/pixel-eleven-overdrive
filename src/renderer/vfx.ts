import {
  ARENA_MARGIN_X,
  ARENA_MARGIN_Y,
  COURT_H,
  COURT_W,
  HOOP_Y,
  LEFT_HOOP_X,
  RIGHT_HOOP_X,
  RIM_Z,
} from '../engine/constants';
import type { CrossoverBallTrick } from '../engine/crossoverCatalog';
import type { DunkImpactFinish } from '../engine/dunkCatalog';
import type { ThreeSwishFinish } from '../engine/threeCatalog';
import type { CourtTheme, SkillId } from '../game/types';

export interface PixelParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  glow: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

export interface PassBeam {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  isAlleyOop: boolean;
  life: number;
  maxLife: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

export interface HoopDestructionState {
  shatteredGlassTimer: number;
  craterTimer: number;
  zeusBoltTimer: number;
  infernoPillarTimer: number;
  blackholeTimer: number;
}

function createHoopDestruction(): HoopDestructionState {
  return {
    shatteredGlassTimer: 0,
    craterTimer: 0,
    zeusBoltTimer: 0,
    infernoPillarTimer: 0,
    blackholeTimer: 0,
  };
}

export class VfxSystem {
  particles: PixelParticle[] = [];
  rings: ShockwaveRing[] = [];
  beams: PassBeam[] = [];
  callouts: FloatingCallout[] = [];
  rainDrops: RainDrop[] = [];
  lightningAlpha = 0;
  private lightningCooldown = 5;

  leftDestruct: HoopDestructionState = createHoopDestruction();
  rightDestruct: HoopDestructionState = createHoopDestruction();

  constructor(theme: CourtTheme) {
    if (theme === 'harbor_storm') {
      for (let i = 0; i < 160; i++) {
        this.rainDrops.push({
          x: Math.random() * (COURT_W + ARENA_MARGIN_X * 2) - ARENA_MARGIN_X,
          y: Math.random() * (COURT_H + ARENA_MARGIN_Y * 2) - ARENA_MARGIN_Y,
          len: 10 + Math.random() * 14,
          speed: 540 + Math.random() * 220,
        });
      }
    }
  }

  getDestruct(side: 'left' | 'right'): HoopDestructionState {
    return side === 'left' ? this.leftDestruct : this.rightDestruct;
  }

  spawnDunkExplosion(
    hoopSide: 'left' | 'right',
    impact: DunkImpactFinish,
    dunkCode: string,
    dunkName: string,
    trailColor: string,
    accentColor: string,
  ): void {
    const hx = hoopSide === 'left' ? LEFT_HOOP_X : RIGHT_HOOP_X;
    const inward = hoopSide === 'left' ? 1 : -1;
    const rimScreenY = HOOP_Y - RIM_Z * 0.72;
    const dest = this.getDestruct(hoopSide);

    if (impact === 'shatter_glass') {
      dest.shatteredGlassTimer = 4.5;
      for (let i = 0; i < 48; i++) {
        const spd = 85 + Math.random() * 240;
        this.particles.push({
          x: hx - inward * 10,
          y: HOOP_Y + (Math.random() - 0.5) * 32,
          z: RIM_Z + 12 + Math.random() * 26,
          vx: inward * (60 + Math.random() * 210),
          vy: (Math.random() - 0.5) * spd * 0.85,
          vz: 40 + Math.random() * 140,
          gravity: 420,
          size: 3 + Math.floor(Math.random() * 4),
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#bae6fd' : '#e2e8f0',
          alpha: 1,
          life: 0.9 + Math.random() * 0.6,
          maxLife: 1.5,
          glow: true,
        });
      }
      this.spawnCallout(hx, rimScreenY - 24, `💥 ${dunkCode} 玻璃籃板粉碎!!`, '#bae6fd');
    } else if (impact === 'lightning_strike') {
      dest.zeusBoltTimer = 0.65;
      this.lightningAlpha = 0.55;
      this.spawnCallout(hx, rimScreenY - 24, `⚡ ${dunkCode} 天降雷殛!!`, '#facc15');
    } else if (impact === 'inferno_pillar') {
      dest.infernoPillarTimer = 1.1;
      this.spawnCallout(hx, rimScreenY - 24, `🔥 ${dunkCode} 烈焰火柱!!`, '#ff4d2e');
    } else if (impact === 'shockwave_crater') {
      dest.craterTimer = 4.5;
      this.rings.push({ x: hx, y: HOOP_Y + 8, radius: 10, maxRadius: 155, color: '#fb923c', alpha: 1, lineWidth: 6 });
      this.spawnCallout(hx, rimScreenY - 24, `☄️ ${dunkCode} 震裂球場!!`, '#fde047');
    } else if (impact === 'blackhole_vortex') {
      dest.blackholeTimer = 0.95;
      this.rings.push({ x: hx, y: rimScreenY, radius: 6, maxRadius: 145, color: '#a855f7', alpha: 1, lineWidth: 5 });
      this.spawnCallout(hx, rimScreenY - 24, `🌀 ${dunkCode} 黑洞吞噬!!`, '#e879f9');
    } else if (impact === 'sonic_boom') {
      for (let k = 0; k < 3; k++) {
        this.rings.push({
          x: hx,
          y: rimScreenY,
          radius: 6 + k * 22,
          maxRadius: 165,
          color: k % 2 === 0 ? '#22d3ee' : '#ffffff',
          alpha: 1,
          lineWidth: 4,
        });
      }
      this.spawnCallout(hx, rimScreenY - 24, `💨 ${dunkCode} 音爆破框!!`, '#22d3ee');
    } else if (impact === 'frost_nova') {
      this.rings.push({ x: hx, y: rimScreenY, radius: 8, maxRadius: 125, color: '#38bdf8', alpha: 1, lineWidth: 5 });
      this.spawnCallout(hx, rimScreenY - 24, `❄️ ${dunkCode} 絕對零度!!`, '#bae6fd');
    } else if (impact === 'rainbow_confetti') {
      const rainbow = ['#ff4d2e', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
      for (let i = 0; i < 65; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 250;
        this.particles.push({
          x: hx,
          y: HOOP_Y,
          z: RIM_Z + 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: 110 + Math.random() * 210,
          gravity: 210,
          size: 4,
          color: rainbow[i % rainbow.length],
          alpha: 1,
          life: 1.2 + Math.random() * 0.7,
          maxLife: 1.9,
          glow: true,
        });
      }
      this.spawnCallout(hx, rimScreenY - 24, `🎆 ${dunkCode} ${dunkName}`, '#facc15');
    } else {
      this.spawnCallout(hx, rimScreenY - 22, `💥 ${dunkCode} ${dunkName}`, accentColor);
    }

    const palette = [trailColor, accentColor, '#ffffff'];
    for (let i = 0; i < 36; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 225;
      this.particles.push({
        x: hx,
        y: HOOP_Y,
        z: RIM_Z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 175,
        gravity: 340,
        size: 3 + Math.floor(Math.random() * 4),
        color: palette[i % palette.length],
        alpha: 1,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0,
        glow: true,
      });
    }
    this.rings.push({
      x: hx,
      y: rimScreenY,
      radius: 8,
      maxRadius: 115,
      color: trailColor,
      alpha: 1,
      lineWidth: 5,
    });
  }

  spawnSwishSparkles(
    hoopSide: 'left' | 'right',
    points: 2 | 3,
    isOnFire: boolean,
    threeCode?: string,
    threeName?: string,
    swishFinish?: ThreeSwishFinish,
    trailColor?: string,
    accentColor?: string,
  ): void {
    const hx = hoopSide === 'left' ? LEFT_HOOP_X : RIGHT_HOOP_X;
    const rimScreenY = HOOP_Y - RIM_Z * 0.72;
    const dest = this.getDestruct(hoopSide);

    if (swishFinish === 'inferno_swish') {
      dest.infernoPillarTimer = 0.85;
    } else if (swishFinish === 'portal_confetti') {
      dest.blackholeTimer = 0.72;
      const rainbow = ['#ff4d2e', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 200;
        this.particles.push({
          x: hx,
          y: HOOP_Y,
          z: RIM_Z + 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: 80 + Math.random() * 170,
          gravity: 220,
          size: 4,
          color: rainbow[i % rainbow.length],
          alpha: 1,
          life: 0.9 + Math.random() * 0.5,
          maxLife: 1.4,
          glow: true,
        });
      }
    } else if (swishFinish === 'sonic_shatter') {
      for (let k = 0; k < 3; k++) {
        this.rings.push({
          x: hx,
          y: rimScreenY,
          radius: 8 + k * 18,
          maxRadius: 135,
          color: k % 2 === 0 ? '#22d3ee' : '#ffffff',
          alpha: 1,
          lineWidth: 3.5,
        });
      }
    } else if (swishFinish === 'vortex_cyclone') {
      for (let k = 0; k < 2; k++) {
        this.rings.push({
          x: hx,
          y: rimScreenY,
          radius: 10 + k * 16,
          maxRadius: 120,
          color: k === 0 ? '#38bdf8' : '#c084fc',
          alpha: 1,
          lineWidth: 4,
        });
      }
    }

    const colors =
      trailColor && accentColor
        ? [trailColor, accentColor, '#ffffff']
        : isOnFire
          ? ['#ff4d2e', '#facc15', '#ffffff']
          : points === 3
            ? ['#c084fc', '#22d3ee', '#ffffff', '#facc15']
            : ['#fde047', '#ffffff'];
    const count = points === 3 || isOnFire ? 36 : 16;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 165;
      this.particles.push({
        x: hx,
        y: HOOP_Y,
        z: RIM_Z - 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 30 + Math.random() * 110,
        gravity: 280,
        size: 3 + Math.floor(Math.random() * 3),
        color: colors[i % colors.length],
        alpha: 1,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        glow: true,
      });
    }
    this.rings.push({
      x: hx,
      y: rimScreenY,
      radius: 6,
      maxRadius: points === 3 ? 96 : 54,
      color: trailColor ?? (points === 3 ? '#c084fc' : '#facc15'),
      alpha: 0.95,
      lineWidth: 3.5,
    });
    const label =
      threeCode && threeName
        ? `🎯 ${threeCode} ${threeName}`
        : isOnFire
          ? '🔥 ON FIRE SWISH!'
          : points === 3
            ? '🎯 SPLASH +3!'
            : 'SWISH +2!';
    this.spawnCallout(hx, rimScreenY - 16, label, accentColor ?? (points === 3 ? '#f0abfc' : '#fde047'));
  }

  spawnRimClang(hoopSide: 'left' | 'right'): void {
    const hx = hoopSide === 'left' ? LEFT_HOOP_X : RIGHT_HOOP_X;
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 120;
      this.particles.push({
        x: hx,
        y: HOOP_Y,
        z: RIM_Z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 60 + Math.random() * 90,
        gravity: 380,
        size: 3,
        color: i % 2 === 0 ? '#fde047' : '#ffffff',
        alpha: 1,
        life: 0.35,
        maxLife: 0.35,
        glow: true,
      });
    }
    this.spawnCallout(hx, HOOP_Y - RIM_Z * 0.72 - 10, 'CLANG!', '#94a3b8');
  }

  spawnBlockSwat(
    x: number,
    y: number,
    isSkill: boolean,
    moveCode?: string,
    moveName?: string,
    trailColor?: string,
    accentColor?: string,
  ): void {
    const c1 = trailColor ?? '#10b981';
    const c2 = accentColor ?? '#ffffff';
    for (let i = 0; i < (isSkill ? 32 : 20); i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 195;
      this.particles.push({
        x,
        y,
        z: 54,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 125,
        gravity: 300,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? c1 : c2,
        alpha: 1,
        life: 0.48,
        maxLife: 0.48,
        glow: true,
      });
    }
    this.rings.push({ x, y: y - 40, radius: 8, maxRadius: 78, color: c1, alpha: 1, lineWidth: 4 });
    const label =
      moveCode && moveName
        ? `🖐️ ${moveCode} ${moveName}`
        : isSkill
          ? '🖐️ REJECTED!! 釘板大帽'
          : '🖐️ BLOCKED!';
    this.spawnCallout(x, y - 58, label, c2);
  }

  spawnStealBurst(
    x: number,
    y: number,
    moveCode?: string,
    moveName?: string,
    trailColor?: string,
    accentColor?: string,
  ): void {
    const c1 = trailColor ?? '#22d3ee';
    const c2 = accentColor ?? '#99f6e4';
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 150;
      this.particles.push({
        x,
        y,
        z: 24,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 45 + Math.random() * 95,
        gravity: 280,
        size: 3 + (i % 2),
        color: i % 2 === 0 ? c1 : c2,
        alpha: 1,
        life: 0.44,
        maxLife: 0.44,
        glow: true,
      });
    }
    this.rings.push({ x, y: y - 16, radius: 6, maxRadius: 62, color: c1, alpha: 0.95, lineWidth: 3.5 });
    const label = moveCode && moveName ? `💨 ${moveCode} ${moveName}` : '💨 STEAL!';
    this.spawnCallout(x, y - 40, label, c2);
  }

  spawnDuoCombo(x: number, y: number, label: string, color: string, accentColor: string): void {
    for (let i = 0; i < 40; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        z: 36,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 70 + Math.random() * 145,
        gravity: 240,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? color : accentColor,
        alpha: 1,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        glow: true,
      });
    }
    this.rings.push({ x, y: y - 24, radius: 10, maxRadius: 118, color, alpha: 1, lineWidth: 5 });
    this.rings.push({ x, y: y - 24, radius: 18, maxRadius: 145, color: accentColor, alpha: 0.95, lineWidth: 3.5 });
    this.spawnCallout(x, y - 62, label, accentColor);
  }

  spawnAnkleBreak(
    x: number,
    y: number,
    moveCode?: string,
    moveName?: string,
    ballTrick?: CrossoverBallTrick,
    trailColor?: string,
    accentColor?: string,
  ): void {
    const c1 = trailColor ?? '#22d3ee';
    const c2 = accentColor ?? '#facc15';
    const count = ballTrick === 'vanish_shoe_pop' ? 34 : 24;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 165;
      this.particles.push({
        x,
        y,
        z: 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 70 + Math.random() * 125,
        gravity: 340,
        size: ballTrick === 'vanish_shoe_pop' && i < 2 ? 6 : 3,
        color: ballTrick === 'vanish_shoe_pop' && i < 2 ? '#ffffff' : i % 2 === 0 ? c1 : c2,
        alpha: 1,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        glow: true,
      });
    }
    this.rings.push({ x, y, radius: 6, maxRadius: 68, color: c1, alpha: 0.95, lineWidth: 3.5 });
    const label =
      ballTrick === 'vanish_shoe_pop'
        ? `👟 ${moveCode ?? ''} 晃到飛鞋!!`
        : ballTrick === 'nutmeg_tunnel'
          ? `⚡ ${moveCode ?? ''} 穿襠羞辱!!`
          : moveCode && moveName
            ? `⚡ ${moveCode} ${moveName}`
            : '⚡ ANKLE BREAKER!!';
    this.spawnCallout(x, y - 36, label, c2);
  }

  spawnShotRelease(
    x: number,
    y: number,
    skill: SkillId | null,
    isOnFire: boolean,
    customColor?: string,
  ): void {
    if (!skill && !isOnFire && !customColor) return;
    const color =
      customColor ?? (isOnFire ? '#ff4d2e' : skill === 'stepback_three' ? '#c084fc' : '#facc15');
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        z: 28,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 95,
        gravity: 220,
        size: 3,
        color,
        alpha: 1,
        life: 0.42,
        maxLife: 0.42,
        glow: true,
      });
    }
  }

  spawnPassBeam(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: string,
    isAlleyOop: boolean,
    passCode?: string,
    passName?: string,
  ): void {
    this.beams.push({
      fromX,
      fromY,
      toX,
      toY,
      color,
      isAlleyOop,
      life: isAlleyOop ? 0.78 : 0.48,
      maxLife: isAlleyOop ? 0.78 : 0.48,
    });
    if (passCode && passName) {
      this.spawnCallout((fromX + toX) * 0.5, (fromY + toY) * 0.5 - 28, `🤝 ${passCode} ${passName}`, color);
    }
  }

  spawnOverdriveBurst(centerX: number): void {
    for (let i = 0; i < 55; i++) {
      this.particles.push({
        x: centerX + (Math.random() - 0.5) * 460,
        y: Math.random() * COURT_H,
        z: 4,
        vx: (Math.random() - 0.5) * 70,
        vy: -50 - Math.random() * 90,
        vz: 90 + Math.random() * 130,
        gravity: 90,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? '#facc15' : '#ff4d2e',
        alpha: 1,
        life: 0.9,
        maxLife: 0.9,
        glow: true,
      });
    }
    this.spawnCallout(centerX, HOOP_Y - 30, '🔥 ZONE OVERDRIVE!!', '#facc15');
  }

  spawnSkillCounter(x: number, y: number, label: string, color: string): void {
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        z: 36,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 45 + Math.random() * 95,
        gravity: 260,
        size: 3 + (i % 2),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fde047' : color,
        alpha: 1,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        glow: true,
      });
    }
    this.rings.push({ x, y: y - 30, radius: 8, maxRadius: 78, color, alpha: 1, lineWidth: 4 });
    this.spawnCallout(x, y - 52, label, color);
  }

  spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  update(dt: number, theme: CourtTheme): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vz -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz = -p.vz * 0.35;
        p.vx *= 0.7;
        p.vy *= 0.7;
      }
      p.alpha = Math.min(1, p.life / (p.maxLife * 0.45));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 9) + dt * 45;
      r.alpha -= dt * 2.2;
      if (r.alpha <= 0.02 || r.radius >= r.maxRadius) this.rings.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      this.callouts[i].y -= dt * 22;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }

    for (const d of [this.leftDestruct, this.rightDestruct]) {
      if (d.shatteredGlassTimer > 0) d.shatteredGlassTimer = Math.max(0, d.shatteredGlassTimer - dt);
      if (d.craterTimer > 0) d.craterTimer = Math.max(0, d.craterTimer - dt);
      if (d.zeusBoltTimer > 0) d.zeusBoltTimer = Math.max(0, d.zeusBoltTimer - dt);
      if (d.infernoPillarTimer > 0) d.infernoPillarTimer = Math.max(0, d.infernoPillarTimer - dt);
      if (d.blackholeTimer > 0) d.blackholeTimer = Math.max(0, d.blackholeTimer - dt);
    }

    if (this.lightningAlpha > 0 && theme !== 'harbor_storm') {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.2);
    }

    if (theme === 'harbor_storm') {
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.22 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > COURT_H + ARENA_MARGIN_Y) {
          drop.y = -ARENA_MARGIN_Y;
          drop.x = Math.random() * (COURT_W + ARENA_MARGIN_X * 2) - ARENA_MARGIN_X + 90;
        }
      }
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningAlpha = 0.45;
        this.lightningCooldown = 5.5 + Math.random() * 8;
      }
      if (this.lightningAlpha > 0) this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.1);
    }
  }
}
