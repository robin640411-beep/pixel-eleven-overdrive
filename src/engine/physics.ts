import {
  BALL_RADIUS,
  GOAL_BOTTOM,
  GOAL_DEPTH,
  GOAL_H,
  GOAL_TOP,
  GRAVITY,
  NET_NODES,
  PITCH_H,
  PITCH_W,
  POST_RADIUS,
} from './constants';
import type { BallState, SkillId, TeamSide } from '../game/types';

export interface NetSpringMesh {
  offsets: number[];
  velocities: number[];
}

export function createNetMesh(): NetSpringMesh {
  return {
    offsets: new Array<number>(NET_NODES).fill(0),
    velocities: new Array<number>(NET_NODES).fill(0),
  };
}

export function impulseNet(mesh: NetSpringMesh, hitY: number, force: number): void {
  const normY = Math.max(0, Math.min(1, (hitY - GOAL_TOP) / (GOAL_BOTTOM - GOAL_TOP)));
  const centerIdx = normY * (NET_NODES - 1);
  for (let i = 0; i < NET_NODES; i++) {
    const dist = Math.abs(i - centerIdx);
    const weight = Math.max(0, 1 - dist / 3.2);
    mesh.velocities[i] += force * weight;
  }
}

export function stepNetMesh(mesh: NetSpringMesh, dt: number): void {
  const stiffness = 130;
  const damping = 7.5;
  const coupling = 45;
  const prevOffsets = [...mesh.offsets];

  for (let i = 1; i < NET_NODES - 1; i++) {
    const spring = -stiffness * prevOffsets[i];
    const neighbor =
      coupling * ((prevOffsets[i - 1] - prevOffsets[i]) + (prevOffsets[i + 1] - prevOffsets[i]));
    const damp = -damping * mesh.velocities[i];
    mesh.velocities[i] += (spring + neighbor + damp) * dt;
    mesh.offsets[i] += mesh.velocities[i] * dt;
    mesh.offsets[i] = Math.max(-22, Math.min(22, mesh.offsets[i]));
  }
  mesh.offsets[0] = 0;
  mesh.offsets[NET_NODES - 1] = 0;
}

export interface BallPhysicsOutcome {
  scoredTeam: TeamSide | null;
  postHit: { x: number; y: number; z: number } | null;
  bounced: { x: number; y: number; intensity: number } | null;
  outOfBounds: 'none' | 'left_line' | 'right_line' | 'top_line' | 'bottom_line';
}

export function getSkillTrailColor(skill: SkillId | null, shotPower: number): string {
  switch (skill) {
    case 'blaze_cannon':
      return '#ff5526';
    case 'crescent_curve':
      return '#fbbf24';
    case 'laser_thread':
      return '#c084fc';
    case 'sky_thunder':
      return '#38bdf8';
    case 'phantom_slip':
      return '#22d3ee';
    default:
      return shotPower > 0.65 ? '#fde047' : '#ffffff';
  }
}

