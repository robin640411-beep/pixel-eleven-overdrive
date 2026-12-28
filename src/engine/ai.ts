import { checkStyleAgainstDefender, SKILL_META } from '../game/data/formations';
import type {
  BallState,
  CourtPlayerState,
  InnateEffectKey,
  PassiveSkillId,
  SkillId,
  SkillStyle,
  TeamSide,
} from '../game/types';
import { evaluateBlockChoreography, getBlockById } from './blockCatalog';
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
import {
  evaluateDuoChoreography,
  getDuoById,
  getDuoTriggerChance,
  pickDuoByCategory,
  type DuoComboDef,
} from './duoCatalog';
import { evaluateDunkChoreography, getDunkById } from './dunkCatalog';
import { evaluatePasserPose, getPassById } from './passCatalog';
import { evaluateStealChoreography, getStealById } from './stealCatalog';
import { evaluateThreeShooterPose, getThreeById } from './threeCatalog';

export type CounterOutcome = 'counter' | 'countered' | 'neutral';

export function hasSkill(p: CourtPlayerState, id: SkillId): boolean {
  return p.equippedSkills.includes(id);
}

export function hasStyle(p: CourtPlayerState, style: SkillStyle): boolean {
  return p.equippedSkills.some((id) => SKILL_META[id].style === style);
}

export function firstSkillOfStyle(p: CourtPlayerState, style: SkillStyle): SkillId | null {
  return p.equippedSkills.find((id) => SKILL_META[id].style === style) ?? null;
}

export function hasPassive(p: CourtPlayerState, id: PassiveSkillId): boolean {
  return p.passives.includes(id);
}

export function innateTier(p: CourtPlayerState, effect: InnateEffectKey): 0 | 1 | 2 | 3 {
  return p.innate.effect === effect ? p.innateStars : 0;
}

export interface BasketballAiContext {
  ball: BallState;
  players: CourtPlayerState[];
  offenseTeam: TeamSide;
  shotClock: number;
  clockSec: number;
  homeScore: number;
  awayScore: number;
  homeOverdrive: boolean;
  awayOverdrive: boolean;
  getPairBondLevel: (aId: string, bId: string) => number;
  onShoot: (
    shooter: CourtPlayerState,
    isThree: boolean,
    skill: SkillId | null,
    isFadeaway: boolean,
    defender: CourtPlayerState | null,
    counterOutcome: CounterOutcome,
  ) => void;
  onStartDunk: (
    dunker: CourtPlayerState,
    skill: SkillId | null,
    defender: CourtPlayerState | null,
    counterOutcome: CounterOutcome,
  ) => void;
  onCompleteDunk: (dunker: CourtPlayerState) => void;
  onPass: (
    passer: CourtPlayerState,
    receiver: CourtPlayerState,
    skill: SkillId | null,
    isAlleyOop: boolean,
    isGoldenLink: boolean,
  ) => void;
  onAnkleBreaker: (
    dribbler: CourtPlayerState,
    victim: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ) => void;
  onSteal: (
    stealer: CourtPlayerState,
    victim: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ) => void;
  onBlock: (
    blocker: CourtPlayerState,
    shooter: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ) => void;
  onRebound: (rebounder: CourtPlayerState, isPutback: boolean) => void;
  onReceivePass: (receiver: CourtPlayerState, wasAlleyOop: boolean) => void;
  onStartDuoCombo: (
    lead: CourtPlayerState,
    partner: CourtPlayerState,
    duo: DuoComboDef,
    defender: CourtPlayerState | null,
  ) => void;
  onCompleteDuoCombo: (lead: CourtPlayerState, partner: CourtPlayerState, duo: DuoComboDef) => void;
}

function inZone(team: TeamSide, ctx: Pick<BasketballAiContext, 'homeOverdrive' | 'awayOverdrive'>): boolean {
  return team === 'home' ? ctx.homeOverdrive : ctx.awayOverdrive;
}

export function isPlayerOnFire(p: CourtPlayerState): boolean {
  const easyFire =
    hasPassive(p, 'quick_fire') ||
    innateTier(p, 'sky_fire_dunk') >= 3 ||
    innateTier(p, 'mamba_clutch_zone') >= 3;
  const threshold = easyFire ? 2 : 3;
  return p.streak >= threshold;
}

