import {
  ARENA_MARGIN_X,
  ARENA_MARGIN_Y,
  COURT_H,
  COURT_W,
  HOOP_X,
  HOOP_Y,
  RIM_Z,
} from '../engine/constants';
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

export class VfxSystem {
  particles: PixelParticle[] = [];
  rings: ShockwaveRing[] = [];
  beams: PassBeam[] = [];
  callouts: FloatingCallout[] = [];
  rainDrops: RainDrop[] = [];
  lightningAlpha = 0;
  private lightningCooldown = 5;

  constructor(theme: CourtTheme) {
    if (theme === 'harbor_storm') {
      for (let i = 0; i < 110; i++) {
        this.rainDrops.push({
          x: Math.random() * (COURT_W + ARENA_MARGIN_X * 2) - ARENA_MARGIN_X,
          y: Math.random() * (COURT_H + ARENA_MARGIN_Y * 2) - ARENA_MARGIN_Y,
          len: 10 + Math.random() * 14,
          speed: 540 + Math.random() * 220,
        });
      }
    }
  }

  spawnDunkExplosion(isSkill: boolean, isAlleyOop: boolean, isOnFire: boolean): void {
    const palette = isOnFire || isSkill
      ? ['#ff4d2e', '#facc15', '#ffffff', '#f97316']
      : ['#facc15', '#fb923c', '#ffffff'];
    const count = isSkill || isAlleyOop ? 48 : 26;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 240;
      this.particles.push({
        x: HOOP_X,
        y: HOOP_Y,
        z: RIM_Z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 180,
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
      x: HOOP_X,
      y: HOOP_Y - RIM_Z * 0.72,
      radius: 8,
      maxRadius: isSkill || isAlleyOop ? 120 : 75,
      color: isAlleyOop ? '#f59e0b' : '#ff4d2e',
      alpha: 1,
      lineWidth: 5,
    });
    this.spawnCallout(
      HOOP_X,
      HOOP_Y - RIM_Z * 0.72 - 18,
      isAlleyOop ? '🚀 ALLEY-OOP!!' : isOnFire ? '🔥 BOOMSHAKALAKA!!' : '💥 SLAM DUNK!!',
      '#fde047',
    );
  }

  spawnSwishSparkles(points: 2 | 3, isOnFire: boolean): void {
    const colors = isOnFire
      ? ['#ff4d2e', '#facc15', '#ffffff']
      : points === 3
        ? ['#c084fc', '#22d3ee', '#ffffff', '#facc15']
        : ['#fde047', '#ffffff'];
    const count = points === 3 || isOnFire ? 34 : 16;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 165;
      this.particles.push({
        x: HOOP_X,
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
      x: HOOP_X,
      y: HOOP_Y - RIM_Z * 0.72,
      radius: 6,
      maxRadius: points === 3 ? 88 : 54,
      color: points === 3 ? '#c084fc' : '#facc15',
      alpha: 0.95,
      lineWidth: 3,
    });
    this.spawnCallout(
      HOOP_X,
      HOOP_Y - RIM_Z * 0.72 - 14,
      isOnFire ? '🔥 ON FIRE SWISH!' : points === 3 ? '🎯 SPLASH +3!' : 'SWISH +2!',
      points === 3 ? '#f0abfc' : '#fde047',
    );
  }

  spawnRimClang(): void {
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 120;
      this.particles.push({
        x: HOOP_X,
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
    this.spawnCallout(HOOP_X, HOOP_Y - RIM_Z * 0.72 - 10, 'CLANG!', '#94a3b8');
  }

  spawnBlockSwat(x: number, y: number, isSkill: boolean): void {
    for (let i = 0; i < (isSkill ? 30 : 16); i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        z: 54,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 120,
        gravity: 300,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? '#10b981' : '#ffffff',
        alpha: 1,
        life: 0.45,
        maxLife: 0.45,
        glow: true,
      });
    }
    this.rings.push({
      x,
      y: y - 40,
      radius: 8,
      maxRadius: 72,
      color: '#10b981',
      alpha: 1,
      lineWidth: 4,
    });
    this.spawnCallout(x, y - 56, isSkill ? '🖐️ REJECTED!! 釘板大帽' : '🖐️ BLOCKED!', '#34d399');
  }

  spawnAnkleBreak(x: number, y: number): void {
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 150;
      this.particles.push({
        x,
        y,
        z: 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 60 + Math.random() * 110,
        gravity: 340,
        size: 3,
        color: i % 2 === 0 ? '#22d3ee' : '#facc15',
        alpha: 1,
        life: 0.5,
        maxLife: 0.5,
        glow: true,
      });
    }
    this.rings.push({ x, y, radius: 6, maxRadius: 58, color: '#22d3ee', alpha: 0.95, lineWidth: 3 });
    this.spawnCallout(x, y - 34, '⚡ ANKLE BREAKER!!', '#22d3ee');
  }

  spawnShotRelease(x: number, y: number, skill: SkillId | null, isOnFire: boolean): void {
    if (!skill && !isOnFire) return;
    const color = isOnFire ? '#ff4d2e' : skill === 'stepback_three' ? '#c084fc' : '#facc15';
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.particles.push({
        x,
        y,
        z: 28,
        vx: Math.cos(ang) * (40 + Math.random() * 110),
        vy: Math.sin(ang) * (40 + Math.random() * 110),
        vz: 40 + Math.random() * 90,
        gravity: 220,
        size: 3,
        color,
        alpha: 1,
        life: 0.4,
        maxLife: 0.4,
        glow: true,
      });
    }
  }

  spawnPassBeam(fromX: number, fromY: number, toX: number, toY: number, color: string, isAlleyOop: boolean): void {
    this.beams.push({
      fromX,
      fromY,
      toX,
      toY,
      color,
      isAlleyOop,
      life: isAlleyOop ? 0.78 : 0.45,
      maxLife: isAlleyOop ? 0.78 : 0.45,
    });
  }

  spawnOverdriveBurst(): void {
    for (let i = 0; i < 55; i++) {
      this.particles.push({
        x: Math.random() * COURT_W,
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
    this.spawnCallout(COURT_W / 2, COURT_H / 2 - 20, '🔥 ZONE OVERDRIVE!!', '#facc15');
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
