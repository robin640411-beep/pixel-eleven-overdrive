export type SkillId =
  | 'ankle_breaker'
  | 'meteor_dunk'
  | 'sky_alley_oop'
  | 'stepback_three'
  | 'nolook_dime'
  | 'chasedown_block'
  | 'fadeaway_crown'
  | 'titan_board';

export type Archetype =
  | 'slasher'
  | 'sharpshooter'
  | 'playmaker'
  | 'highflyer'
  | 'rim_protector'
  | 'iso_king';

export type PlayerRole = 'PG' | 'WING' | 'BIG';

export type HairStyle =
  | 'spiky'
  | 'headband'
  | 'mohawk'
  | 'ponytail'
  | 'twin_buns'
  | 'sleek_bob'
  | 'afro'
  | 'visor'
  | 'dreads'
  | 'slick'
  | 'bald_shine'
  | 'flame_crown';

export type FaceTrait =
  | 'none'
  | 'bandaid'
  | 'sunglasses'
  | 'goatee'
  | 'scar'
  | 'goggles'
  | 'earring'
  | 'mouthguard'
  | 'cheek_stripe';

export type BodyBuild = 'lean' | 'athletic' | 'tank';

export type JerseyPattern = 'solid' | 'stripes' | 'trim' | 'sash' | 'flame';

export type TacticStyle = 'pick_roll' | 'iso_hero' | 'splash_three' | 'lockdown_d';

export type CourtTheme =
  | 'sunset_cage'
  | 'neon_rooftop'
  | 'harbor_storm'
  | 'starlight_dome';

export type TeamSide = 'home' | 'away';

export interface PlayerStats {
  spd: number; // 速度/運球 1-99
  sht: number; // 投射/三分 1-99
  dnk: number; // 扣籃/終結 1-99
  pas: number; // 傳球/視野 1-99
  def: number; // 防守/火鍋 1-99
}

export interface AppearanceGene {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  accent: string; // headband/sleeve/visor color
  shoes: string;
  number: number;
  heightScale: number; // 0.94 (PG) .. 1.16 (BIG)
  gender?: 'male' | 'female';
  build?: BodyBuild;
  faceTrait?: FaceTrait;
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
  trim: string;
  pattern: JerseyPattern;
}

export interface ClubPreset {
  id: string;
  name: string;
  enName: string;
  motto: string;
  badgeColor: string;
  badgeAccent: string;
  kit: TeamKit;
  tactic: TacticStyle;
  starters: PlayerData[]; // length 3: [PG, WING, BIG]
  bench: PlayerData[]; // length 2
}

export interface OpponentClub {
  round: number; // 1..4
  stageName: string;
  court: CourtTheme;
  courtName: string;
  weatherLabel: string;
  name: string;
  enName: string;
  subtitle: string;
  styleNote: string;
  aceQuote: string;
  kit: TeamKit;
  tactic: TacticStyle;
  starters: PlayerData[]; // length 3
  bench: PlayerData[];
}

export type RelicId =
  | 'nba_jam_fire'
  | 'lob_city_wires'
  | 'splash_brothers'
  | 'ankle_reaper'
  | 'block_party'
  | 'clutch_mamba'
  | 'pick_roll_wall'
  | 'glass_cleaner'
  | 'zone_capacitor'
  | 'bench_microwave'
  | 'triangle_gold'
  | 'buzzer_aura';

export interface RelicDef {
  id: RelicId;
  name: string;
  enName: string;
  icon: string;
  color: string;
  rarity: 'rare' | 'epic';
  description: string;
}

export interface ChemistryLink {
  fromIndex: number;
  toIndex: number;
  strength: 1 | 2;
  label: string;
}

// ============================================================
// Live 3v3 Half-Court Engine State
// ============================================================

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'dribble'
  | 'crossover'
  | 'screen_set'
  | 'jump_shot'
  | 'dunk_flight'
  | 'block_jump'
  | 'steal_swipe'
  | 'ankle_broken'
  | 'celebrate';

export interface BallTrailPoint {
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
  alpha: number;
}

export type BallFlightMode = 'held' | 'pass' | 'alley_oop' | 'shot' | 'rebound' | 'loose';

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotAngle: number;
  ownerId: string | null;
  lastTouchTeam: TeamSide;
  lastTouchPlayerId: string | null;
  flightMode: BallFlightMode;
  targetPlayerId: string | null;
  shotValue: 2 | 3;
  shotWillMake: boolean; // calculated with real physics + blockability!
  shotShooterId: string | null;
  activeSkill: SkillId | null;
  isOnFireBall: boolean;
  isBuzzerShot: boolean;
  dribblePhase: number;
  trail: BallTrailPoint[];
  // Custom 30 Three-Point, 40 Crossover & 20 Pass Choreography Fields
  activeThreeId?: number | null;
  activePassId?: number | null;
  shotStartX?: number;
  shotStartY?: number;
  shotStartZ?: number;
  shotTargetX?: number;
  shotTargetY?: number;
  shotTargetZ?: number;
  shotFlightDur?: number;
  shotElapsed?: number;
  ballScale?: number;
  ballVisible?: boolean;
  tetherFrom?: { x: number; y: number; z: number } | null;
  portalEntry?: { x: number; y: number; z: number; alpha: number } | null;
  portalExit?: { x: number; y: number; z: number; alpha: number } | null;
}

