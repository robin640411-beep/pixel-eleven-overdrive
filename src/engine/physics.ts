import type { BallState, SkillId } from '../game/types';
import {
  BALL_RADIUS,
  COURT_H,
  COURT_W,
  GRAVITY,
  HOOP_X,
  HOOP_Y,
  RIM_RADIUS,
  RIM_Z,
} from './constants';

export interface HoopSpringState {
  rimFlex: number;
  rimVel: number;
  netSwing: number;
  netVel: number;
  boardShake: number;
}

export function createHoopSpring(): HoopSpringState {
  return {
    rimFlex: 0,
    rimVel: 0,
    netSwing: 0,
    netVel: 0,
    boardShake: 0,
  };
}

export function triggerRimDunkImpulse(hoop: HoopSpringState, force = 1): void {
  hoop.rimVel += 115 * force;
  hoop.netVel += (Math.random() > 0.5 ? 1 : -1) * 145 * force;
  hoop.boardShake = Math.min(1, hoop.boardShake + 0.85 * force);
}

export function triggerNetSwishImpulse(hoop: HoopSpringState, force = 1): void {
  hoop.netVel += (Math.random() > 0.5 ? 1 : -1) * 105 * force;
  hoop.rimVel += 22 * force;
}

export function triggerRimClangImpulse(hoop: HoopSpringState): void {
  hoop.rimVel += 52;
  hoop.boardShake = Math.min(1, hoop.boardShake + 0.35);
}

export function stepHoopSpring(hoop: HoopSpringState, dt: number): void {
  // Rim spring
  const rimAcc = -190 * hoop.rimFlex - 11 * hoop.rimVel;
  hoop.rimVel += rimAcc * dt;
  hoop.rimFlex += hoop.rimVel * dt;
  hoop.rimFlex = Math.max(-14, Math.min(18, hoop.rimFlex));

  // Net pendulum spring
  const netAcc = -110 * hoop.netSwing - 5.5 * hoop.netVel;
  hoop.netVel += netAcc * dt;
  hoop.netSwing += hoop.netVel * dt;
  hoop.netSwing = Math.max(-18, Math.min(18, hoop.netSwing));

  if (hoop.boardShake > 0) {
    hoop.boardShake = Math.max(0, hoop.boardShake - dt * 3.2);
  }
}

export function getSkillBallColor(skill: SkillId | null, isOnFire: boolean): string {
  if (isOnFire) return '#ff4d2e';
  switch (skill) {
    case 'meteor_dunk':
      return '#ff5526';
    case 'sky_alley_oop':
      return '#f59e0b';
    case 'stepback_three':
      return '#c084fc';
    case 'fadeaway_crown':
      return '#facc15';
    case 'nolook_dime':
      return '#38bdf8';
    case 'ankle_breaker':
      return '#22d3ee';
    default:
      return '#fb923c';
  }
}

export function launchBallisticArc(
  ball: BallState,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number,
  flightTime: number,
): void {
  const t = Math.max(0.24, flightTime);
  ball.x = fromX;
  ball.y = fromY;
  ball.z = fromZ;
  ball.vx = (toX - fromX) / t;
  ball.vy = (toY - fromY) / t;
  ball.vz = (toZ - fromZ + 0.5 * GRAVITY * t * t) / t;
}

export interface BallStepResult {
  madeBasket: boolean;
  rimMissed: boolean;
  floorBounce: { x: number; y: number; intensity: number } | null;
}

