import { FORMATIONS, TACTIC_META } from '../game/data/formations';
import type {
  BallState,
  FormationId,
  PitchPlayerState,
  RelicId,
  SkillId,
  TacticStyle,
  TeamSide,
} from '../game/types';
import {
  GOAL_BOTTOM,
  GOAL_TOP,
  PITCH_H,
  PITCH_W,
} from './constants';

export interface AiContext {
  ball: BallState;
  players: PitchPlayerState[];
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeRelics: Set<RelicId>;
  homeOverdrive: boolean;
  minute: number;
  isRain: boolean;
  onShoot: (
    shooter: PitchPlayerState,
    targetX: number,
    targetY: number,
    power: number,
    loft: number,
    spin: number,
    skill: SkillId | null,
  ) => void;
  onPass: (
    passer: PitchPlayerState,
    receiver: PitchPlayerState,
    leadX: number,
    leadY: number,
    speed: number,
    loft: number,
    spin: number,
    skill: SkillId | null,
    isGoldenLink: boolean,
  ) => void;
  onTackle: (
    tackler: PitchPlayerState,
    victim: PitchPlayerState,
    isSkill: boolean,
  ) => void;
  onPhantomBurst: (player: PitchPlayerState) => void;
  onGkSave: (
    gk: PitchPlayerState,
    caught: boolean,
    isSkill: boolean,
    deflectVx: number,
    deflectVy: number,
  ) => void;
  onGainControl: (player: PitchPlayerState) => void;
}

export function getAttackDirection(team: TeamSide): 1 | -1 {
  return team === 'home' ? 1 : -1;
}

export function getEffectiveStat(
  p: PitchPlayerState,
  key: 'spd' | 'sho' | 'pas' | 'def',
  ctx: Pick<AiContext, 'homeRelics' | 'homeOverdrive' | 'minute'>,
): number {
  let base = p.data.stats[key];
  // Stamina fatigue impact (gentle, never ruins game fun)
  const fatigueMult = 0.8 + 0.2 * Math.max(0, Math.min(1, p.stamina / 100));
  base *= fatigueMult;

  if (p.subBuffTimer > 0) {
    const boost = p.team === 'home' && ctx.homeRelics.has('super_sub_flame') ? 1.25 : 1.22;
    base *= boost;
  }
  if (p.clutchBuffTimer > 0) {
    const boost = p.team === 'home' && ctx.homeRelics.has('clutch_maestro') ? 1.26 : 1.16;
    base *= boost;
  }
  if (p.team === 'home' && ctx.homeOverdrive) {
    base *= 1.18;
  }
  if (p.team === 'home' && ctx.homeRelics.has('stoppage_soul') && ctx.minute >= 75) {
    if (key === 'spd' || key === 'sho') base *= 1.2;
  }
  if (p.team === 'home' && ctx.homeRelics.has('phantom_first_touch') && key === 'spd') {
    base *= 1.1;
  }
  return Math.min(125, base);
}

export function computeAnchor(
  p: PitchPlayerState,
  formationId: FormationId,
  tactic: TacticStyle,
  ball: BallState,
  teamHasBall: boolean,
  timeSec: number,
): { x: number; y: number } {
  const form = FORMATIONS[formationId];
  const slot = form.slots[p.slotIndex] ?? form.slots[0];
  const tac = TACTIC_META[tactic];
  const dir = getAttackDirection(p.team);

  if (p.data.role === 'GK') {
    const gkX = p.team === 'home' ? 28 : PITCH_W - 28;
    const ballClampY = Math.max(GOAL_TOP + 12, Math.min(GOAL_BOTTOM - 12, ball.y));
    const gkY = PITCH_H / 2 + (ballClampY - PITCH_H / 2) * 0.72;
    return { x: gkX, y: gkY };
  }

  let normX = slot.x;
  let normY = slot.y;

  // Shift formation organically with ball X
  const ballNormX = p.team === 'home' ? ball.x / PITCH_W : 1 - ball.x / PITCH_W;
  const ballShift = (ballNormX - 0.5) * 0.36;
  const possessionBoost = teamHasBall ? 0.09 : -0.11;
  const effectiveLinePush = teamHasBall ? tac.linePush : Math.min(0.06, tac.linePush * 0.4);
  normX += ballShift + possessionBoost + effectiveLinePush;

  // Counter-attack strikers stay high ready to sprint!
  if (tactic === 'counter' && p.data.role === 'FWD') {
    normX = Math.max(normX, 0.54 + ballNormX * 0.25);
  }
  // All-out attack pushes midfielders/defenders forward ONLY when attacking
  if (tactic === 'all_out' && teamHasBall && p.data.role !== 'DEF') {
    normX += 0.09;
  }

  // Dynamic off-ball darting runs for attackers when team has possession
  if (teamHasBall && (p.data.role === 'FWD' || p.data.role === 'MID')) {
    const wave = Math.sin(timeSec * 1.8 + p.slotIndex * 2.1);
    normX += wave * 0.075;
    normY += Math.cos(timeSec * 1.4 + p.slotIndex * 1.7) * 0.065;
  }

  // Subtle vertical shift toward ball Y to stay compact
  const ballNormY = ball.y / PITCH_H;
  normY = normY * 0.78 + ballNormY * 0.22;

  normX = Math.max(0.12, Math.min(0.91, normX));
  normY = Math.max(0.09, Math.min(0.91, normY));

  const worldX = dir === 1 ? normX * PITCH_W : (1 - normX) * PITCH_W;
  const worldY = normY * PITCH_H;
  return { x: worldX, y: worldY };
}

