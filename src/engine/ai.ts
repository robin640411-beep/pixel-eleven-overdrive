import { TACTIC_META } from '../game/data/formations';
import type {
  BallState,
  CourtPlayerState,
  RelicId,
  SkillId,
  TacticStyle,
  TeamSide,
} from '../game/types';
import {
  ARC_RADIUS,
  COURT_H,
  COURT_W,
  getAttackDir,
  getTargetHoopX,
  HOOP_Y,
  isBehindThreePointArc,
} from './constants';
import { evaluateCrossoverChoreography, getCrossoverById } from './crossoverCatalog';
import { evaluateDunkChoreography, getDunkById } from './dunkCatalog';
import { evaluatePasserPose, getPassById } from './passCatalog';
import { evaluateThreeShooterPose, getThreeById } from './threeCatalog';

export interface BasketballAiContext {
  ball: BallState;
  players: CourtPlayerState[];
  offenseTeam: TeamSide;
  shotClock: number;
  clockSec: number;
  homeScore: number;
  awayScore: number;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeRelics: Set<RelicId>;
  homeOverdrive: boolean;
  awayOverdrive: boolean;
  onShoot: (
    shooter: CourtPlayerState,
    isThree: boolean,
    skill: SkillId | null,
    isFadeaway: boolean,
  ) => void;
  onStartDunk: (dunker: CourtPlayerState, skill: SkillId | null) => void;
  onCompleteDunk: (dunker: CourtPlayerState) => void;
  onPass: (
    passer: CourtPlayerState,
    receiver: CourtPlayerState,
    skill: SkillId | null,
    isAlleyOop: boolean,
    isGoldenLink: boolean,
  ) => void;
  onAnkleBreaker: (dribbler: CourtPlayerState, victim: CourtPlayerState) => void;
  onSteal: (stealer: CourtPlayerState, victim: CourtPlayerState) => void;
  onBlock: (blocker: CourtPlayerState, shooter: CourtPlayerState, isSkill: boolean) => void;
  onRebound: (rebounder: CourtPlayerState, isPutback: boolean) => void;
  onReceivePass: (receiver: CourtPlayerState, wasAlleyOop: boolean) => void;
}

function inZone(team: TeamSide, ctx: Pick<BasketballAiContext, 'homeOverdrive' | 'awayOverdrive'>): boolean {
  return team === 'home' ? ctx.homeOverdrive : ctx.awayOverdrive;
}

export function getEffectiveStat(
  p: CourtPlayerState,
  key: 'spd' | 'sht' | 'dnk' | 'pas' | 'def',
  ctx: Pick<BasketballAiContext, 'homeRelics' | 'homeOverdrive' | 'awayOverdrive' | 'clockSec' | 'homeScore' | 'awayScore'>,
): number {
  let val = p.data.stats[key];
  const fatigue = 0.85 + 0.15 * (p.stamina / 100);
  val *= fatigue;

  const fireThreshold = p.team === 'home' && ctx.homeRelics.has('nba_jam_fire') ? 2 : 3;
  if (p.streak >= fireThreshold) val *= 1.18;
  else if (p.streak >= fireThreshold - 1) val *= 1.07;

  if (p.subBuffTimer > 0) val *= 1.2;
  if (key === 'dnk') val += p.bondLevel * 4;
  if (inZone(p.team, ctx)) val *= 1.18;

  if (
    p.team === 'home' &&
    ctx.homeRelics.has('clutch_mamba') &&
    (ctx.clockSec <= 45 || ctx.homeScore >= 16 || ctx.awayScore >= 16)
  ) {
    if (key === 'sht' || key === 'dnk') val *= 1.2;
  }

  return Math.min(130, val);
}

export function isPlayerOnFire(p: CourtPlayerState, homeRelics: Set<RelicId>): boolean {
  const threshold = p.team === 'home' && homeRelics.has('nba_jam_fire') ? 2 : 3;
  return p.streak >= threshold;
}

