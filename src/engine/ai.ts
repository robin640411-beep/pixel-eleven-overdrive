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
  HOOP_X,
  HOOP_Y,
  isBehindThreePointArc,
} from './constants';
import { evaluateDunkChoreography, getDunkById } from './dunkCatalog';

export interface BasketballAiContext {
  ball: BallState;
  players: CourtPlayerState[];
  offenseTeam: TeamSide;
  needsClearArc: boolean;
  shotClock: number;
  clockSec: number;
  homeScore: number;
  awayScore: number;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeRelics: Set<RelicId>;
  homeOverdrive: boolean;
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
  onClearArc: () => void;
}

export function getEffectiveStat(
  p: CourtPlayerState,
  key: 'spd' | 'sht' | 'dnk' | 'pas' | 'def',
  ctx: Pick<BasketballAiContext, 'homeRelics' | 'homeOverdrive' | 'clockSec' | 'homeScore' | 'awayScore'>,
): number {
  let val = p.data.stats[key];
  const fatigue = 0.84 + 0.16 * (p.stamina / 100);
  val *= fatigue;

  // ON FIRE streak bonus!
  const fireThreshold = p.team === 'home' && ctx.homeRelics.has('nba_jam_fire') ? 2 : 3;
  if (p.streak >= fireThreshold) {
    val *= 1.18;
  } else if (p.streak >= fireThreshold - 1) {
    val *= 1.07;
  }

  if (p.subBuffTimer > 0) val *= 1.2;
  if (p.clutchBuffTimer > 0) {
    val *= p.team === 'home' && ctx.homeRelics.has('clutch_mamba') ? 1.24 : 1.14;
  }
  if (p.team === 'home' && ctx.homeOverdrive) val *= 1.18;

  // Clutch Mamba late-game boost
  if (
    p.team === 'home' &&
    ctx.homeRelics.has('clutch_mamba') &&
    (ctx.clockSec <= 45 || ctx.homeScore >= 16 || ctx.awayScore >= 16)
  ) {
    if (key === 'sht' || key === 'dnk') val *= 1.2;
  }

  return Math.min(130, val);
}

export function isPlayerOnFire(
  p: CourtPlayerState,
  homeRelics: Set<RelicId>,
): boolean {
  const threshold = p.team === 'home' && homeRelics.has('nba_jam_fire') ? 2 : 3;
  return p.streak >= threshold;
}

