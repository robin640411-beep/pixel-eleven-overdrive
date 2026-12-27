import type { BallState, SkillId, TeamSide } from '../game/types';
import {
  BALL_RADIUS,
  COURT_H,
  getTargetHoopX,
  GRAVITY,
  HOOP_Y,
  LEFT_HOOP_X,
  RIGHT_HOOP_X,
  RIM_RADIUS,
  RIM_Z,
} from './constants';
import { evaluatePassFlight, getPassById } from './passCatalog';
import { evaluateThreeFlight, getThreeById } from './threeCatalog';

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
  hoop.rimVel += 125 * force;
  hoop.netVel += (Math.random() > 0.5 ? 1 : -1) * 150 * force;
  hoop.boardShake = Math.min(1, hoop.boardShake + 0.9 * force);
}

export function triggerNetSwishImpulse(hoop: HoopSpringState, force = 1): void {
  hoop.netVel += (Math.random() > 0.5 ? 1 : -1) * 110 * force;
  hoop.rimVel += 24 * force;
}

export function triggerRimClangImpulse(hoop: HoopSpringState): void {
  hoop.rimVel += 54;
  hoop.boardShake = Math.min(1, hoop.boardShake + 0.35);
}

export function stepHoopSpring(hoop: HoopSpringState, dt: number): void {
  const rimAcc = -190 * hoop.rimFlex - 11 * hoop.rimVel;
  hoop.rimVel += rimAcc * dt;
  hoop.rimFlex += hoop.rimVel * dt;
  hoop.rimFlex = Math.max(-14, Math.min(18, hoop.rimFlex));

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
  hoopSide: 'left' | 'right' | null;
  floorBounce: { x: number; y: number; intensity: number } | null;
}