export function stepBasketballAI(ctx: BasketballAiContext, dt: number, timeSec: number): void {
  const { ball, players, offenseTeam } = ctx;
  const owner = ball.ownerId ? players.find((p) => p.data.id === ball.ownerId) ?? null : null;

  // 1. Pass / Alley-Oop catch check (supports curved banana, spin bounce, and quantum warp passes!)
  if (ball.ownerId === null && (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop')) {
    const target = players.find((p) => p.data.id === ball.targetPlayerId);
    if (target) {
      if (ball.flightMode === 'pass' && ball.activePassId != null) {
        // Keep curved/warped pass locked onto the moving teammate's pocket!
        ball.shotTargetX = target.x;
        ball.shotTargetY = target.y;
      }
      const dist = Math.hypot(ball.x - target.x, ball.y - target.y);
      const customProgress =
        ball.activePassId != null && ball.shotFlightDur
          ? (ball.shotElapsed ?? 0) / Math.max(0.2, ball.shotFlightDur)
          : 1;
      if (ball.flightMode === 'alley_oop') {
        if (
          (ball.activePassId != null && customProgress >= 0.85 && dist < 68) ||
          (ball.activePassId == null && dist < 48 && ball.z > 20 && ball.z < 130)
        ) {
          ctx.onReceivePass(target, true);
          return;
        }
      } else if (
        (ball.activePassId != null && customProgress >= 0.88 && dist < 60) ||
        (ball.activePassId == null && dist < 36 && ball.z < 60)
      ) {
        ctx.onReceivePass(target, false);
        return;
      }
    }
  }

  // 2. Shot Block check by leaping defenders!
  if (ball.ownerId === null && ball.flightMode === 'shot' && ball.ballVisible !== false && ball.vz > 40) {
    const defenders = players.filter((p) => p.team !== offenseTeam && p.cooldown <= 0);
    for (const def of defenders) {
      const dist = Math.hypot(ball.x - def.x, ball.y - def.y);
      const hasBlockRelic = def.team === 'home' && ctx.homeRelics.has('block_party');
      const blockRange = hasBlockRelic ? 36 : 28;
      if (dist < blockRange && ball.z > 24 && ball.z < 96) {
        const shooter = players.find((p) => p.data.id === ball.shotShooterId);
        if (ball.activeSkill === 'fadeaway_crown') continue;
        const defStat = getEffectiveStat(def, 'def', ctx);
        const hasChaseSkill = def.data.skill === 'chasedown_block' && def.skillCooldown <= 0;
        const chance =
          (hasChaseSkill ? 0.42 : 0.13) +
          (defStat - 74) * 0.006 +
          (hasBlockRelic ? 0.16 : 0);

        if (Math.random() < chance) {
          if (hasChaseSkill) def.skillCooldown = 20;
          def.action = 'block_jump';
          def.actionTimer = 0.52;
          def.vz = 260;
          def.cooldown = 1.0;
          if (shooter) ctx.onBlock(def, shooter, hasChaseSkill || hasBlockRelic);
          return;
        } else {
          def.cooldown = 0.5;
        }
      }
    }
  }

  // Alternate which side updates first with possession. Stop if a steal changes the owner.
  const first = offenseTeam === 'home' ? 0 : players.length / 2;
  for (let i = 0; i < players.length; i++) {
    const p = players[(first + i) % players.length];
    p.animTime += dt;
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.skillCooldown > 0) p.skillCooldown = Math.max(0, p.skillCooldown - dt);
    if (p.subBuffTimer > 0) p.subBuffTimer = Math.max(0, p.subBuffTimer - dt);

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.6;
      if (p.afterimages[i].alpha <= 0.03) p.afterimages.splice(i, 1);
    }

    // SIDE-PROFILE 100-DUNK FLIGHT STATE!
    if (p.action === 'dunk_flight') {
      const dunkDef = getDunkById(p.activeDunkId ?? 1);
      const targetHoopX = getTargetHoopX(p.team);
      p.dunkProgress += dt / Math.max(0.45, dunkDef.duration);
      const t = Math.min(1, p.dunkProgress);
      const ev = evaluateDunkChoreography(
        dunkDef,
        t,
        p.dunkStartX,
        p.dunkStartY,
        targetHoopX,
        HOOP_Y,
      );

      p.x = ev.x;
      p.y = ev.y;
      p.z = ev.z;
      p.dunkBodyRotation = ev.bodyRotation;
      p.dunkSpinScaleX = ev.spinScaleX;
      p.dunkBallScale = ev.ballScale;
      p.facingX = getAttackDir(p.team);

      ball.ownerId = p.data.id;
      ball.flightMode = 'held';
      ball.x = ev.ballX;
      ball.y = ev.ballY;
      ball.z = ev.ballZ;
      ball.rotAngle += dt * 18;
      ball.trail.push({
        x: ev.ballX,
        y: ev.ballY,
        z: ev.ballZ,
        color: dunkDef.trailColor,
        size: 6 * ev.ballScale,
        alpha: 0.9,
      });
      if (ball.trail.length > 28) ball.trail.shift();

      if (Math.random() < 0.72) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'dunk_flight',
          alpha: 0.72,
          color: dunkDef.trailColor,
        });
      }

      // Chasedown Block mid-air!
      if (t > 0.35 && t < 0.78 && p.z < 142) {
        const blocker = players.find(
          (d) =>
            d.team !== p.team &&
            d.cooldown <= 0 &&
            d.action !== 'ankle_broken' &&
            Math.hypot(d.x - p.x, d.y - p.y) < 36,
        );
        if (blocker) {
          const defStat = getEffectiveStat(blocker, 'def', ctx);
          const dnkStat = getEffectiveStat(p, 'dnk', ctx);
          const hasBlockRelic = blocker.team === 'home' && ctx.homeRelics.has('block_party');
          const hasChase = blocker.data.skill === 'chasedown_block' && blocker.skillCooldown <= 0;
          const blockProb =
            (hasChase ? 0.32 : 0.08) +
            (defStat - dnkStat) * 0.004 +
            (hasBlockRelic ? 0.14 : 0) +
            (p.dunkSkill === 'meteor_dunk' ? 0.12 : 0);

          blocker.cooldown = 0.9;
          if (Math.random() < Math.max(0.03, blockProb)) {
            if (hasChase) blocker.skillCooldown = 20;
            blocker.action = 'block_jump';
            blocker.actionTimer = 0.55;
            blocker.vz = 275;
            p.action = 'ankle_broken';
            p.actionTimer = 0.45;
            p.vz = 60;
            p.dunkBodyRotation = 0;
            p.dunkSpinScaleX = 1;
            p.dunkBallScale = 1;
            p.activeDunkId = null;
            ctx.onBlock(blocker, p, hasChase || hasBlockRelic);
            return;
          }
        }
      }

      if (t >= 1) {
        ctx.onCompleteDunk(p);
        return;
      }
      continue;
    }

    // SIDE-PROFILE 40-CROSSOVER CHOREOGRAPHY STATE!
    if (p.action === 'crossover' && p.activeCrossoverId !== null) {
      const moveDef = getCrossoverById(p.activeCrossoverId);
      const dir = getAttackDir(p.team);
      p.crossoverProgress += dt / Math.max(0.32, moveDef.duration);
      const t = Math.min(1, p.crossoverProgress);
      const ev = evaluateCrossoverChoreography(
        moveDef,
        t,
        p.crossoverStartX,
        p.crossoverStartY,
        p.crossoverVictimX,
        p.crossoverVictimY,
        dir,
      );

      p.x = ev.x;
      p.y = ev.y;
      p.z = ev.z;
      clampInCourt(p);
      p.dunkBodyRotation = ev.bodyRotation;
      p.dunkSpinScaleX = ev.spinScaleX;
      p.facingX = dir;

      if (ball.ownerId === p.data.id) {
        ball.x = ev.ballX;
        ball.y = ev.ballY;
        ball.z = ev.ballZ;
        ball.rotAngle += dt * 20;
        ball.ballScale = ev.ballScale;
        ball.ballVisible = ev.ballVisible;
        ball.tetherFrom = ev.tetherFrom ?? null;
        if (ev.ballVisible) {
          ball.trail.push({
            x: ev.ballX,
            y: ev.ballY,
            z: ev.ballZ,
            color: moveDef.trailColor,
            size: 5.5 * ev.ballScale,
            alpha: 0.85,
          });
          if (ball.trail.length > 22) ball.trail.shift();
        }
      }

      if (Math.random() < 0.65) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'crossover',
          alpha: 0.68,
          color: moveDef.trailColor,
        });
      }

      const victim = p.crossoverVictimId
        ? players.find((v) => v.data.id === p.crossoverVictimId)
        : null;
      if (victim && victim.action === 'ankle_broken') {
        victim.dunkBodyRotation = ev.victimRotation;
        victim.dunkSpinScaleX = ev.victimSpinX;
      }

      if (t >= 1) {
        p.activeCrossoverId = null;
        p.crossoverVictimId = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        p.z = 0;
        p.action = 'dribble';
        p.actionTimer = 0;
        if (ball.ownerId === p.data.id) {
          ball.ballScale = 1;
          ball.ballVisible = true;
          ball.tetherFrom = null;
        }
      }
      continue;
    }

    // SIDE-PROFILE 30-THREE-POINTER RELEASE POSE STATE!
    if (p.action === 'jump_shot' && p.activeThreeReleaseId !== null) {
      const threeDef = getThreeById(p.activeThreeReleaseId);
      const dir = getAttackDir(p.team);
      p.threeReleaseProgress += dt / Math.max(0.28, threeDef.releaseDuration);
      const t = Math.min(1, p.threeReleaseProgress);
      const pose = evaluateThreeShooterPose(threeDef, t, dir);

      p.x = p.threeOriginX + pose.offsetX;
      p.y = p.threeOriginY + pose.offsetY;
      clampInCourt(p);
      p.z = pose.z;
      p.dunkBodyRotation = pose.bodyRotation;
      p.dunkSpinScaleX = pose.spinScaleX;
      p.facingX = pose.facingFlip ? -dir : dir;

      if (Math.random() < 0.48) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'jump_shot',
          alpha: 0.55,
          color: threeDef.trailColor,
        });
      }

      if (t >= 1) {
        p.activeThreeReleaseId = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        p.z = 0;
        p.action = 'idle';
        p.actionTimer = 0;
      }
      continue;
    }

    // SIDE-PROFILE 20-PASS RELEASE POSE STATE!
    if (p.activePassReleaseId !== null) {
      const passDef = getPassById(p.activePassReleaseId);
      const dir = getAttackDir(p.team);
      p.passReleaseProgress += dt / Math.max(0.25, passDef.releaseDuration);
      const t = Math.min(1, p.passReleaseProgress);
      const pose = evaluatePasserPose(passDef, t, dir);

      p.z = pose.z;
      p.dunkBodyRotation = pose.bodyRotation;
      p.dunkSpinScaleX = pose.spinScaleX;
      p.facingX = pose.facingFlip ? -dir : dir;
      p.action = 'crossover';

      if (Math.random() < 0.4) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'crossover',
          alpha: 0.48,
          color: passDef.trailColor,
        });
      }

      if (t >= 1) {
        p.activePassReleaseId = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        p.z = 0;
        p.action = 'idle';
        p.actionTimer = 0;
      }
      continue;
    }

    if (p.action !== 'ankle_broken') {
      p.dunkBodyRotation = 0;
      p.dunkSpinScaleX = 1;
    }
    p.dunkBallScale = 1;

    if (p.rimHangTimer > 0) {
      const hx = getTargetHoopX(p.team);
      p.rimHangTimer = Math.max(0, p.rimHangTimer - dt);
      p.x = hx - getAttackDir(p.team) * 8;
      p.y = HOOP_Y;
      p.z = 56 + Math.sin(p.animTime * 16) * 4;
      p.action = 'dunk_flight';
      if (p.rimHangTimer <= 0) {
        p.action = 'celebrate';
        p.vz = 30;
      }
      continue;
    }

    // Standard vertical gravity
    if (p.z > 0 || p.vz !== 0) {
      p.vz -= 640 * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    }

    if (p.actionTimer > 0) {
      p.actionTimer -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.88, dt * 60);
      p.vy *= Math.pow(0.88, dt * 60);
      clampInCourt(p);
      if (p.actionTimer <= 0) {
        p.action = 'idle';
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
      }
      continue;
    }

    // REBOUND / LOOSE BALL BATTLE!
    if (ball.ownerId === null && (ball.flightMode === 'rebound' || ball.flightMode === 'loose')) {
      const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
      const hasBoardRelic = p.team === 'home' && ctx.homeRelics.has('glass_cleaner');
      const reach = p.data.role === 'BIG' ? 32 : 24;
      if (dist < reach && ball.z < 66 && p.cooldown <= 0) {
        const targetHoopX = getTargetHoopX(p.team);
        const isOffReb = p.team === offenseTeam;
        const canPutback =
          isOffReb &&
          Math.hypot(p.x - targetHoopX, p.y - HOOP_Y) < 115 &&
          (p.data.skill === 'titan_board' || hasBoardRelic || Math.random() < 0.35);
        p.vz = 150;
        p.cooldown = 0.4;
        ctx.onRebound(p, canPutback);
        return;
      }
      steerTo(p, ball.x, ball.y, 1.12, ctx, dt);
      continue;
    }

    // Move smoothly to meet an incoming pass!
    if (
      ball.ownerId === null &&
      (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop') &&
      ball.targetPlayerId === p.data.id
    ) {
      steerTo(p, ball.x, ball.y, 1.18, ctx, dt);
      continue;
    }

    if (owner && owner.data.id === p.data.id) {
      stepBallHandlerAI(p, ctx, dt);
      continue;
    }

    if (p.team === offenseTeam) {
      stepOffBallOffense(p, owner, ctx, dt, timeSec);
    } else {
      stepDefenseAI(p, owner, ctx, dt);
      if (ball.ownerId && ball.ownerId !== owner?.data.id) return;
    }
  }
}

