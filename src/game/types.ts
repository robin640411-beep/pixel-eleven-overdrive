export type SkillId =
  | 'blaze_cannon'
  | 'crescent_curve'
  | 'phantom_slip'
  | 'laser_thread'
  | 'sky_thunder'
  | 'iron_breaker'
  | 'spider_reflex'
  | 'impact_spark';

export type Archetype =
  | 'striker'
  | 'playmaker'
  | 'winger'
  | 'aerial'
  | 'stopper'
  | 'keeper';

export type PlayerRole = 'GK' | 'DEF' | 'MID' | 'FWD';

export type HairStyle =
  | 'spiky'
  | 'headband'
  | 'mohawk'
  | 'ponytail'
  | 'afro'
  | 'visor'
  | 'slick'
  | 'bob';

export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'chevron';

export type TacticStyle = 'tiki_taka' | 'gegenpress' | 'counter' | 'all_out';

export type FormationId = '2-3-1' | '3-1-2' | '2-2-2' | '1-3-2';

export type StadiumTheme =
  | 'street_noon'
  | 'neon_dusk'
  | 'storm_night'
  | 'starlight_final';

export type TeamSide = 'home' | 'away';

export interface PlayerStats {
  spd: number; // 速度 1-99
  sho: number; // 射術 1-99
  pas: number; // 傳控 1-99
  def: number; // 防守 1-99
  sta: number; // 體能 1-99
}

export interface AppearanceGene {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  accent: string;
  boots: string;
  number: number;
}

export interface PlayerData {
  id: string;
  name: string;
  nickname: string;
  role: PlayerRole;
  archetype: Archetype;
  stats: PlayerStats;
  skill: SkillId;
  appearance: AppearanceGene;
  rarity: 'core' | 'star' | 'legend';
  bio: string;
}

export interface SkillMeta {
  id: SkillId;
  name: string;
  enName: string;
  color: string;
  accent: string;
  shortDesc: string;
  triggerHint: string;
}

export interface TeamKit {
  primary: string;
  secondary: string;
  shorts: string;
  socks: string;
  gkPrimary: string;
  gkSecondary: string;
  pattern: KitPattern;
}

export interface ClubPreset {
  id: string;
  name: string;
  enName: string;
  motto: string;
  badgeColor: string;
  badgeAccent: string;
  kit: TeamKit;
  formation: FormationId;
  tactic: TacticStyle;
  starters: PlayerData[]; // length 7: index 0 is GK, 1..6 outfield
  bench: PlayerData[]; // length 3
}

export interface OpponentClub {
  round: number; // 1..4
  stageName: string;
  stadium: StadiumTheme;
  stadiumName: string;
  weatherLabel: string;
  name: string;
  enName: string;
  subtitle: string;
  styleNote: string;
  aceQuote: string;
  kit: TeamKit;
  formation: FormationId;
  tactic: TacticStyle;
  starters: PlayerData[];
  bench: PlayerData[];
}

export type RelicId =
  | 'banana_physics'
  | 'super_sub_flame'
  | 'gegenpress_engine'
  | 'golden_chemistry'
  | 'keeper_counter_arm'
  | 'stoppage_soul'
  | 'phantom_first_touch'
  | 'iron_wall_bonus'
  | 'overdrive_capacitor'
  | 'volley_masters'
  | 'clutch_maestro'
  | 'thunder_tackle';

export interface RelicDef {
  id: RelicId;
  name: string;
  enName: string;
  icon: string;
  color: string;
  rarity: 'rare' | 'epic';
  description: string;
}

export interface FormationSlot {
  index: number;
  role: PlayerRole;
  label: string;
  x: number; // normalized 0..1 (left-to-right for home attacking right)
  y: number; // normalized 0..1 (top-to-bottom)
}

export interface FormationDef {
  id: FormationId;
  name: string;
  tagline: string;
  slots: FormationSlot[]; // 7 slots, index 0 = GK
  links: [number, number][]; // adjacency edges for chemistry links
}

export interface ChemistryLink {
  fromIndex: number;
  toIndex: number;
  strength: 1 | 2; // 1 = good, 2 = golden link
  label: string;
}

// ============================================================
// Live Match Engine State Types
// ============================================================

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'dribble'
  | 'kick_windup'
  | 'kick_strike'
  | 'slide_tackle'
  | 'header_jump'
  | 'gk_dive'
  | 'celebrate'
  | 'knockback';

export interface BallTrailPoint {
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
  alpha: number;
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number; // lateral Magnus spin (-1..1+ scale)
  rotAngle: number;
  ownerId: string | null;
  lastTouchTeam: TeamSide;
  lastTouchPlayerId: string | null;
  activeSkill: SkillId | null;
  shotPower: number; // 0..1 for visuals
  trail: BallTrailPoint[];
}

