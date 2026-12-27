import type { TeamSide } from '../game/types';

// Full-Court NBA Jam Side-Scrolling Dimensions (Left Hoop <--> Right Hoop!)
export const COURT_W = 1120;
export const COURT_H = 380;

export const ARENA_MARGIN_X = 95;
export const ARENA_MARGIN_Y = 96;

export const LEFT_HOOP_X = 78;
export const RIGHT_HOOP_X = COURT_W - 78; // 1042
export const HOOP_Y = COURT_H / 2; // 190
export const RIM_Z = 94;
export const RIM_RADIUS = 13;

export const PAINT_DEPTH = 178;
export const PAINT_TOP = HOOP_Y - 68; // 122
export const PAINT_BOTTOM = HOOP_Y + 68; // 258

export const ARC_RADIUS = 212;

export const BALL_RADIUS = 7;
export const GRAVITY = 680;
export const SIM_DT = 1 / 60;

export const MATCH_CLOCK_SEC = 150; // 2:30 blistering NBA Jam full-court showdown!
export const TARGET_SCORE = 21;
export const SHOT_CLOCK_SEC = 14;

export function getAttackDir(team: TeamSide): 1 | -1 {
  return team === 'home' ? 1 : -1;
}

export function getTargetHoopX(team: TeamSide): number {
  return team === 'home' ? RIGHT_HOOP_X : LEFT_HOOP_X;
}

export function getOwnHoopX(team: TeamSide): number {
  return team === 'home' ? LEFT_HOOP_X : RIGHT_HOOP_X;
}

export function isBehindThreePointArc(x: number, y: number, attackingTeam: TeamSide): boolean {
  const hx = getTargetHoopX(attackingTeam);
  const inCornerStrip =
    (attackingTeam === 'home' ? x > COURT_W - 140 : x < 140) && (y < 44 || y > COURT_H - 44);
  if (inCornerStrip) return true;
  return Math.hypot(x - hx, y - HOOP_Y) >= ARC_RADIUS - 4;
}