function stepBallHandlerAI(p: CourtPlayerState, ctx: BasketballAiContext, dt: number): void {
  const { ball, players } = ctx;
  const dir = getAttackDir(p.team);
  const targetHoopX = getTargetHoopX(p.team);
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;
  const tacMeta = TACTIC_META[tactic];

  const distHoop = Math.hypot(targetHoopX - p.x, HOOP_Y - p.y);
  const inFrontCourt = dir === 1 ? p.x > COURT_W * 0.44 : p.x < COURT_W * 0.56;
  const behindArc = isBehindThreePointArc(p.x, p.y, p.team);
  const mates = players.filter((m) => m.team === p.team && m.data.id !== p.data.id);
  const defenders = players.filter((d) => d.team !== p.team && d.action !== 'ankle_broken');

  // Nearest defender check
  let nearestDef: CourtPlayerState | null = null;
  let nearestDefDist = 999;
  for (const d of defenders) {
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    if (dist < nearestDefDist) {
      nearestDefDist = dist;
      nearestDef = d;
    }
  }

  // Better passers spot weak-side cuts sooner. Keep the base style from the pregame tactic.
  const vision = 1 + (getEffectiveStat(p, 'pas', ctx) - 75) * 0.006;
  // Fast-break full-court outlet pass if a teammate is way ahead downcourt!
  if (!inFrontCourt && p.cooldown <= 0) {
    const streaker = mates.find((m) => (m.x - p.x) * dir > 180);
    if (streaker && Math.random() < dt * 4.5 * vision) {
      p.cooldown = 0.5;
      const noLook = p.data.skill === 'nolook_dime' && p.skillCooldown <= 0;
      if (noLook) p.skillCooldown = 20;
      ctx.onPass(
        p,
        streaker,
        noLook ? 'nolook_dime' : null,
        false,
        p.chemistryPartners.includes(streaker.data.id),
      );
      return;
    }
  }

  const urgentShot = ctx.shotClock <= 2.3 && distHoop < 460;

  if (inFrontCourt && (p.cooldown <= 0 || urgentShot)) {
    const sht = getEffectiveStat(p, 'sht', ctx);
    const dnk = getEffectiveStat(p, 'dnk', ctx);

    // 1. SIDE-PROFILE LAUNCH DUNK from free-throw line / paint!
    if (distHoop < 175 && !behindArc && (dnk >= 64 || distHoop < 105 || urgentShot)) {
      const canMeteor =
        (p.data.skill === 'meteor_dunk' && p.skillCooldown <= 0) ||
        (inZone(p.team, ctx) && p.skillCooldown < 8);
      if (canMeteor) p.skillCooldown = 22;
      ctx.onStartDunk(p, canMeteor ? 'meteor_dunk' : null);
      return;
    }

    // 2. FAST-BREAK / PICK & ROLL ALLEY-OOP LOB!
    const lobTarget = mates.find(
      (m) =>
        Math.hypot(m.x - targetHoopX, m.y - HOOP_Y) < 165 &&
        m.data.stats.dnk >= 76 &&
        m.action !== 'dunk_flight',
    );
    const lobChance =
      (p.data.skill === 'sky_alley_oop' ? 0.58 : 0.24) *
      tacMeta.dunkBias * vision *
      (p.team === 'home' && ctx.homeRelics.has('lob_city_wires') ? 1.5 : 1);
    if (lobTarget && distHoop > 145 && distHoop < 440 && Math.random() < lobChance * dt * 4.6) {
      const useSkill: SkillId | null =
        p.data.skill === 'sky_alley_oop' && p.skillCooldown <= 0 ? 'sky_alley_oop' : null;
      if (useSkill) p.skillCooldown = 22;
      p.cooldown = 0.7;
      ctx.onPass(p, lobTarget, useSkill, true, p.chemistryPartners.includes(lobTarget.data.id));
      return;
    }

    // 3. ANKLE BREAKER 40-CROSSOVER 1v1!
    if (nearestDef && nearestDefDist < 54 && nearestDef.action !== 'ankle_broken') {
      const hasAnkleRelic = p.team === 'home' && ctx.homeRelics.has('ankle_reaper');
      const hasAnkleSkill = p.data.skill === 'ankle_breaker' && p.skillCooldown <= 0;
      const crossChance =
        (hasAnkleSkill ? 0.62 : 0.24) * tacMeta.isoBias * (hasAnkleRelic ? 1.85 : 1);
      if (Math.random() < crossChance * dt * 4.6) {
        if (hasAnkleSkill) p.skillCooldown = 20;
        ctx.onAnkleBreaker(p, nearestDef);
        return;
      }
    }

    // 4. THREE-POINT / MID-RANGE JUMP SHOT!
    const inShootRange = distHoop < 310;
    const openBonus = nearestDefDist > 52 ? 1.65 : nearestDefDist > 34 ? 1.0 : 0.45;
    const shootDesire =
      urgentShot
        ? 1.0
        : inShootRange && behindArc
          ? ((sht - 55) / 45) * 0.42 * tacMeta.threeBias * openBonus
          : distHoop < 210
            ? ((sht - 54) / 45) * 0.34 * openBonus
            : 0;

    if (urgentShot || (shootDesire > 0 && Math.random() < shootDesire * dt * 4.8)) {
      let skill: SkillId | null = null;
      let isFadeaway = false;
      if (behindArc && p.data.skill === 'stepback_three' && (p.skillCooldown <= 0 || urgentShot)) {
        skill = 'stepback_three';
        p.skillCooldown = 20;
        p.x = Math.max(40, Math.min(COURT_W - 40, p.x - dir * 18));
      } else if (!behindArc && p.data.skill === 'fadeaway_crown' && p.skillCooldown <= 0) {
        skill = 'fadeaway_crown';
        isFadeaway = true;
        p.skillCooldown = 20;
      } else if (nearestDefDist < 36 && !behindArc) {
        isFadeaway = true;
      }
      ctx.onShoot(p, behindArc, skill, isFadeaway);
      return;
    }

    // 5. SMART PASS to open teammate!
    const passDesire =
      (tactic === 'splash_three' ? 0.65 : tactic === 'iso_hero' ? 0.22 : 0.45) *
      (nearestDefDist < 42 ? 1.55 : 0.8) * vision;
    if (Math.random() < passDesire * dt * 3.8) {
      let bestMate: CourtPlayerState | null = null;
      let bestScore = -999;
      for (const m of mates) {
        const mDefSpace = Math.min(...defenders.map((d) => Math.hypot(d.x - m.x, d.y - m.y)), 180);
        const progress = (m.x - p.x) * dir;
        const isGolden = p.chemistryPartners.includes(m.data.id);
        const score =
          progress * 0.35 +
          mDefSpace * 1.1 +
          (isGolden ? 45 : 0) +
          (tactic === 'splash_three' && isBehindThreePointArc(m.x, m.y, p.team) ? m.data.stats.sht * 0.55 : 0) +
          (Math.hypot(m.x - targetHoopX, m.y - HOOP_Y) < 160 ? m.data.stats.dnk * 0.55 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestMate = m;
        }
      }
      if (bestMate && bestScore > 46) {
        const canNoLook = p.data.skill === 'nolook_dime' && p.skillCooldown <= 0;
        if (canNoLook) p.skillCooldown = 20;
        p.cooldown = 0.5;
        ctx.onPass(
          p,
          bestMate,
          canNoLook ? 'nolook_dime' : null,
          false,
          p.chemistryPartners.includes(bestMate.data.id),
        );
        return;
      }
    }
  }

  // 6. Sprint full-throttle downcourt & attack rim!
  let driveX = targetHoopX - dir * 82;
  let driveY = HOOP_Y;
  if (inFrontCourt && tactic === 'splash_three' && p.data.stats.sht >= 82) {
    driveX = targetHoopX - dir * (ARC_RADIUS + 20);
    driveY = HOOP_Y + Math.sin(p.animTime * 2.1 + p.slotIndex) * 115;
  } else if (nearestDef && nearestDefDist < 56) {
    driveX = p.x + dir * 70;
    driveY = Math.max(46, Math.min(COURT_H - 46, p.y + (p.y < nearestDef.y ? -55 : 55)));
  }

  steerTo(p, driveX, driveY, inFrontCourt ? 1.02 : 1.24, ctx, dt);
  p.action = 'dribble';
  syncHeldBallDribble(p, ball, dt);
}