export function stepPlayersAI(ctx: AiContext, dt: number, timeSec: number): void {
  const { ball, players } = ctx;
  const owner = ball.ownerId ? players.find((p) => p.data.id === ball.ownerId) ?? null : null;

  // Determine designated pressers per team (1 normally, 2 for gegenpress)
  const pressers = new Set<string>();
  for (const side of ['home', 'away'] as TeamSide[]) {
    if (owner && owner.team === side) continue;
    const tac = side === 'home' ? ctx.homeTactic : ctx.awayTactic;
    const count = tac === 'gegenpress' ? 2 : 1;
    const candidates = players
      .filter((p) => p.team === side && p.data.role !== 'GK' && p.action !== 'knockback')
      .sort(
        (a, b) =>
          Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
      );
    for (let i = 0; i < Math.min(count, candidates.length); i++) {
      pressers.add(candidates[i].data.id);
    }
  }

  for (const p of players) {
    // Tick timers
    p.animTime += dt;
    if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    if (p.skillCooldown > 0) p.skillCooldown = Math.max(0, p.skillCooldown - dt);
    if (p.subBuffTimer > 0) p.subBuffTimer = Math.max(0, p.subBuffTimer - dt);
    if (p.clutchBuffTimer > 0) p.clutchBuffTimer = Math.max(0, p.clutchBuffTimer - dt);

    // Decay afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 3.8;
      if (p.afterimages[i].alpha <= 0.04) p.afterimages.splice(i, 1);
    }

    // Vertical jump gravity
    if (p.z > 0 || p.vz !== 0) {
      p.vz -= 480 * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    }

    // Locked animation states (slide tackle, kick strike, dive, knockback)
    if (p.actionTimer > 0) {
      p.actionTimer -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.91, dt * 60);
      p.vy *= Math.pow(0.91, dt * 60);
      clampPlayerInPitch(p);

      // Spawn afterimage during dramatic slide or dive
      if (
        (p.action === 'slide_tackle' || p.action === 'gk_dive') &&
        Math.random() < 0.45
      ) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facingX: p.facingX,
          action: p.action,
          animFrame: 0,
          alpha: 0.65,
          color: p.action === 'gk_dive' ? '#34d399' : '#fb923c',
        });
      }

      if (p.actionTimer <= 0) {
        p.action = 'idle';
      }
      continue;
    }

    const tactic = p.team === 'home' ? ctx.homeTactic : ctx.awayTactic;
    const formation = p.team === 'home' ? ctx.homeFormation : ctx.awayFormation;
    const tacMeta = TACTIC_META[tactic];
    const teamHasBall = owner?.team === p.team;

    // Goalkeeper specialized AI
    if (p.data.role === 'GK') {
      stepGoalkeeperAI(p, ctx, dt);
      continue;
    }

    // Outfield: Ball Carrier AI
    if (owner && owner.data.id === p.data.id) {
      stepCarrierAI(p, ctx, dt, tactic);
      continue;
    }

    // Outfield: Loose ball chase / Pressing / Tactical Positioning
    const distToBall = Math.hypot(ball.x - p.x, ball.y - p.y);
    const isPresser = pressers.has(p.data.id);

    // Check aerial volley/header opportunity on incoming lofted pass/cross!
    if (
      ball.ownerId === null &&
      distToBall < 24 &&
      ball.z > 14 &&
      ball.z < 52 &&
      p.cooldown <= 0 &&
      ball.lastTouchTeam === p.team
    ) {
      const atkDir = getAttackDirection(p.team);
      const goalX = atkDir === 1 ? PITCH_W : 0;
      const distGoal = Math.hypot(goalX - p.x, PITCH_H / 2 - p.y);
      if (distGoal < 240) {
        // Dramatic aerial header / volley shot!
        const oppGk = players.find((o) => o.team !== p.team && o.data.role === 'GK');
        const targetY =
          oppGk && oppGk.y > PITCH_H / 2
            ? GOAL_TOP + 18 + Math.random() * 24
            : GOAL_BOTTOM - 18 - Math.random() * 24;
        const useSkill: SkillId | null =
          p.data.skill === 'sky_thunder' ||
          (p.team === 'home' && ctx.homeRelics.has('volley_masters'))
            ? 'sky_thunder'
            : null;
        p.action = 'header_jump';
        p.actionTimer = 0.42;
        p.vz = 155;
        p.cooldown = 0.55;
        ctx.onShoot(
          p,
          goalX,
          targetY,
          useSkill ? 0.96 : 0.82,
          0.18,
          (Math.random() - 0.5) * 0.4,
          useSkill,
        );
        continue;
      }
    }

    // Check ground ball pickup when loose
    if (ball.ownerId === null && distToBall < 18 && ball.z < 18 && p.cooldown <= 0) {
      ctx.onGainControl(p);
      continue;
    }

    // Check tackle against opposing carrier
    if (owner && owner.team !== p.team && p.cooldown <= 0) {
      const distCarrier = Math.hypot(owner.x - p.x, owner.y - p.y);
      const ironWall = p.team === 'home' && ctx.homeRelics.has('iron_wall_bonus');
      const canSkillTackle =
        p.data.skill === 'iron_breaker' && p.skillCooldown <= 0 && distCarrier < 56;
      const tackleRange = (canSkillTackle ? 52 : 25) * (ironWall ? 1.18 : 1);

      if (distCarrier < tackleRange) {
        const defVal = getEffectiveStat(p, 'def', ctx) + (canSkillTackle ? 24 : 0) + (ironWall ? 14 : 0);
        const oppCtrl = getEffectiveStat(owner, 'spd', ctx) * 0.5 + getEffectiveStat(owner, 'pas', ctx) * 0.5;
        const winProb = Math.max(0.22, Math.min(0.84, 0.44 + (defVal - oppCtrl) * 0.011));

        // Carrier Phantom Slip dodge check!
        if (
          owner.data.skill === 'phantom_slip' &&
          owner.skillCooldown <= 0 &&
          Math.random() < 0.32
        ) {
          owner.skillCooldown = 26;
          owner.vx += getAttackDirection(owner.team) * 140;
          owner.cooldown = 0.25;
          p.cooldown = 0.7;
          ctx.onPhantomBurst(owner);
        } else if (Math.random() < winProb * (canSkillTackle ? 1.1 : 0.56)) {
          if (canSkillTackle) p.skillCooldown = 26;
          ctx.onTackle(p, owner, canSkillTackle);
          continue;
        } else {
          p.cooldown = 0.55;
        }
      }
    }

    // Movement target selection
    let targetX: number;
    let targetY: number;
    let sprintFactor = 0.86;

    if (isPresser) {
      // Intercept ahead of moving ball
      targetX = ball.x + ball.vx * 0.16;
      targetY = ball.y + ball.vy * 0.16;
      sprintFactor = Math.min(1.12, 0.96 * tacMeta.pressAggression);
    } else {
      const anchor = computeAnchor(p, formation, tactic, ball, teamHasBall, timeSec);
      targetX = anchor.x;
      targetY = anchor.y;
      sprintFactor = teamHasBall ? 0.94 : 0.85;
    }

    // Soft anti-clumping separation from teammates
    let sepX = 0;
    let sepY = 0;
    for (const mate of players) {
      if (mate === p || mate.team !== p.team || mate.data.role === 'GK') continue;
      const dx = p.x - mate.x;
      const dy = p.y - mate.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < 66) {
        const push = ((66 - d) / 66) * 48;
        sepX += (dx / d) * push;
        sepY += (dy / d) * push;
      }
    }

    steerPlayerToward(p, targetX + sepX, targetY + sepY, sprintFactor, ctx, dt, tacMeta.staminaDrain);
  }
}