export function stepBasketballPhysics(
  ball: BallState,
  dt: number,
  hoop: HoopSpringState,
): BallStepResult {
  const result: BallStepResult = {
    madeBasket: false,
    rimMissed: false,
    floorBounce: null,
  };

  if (ball.ownerId !== null && ball.flightMode === 'held') {
    if (ball.trail.length > 0) {
      ball.trail = ball.trail
        .map((pt) => ({ ...pt, alpha: pt.alpha - dt * 5 }))
        .filter((pt) => pt.alpha > 0.04);
    }
    return result;
  }

  const prevZ = ball.z;

  // Integrate 3D kinematics
  ball.vz -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.rotAngle += (Math.hypot(ball.vx, ball.vy) * dt) / (BALL_RADIUS * 1.1) + dt * 4;

  // Record glowing trail during shots, alley-oops, skilled passes & on-fire plays!
  const showTrail =
    ball.flightMode === 'shot' ||
    ball.flightMode === 'alley_oop' ||
    ball.activeSkill !== null ||
    ball.isOnFireBall;
  if (showTrail) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      color: getSkillBallColor(ball.activeSkill, ball.isOnFireBall),
      size: ball.isOnFireBall || ball.activeSkill ? 8 : 5.5,
      alpha: ball.isOnFireBall || ball.activeSkill ? 0.95 : 0.65,
    });
    if (ball.trail.length > 24) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * 2.8;
    if (ball.trail[i].alpha <= 0.03) ball.trail.splice(i, 1);
  }

  // Rim plane crossing check during active shot!
  if (ball.flightMode === 'shot' && prevZ >= RIM_Z && ball.z < RIM_Z && ball.vz < 0) {
    const distHoop = Math.hypot(ball.x - HOOP_X, ball.y - HOOP_Y);
    if (ball.shotWillMake && distHoop < RIM_RADIUS + 16) {
      // SWISH THROUGH THE RIM!
      ball.x = HOOP_X;
      ball.y = HOOP_Y;
      ball.vx *= 0.14;
      ball.vy *= 0.14;
      ball.vz = -145;
      ball.flightMode = 'loose';
      triggerNetSwishImpulse(hoop, ball.isOnFireBall || ball.shotValue === 3 ? 1.35 : 1);
      result.madeBasket = true;
      return result;
    }

    if (distHoop < RIM_RADIUS + 26) {
      // CLANG OFF THE RIM -> Pop up for an exciting rebound battle!
      triggerRimClangImpulse(hoop);
      const ang = Math.PI * 0.22 + Math.random() * Math.PI * 0.56; // bounce forward toward paint
      const bounceSpd = 95 + Math.random() * 85;
      ball.vx = Math.cos(ang) * bounceSpd * (Math.random() > 0.5 ? 1 : -1);
      ball.vy = Math.abs(Math.sin(ang)) * bounceSpd + 35;
      ball.vz = 175 + Math.random() * 80;
      ball.z = RIM_Z + 2;
      ball.flightMode = 'rebound';
      ball.activeSkill = null;
      ball.isOnFireBall = false;
      ball.isBuzzerShot = false;
      result.rimMissed = true;
      return result;
    }
  }

  // Floor bounce
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop') {
      ball.flightMode = 'loose';
      ball.targetPlayerId = null;
    }
    if (ball.vz < -28) {
      const intensity = Math.min(1, Math.abs(ball.vz) / 280);
      ball.vz = -ball.vz * 0.64;
      ball.vx *= 0.82;
      ball.vy *= 0.82;
      result.floorBounce = { x: ball.x, y: ball.y, intensity };
    } else {
      ball.vz = 0;
      ball.vx *= Math.pow(0.92, dt * 60);
      ball.vy *= Math.pow(0.92, dt * 60);
      if (ball.flightMode === 'shot') {
        ball.flightMode = 'rebound';
      }
    }
  }

  // Keep ball cleanly inside streetball cage bounds (bounce softly off fence/baseline!)
  if (ball.x < 16) {
    ball.x = 16;
    ball.vx = Math.abs(ball.vx) * 0.65;
  } else if (ball.x > COURT_W - 16) {
    ball.x = COURT_W - 16;
    ball.vx = -Math.abs(ball.vx) * 0.65;
  }
  if (ball.y < 36) {
    ball.y = 36;
    ball.vy = Math.abs(ball.vy) * 0.65;
  } else if (ball.y > COURT_H - 18) {
    ball.y = COURT_H - 18;
    ball.vy = -Math.abs(ball.vy) * 0.65;
  }

  return result;
}
