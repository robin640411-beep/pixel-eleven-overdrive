export type SkillStyle = 'dunk' | 'shoot' | 'defense' | 'trick';

export type SkillId =
  // 🔥 暴扣系 (dunk) -> beats shoot
  | 'meteor_dunk'
  | 'titan_board'
  | 'poster_slam'
  | 'windmill_flight'
  // 🎯 遠射系 (shoot) -> beats defense
  | 'stepback_three'
  | 'fadeaway_crown'
  | 'logo_cannon'
  | 'catch_splash'
  // 🛡️ 封鎖系 (defense) -> beats trick
  | 'chasedown_block'
  | 'rip_steal'
  | 'rim_fortress'
  | 'perimeter_lock'
  // ⚡ 技巧系 (trick) -> beats dunk
  | 'ankle_breaker'
  | 'nolook_dime'
  | 'sky_alley_oop'
  | 'euro_phantom';

export type PassiveSkillId =
  | 'iron_lungs'
  | 'soul_partner'
  | 'sixth_microwave'
  | 'counter_master'
  | 'quick_fire'
  | 'clutch_mamba'
  | 'splash_radar'
  | 'lob_springs'
  | 'ankle_reaper'
  | 'block_party'
  | 'pickpocket_ace'
  | 'board_beast'
  | 'zone_reactor'
  | 'buzzer_ice'
  | 'pass_maestro'
  | 'duo_catalyst'
  | 'rim_intimidation'
  | 'fastbreak_turbo';

export interface PassiveSkillDef {
  id: PassiveSkillId;
  name: string;
  enName: string;
  icon: string;
  color: string;
  category: 'offense' | 'defense' | 'team' | 'growth';
  description: string;
}

export type InnateEffectKey =
  | 'first_step_burst'
  | 'sky_fire_dunk'
  | 'fortress_putback'
  | 'deep_nova_range'
  | 'laser_quick_catch'
  | 'court_vision_web'
  | 'viper_venom_cross'
  | 'mamba_clutch_zone'
  | 'diesel_rim_wreck'
  | 'pickpocket_ghost'
  | 'swat_dominion'
  | 'alley_architect'
  | 'euro_illusion'
  | 'iron_stamina_wall'
  | 'glass_vacuum'
  | 'duo_resonance';

export interface InnateTalent {
  id: string;
  name: string;
  kind: 'active' | 'passive';
  effect: InnateEffectKey;
  color: string;
  icon: string;
  desc1: string; // ★☆☆ Lv.1-2
  desc2: string; // ★★☆ Lv.3-5
  desc3: string; // ★★★ Lv.6+
}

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
  | 'flame_crown'
  | 'cornrows'
  | 'buzz_fade'
  | 'long_waves'
  | 'twin_tails'
  | 'mullet'
  | 'curtain_bangs'
  | 'braided_crown'
  | 'high_top'
  | 'side_shave'
  | 'samurai_bun';

export type HeadgearId =
  | 'none'
  | 'sport_headband'
  | 'ninja_bandana'
  | 'backwards_cap'
  | 'snapback_cap'
  | 'beanie'
  | 'bucket_hat'
  | 'sweat_band_duo'
  | 'king_crown'
  | 'cat_ears'
  | 'cyber_headphones'
  | 'durag'
  | 'sun_visor_cap';

export type EyewearId =
  | 'none'
  | 'rec_specs'
  | 'dark_shades'
  | 'cyber_visor'
  | 'round_glasses'
  | 'pixel_shades'
  | 'star_glasses'
  | 'pilot_aviators'
  | 'half_rim'
  | 'heart_shades';

export type FaceTrait =
  | 'none'
  | 'bandaid'
  | 'sunglasses'
  | 'goatee'
  | 'scar'
  | 'goggles'
  | 'earring'
  | 'mouthguard'
  | 'cheek_stripe'
  | 'nose_tape'
  | 'star_tattoo';

export type BodyBuild = 'lean' | 'athletic' | 'tank';

export type JerseyPattern = 'solid' | 'stripes' | 'trim' | 'sash' | 'flame';

export type CourtTheme =
  | 'underground'
  | 'sunset_cage'
  | 'neon_rooftop'
  | 'harbor_storm'
  | 'starlight_dome';

export type TeamSide = 'home' | 'away';

export interface PlayerStats {
  spd: number;
  sht: number;
  dnk: number;
  pas: number;
  def: number;
}

export interface AppearanceGene {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  headgear?: HeadgearId;
  eyewear?: EyewearId;
  accent: string;
  shoes: string;
  number: number;
  heightScale: number;
  gender?: 'male' | 'female';
  build?: BodyBuild;
  faceTrait?: FaceTrait;
}