function stepGoalkeeperAI(gk: PitchPlayerState, ctx: AiContext, dt: number): void {
  const { ball, players } = ctx;
  const isHome = gk.team === 'home';
  const ownGoalX = isHome ? 0 : PITCH_W;
  const ballHeadingToGoal = isHome ? ball.vx < -95 : ball.vx > 95;

  // GK holding the ball -> quickly distribute to open mid-range outlet!
  if (ball.ownerId === gk.data.id) {
    gk.cooldown = Math.max(0, gk.cooldown);
    if (gk.cooldown <= 0) {
      const enemies = players.filter((e) => e.team !== gk.team);
      const mates = players
        .filter((m) => m.team === gk.team && m.data.id !== gk.data.id)
        .sort((a, b) => {
          const distA = Math.abs(a.x - ownGoalX);
          const distB = Math.abs(b.x - ownGoalX);
          const spaceA = Math.min(...enemies.map((e) => Math.hypot(e.x - a.x, e.y - a.y)));
          const spaceB = Math.min(...enemies.map((e) => Math.hypot(e.x - b.x, e.y - b.y)));
          const scoreA = spaceA * 1.4 - Math.abs(distA - 280) * 0.45;
          const scoreB = spaceB * 1.4 - Math.abs(distB - 280) * 0.45;
          return scoreB - scoreA;
        });
      const target = mates[0];
      if (target) {
        const hasCounterArm = isHome && ctx.homeRelics.has('keeper_counter_arm');
        const dist = Math.hypot(target.x - gk.x, target.y - gk.y);
        const speed = Math.min(500, (hasCounterArm ? 460 : 370) + dist * 0.15);
        const loft = dist > 260 ? 185 : 90;
        gk.action = 'kick_strike';
        gk.actionTimer = 0.25;
        gk.cooldown = 0.7;
        ctx.onPass(
          gk,
          target,
          target.x + getAttackDirection(gk.team) * 28,
          target.y,
          speed,
          loft,
          0,
          null,
          false,
        );
      }
    }
    return;
  }

  // Intercept fast incoming shot!
  if (ball.ownerId === null && ballHeadingToGoal) {
    const distX = Math.abs(ball.x - gk.x);
    const timeToGk = distX / Math.max(80, Math.abs(ball.vx));
    if (timeToGk < 0.36 && distX < 185) {
      const predY = ball.y + ball.vy * timeToGk;
      const inGoalWindow = predY > GOAL_TOP - 22 && predY < GOAL_BOTTOM + 22;
      if (inGoalWindow && gk.cooldown <= 0) {
        const dy = predY - gk.y;
        const absDy = Math.abs(dy);
        const defStat = getEffectiveStat(gk, 'def', ctx);
        const hasSpider = gk.data.skill === 'spider_reflex' && gk.skillCooldown <= 0;
        const hasKeeperRelic = isHome && ctx.homeRelics.has('keeper_counter_arm');
        const clutchBoost = gk.clutchBuffTimer > 0 ? 1.38 : 1;

        const baseReach =
          (38 + (defStat / 100) * 32) *
          (hasKeeperRelic ? 1.15 : 1) *
          clutchBoost *
          (hasSpider ? 1.25 : 1);

        // Execute dive when ball reaches GK plane
        if (distX < 34 && ball.z < 58) {
          const shotDifficulty =
            (ball.activeSkill ? 14 : 0) + ball.shotPower * 12 + Math.abs(ball.spin) * 5;
          const saveChance = Math.max(
            0.18,
            Math.min(0.92, (baseReach - absDy) / 26 + (defStat - 68 - shotDifficulty) * 0.014),
          );

          gk.action = 'gk_dive';
          gk.actionTimer = 0.44;
          gk.vy = Math.sign(dy || 1) * Math.min(280, absDy * 5.4 + 100);
          gk.vx = (isHome ? 1 : -1) * 18;
          gk.cooldown = 0.58;

          if (absDy <= baseReach + 12 && Math.random() < saveChance) {
            const isHeroic = absDy > 30 || ball.activeSkill !== null;
            if (isHeroic && hasSpider) gk.skillCooldown = 28;
            const catchClean = !ball.activeSkill && Math.hypot(ball.vx, ball.vy) < 520 && Math.random() < 0.55;
            const deflectVx = (isHome ? 1 : -1) * (150 + Math.random() * 140);
            const deflectVy = Math.sign(dy || (Math.random() - 0.5)) * (130 + Math.random() * 140);
            ctx.onGkSave(gk, catchClean, isHeroic && hasSpider, deflectVx, deflectVy);
            return;
          }
        }
      }
    }
  }

  // Loose ball inside box -> sweep & pick up
  const distBall = Math.hypot(ball.x - gk.x, ball.y - gk.y);
  if (ball.ownerId === null && distBall < 22 && ball.z < 24 && gk.cooldown <= 0) {
    gk.cooldown = 0.55;
    ctx.onGainControl(gk);
    return;
  }

  // Position cleanly along goal arc
  const targetX = isHome
    ? Math.min(82, 24 + Math.max(0, 180 - ball.x) * 0.25)
    : Math.max(PITCH_W - 82, PITCH_W - 24 - Math.max(0, ball.x - (PITCH_W - 180)) * 0.25);
  const clampedBallY = Math.max(GOAL_TOP + 14, Math.min(GOAL_BOTTOM - 14, ball.y));
  const targetY = PITCH_H / 2 + (clampedBallY - PITCH_H / 2) * 0.8;

  steerPlayerToward(gk, targetX, targetY, 0.95, ctx, dt, 0.4);
  gk.facingX = isHome ? 1 : -1;
}