export interface Afterimage {
  x: number;
  y: number;
  facingX: number;
  action: PlayerAction;
  animFrame: number;
  alpha: number;
  color: string;
}

export interface PitchPlayerState {
  data: PlayerData;
  team: TeamSide;
  slotIndex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingX: number;
  facingY: number;
  stamina: number; // 0..100
  action: PlayerAction;
  actionTimer: number;
  animTime: number;
  cooldown: number; // tackle/pass/steal recovery
  skillCooldown: number;
  subBuffTimer: number; // >0 for super-sub aura
  clutchBuffTimer: number; // >0 for tactical call glow
  hasChemistryBonus: boolean;
  chemistryPartners: string[];
  afterimages: Afterimage[];
  goalsScored: number;
  assists: number;
  saves: number;
  tackles: number;
}

export type ClutchOptionId =
  | 'killer_through'
  | 'power_shot'
  | 'whipped_cross'
  | 'double_press'
  | 'offside_trap'
  | 'keeper_rush';

export interface ClutchOption {
  id: ClutchOptionId;
  hotkey: 'Q' | 'W' | 'E';
  title: string;
  subtitle: string;
  color: string;
  hintVector?: { fromX: number; fromY: number; toX: number; toY: number };
}

export interface ClutchPrompt {
  id: number;
  mode: 'attack' | 'defense';
  headline: string;
  playerName: string;
  timeRemaining: number; // real seconds
  duration: number;
  options: ClutchOption[];
}

export interface CutInState {
  active: boolean;
  player: PlayerData;
  team: TeamSide;
  kit: TeamKit;
  skillName: string;
  skillEnName: string;
  color: string;
  accent: string;
  timer: number;
  duration: number;
}

export interface GoalBannerState {
  active: boolean;
  scoringTeam: TeamSide;
  scorerName: string;
  scorerNickname: string;
  assistName?: string;
  minute: number;
  skillUsed?: string;
  timer: number;
  duration: number;
}

export interface CommentaryLine {
  id: number;
  minute: number;
  text: string;
  tone: 'normal' | 'hype' | 'goal' | 'tactic' | 'save';
}

export interface ReplayPlayerSnap {
  id: string;
  team: TeamSide;
  x: number;
  y: number;
  z: number;
  facingX: number;
  action: PlayerAction;
  animTime: number;
  subBuff: boolean;
  clutchBuff: boolean;
}

export interface ReplayFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  ballRot: number;
  activeSkill: SkillId | null;
  shotPower: number;
  players: ReplayPlayerSnap[];
  netLeftOffsets: number[];
  netRightOffsets: number[];
}

export type MatchPhase =
  | 'kickoff'
  | 'playing'
  | 'goal_celebration'
  | 'replay'
  | 'halftime'
  | 'pk_shootout'
  | 'fulltime';

export interface PkShotRecord {
  team: TeamSide;
  scored: boolean;
  shooterName: string;
}

export interface PkShootoutState {
  active: boolean;
  round: number;
  turn: TeamSide;
  phase: 'choose' | 'kicking' | 'result';
  homeScore: number;
  awayScore: number;
  history: PkShotRecord[];
  currentShooterName: string;
  currentKeeperName: string;
  chosenDir: 'left' | 'center' | 'right' | null;
  keeperDir: 'left' | 'center' | 'right' | null;
  resultText: string;
  timer: number;
}

export interface MatchStats {
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homeSkillsUsed: number;
  awaySkillsUsed: number;
  clutchSuccesses: number;
}

export interface MatchHudState {
  phase: MatchPhase;
  half: 1 | 2;
  minute: number;
  stoppageTime: number;
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  homeScore: number;
  awayScore: number;
  homeHype: number; // 0..100
  overdriveTimer: number; // >0 active
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeFormation: FormationId;
  speedMultiplier: 1 | 1.5 | 2;
  autoClutch: boolean;
  clutchPrompt: ClutchPrompt | null;
  commentary: CommentaryLine[];
  homeStarters: Array<{
    id: string;
    name: string;
    role: PlayerRole;
    stamina: number;
    goals: number;
    subBuff: boolean;
  }>;
  homeBench: PlayerData[];
  subsUsed: number;
  maxSubs: number;
  stats: MatchStats;
  pk: PkShootoutState | null;
  isReplaying: boolean;
  stadiumName: string;
  weatherLabel: string;
  mvpName: string;
  winner: TeamSide | null;
}

export interface MatchResult {
  winner: TeamSide;
  homeScore: number;
  awayScore: number;
  decidedByPk: boolean;
  pkHomeScore: number;
  pkAwayScore: number;
  mvpPlayerId: string;
  mvpName: string;
  stats: MatchStats;
  scorerSummary: Array<{ name: string; team: TeamSide; minute: number; skill?: string }>;
}