export type SignatureMoveKind = 'dunk' | 'three' | 'pass' | 'cross' | 'steal' | 'block';

export interface PlayerData {
  id: string;
  name: string;
  nickname: string;
  role: PlayerRole;
  archetype: Archetype;
  stats: PlayerStats;
  skill: SkillId; // Primary / initial signature skill
  skills?: SkillId[]; // Up to 3 equipped counter skills active in match!
  learnableSkills?: SkillId[];
  passives?: PassiveSkillId[]; // Up to 3 personal passive skills!
  innate?: InnateTalent; // Unique personal talent (1★ -> 2★ -> 3★)!
  innateStars?: 1 | 2 | 3; // Active star tier in match
  signature?: { kind: SignatureMoveKind; id: number };
  appearance: AppearanceGene;
  rarity: 'core' | 'star' | 'legend';
  bio: string;
}

export interface SkillMeta {
  id: SkillId;
  style: SkillStyle;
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
  starters: PlayerData[];
  bench: PlayerData[];
}

export interface OpponentClub {
  round: number;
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
  starters: PlayerData[];
  bench: PlayerData[];
}

export interface ChemistryLink {
  fromIndex: number;
  toIndex: number;
  strength: 1 | 2;
  label: string;
}

// ============================================================
// Live 3v3 Full-Court Engine State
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
  shotWillMake: boolean;
  shotShooterId: string | null;
  activeSkill: SkillId | null;
  isOnFireBall: boolean;
  isBuzzerShot: boolean;
  dribblePhase: number;
  trail: BallTrailPoint[];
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
  slotIndex: number;
  equippedSkills: SkillId[];
  passives: PassiveSkillId[];
  innate: InnateTalent;
  innateStars: 1 | 2 | 3;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingX: number;
  facingY: number;
  stamina: number;
  action: PlayerAction;
  actionTimer: number;
  animTime: number;
  cooldown: number;
  skillCooldown: number;
  innateCooldown: number;
  streak: number;
  subBuffTimer: number;
  bondLevel: number;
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
  activeStealId: number | null;
  stealProgress: number;
  stealOriginX: number;
  stealOriginY: number;
  activeBlockId: number | null;
  blockProgress: number;
  blockOriginX: number;
  blockOriginY: number;
  activeDuoId: number | null;
  duoProgress: number;
  duoPartnerId: string | null;
  duoRole: 'lead' | 'partner' | null;
  duoStartX: number;
  duoStartY: number;
  chemistryPartners: string[];
  afterimages: Afterimage[];
  points: number;
  assists: number;
  rebounds: number;
  blocks: number;
  steals: number;
}

export interface CutInState {
  active: boolean;
  player: PlayerData;
  partner?: PlayerData;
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
  playType: 'DUNK' | 'ALLEY-OOP' | 'THREE' | 'SWISH' | 'BUZZER' | 'DUO';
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
  homeCounters: number;
  awayCounters: number;
  homeDuoCombos: number;
  awayDuoCombos: number;
  clutchSuccesses: number;
}

export interface MatchHudState {
  goalCount?: number;
  phase: MatchPhase;
  clockSec: number;
  shotClock: number;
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
  homeHype: number;
  overdriveTimer: number;
  speedMultiplier: 1 | 1.5 | 2;
  awayHype: number;
  awayOverdriveTimer: number;
  box: PlayerLine[];
  combos: AssistCombo[];
  commentary: CommentaryLine[];
  homeStarters: Array<{
    id: string;
    name: string;
    role: PlayerRole;
    stamina: number;
    points: number;
    streak: number;
    subBuff: boolean;
    skills: SkillId[];
    innateName: string;
    innateStars: 1 | 2 | 3;
    passives: PassiveSkillId[];
  }>;
  awayStarters: Array<{
    id: string;
    name: string;
    role: PlayerRole;
    skills: SkillId[];
    innateName: string;
    innateStars: 1 | 2 | 3;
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

export interface PlayerLine {
  id: string;
  points: number;
  assists: number;
  rebounds: number;
  blocks: number;
  steals: number;
}

export interface AssistCombo {
  from: string;
  to: string;
  count: number;
}

export interface MatchResult {
  box?: PlayerLine[];
  combos?: AssistCombo[];
  winner: TeamSide;
  homeScore: number;
  awayScore: number;
  wentOvertime: boolean;
  mvpPlayerId: string;
  mvpName: string;
  stats: MatchStats;
  highlights: Array<{ text: string; team: TeamSide }>;
}
