export const PITCH_W = 960;
export const PITCH_H = 540;

export const GOAL_W = 136;
export const GOAL_TOP = (PITCH_H - GOAL_W) / 2; // 202
export const GOAL_BOTTOM = GOAL_TOP + GOAL_W; // 338
export const GOAL_DEPTH = 40;
export const GOAL_H = 52;

export const PENALTY_DEPTH = 148;
export const PENALTY_TOP = 134;
export const PENALTY_BOTTOM = PITCH_H - 134;

export const BALL_RADIUS = 6;
export const PLAYER_RADIUS = 13;
export const POST_RADIUS = 5;

export const GRAVITY = 560;
export const SIM_DT = 1 / 60;

// 90 simulated minutes compressed into ~150 real seconds (75s per half at 1x)
export const REAL_SECONDS_PER_HALF = 72;
export const MATCH_MINUTES_PER_HALF = 45;

export const NET_NODES = 9;
export const REPLAY_BUFFER_FRAMES = 240; // 4.0 seconds at 60Hz

export const STADIUM_MARGIN_X = 115;
export const STADIUM_MARGIN_Y = 105;