export interface Afterimage {
  x: number;
  y: number;
  z: number;
  facingX: number;
  action: PlayerAction;
  alpha: number;
  color: string;
}

export interface CourtPlayerState {
  data: PlayerData;
  team: TeamSide;
  slotIndex: number; // 0=PG, 1=WING, 2=BIG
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
  cooldown: number;
  skillCooldown: number;
  streak: number; // 0..3+ (2=blue heat, 3+=ON FIRE!)
  subBuffTimer: number;
  clutchBuffTimer: number;
  dunkTargetX: number;
  dunkTargetY: number;
  dunkStartX: number;
  dunkStartY: number;
  dunkProgress: number;
  dunkSkill: SkillId | null;
  activeDunkId: number | null;
  dunkBodyRotation: number;
  dunkSpinScaleX: number;
  dunkBallScale: number;
  rimHangTimer: number;
  // 40-Crossover & 30-Three-Point Choreography States
  activeCrossoverId: number | null;
  crossoverProgress: number;
  crossoverStartX: number;
  crossoverStartY: number;
  crossoverVictimId: string | null;
  crossoverVictimX: number;
  crossoverVictimY: number;
  activeThreeReleaseId: number | null;
  threeReleaseProgress: number;
  threeOriginX: number;
  threeOriginY: number;
  activePassReleaseId: number | null;
  passReleaseProgress: number;
  chemistryPartners: string[];
  afterimages: Afterimage[];
  points: number;
  assists: number;
  rebounds: number;
  blocks: number;
  steals: number;
}

export type ClutchOptionId =
  | 'alley_oop'
  | 'stepback_3'
  | 'ankle_iso'
  | 'rip_steal'
  | 'close_out'
  | 'block_party';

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
  mode: 'offense' | 'defense';
  headline: string;
  playerName: string;
  timeRemaining: number;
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

export interface ScoreBannerState {
  active: boolean;
  scoringTeam: TeamSide;
  scorerName: string;
  scorerNickname: string;
  pointsAdded: 2 | 3;
  playType: 'DUNK' | 'ALLEY-OOP' | 'THREE' | 'SWISH' | 'BUZZER';
  skillUsed?: string;
  dunkCode?: string;
  dunkName?: string;
  dunkEnName?: string;
  isNewDunkUnlock?: boolean;
  isOnFire: boolean;
  timer: number;
  duration: number;
}

export interface CommentaryLine {
  id: number;
  clockLabel: string;
  text: string;
  tone: 'normal' | 'hype' | 'score' | 'defense' | 'fire';
}

export type MatchPhase =
  | 'tipoff'
  | 'playing'
  | 'check_ball'
  | 'score_celebration'
  | 'overtime_intro'
  | 'fulltime';

export interface MatchStats {
  homeFgMade: number;
  homeFgAtt: number;
  home3Made: number;
  home3Att: number;
  homeDunks: number;
  homeBlocks: number;
  homeSteals: number;
  awayFgMade: number;
  awayFgAtt: number;
  away3Made: number;
  away3Att: number;
  awayDunks: number;
  awayBlocks: number;
  homeSkillsUsed: number;
  awaySkillsUsed: number;
  clutchSuccesses: number;
}

export interface MatchHudState {
  phase: MatchPhase;
  clockSec: number; // counts down from 150 to 0
  shotClock: number; // 12s countdown
  isOvertime: boolean;
  targetScore: number;
  offenseTeam: TeamSide;
  needsClearArc: boolean;
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  homeScore: number;
  awayScore: number;
  homeHype: number; // 0..100
  overdriveTimer: number;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  speedMultiplier: 1 | 1.5 | 2;
  autoClutch: boolean;
  clutchPrompt: ClutchPrompt | null;
  commentary: CommentaryLine[];
  homeStarters: Array<{
    id: string;
    name: string;
    role: PlayerRole;
    stamina: number;
    points: number;
    streak: number;
    subBuff: boolean;
  }>;
  homeBench: PlayerData[];
  subsUsed: number;
  maxSubs: number;
  stats: MatchStats;
  courtName: string;
  weatherLabel: string;
  mvpName: string;
  winner: TeamSide | null;
}

export interface MatchResult {
  winner: TeamSide;
  homeScore: number;
  awayScore: number;
  wentOvertime: boolean;
  mvpPlayerId: string;
  mvpName: string;
  stats: MatchStats;
  highlights: Array<{ text: string; team: TeamSide }>;
}