export function stepBasketballPhysics(
  ball: BallState,
  dt: number,
  leftHoop: HoopSpringState,
  rightHoop: HoopSpringState,
  shootingTeam: TeamSide,
): BallStepResult {
  const result: BallStepResult = {
    madeBasket: false,
    rimMissed: false,
    hoopSide: null,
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

  // CUSTOM 20-PASS FLIGHT CHOREOGRAPHY (Bullet Laser, Spin Bounce, Banana Curve, Sky Lob, Quantum Warp!)
  if (
    (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop') &&
    ball.activePassId != null &&
    ball.shotFlightDur &&
    ball.shotStartX != null &&
    ball.shotStartY != null &&
    ball.shotStartZ != null &&
    ball.shotTargetX != null &&
    ball.shotTargetY != null &&
    ball.shotTargetZ != null
  ) {
    const passDef = getPassById(ball.activePassId);
    const prevX = ball.x;
    const prevY = ball.y;
    const prevZPass = ball.z;
    const prevU = (ball.shotElapsed ?? 0) / Math.max(0.2, ball.shotFlightDur);
    ball.shotElapsed = (ball.shotElapsed ?? 0) + dt;
    const u = Math.min(1, ball.shotElapsed / Math.max(0.2, ball.shotFlightDur));
    const ev = evaluatePassFlight(
      passDef,
      u,
      ball.shotStartX,
      ball.shotStartY,
      ball.shotStartZ,
      ball.shotTargetX,
      ball.shotTargetY,
      ball.shotTargetZ,
    );

    ball.x = ev.x;
    ball.y = ev.y;
    ball.z = ev.z;
    ball.vx = (ev.x - prevX) / Math.max(0.001, dt);
    ball.vy = (ev.y - prevY) / Math.max(0.001, dt);
    ball.vz = (ev.z - prevZPass) / Math.max(0.001, dt);
    ball.rotAngle += dt * 20;
    ball.ballScale = ev.ballScale;
    ball.ballVisible = ev.ballVisible;
    ball.portalEntry = ev.entryPortal ?? null;
    ball.portalExit = ev.exitPortal ?? null;

    if (passDef.flightStyle === 'floor_bounce_spin' && prevU < 0.54 && u >= 0.54 && ev.bouncePoint) {
      result.floorBounce = { x: ev.bouncePoint.x, y: ev.bouncePoint.y, intensity: 0.95 };
    }

    if (ev.ballVisible) {
      ball.trail.push({
        x: ball.x,
        y: ball.y,
        z: ball.z,
        color: ball.isOnFireBall ? '#ff4d2e' : passDef.trailColor,
        size: 6.5 * ev.ballScale,
        alpha: 0.92,
      });
      if (ball.trail.length > 26) ball.trail.shift();
    }
    for (let i = ball.trail.length - 1; i >= 0; i--) {
      ball.trail[i].alpha -= dt * 2.8;
      if (ball.trail[i].alpha <= 0.03) ball.trail.splice(i, 1);
    }

    if (u >= 1) {
      ball.activePassId = null;
      ball.ballScale = 1;
      ball.ballVisible = true;
      ball.portalEntry = null;
      ball.portalExit = null;
      // If receiver hasn't grabbed it on the exact final frame, keep moving as a live loose ball!
      ball.flightMode = 'loose';
      ball.targetPlayerId = null;
      ball.vx *= 0.25;
      ball.vy *= 0.25;
      ball.vz = 30;
    }
    return result;
  }

  // CUSTOM 30-THREE-POINTER FLIGHT CHOREOGRAPHY (Rainbow, Laser, Boomerang, Meteor, Wormhole Portal!)
  if (
    ball.flightMode === 'shot' &&
    ball.activeThreeId != null &&
    ball.shotFlightDur &&
    ball.shotStartX != null &&
    ball.shotStartY != null &&
    ball.shotStartZ != null &&
    ball.shotTargetX != null &&
    ball.shotTargetY != null &&
    ball.shotTargetZ != null
  ) {
    const threeDef = getThreeById(ball.activeThreeId);
    const prevX = ball.x;
    const prevY = ball.y;
    const prevZCustom = ball.z;
    ball.shotElapsed = (ball.shotElapsed ?? 0) + dt;
    const u = Math.min(1, ball.shotElapsed / Math.max(0.22, ball.shotFlightDur));
    const ev = evaluateThreeFlight(
      threeDef,
      u,
      ball.shotStartX,
      ball.shotStartY,
      ball.shotStartZ,
      ball.shotTargetX,
      ball.shotTargetY,
      ball.shotTargetZ,
    );

    ball.x = ev.x;
    ball.y = ev.y;
    ball.z = ev.z;
    ball.vx = (ev.x - prevX) / Math.max(0.001, dt);
    ball.vy = (ev.y - prevY) / Math.max(0.001, dt);
    ball.vz = (ev.z - prevZCustom) / Math.max(0.001, dt);
    ball.rotAngle += dt * 18;
    ball.ballScale = ev.ballScale;
    ball.ballVisible = ev.ballVisible;
    ball.portalEntry = ev.entryPortal ?? null;
    ball.portalExit = ev.exitPortal ?? null;

    if (ev.ballVisible) {
      ball.trail.push({
        x: ball.x,
        y: ball.y,
        z: ball.z,
        color: ball.isOnFireBall ? '#ff4d2e' : threeDef.trailColor,
        size: 7.5 * ev.ballScale,
        alpha: 0.96,
      });
      if (ball.trail.length > 30) ball.trail.shift();
    }
    for (let i = ball.trail.length - 1; i >= 0; i--) {
      ball.trail[i].alpha -= dt * 2.4;
      if (ball.trail[i].alpha <= 0.03) ball.trail.splice(i, 1);
    }

    if (u >= 1) {
      const targetHoopX = getTargetHoopX(shootingTeam);
      const hoopSide: 'left' | 'right' = targetHoopX === LEFT_HOOP_X ? 'left' : 'right';
      const activeHoop = hoopSide === 'left' ? leftHoop : rightHoop;
      ball.ballScale = 1;
      ball.ballVisible = true;
      ball.portalEntry = null;
      ball.portalExit = null;

      if (ball.shotWillMake) {
        ball.x = targetHoopX;
        ball.y = HOOP_Y;
        ball.vx *= 0.12;
        ball.vy *= 0.12;
        ball.vz = -160;
        ball.flightMode = 'loose';
        triggerNetSwishImpulse(activeHoop, threeDef.tier === 'mythic' ? 1.7 : 1.4);
        result.madeBasket = true;
        result.hoopSide = hoopSide;
        return result;
      } else {
        ball.activeThreeId = null;
        triggerRimClangImpulse(activeHoop);
        const inwardDir = hoopSide === 'right' ? -1 : 1;
        const bounceSpd = 95 + Math.random() * 95;
        ball.vx = inwardDir * bounceSpd;
        ball.vy = (Math.random() - 0.5) * 140;
        ball.vz = 175 + Math.random() * 85;
        ball.z = RIM_Z + 2;
        ball.flightMode = 'rebound';
        ball.activeSkill = null;
        ball.isOnFireBall = false;
        ball.isBuzzerShot = false;
        result.rimMissed = true;
        result.hoopSide = hoopSide;
        return result;
      }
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
    if (ball.trail.length > 26) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * 2.8;
    if (ball.trail[i].alpha <= 0.03) ball.trail.splice(i, 1);
  }

  // Rim plane crossing check at the active target hoop (left or right!)
  if (ball.flightMode === 'shot' && prevZ >= RIM_Z && ball.z < RIM_Z && ball.vz < 0) {
    const targetHoopX = getTargetHoopX(shootingTeam);
    const hoopSide: 'left' | 'right' = targetHoopX === LEFT_HOOP_X ? 'left' : 'right';
    const activeHoop = hoopSide === 'left' ? leftHoop : rightHoop;
    const distHoop = Math.hypot(ball.x - targetHoopX, ball.y - HOOP_Y);

    if (ball.shotWillMake && distHoop < RIM_RADIUS + 18) {
      ball.x = targetHoopX;
      ball.y = HOOP_Y;
      ball.vx *= 0.14;
      ball.vy *= 0.14;
      ball.vz = -150;
      ball.flightMode = 'loose';
      triggerNetSwishImpulse(activeHoop, ball.isOnFireBall || ball.shotValue === 3 ? 1.35 : 1);
      result.madeBasket = true;
      result.hoopSide = hoopSide;
      return result;
    }

    if (distHoop < RIM_RADIUS + 28) {
      triggerRimClangImpulse(activeHoop);
      const inwardDir = hoopSide === 'right' ? -1 : 1;
      const bounceSpd = 95 + Math.random() * 95;
      ball.vx = inwardDir * bounceSpd;
      ball.vy = (Math.random() - 0.5) * 140;
      ball.vz = 175 + Math.random() * 85;
      ball.z = RIM_Z + 2;
      ball.flightMode = 'rebound';
      ball.activeSkill = null;
      ball.isOnFireBall = false;
      ball.isBuzzerShot = false;
      result.rimMissed = true;
      result.hoopSide = hoopSide;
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
      if (ball.flightMode === 'shot') ball.flightMode = 'rebound';
    }
  }

  // Keep ball cleanly inside full-court side-view bounds
  if (ball.x < LEFT_HOOP_X - 24) {
    ball.x = LEFT_HOOP_X - 24;
    ball.vx = Math.abs(ball.vx) * 0.65;
  } else if (ball.x > RIGHT_HOOP_X + 24) {
    ball.x = RIGHT_HOOP_X + 24;
    ball.vx = -Math.abs(ball.vx) * 0.65;
  }
  if (ball.y < 24) {
    ball.y = 24;
    ball.vy = Math.abs(ball.vy) * 0.65;
  } else if (ball.y > COURT_H - 20) {
    ball.y = COURT_H - 20;
    ball.vy = -Math.abs(ball.vy) * 0.65;
  }

  return result;
}