export function stepBasketballAI(ctx: BasketballAiContext, dt: number, timeSec: number): void {
  const { ball, players, offenseTeam } = ctx;
  const owner = ball.ownerId ? players.find((p) => p.data.id === ball.ownerId) ?? null : null;

  // 1. Check active pass / alley-oop catch!
  if (ball.ownerId === null && (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop')) {
    const target = players.find((p) => p.data.id === ball.targetPlayerId);
    if (target) {
      const dist = Math.hypot(ball.x - target.x, ball.y - target.y);
      if (ball.flightMode === 'alley_oop' && dist < 44 && ball.z > 22 && ball.z < 126) {
        ctx.onReceivePass(target, true);
        return;
      }
      if (ball.flightMode === 'pass' && dist < 34 && ball.z < 58) {
        ctx.onReceivePass(target, false);
        return;
      }
    }
  }

  // 2. Check active Shot Block interception by leaping defenders!
  if (ball.ownerId === null && ball.flightMode === 'shot' && ball.vz > 40) {
    const defenders = players.filter((p) => p.team !== offenseTeam && p.cooldown <= 0);
    for (const def of defenders) {
      const dist = Math.hypot(ball.x - def.x, ball.y - def.y);
      const hasBlockRelic = def.team === 'home' && ctx.homeRelics.has('block_party');
      const blockRange = hasBlockRelic ? 34 : 26;
      if (dist < blockRange && ball.z > 24 && ball.z < 92) {
        const shooter = players.find((p) => p.data.id === ball.shotShooterId);
        // Fadeaway Crown is nearly unblockable!
        if (ball.activeSkill === 'fadeaway_crown') continue;
        const defStat = getEffectiveStat(def, 'def', ctx);
        const hasChaseSkill = def.data.skill === 'chasedown_block' && def.skillCooldown <= 0;
        const chance =
          (hasChaseSkill ? 0.42 : 0.14) +
          (defStat - 74) * 0.006 +
          (hasBlockRelic ? 0.16 : 0) +
          (def.clutchBuffTimer > 0 ? 0.28 : 0);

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

  // 3. Step every player
  for (const p of players) {
    p.animTime += dt;
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.skillCooldown > 0) p.skillCooldown = Math.max(0, p.skillCooldown - dt);
    if (p.subBuffTimer > 0) p.subBuffTimer = Math.max(0, p.subBuffTimer - dt);
    if (p.clutchBuffTimer > 0) p.clutchBuffTimer = Math.max(0, p.clutchBuffTimer - dt);

    // Fade afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.6;
      if (p.afterimages[i].alpha <= 0.03) p.afterimages.splice(i, 1);
    }

    // DUNK FLIGHT STATE — Evaluated live by our 100-Dunk Acrobatic Choreography Engine!
    if (p.action === 'dunk_flight') {
      const dunkDef = getDunkById(p.activeDunkId ?? 1);
      p.dunkProgress += dt / Math.max(0.42, dunkDef.duration);
      const t = Math.min(1, p.dunkProgress);
      const ev = evaluateDunkChoreography(
        dunkDef,
        t,
        p.dunkStartX,
        p.dunkStartY,
        HOOP_X,
        HOOP_Y,
      );

      p.x = ev.x;
      p.y = ev.y;
      p.z = ev.z;
      p.dunkBodyRotation = ev.bodyRotation;
      p.dunkSpinScaleX = ev.spinScaleX;
      p.dunkBallScale = ev.ballScale;
      p.facingX = HOOP_X >= p.dunkStartX ? 1 : -1;

      // Animate ball along the trick path (between-legs, backboard self-oop, orbit, giant meteor!)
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
      if (ball.trail.length > 26) ball.trail.shift();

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

      // Mid-air chasedown block opportunity by paint defender!
      if (t > 0.35 && t < 0.78 && p.z < 140) {
        const blocker = players.find(
          (d) =>
            d.team !== p.team &&
            d.cooldown <= 0 &&
            d.action !== 'ankle_broken' &&
            Math.hypot(d.x - p.x, d.y - p.y) < 34,
        );
        if (blocker) {
          const defStat = getEffectiveStat(blocker, 'def', ctx);
          const dnkStat = getEffectiveStat(p, 'dnk', ctx);
          const hasBlockRelic = blocker.team === 'home' && ctx.homeRelics.has('block_party');
          const hasChase = blocker.data.skill === 'chasedown_block' && blocker.skillCooldown <= 0;
          const blockProb =
            (hasChase ? 0.32 : 0.09) +
            (defStat - dnkStat) * 0.004 +
            (hasBlockRelic ? 0.14 : 0) +
            (blocker.clutchBuffTimer > 0 ? 0.3 : 0) -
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

    // Reset dunk visual modifiers outside flight
    p.dunkBodyRotation = 0;
    p.dunkSpinScaleX = 1;
    p.dunkBallScale = 1;
    if (p.rimHangTimer > 0) {
      p.rimHangTimer = Math.max(0, p.rimHangTimer - dt);
      p.x = HOOP_X;
      p.y = HOOP_Y + 6;
      p.z = 54 + Math.sin(p.animTime * 16) * 4;
      p.action = 'dunk_flight';
      if (p.rimHangTimer <= 0) {
        p.action = 'celebrate';
        p.vz = 30;
      }
      continue;
    }

    // Standard vertical jump physics
    if (p.z > 0 || p.vz !== 0) {
      p.vz -= 640 * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    }

    // Locked action states (crossover burst, ankle_broken sitdown, jump_shot, block_jump, steal_swipe)
    if (p.actionTimer > 0) {
      p.actionTimer -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.88, dt * 60);
      p.vy *= Math.pow(0.88, dt * 60);
      clampInCourt(p);
      if (p.actionTimer <= 0) p.action = 'idle';
      continue;
    }

    // REBOUND / LOOSE BALL CHASE!
    if (ball.ownerId === null && (ball.flightMode === 'rebound' || ball.flightMode === 'loose')) {
      const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
      const hasBoardRelic = p.team === 'home' && ctx.homeRelics.has('glass_cleaner');
      const reach = p.data.role === 'BIG' ? 30 : 22;
      if (dist < reach && ball.z < 64 && p.cooldown <= 0) {
        const isOffReb = p.team === offenseTeam;
        const canPutback =
          isOffReb &&
          Math.hypot(p.x - HOOP_X, p.y - HOOP_Y) < 92 &&
          (p.data.skill === 'titan_board' || hasBoardRelic || Math.random() < 0.35);
        p.vz = 150;
        p.cooldown = 0.4;
        ctx.onRebound(p, canPutback);
        return;
      }
      steerTo(p, ball.x, ball.y, 1.08, ctx, dt);
      continue;
    }

    // OFFENSE BALL CARRIER AI
    if (owner && owner.data.id === p.data.id) {
      stepBallHandlerAI(p, ctx, dt);
      continue;
    }

    // Move to meet an incoming pass cleanly!
    if (
      ball.ownerId === null &&
      (ball.flightMode === 'pass' || ball.flightMode === 'alley_oop') &&
      ball.targetPlayerId === p.data.id
    ) {
      steerTo(p, ball.x, ball.y, 1.15, ctx, dt);
      continue;
    }

    // OFF-BALL OFFENSE OR DEFENSE AI
    if (p.team === offenseTeam) {
      stepOffBallOffense(p, owner, ctx, dt, timeSec);
    } else {
      stepDefenseAI(p, owner, ctx, dt);
    }
  }
}

function stepBallHandlerAI(p: CourtPlayerState, ctx: BasketballAiContext, dt: number): void {
  const { ball, players } = ctx;
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;
  const tacMeta = TACTIC_META[tactic];
  const distHoop = Math.hypot(p.x - HOOP_X, p.y - HOOP_Y);
  const behindArc = isBehindThreePointArc(p.x, p.y);
  const mates = players.filter((m) => m.team === p.team && m.data.id !== p.data.id);
  const defenders = players.filter((d) => d.team !== p.team && d.action !== 'ankle_broken');

  // 0. MUST CLEAR 3-POINT ARC RULE!
  if (ctx.needsClearArc) {
    if (behindArc) {
      ctx.onClearArc();
    } else {
      // Outlet pass to a teammate already behind the arc, OR dribble straight out!
      const openOutlet = mates.find((m) => isBehindThreePointArc(m.x, m.y));
      if (openOutlet && p.cooldown <= 0) {
        p.cooldown = 0.45;
        ctx.onPass(p, openOutlet, null, false, p.chemistryPartners.includes(openOutlet.data.id));
        return;
      }
      const ang = Math.atan2(p.y - HOOP_Y, p.x - HOOP_X);
      const outX = HOOP_X + Math.cos(ang) * (ARC_RADIUS + 34);
      const outY = Math.min(COURT_H - 42, HOOP_Y + Math.sin(ang) * (ARC_RADIUS + 34));
      steerTo(p, outX, outY, 1.24, ctx, dt);
      p.action = 'dribble';
      syncHeldBallDribble(p, ball, dt);
      return;
    }
  }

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

  const urgentShot = ctx.shotClock <= 2.3;

  // Decision tick
  if (p.cooldown <= 0 || urgentShot) {
    const sht = getEffectiveStat(p, 'sht', ctx);
    const dnk = getEffectiveStat(p, 'dnk', ctx);

    // 1. DUNK DRIVE when close to hoop (extended range so NBA Jam launch dunks fire from the free-throw line!)
    if (distHoop < 155 && !behindArc && (dnk >= 65 || distHoop < 88 || urgentShot)) {
      const canMeteor =
        (p.data.skill === 'meteor_dunk' && p.skillCooldown <= 0) ||
        (p.team === 'home' && ctx.homeOverdrive && p.skillCooldown < 8);
      if (canMeteor) p.skillCooldown = 22;
      ctx.onStartDunk(p, canMeteor ? 'meteor_dunk' : null);
      return;
    }

    // 2. ALLEY-OOP LOB when a highflyer/BIG is cutting toward the rim!
    const lobTarget = mates.find(
      (m) =>
        Math.hypot(m.x - HOOP_X, m.y - HOOP_Y) < 118 &&
        m.data.stats.dnk >= 78 &&
        m.action !== 'dunk_flight',
    );
    const lobChance =
      (p.data.skill === 'sky_alley_oop' ? 0.55 : 0.22) *
      tacMeta.dunkBias *
      (p.team === 'home' && ctx.homeRelics.has('lob_city_wires') ? 1.5 : 1);
    if (lobTarget && distHoop > 135 && Math.random() < lobChance * dt * 4.5) {
      const useSkill: SkillId | null =
        p.data.skill === 'sky_alley_oop' && p.skillCooldown <= 0 ? 'sky_alley_oop' : null;
      if (useSkill) p.skillCooldown = 22;
      p.cooldown = 0.7;
      ctx.onPass(p, lobTarget, useSkill, true, p.chemistryPartners.includes(lobTarget.data.id));
      return;
    }

    // 3. ANKLE BREAKER CROSSOVER when facing tight 1v1 defense!
    if (nearestDef && nearestDefDist < 42 && nearestDef.action !== 'ankle_broken') {
      const hasAnkleRelic = p.team === 'home' && ctx.homeRelics.has('ankle_reaper');
      const hasAnkleSkill = p.data.skill === 'ankle_breaker' && p.skillCooldown <= 0;
      const crossChance =
        (hasAnkleSkill ? 0.55 : 0.14) *
        tacMeta.isoBias *
        (hasAnkleRelic ? 1.85 : 1);
      if (Math.random() < crossChance * dt * 4.2) {
        if (hasAnkleSkill) p.skillCooldown = 20;
        p.action = 'crossover';
        p.actionTimer = 0.34;
        const sideDir = p.x > HOOP_X ? -1 : 1;
        p.vx = sideDir * 195;
        p.vy = -125;
        p.cooldown = 0.38;
        ctx.onAnkleBreaker(p, nearestDef);
        return;
      }
    }

    // 4. THREE-POINT / MID-RANGE JUMP SHOT!
    const openBonus = nearestDefDist > 52 ? 1.65 : nearestDefDist > 34 ? 1.0 : 0.45;
    const shootDesire =
      urgentShot
        ? 1.0
        : behindArc
          ? ((sht - 55) / 45) * 0.42 * tacMeta.threeBias * openBonus
          : distHoop < 175
            ? ((sht - 52) / 45) * 0.36 * openBonus
            : 0.04;

    if (urgentShot || Math.random() < shootDesire * dt * 5.0) {
      let skill: SkillId | null = null;
      let isFadeaway = false;
      if (behindArc && p.data.skill === 'stepback_three' && (p.skillCooldown <= 0 || urgentShot)) {
        skill = 'stepback_three';
        p.skillCooldown = 20;
        // Dramatic step-back hop!
        const awayAng = Math.atan2(p.y - HOOP_Y, p.x - HOOP_X);
        p.x = Math.max(36, Math.min(COURT_W - 36, p.x + Math.cos(awayAng) * 18));
        p.y = Math.min(COURT_H - 36, p.y + Math.sin(awayAng) * 18);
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

    // 5. SMART PASS to open teammate (especially Sharpshooter or Golden Chemistry Partner!)
    const passDesire = (tactic === 'splash_three' ? 0.65 : tactic === 'iso_hero' ? 0.22 : 0.46) * (nearestDefDist < 40 ? 1.55 : 0.85);
    if (Math.random() < passDesire * dt * 3.8) {
      let bestMate: CourtPlayerState | null = null;
      let bestScore = -999;
      for (const m of mates) {
        const mDefSpace = Math.min(...defenders.map((d) => Math.hypot(d.x - m.x, d.y - m.y)), 180);
        const isGolden = p.chemistryPartners.includes(m.data.id);
        const score =
          mDefSpace * 1.15 +
          (isGolden ? 45 : 0) +
          (tactic === 'splash_three' && isBehindThreePointArc(m.x, m.y) ? m.data.stats.sht * 0.6 : 0) +
          (Math.hypot(m.x - HOOP_X, m.y - HOOP_Y) < 130 ? m.data.stats.dnk * 0.55 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestMate = m;
        }
      }
      if (bestMate && bestScore > 48) {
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

  // 6. Drive or Probe perimeter based on tactic!
  let driveX = HOOP_X;
  let driveY = HOOP_Y + 72;
  if (tactic === 'splash_three' && p.data.stats.sht >= 82) {
    // Orbit around the 3pt arc looking for daylight
    const ang = Math.atan2(p.y - HOOP_Y, p.x - HOOP_X) + (p.slotIndex % 2 === 0 ? 0.25 : -0.25);
    driveX = HOOP_X + Math.cos(ang) * (ARC_RADIUS + 18);
    driveY = Math.max(120, Math.min(COURT_H - 48, HOOP_Y + Math.sin(ang) * (ARC_RADIUS + 18)));
  } else if (nearestDef && nearestDefDist < 55) {
    // Weave laterally around defender toward hoop
    const dodgeDir = p.x < nearestDef.x ? -1 : 1;
    driveX = HOOP_X + dodgeDir * 58;
    driveY = Math.max(92, p.y - 52);
  }

  steerTo(p, driveX, driveY, 0.96, ctx, dt);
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
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;

  // If clearing arc, one teammate immediately flares outside the 3pt line as outlet!
  if (ctx.needsClearArc) {
    const outX = p.slotIndex === 0 ? HOOP_X : p.slotIndex === 1 ? 102 : COURT_W - 102;
    const outY = p.slotIndex === 0 ? 316 : 265;
    steerTo(p, outX, outY, 1.05, ctx, dt);
    return;
  }

  // PICK & ROLL SCREENING LOGIC!
  if (tactic === 'pick_roll' && p.data.role === 'BIG' && owner && owner.data.id !== p.data.id) {
    const ownerDistHoop = Math.hypot(owner.x - HOOP_X, owner.y - HOOP_Y);
    if (ownerDistHoop > 165) {
      // Sprint up to set a physical screen beside ball-handler!
      const screenX = owner.x + (owner.x > HOOP_X ? -32 : 32);
      const screenY = owner.y - 22;
      const distScreen = Math.hypot(screenX - p.x, screenY - p.y);
      if (distScreen < 22) {
        p.action = 'screen_set';
        p.vx *= 0.6;
        p.vy *= 0.6;
        p.facingX = owner.x >= p.x ? 1 : -1;
        // Apply physical screen stun to enemy defender brushing the screen!
        const screenRad = p.team === 'home' && ctx.homeRelics.has('pick_roll_wall') ? 38 : 26;
        for (const d of ctx.players) {
          if (d.team !== p.team && d.cooldown <= 0 && Math.hypot(d.x - p.x, d.y - p.y) < screenRad) {
            d.vx *= 0.15;
            d.vy *= 0.15;
            d.cooldown = 0.7;
          }
        }
        return;
      }
      steerTo(p, screenX, screenY, 1.02, ctx, dt);
      return;
    } else {
      // ROLL HARD TO THE RIM FOR ALLEY-OOP!
      steerTo(p, HOOP_X + (p.x < HOOP_X ? -26 : 26), HOOP_Y + 56, 1.12, ctx, dt);
      return;
    }
  }

  // Tactical spacing spots!
  let tx = HOOP_X;
  let ty = 270;

  if (tactic === 'iso_hero') {
    // Clear out completely to opposite corners so star has massive ISO floor!
    tx = p.slotIndex % 2 === 1 ? 66 : COURT_W - 66;
    ty = 175 + Math.sin(timeSec * 1.5 + p.slotIndex) * 28;
  } else if (tactic === 'splash_three') {
    // 3-point perimeter orbit
    const baseAng = p.slotIndex === 0 ? Math.PI * 0.5 : p.slotIndex === 1 ? Math.PI * 0.8 : Math.PI * 0.2;
    const wave = Math.sin(timeSec * 1.9 + p.slotIndex * 2) * 0.18;
    tx = HOOP_X + Math.cos(baseAng + wave) * (ARC_RADIUS + 20);
    ty = Math.max(104, Math.min(COURT_H - 42, HOOP_Y + Math.sin(baseAng + wave) * (ARC_RADIUS + 20)));
  } else {
    // Balanced cut & slash motion!
    const cutCycle = Math.sin(timeSec * 1.6 + p.slotIndex * 2.2);
    if (p.data.role === 'BIG') {
      tx = HOOP_X + Math.sin(timeSec * 1.3) * 62;
      ty = HOOP_Y + 68 + cutCycle * 32;
    } else if (p.slotIndex === 1) {
      tx = 104 + Math.max(0, cutCycle) * 95;
      ty = 225 - Math.max(0, cutCycle) * 90;
    } else {
      tx = COURT_W - 104 - Math.max(0, -cutCycle) * 95;
      ty = 235 - Math.max(0, -cutCycle) * 90;
    }
  }

  steerTo(p, tx, ty, 0.94, ctx, dt);
}

function stepDefenseAI(
  p: CourtPlayerState,
  owner: CourtPlayerState | null,
  ctx: BasketballAiContext,
  dt: number,
): void {
  const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;
  const tacMeta = TACTIC_META[tactic];
  const oppTeam = ctx.offenseTeam;
  // Match up cleanly by slotIndex (PG guards PG, WING guards WING, BIG guards BIG)
  const myMan =
    ctx.players.find((o) => o.team === oppTeam && o.slotIndex === p.slotIndex) ??
    owner ??
    ctx.players.find((o) => o.team === oppTeam)!;

  const guardingBall = owner && owner.data.id === myMan.data.id;

  // Steal swipe attempt against ball-handler!
  if (guardingBall && owner && p.cooldown <= 0 && !ctx.needsClearArc) {
    const dist = Math.hypot(owner.x - p.x, owner.y - p.y);
    if (dist < 28) {
      const defStat = getEffectiveStat(p, 'def', ctx);
      const spdStat = getEffectiveStat(owner, 'spd', ctx);
      const stealProb =
        (0.055 + Math.max(0, (defStat - spdStat) * 0.003)) *
        tacMeta.defAggression *
        (p.clutchBuffTimer > 0 ? 2.4 : 1);
      if (Math.random() < stealProb * dt * 2.8) {
        p.action = 'steal_swipe';
        p.actionTimer = 0.28;
        p.cooldown = 1.1;
        ctx.onSteal(p, owner);
        return;
      }
    }
  }

  let tx: number;
  let ty: number;

  if (guardingBall && owner) {
    // Stay tightly between ball-handler and the hoop!
    const ang = Math.atan2(owner.y - HOOP_Y, owner.x - HOOP_X);
    const dist = Math.hypot(owner.x - HOOP_X, owner.y - HOOP_Y);
    const gap = tactic === 'lockdown_d' ? 22 : 29;
    tx = HOOP_X + Math.cos(ang) * Math.max(24, dist - gap);
    ty = HOOP_Y + Math.sin(ang) * Math.max(24, dist - gap);
  } else if (p.data.role === 'BIG' && (tactic === 'lockdown_d' || Math.hypot(myMan.x - HOOP_X, myMan.y - HOOP_Y) > 155)) {
    // Rim Protector sags in the paint to swat drives!
    tx = HOOP_X * 0.65 + myMan.x * 0.35;
    ty = Math.min(185, HOOP_Y + 56 + (myMan.y - HOOP_Y) * 0.25);
  } else {
    // Help-side denial positioning between man and hoop
    tx = myMan.x * 0.74 + HOOP_X * 0.26;
    ty = myMan.y * 0.74 + HOOP_Y * 0.26;
  }

  steerTo(p, tx, ty, guardingBall ? 0.96 * Math.min(1.12, tacMeta.defAggression) : 0.9, ctx, dt);
  p.facingX = (owner ? owner.x : myMan.x) >= p.x ? 1 : -1;
}

function syncHeldBallDribble(p: CourtPlayerState, ball: BallState, dt: number): void {
  ball.dribblePhase += dt * 11;
  const bounce = Math.abs(Math.sin(ball.dribblePhase));
  ball.x = p.x + p.facingX * 14;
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
  const maxSpd = (108 + spd * 1.05) * speedScale;

  if (dist > 4) {
    const nx = dx / dist;
    const ny = dy / dist;
    const desired = dist < 24 ? maxSpd * (dist / 24) : maxSpd;
    p.vx += (nx * desired - p.vx) * Math.min(1, 10 * dt);
    p.vy += (ny * desired - p.vy) * Math.min(1, 10 * dt);
    p.facingX = nx >= 0 ? 1 : -1;
    p.facingY = ny;
    p.action = 'run';

    const drain = p.team === 'home' && ctx.homeOverdrive ? 0 : 0.45 * speedScale;
    p.stamina = Math.max(25, p.stamina - drain * dt);

    if ((p.team === 'home' && ctx.homeOverdrive) || isPlayerOnFire(p, ctx.homeRelics)) {
      if (Math.random() < 0.24) {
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
  p.x = Math.max(24, Math.min(COURT_W - 24, p.x));
  p.y = Math.max(54, Math.min(COURT_H - 22, p.y));
}