function stepOffBallOffense(
  p: CourtPlayerState,
  owner: CourtPlayerState | null,
  ctx: BasketballAiContext,
  dt: number,
  timeSec: number,
): void {
  const dir = getAttackDir(p.team);
  const targetHoopX = getTargetHoopX(p.team);
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;

  // PICK & ROLL PHYSICAL SCREENING IN FRONTCOURT!
  if (tactic === 'pick_roll' && p.data.role === 'BIG' && owner && owner.data.id !== p.data.id) {
    const ownerDistHoop = Math.hypot(owner.x - targetHoopX, owner.y - HOOP_Y);
    if (ownerDistHoop > 180 && ownerDistHoop < 430) {
      const screenX = owner.x + dir * 28;
      const screenY = owner.y + (owner.y > HOOP_Y ? -24 : 24);
      if (Math.hypot(screenX - p.x, screenY - p.y) < 24) {
        p.action = 'screen_set';
        p.vx *= 0.6;
        p.vy *= 0.6;
        p.facingX = dir;
        const rad = p.team === 'home' && ctx.homeRelics.has('pick_roll_wall') ? 38 : 26;
        for (const d of ctx.players) {
          if (d.team !== p.team && d.cooldown <= 0 && Math.hypot(d.x - p.x, d.y - p.y) < rad) {
            d.vx *= 0.15;
            d.vy *= 0.15;
            d.cooldown = 0.7;
          }
        }
        return;
      }
      steerTo(p, screenX, screenY, 1.15, ctx, dt);
      return;
    } else if (ownerDistHoop <= 180) {
      // ROLL HARD TO THE RIM FOR SIDE-VIEW ALLEY-OOP!
      steerTo(p, targetHoopX - dir * 56, HOOP_Y + (p.y < HOOP_Y ? -24 : 24), 1.22, ctx, dt);
      return;
    }
  }

  let tx: number;
  let ty: number;

  if (tactic === 'iso_hero') {
    tx = targetHoopX - dir * 130;
    ty = p.slotIndex % 2 === 1 ? 48 : COURT_H - 48;
  } else if (tactic === 'splash_three') {
    tx = targetHoopX - dir * (ARC_RADIUS + 20);
    const laneY = p.slotIndex === 0 ? HOOP_Y : p.slotIndex === 1 ? 56 : COURT_H - 56;
    ty = laneY + Math.sin(timeSec * 1.8 + p.slotIndex * 2) * 32;
  } else {
    // Fast-break wing lanes & dunker spot!
    const wave = Math.sin(timeSec * 1.7 + p.slotIndex * 2.1);
    if (p.data.role === 'BIG') {
      tx = targetHoopX - dir * (78 + wave * 34);
      ty = HOOP_Y + Math.cos(timeSec * 1.4) * 52;
    } else if (p.slotIndex === 1) {
      tx = targetHoopX - dir * (165 - Math.max(0, wave) * 85);
      ty = 66 + Math.max(0, wave) * 70;
    } else {
      tx = targetHoopX - dir * (165 - Math.max(0, -wave) * 85);
      ty = COURT_H - 66 - Math.max(0, -wave) * 70;
    }
  }

  steerTo(p, tx, ty, 1.14, ctx, dt);
}