export function stepBallPhysics(
  ball: BallState,
  dt: number,
  isRain: boolean,
  leftNet: NetSpringMesh,
  rightNet: NetSpringMesh,
  allowScoring: boolean,
): BallPhysicsOutcome {
  const outcome: BallPhysicsOutcome = {
    scoredTeam: null,
    postHit: null,
    bounced: null,
    outOfBounds: 'none',
  };

  if (ball.ownerId !== null) {
    // Fade trail while dribbled
    if (ball.trail.length > 0) {
      ball.trail = ball.trail
        .map((pt) => ({ ...pt, alpha: pt.alpha - dt * 5 }))
        .filter((pt) => pt.alpha > 0.04);
    }
    return outcome;
  }

  const prevX = ball.x;

  // Magnus curve acceleration perpendicular to horizontal velocity
  const horizSpd = Math.hypot(ball.vx, ball.vy);
  if (horizSpd > 24 && Math.abs(ball.spin) > 0.01) {
    const perpX = -ball.vy / horizSpd;
    const perpY = ball.vx / horizSpd;
    const magnusAccel = ball.spin * horizSpd * 1.18;
    ball.vx += perpX * magnusAccel * dt;
    ball.vy += perpY * magnusAccel * dt;
    ball.spin *= Math.pow(0.985, dt * 60);
  }

  // Gravity & air/turf friction
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= GRAVITY * dt;
    const airDrag = Math.pow(0.994, dt * 60);
    ball.vx *= airDrag;
    ball.vy *= airDrag;
  } else {
    const turfDrag = Math.pow(isRain ? 0.985 : 0.974, dt * 60);
    ball.vx *= turfDrag;
    ball.vy *= turfDrag;
    if (Math.hypot(ball.vx, ball.vy) < 4) {
      ball.vx = 0;
      ball.vy = 0;
      ball.activeSkill = null;
      ball.shotPower = 0;
    }
  }

  // Integrate position
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Ball visual rotation
  ball.rotAngle += (horizSpd * dt) / (BALL_RADIUS * 1.15);

  // Ground bounce
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -26) {
      const impact = Math.min(1, Math.abs(ball.vz) / 260);
      ball.vz = -ball.vz * (isRain ? 0.52 : 0.58);
      if (isRain) {
        // Wet turf skid!
        ball.vx *= 1.05;
        ball.vy *= 1.05;
      }
      outcome.bounced = { x: ball.x, y: ball.y, intensity: impact };
    } else {
      ball.vz = 0;
    }
  }

  // Record dynamic trail for fast / skilled balls
  if (horizSpd > 195 || ball.activeSkill !== null) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      color: getSkillTrailColor(ball.activeSkill, ball.shotPower),
      size: ball.activeSkill ? 7.5 : Math.min(6, 3 + ball.shotPower * 3),
      alpha: ball.activeSkill ? 0.95 : 0.65,
    });
    if (ball.trail.length > 22) {
      ball.trail.shift();
    }
  }
  for (let i = ball.trail.length - 1; i >= 0; i--) {
    ball.trail[i].alpha -= dt * (ball.activeSkill ? 2.6 : 4.2);
    if (ball.trail[i].alpha <= 0.03) {
      ball.trail.splice(i, 1);
    }
  }

  // Goalpost circle collisions (4 posts)
  const posts = [
    { x: 0, y: GOAL_TOP },
    { x: 0, y: GOAL_BOTTOM },
    { x: PITCH_W, y: GOAL_TOP },
    { x: PITCH_W, y: GOAL_BOTTOM },
  ];
  const minPostDist = POST_RADIUS + BALL_RADIUS;
  for (const post of posts) {
    if (ball.z <= GOAL_H + 5) {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001 && dist < minPostDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = post.x + nx * minPostDist;
        ball.y = post.y + ny * minPostDist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.82;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.82;
          ball.activeSkill = null;
          outcome.postHit = { x: post.x, y: post.y, z: ball.z };
        }
      }
    }
  }

  // Crossbar collision when crossing goal line
  const inGoalMouthY = ball.y > GOAL_TOP + 2 && ball.y < GOAL_BOTTOM - 2;
  if (inGoalMouthY && Math.abs(ball.z - GOAL_H) < 7) {
    const crossedLeft = prevX >= 0 && ball.x < 0;
    const crossedRight = prevX <= PITCH_W && ball.x > PITCH_W;
    if (crossedLeft || crossedRight) {
      ball.vx = -ball.vx * 0.65;
      ball.vz = Math.abs(ball.vz) * 0.55 + 95;
      ball.x = crossedLeft ? BALL_RADIUS : PITCH_W - BALL_RADIUS;
      ball.activeSkill = null;
      outcome.postHit = {
        x: crossedLeft ? 0 : PITCH_W,
        y: ball.y,
        z: GOAL_H,
      };
    }
  }

  // Goal detection & Net physics!
  if (inGoalMouthY && ball.z <= GOAL_H + 2) {
    if (ball.x < -BALL_RADIUS) {
      if (allowScoring) {
        outcome.scoredTeam = 'away';
      }
      // Constrain inside left goal net and ripple net
      if (ball.x < -GOAL_DEPTH + BALL_RADIUS) {
        ball.x = -GOAL_DEPTH + BALL_RADIUS;
        impulseNet(leftNet, ball.y, -Math.min(180, Math.abs(ball.vx) * 0.35 + 45));
        ball.vx = Math.abs(ball.vx) * 0.22;
        ball.vy *= 0.45;
      }
      return outcome;
    }
    if (ball.x > PITCH_W + BALL_RADIUS) {
      if (allowScoring) {
        outcome.scoredTeam = 'home';
      }
      // Constrain inside right goal net and ripple net
      if (ball.x > PITCH_W + GOAL_DEPTH - BALL_RADIUS) {
        ball.x = PITCH_W + GOAL_DEPTH - BALL_RADIUS;
        impulseNet(rightNet, ball.y, Math.min(180, Math.abs(ball.vx) * 0.35 + 45));
        ball.vx = -Math.abs(ball.vx) * 0.22;
        ball.vy *= 0.45;
      }
      return outcome;
    }
  }

  // If already deep inside goal mouth (during celebration), clamp to net walls
  if (!allowScoring && (ball.x < 0 || ball.x > PITCH_W)) {
    ball.y = Math.max(GOAL_TOP + 6, Math.min(GOAL_BOTTOM - 6, ball.y));
    ball.x = Math.max(-GOAL_DEPTH + 6, Math.min(PITCH_W + GOAL_DEPTH - 6, ball.x));
    ball.vx *= 0.9;
    ball.vy *= 0.9;
    return outcome;
  }

  // Sidelines & endlines outside goal mouth
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    outcome.outOfBounds = 'top_line';
  } else if (ball.y > PITCH_H - BALL_RADIUS) {
    ball.y = PITCH_H - BALL_RADIUS;
    outcome.outOfBounds = 'bottom_line';
  } else if (ball.x < BALL_RADIUS && !inGoalMouthY) {
    outcome.outOfBounds = 'left_line';
  } else if (ball.x > PITCH_W - BALL_RADIUS && !inGoalMouthY) {
    outcome.outOfBounds = 'right_line';
  } else if ((ball.x < -BALL_RADIUS || ball.x > PITCH_W + BALL_RADIUS) && ball.z > GOAL_H + 2) {
    outcome.outOfBounds = ball.x < 0 ? 'left_line' : 'right_line';
  }

  return outcome;
}
