import { PITCH_H, PITCH_W, STADIUM_MARGIN_X, STADIUM_MARGIN_Y } from '../engine/constants';
import type { SkillId, StadiumTheme } from '../game/types';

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
  isLaser: boolean;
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
  private lightningCooldown = 4.5;

  constructor(theme: StadiumTheme) {
    if (theme === 'storm_night') {
      for (let i = 0; i < 130; i++) {
        this.rainDrops.push({
          x: Math.random() * (PITCH_W + STADIUM_MARGIN_X * 2) - STADIUM_MARGIN_X,
          y: Math.random() * (PITCH_H + STADIUM_MARGIN_Y * 2) - STADIUM_MARGIN_Y,
          len: 10 + Math.random() * 14,
          speed: 540 + Math.random() * 240,
        });
      }
    }
  }

  spawnKickBurst(x: number, y: number, power: number, skill: SkillId | null): void {
    const count = skill ? 28 : Math.round(7 + power * 10);
    const palette =
      skill === 'blaze_cannon'
        ? ['#ff4d2e', '#fbbf24', '#ffffff', '#f97316']
        : skill === 'crescent_curve'
          ? ['#fbbf24', '#fef08a', '#ffffff']
          : skill === 'sky_thunder'
            ? ['#38bdf8', '#ffffff', '#7dd3fc']
            : skill === 'laser_thread'
              ? ['#c084fc', '#f0abfc', '#ffffff']
              : ['#e2e8f0', '#4ade80', '#ffffff'];

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (40 + Math.random() * 190) * (skill ? 1.45 : 0.8 + power * 0.5);
      this.particles.push({
        x,
        y,
        z: 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 40 + Math.random() * 130,
        gravity: 340,
        size: skill ? 3 + Math.floor(Math.random() * 4) : 2 + Math.floor(Math.random() * 3),
        color: palette[i % palette.length],
        alpha: 1,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        glow: skill !== null,
      });
    }

    if (skill) {
      this.rings.push({
        x,
        y,
        radius: 6,
        maxRadius: 72,
        color: palette[0],
        alpha: 0.95,
        lineWidth: 4,
      });
    }
  }

  spawnTackleSpray(x: number, y: number, isSkill: boolean, isRain: boolean): void {
    const colors = isRain
      ? ['#bae6fd', '#38bdf8', '#22c55e', '#ffffff']
      : ['#4ade80', '#16a34a', '#a16207', '#fef08a'];
    const count = isSkill ? 24 : 11;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 150;
      this.particles.push({
        x,
        y,
        z: 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 70 + Math.random() * 140,
        gravity: 420,
        size: 2 + Math.floor(Math.random() * 3),
        color: colors[i % colors.length],
        alpha: 1,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        glow: isSkill && i % 3 === 0,
      });
    }
    if (isSkill) {
      this.rings.push({
        x,
        y,
        radius: 6,
        maxRadius: 56,
        color: '#f97316',
        alpha: 0.9,
        lineWidth: 3,
      });
    }
  }

  spawnPostSparks(x: number, y: number, z: number): void {
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 60 + Math.random() * 140,
        gravity: 390,
        size: 3,
        color: i % 2 === 0 ? '#fde047' : '#ffffff',
        alpha: 1,
        life: 0.32 + Math.random() * 0.32,
        maxLife: 0.64,
        glow: true,
      });
    }
    this.rings.push({
      x,
      y: y - z * 0.6,
      radius: 4,
      maxRadius: 48,
      color: '#fde047',
      alpha: 1,
      lineWidth: 3,
    });
    this.spawnCallout(x, y - 24, 'CLANG!!', '#fde047');
  }

  spawnSaveFlash(x: number, y: number, isSkill: boolean): void {
    const count = isSkill ? 28 : 12;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 185;
      this.particles.push({
        x,
        y,
        z: 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 50 + Math.random() * 110,
        gravity: 260,
        size: isSkill ? 4 : 3,
        color: i % 2 === 0 ? '#34d399' : '#ffffff',
        alpha: 1,
        life: 0.45,
        maxLife: 0.45,
        glow: true,
      });
    }
    this.rings.push({
      x,
      y,
      radius: 8,
      maxRadius: isSkill ? 78 : 42,
      color: '#34d399',
      alpha: 0.95,
      lineWidth: isSkill ? 4 : 2,
    });
    this.spawnCallout(x, y - 28, isSkill ? '神撲 SPIDER SAVE!' : 'SAVE!', '#34d399');
  }

  spawnGoalConfetti(x: number, y: number, teamColor: string): void {
    const palette = [teamColor, '#facc15', '#ffffff', '#38bdf8', '#fb7185', '#4ade80'];
    for (let i = 0; i < 85; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 290;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 80,
        y: y + (Math.random() - 0.5) * 90,
        z: 15 + Math.random() * 35,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 120 + Math.random() * 220,
        gravity: 220,
        size: 3 + Math.floor(Math.random() * 4),
        color: palette[i % palette.length],
        alpha: 1,
        life: 1.4 + Math.random() * 1.1,
        maxLife: 2.5,
        glow: i % 4 === 0,
      });
    }
    this.rings.push({
      x,
      y,
      radius: 10,
      maxRadius: 145,
      color: '#facc15',
      alpha: 1,
      lineWidth: 5,
    });
  }

  spawnBounceSplash(x: number, y: number, intensity: number, isRain: boolean): void {
    const count = isRain ? 10 : 4;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (20 + Math.random() * 75) * (0.5 + intensity);
      this.particles.push({
        x,
        y,
        z: 1,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 45 + Math.random() * 75 * intensity,
        gravity: 340,
        size: 2,
        color: isRain ? '#bae6fd' : '#86efac',
        alpha: 0.85,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        glow: false,
      });
    }
  }

  spawnPassBeam(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    color: string,
    isLaser: boolean,
  ): void {
    this.beams.push({
      fromX,
      fromY,
      toX,
      toY,
      color,
      isLaser,
      life: isLaser ? 0.85 : 0.5,
      maxLife: isLaser ? 0.85 : 0.5,
    });
  }

  spawnOverdriveBurst(): void {
    for (let i = 0; i < 60; i++) {
      this.particles.push({
        x: Math.random() * PITCH_W,
        y: Math.random() * PITCH_H,
        z: 5,
        vx: (Math.random() - 0.5) * 90,
        vy: -60 - Math.random() * 120,
        vz: 90 + Math.random() * 120,
        gravity: 80,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? '#facc15' : '#ff5526',
        alpha: 1,
        life: 0.85 + Math.random() * 0.5,
        maxLife: 1.35,
        glow: true,
      });
    }
  }

  spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  update(dt: number, theme: StadiumTheme): void {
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
        p.vx *= 0.72;
        p.vy *= 0.72;
      }
      p.alpha = Math.min(1, p.life / (p.maxLife * 0.45));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 8.5) + dt * 45;
      r.alpha -= dt * 2.2;
      if (r.alpha <= 0.02 || r.radius >= r.maxRadius) {
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= dt * 24;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }

    // Rain & lightning update for Storm Night
    if (theme === 'storm_night') {
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.24 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > PITCH_H + STADIUM_MARGIN_Y) {
          drop.y = -STADIUM_MARGIN_Y;
          drop.x = Math.random() * (PITCH_W + STADIUM_MARGIN_X * 2) - STADIUM_MARGIN_X + 120;
        }
      }
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningAlpha = 0.45;
        this.lightningCooldown = 6 + Math.random() * 9;
      }
      if (this.lightningAlpha > 0) {
        this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.9);
      }
    }
  }
}