function ballInHand(ball: BallState, owner: CourtPlayerState): boolean {
  return ball.ownerId === owner.data.id && (owner.action === 'dribble' || owner.action === 'idle');
}

function stepDefenseAI(
  p: CourtPlayerState,
  owner: CourtPlayerState | null,
  ctx: BasketballAiContext,
  dt: number,
): void {
  const oppTeam = ctx.offenseTeam;
  const oppTargetHoopX = getTargetHoopX(oppTeam);
  const oppDir = getAttackDir(oppTeam);
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;
  const tacMeta = TACTIC_META[tactic];

  const myMan =
    ctx.players.find((o) => o.team === oppTeam && o.slotIndex === p.slotIndex) ??
    owner ??
    ctx.players.find((o) => o.team === oppTeam)!;

  const guardingBall = owner && owner.data.id === myMan.data.id;

  // Steal swipe check
  if (guardingBall && owner && ballInHand(ctx.ball, owner) && p.cooldown <= 0) {
    const dist = Math.hypot(owner.x - p.x, owner.y - p.y);
    if (dist < 28) {
      const defStat = getEffectiveStat(p, 'def', ctx);
      const spdStat = getEffectiveStat(owner, 'spd', ctx);
      const stealProb =
        (0.05 + Math.max(0, (defStat - spdStat) * 0.003)) *
        tacMeta.defAggression;
      if (Math.random() < stealProb * dt * 2.6) {
        p.action = 'steal_swipe';
        p.actionTimer = 0.28;
        p.cooldown = 1.15;
        ctx.onSteal(p, owner);
        return;
      }
    }
  }

  let tx: number;
  let ty: number;

  if (guardingBall && owner) {
    // Stay between ball-handler and the basket they are attacking!
    const ang = Math.atan2(owner.y - HOOP_Y, owner.x - oppTargetHoopX);
    const dist = Math.hypot(owner.x - oppTargetHoopX, owner.y - HOOP_Y);
    const gap = tactic === 'lockdown_d' ? 24 : 32;
    tx = oppTargetHoopX + Math.cos(ang) * Math.max(24, dist - gap);
    ty = HOOP_Y + Math.sin(ang) * Math.max(24, dist - gap);
  } else if (p.data.role === 'BIG') {
    // Rim Protector sprints back to guard the paint!
    tx = oppTargetHoopX - oppDir * 68;
    ty = HOOP_Y * 0.65 + myMan.y * 0.35;
  } else {
    tx = myMan.x * 0.72 + oppTargetHoopX * 0.28;
    ty = myMan.y * 0.72 + HOOP_Y * 0.28;
  }

  steerTo(p, tx, ty, guardingBall ? 1.08 * Math.min(1.16, tacMeta.defAggression) : 1.08, ctx, dt);
  p.facingX = (owner ? owner.x : myMan.x) >= p.x ? 1 : -1;
}

