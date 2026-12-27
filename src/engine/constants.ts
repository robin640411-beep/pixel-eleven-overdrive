export const COURT_W = 540;
export const COURT_H = 440;

export const ARENA_MARGIN_X = 68;
export const ARENA_MARGIN_Y = 76;

export const HOOP_X = COURT_W / 2; // 270
export const HOOP_Y = 76;
export const RIM_Z = 88;
export const RIM_RADIUS = 13;

export const PAINT_LEFT = 196;
export const PAINT_RIGHT = 344;
export const PAINT_TOP = 36;
export const PAINT_BOTTOM = 204;

export const ARC_RADIUS = 196;
export const CHECK_BALL_X = HOOP_X;
export const CHECK_BALL_Y = 312;

export const BALL_RADIUS = 7;
export const GRAVITY = 680;
export const SIM_DT = 1 / 60;

export const MATCH_CLOCK_SEC = 150; // 2:30 intense streetball countdown!
export const TARGET_SCORE = 21;
export const SHOT_CLOCK_SEC = 12;

export const REPLAY_BUFFER_FRAMES = 220; // ~3.6 seconds at 60Hz

export function isBehindThreePointArc(x: number, y: number): boolean {
  if (y < 115 && (x <= 76 || x >= COURT_W - 76)) return true;
  return Math.hypot(x - HOOP_X, y - HOOP_Y) >= ARC_RADIUS - 4;
}