function stepCarrierAI(
  p: PitchPlayerState,
  ctx: AiContext,
  dt: number,
  tactic: TacticStyle,
): void {
  const { ball, players } = ctx;
  const dir = getAttackDirection(p.team);
  const goalX = dir === 1 ? PITCH_W : 0;
  const distToGoal = Math.hypot(goalX - p.x, PITCH_H / 2 - p.y);
  const enemies = players.filter((e) => e.team !== p.team && e.data.role !== 'GK');
  const mates = players.filter((m) => m.team === p.team && m.data.id !== p.data.id && m.data.role !== 'GK');
  const oppGk = players.find((e) => e.team !== p.team && e.data.role === 'GK');

  let nearestEnemyDist = 999;
  let evadeX = 0;
  let evadeY = 0;
  for (const e of enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < nearestEnemyDist) nearestEnemyDist = d;
    if (d < 85 && d > 0.1) {
      evadeX += (dx / d) * ((85 - d) / 85);
      evadeY += (dy / d) * ((85 - d) / 85);
    }
  }

  // Decision tick (governed by cooldown so decisions look crisp and readable)
  if (p.cooldown <= 0) {
    const shoStat = getEffectiveStat(p, 'sho', ctx);
    const pasStat = getEffectiveStat(p, 'pas', ctx);

    // 1. Evaluate SHOT!
    const maxShotRange =
      p.data.skill === 'blaze_cannon' || p.data.skill === 'crescent_curve'
        ? 295
        : tactic === 'all_out'
          ? 275
          : 235;
    const goodAngle = Math.abs(p.y - PITCH_H / 2) < 165;
    const isStoppageBoost = p.team === 'home' && ctx.homeRelics.has('stoppage_soul') && ctx.minute >= 75;
    const shotUrgency =
      distToGoal < 135
        ? 0.78
        : distToGoal < maxShotRange && goodAngle
          ? 0.12 + ((maxShotRange - distToGoal) / maxShotRange) * 0.36 + (shoStat - 75) * 0.006
          : 0;

    if (
      shotUrgency > 0 &&
      Math.random() < shotUrgency * (p.clutchBuffTimer > 0 ? 1.8 : 1) * (dt * 5.2)
    ) {
      const aimTop = oppGk ? oppGk.y > PITCH_H / 2 : Math.random() < 0.5;
      const targetY = aimTop
        ? GOAL_TOP + 12 + Math.random() * 28
        : GOAL_BOTTOM - 12 - Math.random() * 28;

      // Determine Signature Shooting Skill!
      let skill: SkillId | null = null;
      const skillReady = p.skillCooldown <= 0 || (isStoppageBoost && p.skillCooldown < 8);
      const overdriveReady = p.team === 'home' && ctx.homeOverdrive && p.skillCooldown < 8;

      if (skillReady || overdriveReady) {
        if (p.data.skill === 'blaze_cannon') {
          skill = 'blaze_cannon';
        } else if (p.data.skill === 'crescent_curve') {
          skill = 'crescent_curve';
        } else if (p.team === 'home' && ctx.homeOverdrive && distToGoal < 230 && Math.random() < 0.45) {
          skill = shoStat >= 80 ? 'blaze_cannon' : 'crescent_curve';
        }
      }

      const hasBananaRelic = p.team === 'home' && ctx.homeRelics.has('banana_physics');
      const power = Math.min(1, 0.62 + (shoStat / 100) * 0.32 + (skill ? 0.16 : 0) + (hasBananaRelic ? 0.1 : 0));
      let spin = 0;
      if (skill === 'crescent_curve') {
        spin = (targetY < p.y ? -1 : 1) * (hasBananaRelic ? 2.1 : 1.65);
      } else if (hasBananaRelic) {
        spin = (targetY < p.y ? -1 : 1) * 1.15;
      } else {
        spin = (Math.random() - 0.5) * 0.55;
      }

      p.action = 'kick_strike';
      p.actionTimer = 0.28;
      p.cooldown = 0.65;
      if (skill) p.skillCooldown = isStoppageBoost ? 16 : 28;
      ctx.onShoot(p, goalX, targetY, power, skill === 'blaze_cannon' ? 0.16 : 0.28, spin, skill);
      return;
    }

    // 2. Evaluate WING CROSS into penalty box!
    const inWingZone = Math.abs(p.y - PITCH_H / 2) > 125 && distToGoal < 330;
    if (inWingZone) {
      const boxRunners = mates.filter(
        (m) => Math.hypot(goalX - m.x, PITCH_H / 2 - m.y) < 210,
      );
      if (boxRunners.length > 0 && Math.random() < dt * 7.5) {
        const target =
          boxRunners.sort((a, b) => (b.data.archetype === 'aerial' ? 1 : 0) - (a.data.archetype === 'aerial' ? 1 : 0))[0];
        const leadX = target.x + dir * 24;
        const leadY = Math.max(GOAL_TOP - 10, Math.min(GOAL_BOTTOM + 10, target.y));
        const isGolden = p.chemistryPartners.includes(target.data.id);
        p.action = 'kick_strike';
        p.actionTimer = 0.24;
        p.cooldown = 0.55;
        ctx.onPass(
          p,
          target,
          leadX,
          leadY,
          360 + pasStat * 1.1,
          235,
          p.y < PITCH_H / 2 ? 0.95 : -0.95,
          null,
          isGolden,
        );
        return;
      }
    }

    // 3. Evaluate PASS / LASER THROUGH-BALL!
    const pressThreshold = tactic === 'tiki_taka' ? 88 : tactic === 'counter' ? 76 : 64;
    const passChance =
      nearestEnemyDist < pressThreshold ? dt * 11 : tactic === 'tiki_taka' ? dt * 4.5 : dt * 2.4;

    if (Math.random() < passChance) {
      let bestMate: PitchPlayerState | null = null;
      let bestScore = -999;

      for (const m of mates) {
        const dist = Math.hypot(m.x - p.x, m.y - p.y);
        if (dist < 42 || dist > 440) continue;
        const progress = (m.x - p.x) * dir;
        const isGolden = p.chemistryPartners.includes(m.data.id);

        // Check openness of teammate
        let mateSpace = 150;
        for (const e of enemies) {
          mateSpace = Math.min(mateSpace, Math.hypot(e.x - m.x, e.y - m.y));
        }

        let score =
          progress * (tactic === 'counter' ? 1.35 : 0.85) +
          mateSpace * 1.1 -
          Math.abs(dist - 175) * 0.22 +
          (isGolden ? 48 : 0);
        if (m.data.role === 'FWD') score += 28;

        if (score > bestScore) {
          bestScore = score;
          bestMate = m;
        }
      }

      if (bestMate && bestScore > 25) {
        const dist = Math.hypot(bestMate.x - p.x, bestMate.y - p.y);
        const progress = (bestMate.x - p.x) * dir;
        const isGolden = p.chemistryPartners.includes(bestMate.data.id);
        const canLaser =
          p.data.skill === 'laser_thread' &&
          p.skillCooldown <= 0 &&
          progress > 65 &&
          dist > 110;
        const speedBoost =
          (isGolden && p.team === 'home' && ctx.homeRelics.has('golden_chemistry') ? 1.28 : 1) *
          (p.team === 'home' && ctx.homeRelics.has('thunder_tackle') ? 1.12 : 1);

        const passSpeed = (canLaser ? 560 : 350 + pasStat * 1.6) * speedBoost;
        const travelT = Math.min(0.75, dist / passSpeed);
        const leadX = Math.max(
          45,
          Math.min(PITCH_W - 45, bestMate.x + bestMate.vx * travelT * 0.8 + dir * (canLaser ? 36 : 16)),
        );
        const leadY = Math.max(35, Math.min(PITCH_H - 35, bestMate.y + bestMate.vy * travelT * 0.7));

        p.action = 'kick_strike';
        p.actionTimer = 0.22;
        p.cooldown = 0.55;
        if (canLaser) p.skillCooldown = 28;

        ctx.onPass(
          p,
          bestMate,
          leadX,
          leadY,
          passSpeed,
          dist > 260 && !canLaser ? 145 : 22,
          0,
          canLaser ? 'laser_thread' : null,
          isGolden,
        );
        return;
      }
    }
  }

  // 4. Dribble dynamically toward goal + open lane
  const targetX = goalX - dir * 55 + evadeX * 85;
  const targetY = PITCH_H / 2 + (p.y - PITCH_H / 2) * 0.55 + evadeY * 95;
  const tacMeta = TACTIC_META[tactic];
  steerPlayerToward(p, targetX, targetY, 0.92, ctx, dt, tacMeta.staminaDrain);
  p.action = 'dribble';

  // Position ball crisply at carrier's feet
  const strideBob = Math.sin(p.animTime * 14) * 2.2;
  ball.x = p.x + p.facingX * (13 + strideBob);
  ball.y = p.y + p.facingY * (13 + strideBob);
  ball.z = 0;
  ball.vx = p.vx;
  ball.vy = p.vy;
  ball.vz = 0;
  ball.rotAngle += Math.hypot(p.vx, p.vy) * dt * 0.16;
}