export function getEffectiveStat(
  p: CourtPlayerState,
  key: 'spd' | 'sht' | 'dnk' | 'pas' | 'def',
  ctx: Pick<BasketballAiContext, 'homeOverdrive' | 'awayOverdrive' | 'clockSec' | 'homeScore' | 'awayScore'>,
): number {
  let val = p.data.stats[key];
  const fatigue = 0.85 + 0.15 * (p.stamina / 100);
  val *= fatigue;

  const fireThreshold = hasPassive(p, 'quick_fire') || innateTier(p, 'sky_fire_dunk') >= 3 ? 2 : 3;
  if (p.streak >= fireThreshold) val *= 1.18;
  else if (p.streak >= fireThreshold - 1) val *= 1.07;

  if (p.subBuffTimer > 0) val *= 1.2;
  if (key === 'dnk') {
    val += p.bondLevel * 4;
    if (innateTier(p, 'diesel_rim_wreck') >= 2) val += 8;
  }
  if (inZone(p.team, ctx)) val *= 1.18;

  const isClutchTime = ctx.clockSec <= 45 || ctx.homeScore >= 16 || ctx.awayScore >= 16;
  if (isClutchTime) {
    if (hasPassive(p, 'clutch_mamba') && (key === 'sht' || key === 'dnk')) val *= 1.18;
    const mambaTier = innateTier(p, 'mamba_clutch_zone');
    if (mambaTier > 0 && (key === 'sht' || key === 'dnk' || key === 'spd')) {
      val *= 1 + (mambaTier === 3 ? 0.22 : mambaTier === 2 ? 0.14 : 0.08);
    }
  }

  return Math.min(135, val);
}