function syncHeldBallDribble(p: CourtPlayerState, ball: BallState, dt: number): void {
  ball.dribblePhase += dt * 12;
  const bounce = Math.abs(Math.sin(ball.dribblePhase));
  ball.x = p.x + p.facingX * 16;
  ball.y = p.y + 4;
  ball.z = 4 + bounce * 26;
  ball.vx = p.vx;
  ball.vy = p.vy;
  ball.vz = 0;
}

function steerTo(
  p: CourtPlayerState,
  tx: number,
  ty: number,
  speedScale: number,
  ctx: BasketballAiContext,
  dt: number,
): void {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  const spd = getEffectiveStat(p, 'spd', ctx);
  // Blistering NBA Jam arcade sprint speed!
  const maxSpd = (165 + spd * 1.45) * speedScale;

  if (dist > 4) {
    const nx = dx / dist;
    const ny = dy / dist;
    const desired = dist < 24 ? maxSpd * (dist / 24) : maxSpd;
    p.vx += (nx * desired - p.vx) * Math.min(1, 10 * dt);
    p.vy += (ny * desired - p.vy) * Math.min(1, 10 * dt);
    p.facingX = nx >= 0 ? 1 : -1;
    p.facingY = ny;
    p.action = 'run';

    const drain = inZone(p.team, ctx) ? 0 : 0.38 * speedScale;
    p.stamina = Math.max(25, p.stamina - drain * dt);

    if (inZone(p.team, ctx) || isPlayerOnFire(p, ctx.homeRelics)) {
      if (Math.random() < 0.28) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: p.action,
          alpha: 0.5,
          color: isPlayerOnFire(p, ctx.homeRelics) ? '#ff4d2e' : '#facc15',
        });
      }
    }
  } else {
    p.vx *= Math.pow(0.8, dt * 60);
    p.vy *= Math.pow(0.8, dt * 60);
    p.action = 'idle';
    p.stamina = Math.min(100, p.stamina + 2.5 * dt);
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampInCourt(p);
}

function clampInCourt(p: CourtPlayerState): void {
  p.x = Math.max(46, Math.min(COURT_W - 46, p.x));
  p.y = Math.max(30, Math.min(COURT_H - 22, p.y));
}