function steerPlayerToward(
  p: PitchPlayerState,
  targetX: number,
  targetY: number,
  speedScale: number,
  ctx: AiContext,
  dt: number,
  staminaDrainMult: number,
): void {
  const dx = targetX - p.x;
  const dy = targetY - p.y;
  const dist = Math.hypot(dx, dy);

  const spdStat = getEffectiveStat(p, 'spd', ctx);
  const maxSpeed = (118 + spdStat * 1.18) * speedScale;

  if (dist > 4) {
    const nx = dx / dist;
    const ny = dy / dist;
    const desiredSpeed = dist < 24 ? maxSpeed * (dist / 24) : maxSpeed;
    const accel = 9.5;
    p.vx += (nx * desiredSpeed - p.vx) * Math.min(1, accel * dt);
    p.vy += (ny * desiredSpeed - p.vy) * Math.min(1, accel * dt);

    p.facingX = nx;
    p.facingY = ny;
    p.action = 'run';

    // Drain stamina subtly
    let drain = 0.65 * staminaDrainMult * speedScale;
    if (p.team === 'home' && ctx.homeOverdrive) drain = 0;
    if (
      p.team === 'home' &&
      ctx.homeTactic === 'gegenpress' &&
      ctx.homeRelics.has('gegenpress_engine')
    ) {
      drain *= 0.6;
    }
    p.stamina = Math.max(18, p.stamina - drain * dt);

    // Spawn sprint afterimages during Overdrive or Super-Sub buff
    if (
      (p.subBuffTimer > 0 || (p.team === 'home' && ctx.homeOverdrive)) &&
      Math.hypot(p.vx, p.vy) > 155 &&
      Math.random() < 0.28
    ) {
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facingX: p.facingX,
        action: p.action,
        animFrame: Math.floor(p.animTime * 10) % 4,
        alpha: 0.55,
        color: p.subBuffTimer > 0 ? '#facc15' : '#ff6b35',
      });
    }
  } else {
    p.vx *= Math.pow(0.8, dt * 60);
    p.vy *= Math.pow(0.8, dt * 60);
    p.action = 'idle';
    p.stamina = Math.min(100, p.stamina + 2.2 * dt);
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampPlayerInPitch(p);
}

function clampPlayerInPitch(p: PitchPlayerState): void {
  p.x = Math.max(14, Math.min(PITCH_W - 14, p.x));
  p.y = Math.max(16, Math.min(PITCH_H - 16, p.y));
}