export function stepBasketballAI(ctx: BasketballAiContext, dt: number, timeSec: number): void {
  const { ball, players, offenseTeam } = ctx;
  const owner = ball.ownerId ? players.find((p) => p.data.id === ball.ownerId) ?? null : null;

  // 1. Pass / Alley-Oop catch check
  if (ball.ownerId === null && (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop')) {
    const target = players.find((p) => p.data.id === ball.targetPlayerId);
    if (target) {
      if (ball.flightMode === 'pass' && ball.activePassId != null) {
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

  // 2. Shot Block check by leaping defenders (10 Block Choreographies + Passives + Innate Swat!)
  if (ball.ownerId === null && ball.flightMode === 'shot' && ball.ballVisible !== false && ball.vz > 40) {
    const defenders = players.filter((p) => p.team !== offenseTeam && p.cooldown <= 0 && p.activeDuoId === null);
    for (const def of defenders) {
      const dist = Math.hypot(ball.x - def.x, ball.y - def.y);
      const hasBlockPassive = hasPassive(def, 'block_party');
      const swatTier = innateTier(def, 'swat_dominion');
      const hasChase = hasSkill(def, 'chasedown_block');
      const hasFortress = hasSkill(def, 'rim_fortress');
      const blockRange =
        (hasBlockPassive || hasChase ? 36 : hasFortress ? 33 : 27) + (swatTier > 0 ? 4 + swatTier * 3 : 0);

      if (dist < blockRange && ball.z > 24 && ball.z < 102) {
        const shooter = players.find((p) => p.data.id === ball.shotShooterId);
        if (ball.activeSkill === 'fadeaway_crown') continue;
        const defStat = getEffectiveStat(def, 'def', ctx);
        const counterOutcome: CounterOutcome = shooter
          ? checkStyleAgainstDefender('defense', shooter.equippedSkills)
          : 'neutral';
        const readyBlockSkill: SkillId | null =
          hasChase && def.skillCooldown <= 0
            ? 'chasedown_block'
            : hasFortress && def.skillCooldown <= 0
              ? 'rim_fortress'
              : null;

        let chance =
          (readyBlockSkill ? 0.36 : hasChase || hasFortress ? 0.21 : 0.12) +
          (defStat - 74) * 0.0055 +
          (hasBlockPassive ? 0.18 : 0) +
          (swatTier === 3 ? 0.24 : swatTier === 2 ? 0.15 : swatTier === 1 ? 0.08 : 0);
        if (counterOutcome === 'counter') chance += 0.16;
        if (counterOutcome === 'countered') chance -= 0.14;
        if (shooter && innateTier(shooter, 'euro_illusion') >= 3) chance *= 0.5;

        if (Math.random() < Math.max(0.03, chance)) {
          if (readyBlockSkill) def.skillCooldown = 18;
          def.cooldown = 1.0;
          if (shooter) ctx.onBlock(def, shooter, readyBlockSkill, counterOutcome);
          return;
        } else {
          def.cooldown = 0.5;
        }
      }
    }
  }

  // Alternate update order with possession
  const first = offenseTeam === 'home' ? 0 : players.length / 2;
  for (let i = 0; i < players.length; i++) {
    const p = players[(first + i) % players.length];
    p.animTime += dt;
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.skillCooldown > 0) p.skillCooldown = Math.max(0, p.skillCooldown - dt);
    if (p.innateCooldown > 0) p.innateCooldown = Math.max(0, p.innateCooldown - dt);
    if (p.subBuffTimer > 0) p.subBuffTimer = Math.max(0, p.subBuffTimer - dt);

    for (let j = p.afterimages.length - 1; j >= 0; j--) {
      p.afterimages[j].alpha -= dt * 3.6;
      if (p.afterimages[j].alpha <= 0.03) p.afterimages.splice(j, 1);
    }

    // DUO COMBO SYNCHRONIZED STATE! (Driven by lead; partner tracks alongside!)
    if (p.activeDuoId !== null) {
      if (p.duoRole === 'partner') {
        // Partner pose is driven directly by the lead player below!
        continue;
      }
      const duo = getDuoById(p.activeDuoId);
      const partner = players.find((m) => m.data.id === p.duoPartnerId);
      const dir = getAttackDir(p.team);
      const targetHoopX = getTargetHoopX(p.team);
      p.duoProgress += dt / Math.max(0.45, duo.duration);
      const t = Math.min(1, p.duoProgress);
      const ev = evaluateDuoChoreography(duo, t, p.duoStartX, p.duoStartY, targetHoopX, HOOP_Y, dir);

      p.x = ev.leadX;
      p.y = ev.leadY;
      p.z = ev.leadZ;
      clampInCourt(p);
      p.dunkBodyRotation = ev.leadRot;
      p.dunkSpinScaleX = ev.leadSpinX;
      p.facingX = dir;

      if (partner) {
        partner.x = ev.partnerX;
        partner.y = ev.partnerY;
        partner.z = ev.partnerZ;
        clampInCourt(partner);
        partner.dunkBodyRotation = ev.partnerRot;
        partner.dunkSpinScaleX = ev.partnerSpinX;
        partner.facingX = dir;
        partner.duoProgress = t;
        if (Math.random() < 0.65) {
          partner.afterimages.push({
            x: partner.x,
            y: partner.y,
            z: partner.z,
            facingX: partner.facingX,
            action: partner.action,
            alpha: 0.68,
            color: duo.accentColor,
          });
        }
      }

      ball.ownerId = p.data.id;
      ball.flightMode = 'held';
      ball.x = ev.ballX;
      ball.y = ev.ballY;
      ball.z = ev.ballZ;
      ball.rotAngle += dt * 20;
      ball.trail.push({
        x: ev.ballX,
        y: ev.ballY,
        z: ev.ballZ,
        color: duo.trailColor,
        size: 7.5,
        alpha: 0.95,
      });
      if (ball.trail.length > 28) ball.trail.shift();

      if (Math.random() < 0.72) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: p.action,
          alpha: 0.74,
          color: duo.trailColor,
        });
      }

      if (t >= 1) {
        p.activeDuoId = null;
        p.duoPartnerId = null;
        p.duoRole = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        if (partner) {
          partner.activeDuoId = null;
          partner.duoPartnerId = null;
          partner.duoRole = null;
          partner.dunkBodyRotation = 0;
          partner.dunkSpinScaleX = 1;
          partner.z = 0;
          partner.action = 'celebrate';
          partner.actionTimer = 0.45;
          ctx.onCompleteDuoCombo(p, partner, duo);
        }
        return;
      }
      continue;
    }

    // 10-STEAL PHYSICAL CHOREOGRAPHY STATE!
    if (p.activeStealId !== null) {
      const sDef = getStealById(p.activeStealId);
      const dir = p.facingX >= 0 ? 1 : -1;
      p.stealProgress += dt / Math.max(0.28, sDef.duration);
      const t = Math.min(1, p.stealProgress);
      const ev = evaluateStealChoreography(sDef, t, dir);

      p.x = p.stealOriginX + ev.offsetX;
      p.y = p.stealOriginY + ev.offsetY;
      clampInCourt(p);
      p.z = ev.z;
      p.dunkBodyRotation = ev.bodyRotation;
      p.dunkSpinScaleX = ev.spinScaleX;
      p.action = 'steal_swipe';

      if (ball.ownerId === p.data.id) {
        ball.x = p.x + dir * 14;
        ball.y = p.y + 4;
        ball.z = p.z + 18;
      }
      if (Math.random() < 0.65) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'steal_swipe',
          alpha: 0.65,
          color: sDef.trailColor,
        });
      }
      if (t >= 1) {
        p.activeStealId = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        p.z = 0;
        p.action = 'dribble';
        p.actionTimer = 0;
      }
      continue;
    }

    // 10-BLOCK PHYSICAL CHOREOGRAPHY STATE!
    if (p.activeBlockId !== null) {
      const bDef = getBlockById(p.activeBlockId);
      const dir = p.facingX >= 0 ? 1 : -1;
      p.blockProgress += dt / Math.max(0.32, bDef.duration);
      const t = Math.min(1, p.blockProgress);
      const ev = evaluateBlockChoreography(bDef, t, dir);

      p.x = p.blockOriginX + ev.offsetX;
      clampInCourt(p);
      p.z = ev.z;
      p.dunkBodyRotation = ev.bodyRotation;
      p.dunkSpinScaleX = ev.spinScaleX;
      p.action = 'block_jump';

      if (Math.random() < 0.65) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: 'block_jump',
          alpha: 0.68,
          color: bDef.trailColor,
        });
      }
      if (t >= 1) {
        p.activeBlockId = null;
        p.dunkBodyRotation = 0;
        p.dunkSpinScaleX = 1;
        p.z = 0;
        p.action = 'idle';
        p.actionTimer = 0;
      }
      continue;
    }

    // SIDE-PROFILE 100-DUNK FLIGHT STATE!
    if (p.action === 'dunk_flight') {
      const dunkDef = getDunkById(p.activeDunkId ?? 1);
      const targetHoopX = getTargetHoopX(p.team);
      p.dunkProgress += dt / Math.max(0.45, dunkDef.duration);
      const t = Math.min(1, p.dunkProgress);
      const ev = evaluateDunkChoreography(dunkDef, t, p.dunkStartX, p.dunkStartY, targetHoopX, HOOP_Y);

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

      // Mid-air chasedown block check
      if (t > 0.35 && t < 0.78 && p.z < 142) {
        const blocker = players.find(
          (d) =>
            d.team !== p.team &&
            d.cooldown <= 0 &&
            d.action !== 'ankle_broken' &&
            d.activeDuoId === null &&
            Math.hypot(d.x - p.x, d.y - p.y) <
              (hasSkill(d, 'rim_fortress') || innateTier(d, 'swat_dominion') > 0 ? 44 : 36),
        );
        if (blocker) {
          const defStat = getEffectiveStat(blocker, 'def', ctx);
          const dnkStat = getEffectiveStat(p, 'dnk', ctx);
          const hasBlockPassive = hasPassive(blocker, 'block_party');
          const swatTier = innateTier(blocker, 'swat_dominion');
          const readySkill: SkillId | null =
            hasSkill(blocker, 'chasedown_block') && blocker.skillCooldown <= 0
              ? 'chasedown_block'
              : hasSkill(blocker, 'rim_fortress') && blocker.skillCooldown <= 0
                ? 'rim_fortress'
                : null;
          const counterOutcome = checkStyleAgainstDefender('defense', p.equippedSkills);
          const dunkResist =
            (p.dunkSkill === 'poster_slam' ? 0.14 : 0) +
            (hasPassive(p, 'lob_springs') ? 0.08 : 0) +
            (innateTier(p, 'sky_fire_dunk') >= 2 ? 0.12 : 0) +
            (innateTier(p, 'diesel_rim_wreck') >= 1 ? 0.1 : 0);

          let blockProb =
            (readySkill ? 0.3 : 0.08) +
            (defStat - dnkStat) * 0.004 +
            (hasBlockPassive ? 0.15 : 0) +
            swatTier * 0.06 -
            dunkResist;
          if (counterOutcome === 'counter') blockProb += 0.14;
          if (checkStyleAgainstDefender('dunk', blocker.equippedSkills) === 'counter') blockProb -= 0.12;

          blocker.cooldown = 0.9;
          if (Math.random() < Math.max(0.02, blockProb)) {
            if (readySkill) blocker.skillCooldown = 18;
            p.action = 'ankle_broken';
            p.actionTimer = 0.45;
            p.vz = 60;
            p.dunkBodyRotation = 0;
            p.dunkSpinScaleX = 1;
            p.dunkBallScale = 1;
            p.activeDunkId = null;
            ctx.onBlock(blocker, p, readySkill, counterOutcome);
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

      const victim = p.crossoverVictimId ? players.find((v) => v.data.id === p.crossoverVictimId) : null;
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

    // SIDE-PROFILE 30-PASS RELEASE POSE STATE!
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
      const hasBoardPassive = hasPassive(p, 'board_beast');
      const vacTier = innateTier(p, 'glass_vacuum');
      const fortTier = innateTier(p, 'fortress_putback');
      const hasTitan = hasSkill(p, 'titan_board');
      const reach =
        (p.data.role === 'BIG' ? 32 : 24) +
        (hasTitan ? 10 : 0) +
        (hasBoardPassive ? 12 : 0) +
        vacTier * 6 +
        fortTier * 4;

      if (dist < reach && ball.z < 70 && p.cooldown <= 0) {
        const targetHoopX = getTargetHoopX(p.team);
        const isOffReb = p.team === offenseTeam;
        const canPutback =
          isOffReb &&
          Math.hypot(p.x - targetHoopX, p.y - HOOP_Y) < 125 &&
          (hasTitan || hasBoardPassive || fortTier >= 2 || vacTier >= 2 || Math.random() < 0.35);
        p.vz = 150;
        p.cooldown = 0.4;
        ctx.onRebound(p, canPutback);
        return;
      }
      steerTo(p, ball.x, ball.y, hasTitan || hasBoardPassive ? 1.22 : 1.12, ctx, dt);
      continue;
    }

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

  const distHoop = Math.hypot(targetHoopX - p.x, HOOP_Y - p.y);
  const inFrontCourt = dir === 1 ? p.x > COURT_W * 0.44 : p.x < COURT_W * 0.56;
  const behindArc = isBehindThreePointArc(p.x, p.y, p.team);
  const mates = players.filter((m) => m.team === p.team && m.data.id !== p.data.id);
  const defenders = players.filter((d) => d.team !== p.team && d.action !== 'ankle_broken');

  let nearestDef: CourtPlayerState | null = null;
  let nearestDefDist = 999;
  for (const d of defenders) {
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    if (dist < nearestDefDist) {
      nearestDefDist = dist;
      nearestDef = d;
    }
  }

  const vision =
    1 +
    (getEffectiveStat(p, 'pas', ctx) - 75) * 0.006 +
    (hasSkill(p, 'nolook_dime') ? 0.25 : 0) +
    innateTier(p, 'court_vision_web') * 0.14;

  // Fast-break outlet pass
  if (!inFrontCourt && p.cooldown <= 0) {
    const streaker = mates.find((m) => (m.x - p.x) * dir > 180);
    if (streaker && Math.random() < dt * 4.5 * vision) {
      p.cooldown = 0.5;
      const noLook = hasSkill(p, 'nolook_dime') && p.skillCooldown <= 0;
      if (noLook) p.skillCooldown = 18;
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
  const isDunker = hasStyle(p, 'dunk');
  const isShooter = hasStyle(p, 'shoot');
  const isTrickster = hasStyle(p, 'trick');

  if (inFrontCourt && (p.cooldown <= 0 || urgentShot)) {
    // 0. BOND-SCALED DUO COMBO CHECK! (雙人灌籃 / 雙人過人 / 雙人三分!)
    if (!urgentShot && p.innateCooldown <= 0) {
      let bestPartner: CourtPlayerState | null = null;
      let bestBond = -1;
      for (const m of mates) {
        if (m.action === 'ankle_broken' || m.activeDuoId !== null) continue;
        if (Math.hypot(m.x - p.x, m.y - p.y) < 230) {
          const bLv = ctx.getPairBondLevel(p.data.id, m.data.id);
          if (bLv > bestBond) {
            bestBond = bLv;
            bestPartner = m;
          }
        }
      }
      if (bestPartner) {
        const hasCatalyst =
          hasPassive(p, 'duo_catalyst') ||
          hasPassive(bestPartner, 'duo_catalyst') ||
          innateTier(p, 'duo_resonance') > 0 ||
          innateTier(bestPartner, 'duo_resonance') > 0 ||
          innateTier(p, 'alley_architect') >= 2;
        const duoProb = getDuoTriggerChance(bestBond, hasCatalyst);
        if (Math.random() < duoProb * dt * 1.9) {
          const cat =
            distHoop < 225 && !behindArc
              ? 'duo_dunk'
              : nearestDef && nearestDefDist < 72
                ? 'duo_cross'
                : behindArc && distHoop < 340
                  ? 'duo_three'
                  : 'duo_dunk';
          const duo = pickDuoByCategory(cat);
          p.innateCooldown = 9.5;
          bestPartner.innateCooldown = 9.5;
          ctx.onStartDuoCombo(p, bestPartner, duo, nearestDef);
          return;
        }
      }
    }

    const sht = getEffectiveStat(p, 'sht', ctx);
    const dnk = getEffectiveStat(p, 'dnk', ctx);

    // 1. SIDE-PROFILE LAUNCH DUNK!
    const skyBonus = innateTier(p, 'sky_fire_dunk') * 14 + (hasPassive(p, 'lob_springs') ? 12 : 0);
    const dunkReach =
      (hasSkill(p, 'meteor_dunk') || hasSkill(p, 'windmill_flight') ? 195 : isDunker ? 182 : 165) + skyBonus;
    if (distHoop < dunkReach && !behindArc && (dnk >= 64 || isDunker || distHoop < 105 || urgentShot)) {
      let dunkSkill: SkillId | null = null;
      if (p.skillCooldown <= 0 || inZone(p.team, ctx)) {
        if (nearestDef && nearestDefDist < 42 && hasSkill(p, 'poster_slam')) dunkSkill = 'poster_slam';
        else if (distHoop > 140 && hasSkill(p, 'windmill_flight')) dunkSkill = 'windmill_flight';
        else if (hasSkill(p, 'meteor_dunk')) dunkSkill = 'meteor_dunk';
        else dunkSkill = firstSkillOfStyle(p, 'dunk');
      }
      if (dunkSkill) p.skillCooldown = 19;
      const counterOutcome: CounterOutcome =
        nearestDef && (isDunker || dunkSkill)
          ? checkStyleAgainstDefender('dunk', nearestDef.equippedSkills)
          : 'neutral';
      ctx.onStartDunk(p, dunkSkill, nearestDef, counterOutcome);
      return;
    }

    // 2. ALLEY-OOP LOB!
    const lobTarget = mates.find(
      (m) =>
        Math.hypot(m.x - targetHoopX, m.y - HOOP_Y) < 170 &&
        (m.data.stats.dnk >= 74 || hasStyle(m, 'dunk')) &&
        m.action !== 'dunk_flight',
    );
    const lobChance =
      (hasSkill(p, 'sky_alley_oop') ? 0.65 : 0.24) *
      vision *
      (hasPassive(p, 'lob_springs') ? 1.45 : 1) *
      (1 + innateTier(p, 'alley_architect') * 0.25);
    if (lobTarget && distHoop > 140 && distHoop < 440 && Math.random() < lobChance * dt * 4.6) {
      const useSkill: SkillId | null =
        hasSkill(p, 'sky_alley_oop') && p.skillCooldown <= 0 ? 'sky_alley_oop' : null;
      if (useSkill) p.skillCooldown = 19;
      p.cooldown = 0.7;
      ctx.onPass(p, lobTarget, useSkill, true, p.chemistryPartners.includes(lobTarget.data.id));
      return;
    }

    // 3. ANKLE BREAKER / EURO PHANTOM 40-CROSSOVER 1v1!
    if (nearestDef && nearestDefDist < 58 && nearestDef.action !== 'ankle_broken') {
      const hasAnklePassive = hasPassive(p, 'ankle_reaper');
      const viperTier = innateTier(p, 'viper_venom_cross');
      const hasAnkle = hasSkill(p, 'ankle_breaker');
      const hasEuro = hasSkill(p, 'euro_phantom');
      const counterOutcome: CounterOutcome = checkStyleAgainstDefender('trick', nearestDef.equippedSkills);
      const lockPenalty = hasSkill(nearestDef, 'perimeter_lock') ? 0.72 : 1;

      let crossChance =
        (hasAnkle || hasEuro ? 0.56 : isTrickster ? 0.42 : 0.22) *
        (hasAnklePassive ? 1.45 : 1) *
        (1 + viperTier * 0.2) *
        lockPenalty;
      if (counterOutcome === 'counter') crossChance *= 1.55;
      if (counterOutcome === 'countered') crossChance *= 0.6;

      if (Math.random() < crossChance * dt * 4.5) {
        let trickSkill: SkillId | null = null;
        if (p.skillCooldown <= 0) {
          if (distHoop < 220 && hasEuro) trickSkill = 'euro_phantom';
          else if (hasAnkle) trickSkill = 'ankle_breaker';
          else if (hasEuro) trickSkill = 'euro_phantom';
        }
        if (trickSkill) p.skillCooldown = 18;
        ctx.onAnkleBreaker(p, nearestDef, trickSkill, counterOutcome);
        return;
      }
    }

    // 4. THREE-POINT / MID-RANGE JUMP SHOT!
    const novaBonus = innateTier(p, 'deep_nova_range') * 32;
    const maxThreeRange = (hasSkill(p, 'logo_cannon') ? 415 : 318) + novaBonus;
    const inShootRange = distHoop < maxThreeRange;
    const openBonus = nearestDefDist > 52 ? 1.65 : nearestDefDist > 34 ? 1.05 : 0.48;
    const shooterBias = isShooter || hasPassive(p, 'splash_radar') ? 1.42 : 0.92;
    const shootCounter: CounterOutcome =
      nearestDef && (isShooter || behindArc)
        ? checkStyleAgainstDefender('shoot', nearestDef.equippedSkills)
        : 'neutral';
    const counterDesireMult = shootCounter === 'counter' ? 1.32 : shootCounter === 'countered' ? 0.85 : 1;

    const shootDesire = urgentShot
      ? 1.0
      : inShootRange && behindArc
        ? ((sht - 52) / 45) * 0.44 * shooterBias * openBonus * counterDesireMult
        : distHoop < 215
          ? ((sht - 52) / 45) * 0.34 * openBonus * (hasSkill(p, 'fadeaway_crown') ? 1.45 : 1)
          : 0;

    if (urgentShot || (shootDesire > 0 && Math.random() < shootDesire * dt * 4.8)) {
      let skill: SkillId | null = null;
      let isFadeaway = false;
      if (behindArc) {
        if (distHoop > 305 && hasSkill(p, 'logo_cannon') && (p.skillCooldown <= 0 || urgentShot)) {
          skill = 'logo_cannon';
          p.skillCooldown = 18;
        } else if (hasSkill(p, 'catch_splash') && p.bondLevel > 0 && p.skillCooldown <= 0) {
          skill = 'catch_splash';
          p.skillCooldown = 16;
        } else if (hasSkill(p, 'stepback_three') && (p.skillCooldown <= 0 || urgentShot)) {
          skill = 'stepback_three';
          p.skillCooldown = 18;
          p.x = Math.max(40, Math.min(COURT_W - 40, p.x - dir * 18));
        } else if (hasSkill(p, 'logo_cannon') && p.skillCooldown <= 0) {
          skill = 'logo_cannon';
          p.skillCooldown = 18;
        } else if (hasSkill(p, 'catch_splash') && p.skillCooldown <= 0) {
          skill = 'catch_splash';
          p.skillCooldown = 18;
        }
      } else {
        if (hasSkill(p, 'fadeaway_crown') && p.skillCooldown <= 0) {
          skill = 'fadeaway_crown';
          isFadeaway = true;
          p.skillCooldown = 18;
        } else if (nearestDefDist < 36) {
          isFadeaway = true;
        }
      }
      ctx.onShoot(p, behindArc, skill, isFadeaway, nearestDef, shootCounter);
      return;
    }

    // 5. SMART PASS to open teammate
    const passDesire =
      (hasSkill(p, 'nolook_dime') || hasPassive(p, 'pass_maestro') ? 0.68 : isTrickster ? 0.56 : 0.42) *
      (nearestDefDist < 42 ? 1.55 : 0.85) *
      vision;
    if (Math.random() < passDesire * dt * 3.8) {
      let bestMate: CourtPlayerState | null = null;
      let bestScore = -999;
      for (const m of mates) {
        const mDefSpace = Math.min(...defenders.map((d) => Math.hypot(d.x - m.x, d.y - m.y)), 180);
        const progress = (m.x - p.x) * dir;
        const isGolden = p.chemistryPartners.includes(m.data.id);
        const catchBonus =
          (hasSkill(m, 'catch_splash') || innateTier(m, 'laser_quick_catch') > 0) &&
          isBehindThreePointArc(m.x, m.y, p.team)
            ? 45
            : 0;
        const score =
          progress * 0.35 +
          mDefSpace * 1.1 +
          (isGolden ? 45 : 0) +
          catchBonus +
          (isBehindThreePointArc(m.x, m.y, p.team) && hasStyle(m, 'shoot') ? m.data.stats.sht * 0.6 : 0) +
          (Math.hypot(m.x - targetHoopX, m.y - HOOP_Y) < 165 && hasStyle(m, 'dunk') ? m.data.stats.dnk * 0.6 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestMate = m;
        }
      }
      if (bestMate && bestScore > 46) {
        const canNoLook = hasSkill(p, 'nolook_dime') && p.skillCooldown <= 0;
        if (canNoLook) p.skillCooldown = 18;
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

  // 6. Drive / Space based on player's own equipped skill style & innates!
  let driveX = targetHoopX - dir * 82;
  let driveY = HOOP_Y;
  if (inFrontCourt && isShooter && !isDunker && p.data.stats.sht >= 80) {
    const shootOffset = hasSkill(p, 'logo_cannon') || innateTier(p, 'deep_nova_range') >= 2 ? ARC_RADIUS + 46 : ARC_RADIUS + 18;
    driveX = targetHoopX - dir * shootOffset;
    driveY = HOOP_Y + Math.sin(p.animTime * 2.1 + p.slotIndex) * 115;
  } else if (nearestDef && nearestDefDist < 56) {
    driveX = p.x + dir * 70;
    driveY = Math.max(46, Math.min(COURT_H - 46, p.y + (p.y < nearestDef.y ? -55 : 55)));
  }

  const burstSpeed =
    (inFrontCourt ? 1.03 : 1.24) *
    (1 + innateTier(p, 'first_step_burst') * 0.07) *
    (hasPassive(p, 'fastbreak_turbo') ? 1.12 : 1);
  steerTo(p, driveX, driveY, burstSpeed, ctx, dt);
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

  if (p.data.role === 'BIG' && !hasStyle(p, 'shoot') && owner && owner.data.id !== p.data.id) {
    const ownerDistHoop = Math.hypot(owner.x - targetHoopX, owner.y - HOOP_Y);
    if (ownerDistHoop > 185 && ownerDistHoop < 400 && hasStyle(owner, 'trick')) {
      const screenX = owner.x + dir * 28;
      const screenY = owner.y + (owner.y > HOOP_Y ? -24 : 24);
      if (Math.hypot(screenX - p.x, screenY - p.y) < 24) {
        p.action = 'screen_set';
        p.vx *= 0.6;
        p.vy *= 0.6;
        p.facingX = dir;
        for (const d of ctx.players) {
          if (d.team !== p.team && d.cooldown <= 0 && Math.hypot(d.x - p.x, d.y - p.y) < 30) {
            d.vx *= 0.15;
            d.vy *= 0.15;
            d.cooldown = 0.7;
          }
        }
        return;
      }
      steerTo(p, screenX, screenY, 1.15, ctx, dt);
      return;
    } else if (ownerDistHoop <= 185) {
      steerTo(p, targetHoopX - dir * 56, HOOP_Y + (p.y < HOOP_Y ? -24 : 24), 1.22, ctx, dt);
      return;
    }
  }

  let tx: number;
  let ty: number;

  if (hasStyle(p, 'shoot') && !hasStyle(p, 'dunk')) {
    const distOut = hasSkill(p, 'logo_cannon') ? ARC_RADIUS + 42 : ARC_RADIUS + 18;
    tx = targetHoopX - dir * distOut;
    const laneY = p.slotIndex === 0 ? HOOP_Y : p.slotIndex === 1 ? 56 : COURT_H - 56;
    ty = laneY + Math.sin(timeSec * 1.8 + p.slotIndex * 2) * 32;
  } else {
    const wave = Math.sin(timeSec * 1.7 + p.slotIndex * 2.1);
    if (p.data.role === 'BIG' || hasStyle(p, 'dunk')) {
      tx = targetHoopX - dir * (78 + wave * 34);
      ty = HOOP_Y + Math.cos(timeSec * 1.4 + p.slotIndex) * 54;
    } else if (p.slotIndex === 1) {
      tx = targetHoopX - dir * (165 - Math.max(0, wave) * 85);
      ty = 66 + Math.max(0, wave) * 70;
    } else {
      tx = targetHoopX - dir * (165 - Math.max(0, -wave) * 85);
      ty = COURT_H - 66 - Math.max(0, -wave) * 70;
    }
  }

  steerTo(p, tx, ty, hasPassive(p, 'fastbreak_turbo') ? 1.24 : 1.14, ctx, dt);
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

  const myMan =
    ctx.players.find((o) => o.team === oppTeam && o.slotIndex === p.slotIndex) ??
    owner ??
    ctx.players.find((o) => o.team === oppTeam)!;

  const guardingBall = owner && owner.data.id === myMan.data.id;
  const isDefender = hasStyle(p, 'defense');
  const hasRip = hasSkill(p, 'rip_steal');
  const hasClamp = hasSkill(p, 'perimeter_lock');
  const hasPickpocket = hasPassive(p, 'pickpocket_ace');
  const ghostTier = innateTier(p, 'pickpocket_ghost');

  // Steal swipe check (10 Steal Choreographies + Pickpocket Passive + Innate!)
  if (guardingBall && owner && ballInHand(ctx.ball, owner) && p.cooldown <= 0 && owner.activeDuoId === null) {
    const dist = Math.hypot(owner.x - p.x, owner.y - p.y);
    const swipeRange = (hasRip || hasPickpocket ? 36 : hasClamp ? 31 : 27) + ghostTier * 3;
    if (dist < swipeRange) {
      const defStat = getEffectiveStat(p, 'def', ctx);
      const spdStat = getEffectiveStat(owner, 'spd', ctx);
      const counterOutcome: CounterOutcome = checkStyleAgainstDefender('defense', owner.equippedSkills);
      let stealProb = 0.055 + Math.max(0, (defStat - spdStat) * 0.003);
      if (hasRip) stealProb *= 2.1;
      else if (hasClamp) stealProb *= 1.45;
      else if (isDefender) stealProb *= 1.25;
      if (hasPickpocket) stealProb *= 1.35;
      if (ghostTier > 0) stealProb *= 1 + ghostTier * 0.22;
      if (counterOutcome === 'counter') stealProb *= 1.75;
      if (counterOutcome === 'countered') stealProb *= 0.65;

      if (Math.random() < stealProb * dt * 2.6) {
        const usedSkill: SkillId | null =
          hasRip && p.skillCooldown <= 0
            ? 'rip_steal'
            : hasClamp && p.skillCooldown <= 0
              ? 'perimeter_lock'
              : null;
        if (usedSkill) p.skillCooldown = 18;
        p.cooldown = 1.15;
        ctx.onSteal(p, owner, usedSkill, counterOutcome);
        return;
      }
    }
  }

  let tx: number;
  let ty: number;

  if (guardingBall && owner) {
    const ang = Math.atan2(owner.y - HOOP_Y, owner.x - oppTargetHoopX);
    const dist = Math.hypot(owner.x - oppTargetHoopX, owner.y - HOOP_Y);
    const gap = hasClamp || hasRip ? 22 : isDefender ? 26 : 32;
    tx = oppTargetHoopX + Math.cos(ang) * Math.max(22, dist - gap);
    ty = HOOP_Y + Math.sin(ang) * Math.max(22, dist - gap);
  } else if (p.data.role === 'BIG' || hasSkill(p, 'rim_fortress')) {
    tx = oppTargetHoopX - oppDir * 66;
    ty = HOOP_Y * 0.65 + myMan.y * 0.35;
  } else {
    tx = myMan.x * 0.72 + oppTargetHoopX * 0.28;
    ty = myMan.y * 0.72 + HOOP_Y * 0.28;
  }

  const defSpeed = guardingBall ? (isDefender ? 1.16 : 1.08) : 1.08;
  steerTo(p, tx, ty, defSpeed, ctx, dt);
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

    const drainMult =
      (hasPassive(p, 'iron_lungs') ? 0.7 : 1) * (innateTier(p, 'iron_stamina_wall') >= 2 ? 0.7 : 1);
    const drain = inZone(p.team, ctx) ? 0 : 0.38 * speedScale * drainMult;
    p.stamina = Math.max(25, p.stamina - drain * dt);

    if (inZone(p.team, ctx) || isPlayerOnFire(p)) {
      if (Math.random() < 0.28) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          facingX: p.facingX,
          action: p.action,
          alpha: 0.5,
          color: isPlayerOnFire(p) ? '#ff4d2e' : '#facc15',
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
