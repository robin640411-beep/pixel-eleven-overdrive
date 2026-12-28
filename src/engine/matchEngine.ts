import {
  computeChemistryLinks,
  getEquippedSkills,
  SKILL_META,
  STYLE_META,
} from '../game/data/formations';
import type {
  AssistCombo,
  BallState,
  CommentaryLine,
  CourtPlayerState,
  CourtTheme,
  CutInState,
  MatchHudState,
  MatchPhase,
  MatchResult,
  MatchStats,
  PlayerData,
  PlayerLine,
  RelicId,
  ScoreBannerState,
  SkillId,
  SkillStyle,
  TeamKit,
  TeamSide,
} from '../game/types';
import { getEffectiveStat, hasSkill, isPlayerOnFire, stepBasketballAI, type CounterOutcome } from './ai';
import {
  COURT_H,
  COURT_W,
  getAttackDir,
  getOwnHoopX,
  getTargetHoopX,
  HOOP_Y,
  LEFT_HOOP_X,
  MATCH_CLOCK_SEC,
  RIM_Z,
  SHOT_CLOCK_SEC,
  SIM_DT,
  TARGET_SCORE,
} from './constants';
import {
  getCrossoverById,
  pickRandomCrossover,
  recordUnlockedCrossover,
  type CrossoverBallTrick,
} from './crossoverCatalog';
import {
  getDunkById,
  pickRandomDunk,
  type DunkImpactFinish,
  type DunkMoveDef,
} from './dunkCatalog';
import { getPassById, pickRandomPass, recordUnlockedPass } from './passCatalog';
import {
  getThreeById,
  pickRandomThree,
  recordUnlockedThree,
  type ThreeMoveDef,
  type ThreeSwishFinish,
} from './threeCatalog';
import {
  createHoopSpring,
  launchBallisticArc,
  stepBasketballPhysics,
  stepHoopSpring,
  triggerRimDunkImpulse,
  type HoopSpringState,
} from './physics';

const DUNK_UNLOCK_KEY = 'street_hoops_3v3_unlocked_dunks_v1';

export function loadUnlockedDunkIds(): number[] {
  try {
    const raw = localStorage.getItem(DUNK_UNLOCK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function recordUnlockedDunk(id: number): boolean {
  try {
    const existing = new Set(loadUnlockedDunkIds());
    if (existing.has(id)) return false;
    existing.add(id);
    localStorage.setItem(DUNK_UNLOCK_KEY, JSON.stringify([...existing].sort((a, b) => a - b)));
    return true;
  } catch {
    return false;
  }
}

export type EngineVisualEvent =
  | { type: 'dribble_bounce'; x: number; y: number }
  | {
      type: 'pass_beam';
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      color: string;
      isAlleyOop: boolean;
      passCode?: string;
      passName?: string;
    }
  | {
      type: 'shot_release';
      x: number;
      y: number;
      isThree: boolean;
      skill: SkillId | null;
      isOnFire: boolean;
      threeCode?: string;
      threeName?: string;
      trailColor?: string;
    }
  | {
      type: 'dunk_slam';
      hoopSide: 'left' | 'right';
      x: number;
      y: number;
      skill: SkillId | null;
      isAlleyOop: boolean;
      isOnFire: boolean;
      dunkId: number;
      dunkCode: string;
      dunkName: string;
      impact: DunkImpactFinish;
      trailColor: string;
      accentColor: string;
    }
  | {
      type: 'swish';
      hoopSide: 'left' | 'right';
      x: number;
      y: number;
      points: 2 | 3;
      isOnFire: boolean;
      threeCode?: string;
      threeName?: string;
      swishFinish?: ThreeSwishFinish;
      trailColor?: string;
      accentColor?: string;
    }
  | { type: 'rim_clang'; hoopSide: 'left' | 'right'; x: number; y: number }
  | { type: 'block_swat'; x: number; y: number; isSkill: boolean }
  | {
      type: 'ankle_broken';
      x: number;
      y: number;
      moveCode?: string;
      moveName?: string;
      ballTrick?: CrossoverBallTrick;
      trailColor?: string;
      accentColor?: string;
    }
  | { type: 'steal'; x: number; y: number }
  | {
      type: 'skill_counter';
      x: number;
      y: number;
      winnerTeam: TeamSide;
      winnerStyle: SkillStyle;
      loserStyle: SkillStyle;
      label: string;
      color: string;
    }
  | { type: 'buzzer'; kind: 'start' | 'shot_clock' | 'overtime' | 'final' }
  | { type: 'overdrive'; team: TeamSide }
  | { type: 'clutch_trigger'; mode: 'offense' | 'defense' }
  | { type: 'clutch_resolve'; label: string; color: string }
  | { type: 'camera_shake'; trauma: number };

export interface MatchConfig {
  goal?: {
    name: string;
    text: string;
    target: number;
    count: (result: MatchResult, sub?: string) => number;
  };
  rotation?: { outId: string; inId: string };
  bonds?: Array<{ a: string; b: string; level: number }>;
  homeName: string;
  awayName: string;
  homeKit: TeamKit;
  awayKit: TeamKit;
  homeStarters: PlayerData[];
  homeBench: PlayerData[];
  awayStarters: PlayerData[];
  homeRelics: RelicId[];
  court: CourtTheme;
  courtName: string;
  weatherLabel: string;
}

export class MatchEngine {
  readonly config: MatchConfig;
  readonly homeRelics: Set<RelicId>;

  phase: MatchPhase = 'tipoff';
  clockSec = MATCH_CLOCK_SEC;
  shotClock = SHOT_CLOCK_SEC;
  isOvertime = false;

  homeScore = 0;
  awayScore = 0;
  homeHype = 15;
  awayHype = 15;
  overdriveTimer = 0;
  awayOverdriveTimer = 0;

  offenseTeam: TeamSide = 'home';
  speedMultiplier: 1 | 1.5 | 2 = 1;

  ball: BallState;
  players: CourtPlayerState[] = [];
  homeBench: PlayerData[];
  subsUsed = 0;
  private readonly participants: CourtPlayerState[] = [];
  private readonly combos: AssistCombo[] = [];

  leftHoop: HoopSpringState = createHoopSpring();
  rightHoop: HoopSpringState = createHoopSpring();

  hitStopTimer = 0;
  cutIn: CutInState | null = null;
  scoreBanner: ScoreBannerState | null = null;
  private cutInCooldown = 0;
  private lastPassWasNoLook: Record<TeamSide, boolean> = { home: false, away: false };

  private nextInboundTeam: TeamSide = 'away';
  phaseTimer = 0.75;

  commentary: CommentaryLine[] = [];
  private nextCommentaryId = 1;
  stats: MatchStats = {
    homeFgMade: 0,
    homeFgAtt: 0,
    home3Made: 0,
    home3Att: 0,
    homeDunks: 0,
    homeBlocks: 0,
    homeSteals: 0,
    awayFgMade: 0,
    awayFgAtt: 0,
    away3Made: 0,
    away3Att: 0,
    awayDunks: 0,
    awayBlocks: 0,
    homeSkillsUsed: 0,
    awaySkillsUsed: 0,
    homeCounters: 0,
    awayCounters: 0,
    clutchSuccesses: 0,
  };
  highlights: Array<{ text: string; team: TeamSide }> = [];
  lastPasserIdByTeam: Record<TeamSide, string | null> = { home: null, away: null };
  private readonly tipoff: TeamSide = Math.random() < 0.5 ? 'home' : 'away';
  private simTime = 0;
  private accumulator = 0;
  private lastBuzzerTriggered = false;

  events: EngineVisualEvent[] = [];

  constructor(config: MatchConfig) {
    this.config = config;
    this.homeRelics = new Set(config.homeRelics);
    this.homeBench = [...config.homeBench];

    if (this.homeRelics.has('zone_capacitor')) this.homeHype = 40;

    this.ball = this.createFreshBall();
    this.spawnPlayers();
    this.setupTipoffPositions(this.tipoff);
    this.addCommentary(
      `歡迎來到${config.courtName}！全場 3v3 特技互剋搶 ${TARGET_SCORE} 分大戰開跳！`,
      'hype',
    );
  }

  private createFreshBall(): BallState {
    return {
      x: COURT_W / 2,
      y: HOOP_Y,
      z: 24,
      vx: 0,
      vy: 0,
      vz: 0,
      rotAngle: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: null,
      flightMode: 'held',
      targetPlayerId: null,
      shotValue: 2,
      shotWillMake: false,
      shotShooterId: null,
      activeSkill: null,
      isOnFireBall: false,
      isBuzzerShot: false,
      dribblePhase: 0,
      trail: [],
      activeThreeId: null,
      activePassId: null,
      ballScale: 1,
      ballVisible: true,
      tetherFrom: null,
      portalEntry: null,
      portalExit: null,
    };
  }

  private spawnPlayers(): void {
    const ownIds = new Set([...this.config.homeStarters, ...this.homeBench].map((p) => p.id));
    const away = this.config.awayStarters.map((p) => (ownIds.has(p.id) ? { ...p, id: 'away:' + p.id } : p));
    this.players = [
      ...this.config.homeStarters.map((data, idx) => this.createCourtPlayer(data, 'home', idx)),
      ...away.map((data, idx) => this.createCourtPlayer(data, 'away', idx)),
    ];
    this.participants.push(...this.players);
    this.refreshChemistry('home');
    this.refreshChemistry('away');
  }

  private bondLevel(a: string, b: string): number {
    const link = this.config.bonds?.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a));
    return link ? Math.max(0, Math.min(3, Math.trunc(link.level))) : 0;
  }

  private refreshChemistry(team: TeamSide): void {
    const lineup = this.players.filter((p) => p.team === team);
    for (const p of lineup) p.chemistryPartners = [];
    for (const { fromIndex, toIndex } of computeChemistryLinks(lineup.map((p) => p.data))) {
      const a = lineup[fromIndex];
      const b = lineup[toIndex];
      a.chemistryPartners.push(b.data.id);
      b.chemistryPartners.push(a.data.id);
    }
    if (team === 'home') {
      for (const a of lineup) {
        for (const b of lineup) {
          if (a !== b && this.bondLevel(a.data.id, b.data.id) && !a.chemistryPartners.includes(b.data.id)) {
            a.chemistryPartners.push(b.data.id);
          }
        }
      }
    }
  }

  private resetAssist(): void {
    this.lastPasserIdByTeam.home = this.lastPasserIdByTeam.away = null;
    this.lastPassWasNoLook.home = this.lastPassWasNoLook.away = false;
    for (const p of this.players) p.bondLevel = 0;
  }

  private createCourtPlayer(
    data: PlayerData,
    team: TeamSide,
    slotIndex: number,
  ): CourtPlayerState {
    return {
      data,
      team,
      slotIndex,
      equippedSkills: getEquippedSkills(data),
      x: COURT_W / 2,
      y: HOOP_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingX: getAttackDir(team),
      facingY: 0,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      animTime: Math.random() * 2,
      cooldown: 0,
      skillCooldown: 0,
      streak: 0,
      subBuffTimer: 0,
      bondLevel: 0,
      dunkTargetX: getTargetHoopX(team),
      dunkTargetY: HOOP_Y,
      dunkStartX: COURT_W / 2,
      dunkStartY: HOOP_Y,
      dunkProgress: 0,
      dunkSkill: null,
      activeDunkId: null,
      dunkBodyRotation: 0,
      dunkSpinScaleX: 1,
      dunkBallScale: 1,
      rimHangTimer: 0,
      activeCrossoverId: null,
      crossoverProgress: 0,
      crossoverStartX: COURT_W / 2,
      crossoverStartY: HOOP_Y,
      crossoverVictimId: null,
      crossoverVictimX: COURT_W / 2,
      crossoverVictimY: HOOP_Y,
      activeThreeReleaseId: null,
      threeReleaseProgress: 0,
      threeOriginX: COURT_W / 2,
      threeOriginY: HOOP_Y,
      activePassReleaseId: null,
      passReleaseProgress: 0,
      chemistryPartners: [],
      afterimages: [],
      points: 0,
      assists: 0,
      rebounds: 0,
      blocks: 0,
      steals: 0,
    };
  }

  private setupTipoffPositions(offense: TeamSide): void {
    this.resetAssist();
    this.offenseTeam = offense;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball = this.createFreshBall();
    this.ball.lastTouchTeam = offense;

    for (const p of this.players) {
      const dir = getAttackDir(p.team);
      const offsetX = p.slotIndex === 0 ? 55 : p.slotIndex === 1 ? 125 : 185;
      p.x = COURT_W / 2 - dir * offsetX;
      p.y = p.slotIndex === 0 ? HOOP_Y : p.slotIndex === 1 ? 92 : COURT_H - 92;
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.facingX = dir;
      p.action = 'idle';
      p.actionTimer = 0;
      p.rimHangTimer = 0;
      p.activeCrossoverId = null;
      p.activeThreeReleaseId = null;
      p.activePassReleaseId = null;
      p.dunkBodyRotation = 0;
      p.dunkSpinScaleX = 1;
      p.cooldown = 0.25;
      p.afterimages = [];
    }

    const pg = this.players.find((p) => p.team === offense && p.slotIndex === 0) ?? this.players[0];
    this.ball.ownerId = pg.data.id;
    this.ball.lastTouchPlayerId = pg.data.id;
    this.ball.x = pg.x + getAttackDir(offense) * 14;
    this.ball.y = pg.y;
  }

  private setupFastInbound(offense: TeamSide): void {
    this.resetAssist();
    this.offenseTeam = offense;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball = this.createFreshBall();
    this.ball.lastTouchTeam = offense;

    const dir = getAttackDir(offense);
    const ownX = getOwnHoopX(offense);
    const oppX = getTargetHoopX(offense);

    for (const p of this.players) {
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.action = 'idle';
      p.actionTimer = 0;
      p.rimHangTimer = 0;
      p.activeCrossoverId = null;
      p.activeThreeReleaseId = null;
      p.activePassReleaseId = null;
      p.dunkBodyRotation = 0;
      p.dunkSpinScaleX = 1;
      p.cooldown = 0.22;
      p.afterimages = [];

      if (p.team === offense) {
        p.x = p.slotIndex === 0 ? ownX + dir * 75 : p.slotIndex === 1 ? ownX + dir * 240 : ownX + dir * 320;
        p.y = p.slotIndex === 0 ? HOOP_Y : p.slotIndex === 1 ? 82 : COURT_H - 82;
        p.facingX = dir;
      } else {
        p.x = p.slotIndex === 0 ? COURT_W / 2 : p.slotIndex === 1 ? oppX - dir * 240 : oppX - dir * 135;
        p.y = p.slotIndex === 0 ? HOOP_Y : p.slotIndex === 1 ? 115 : COURT_H - 115;
        p.facingX = -dir;
      }
    }

    const pg = this.players.find((p) => p.team === offense && p.slotIndex === 0) ?? this.players[0];
    this.ball.ownerId = pg.data.id;
    this.ball.lastTouchPlayerId = pg.data.id;
    this.ball.x = pg.x + dir * 14;
    this.ball.y = pg.y;
  }

  // ============================================================
  // Spectator playback and automatic team decisions
  // ============================================================

  setSpeed(speed: 1 | 1.5 | 2): void {
    this.speedMultiplier = speed;
  }

  get anyZone(): boolean {
    return this.overdriveTimer > 0 || this.awayOverdriveTimer > 0;
  }

  inZone(team: TeamSide): boolean {
    return (team === 'home' ? this.overdriveTimer : this.awayOverdriveTimer) > 0;
  }

  private startZone(team: TeamSide): void {
    const home = team === 'home';
    if (this.inZone(team) || (home ? this.homeHype : this.awayHype) < 100) return;
    if (home) {
      this.homeHype = 0;
      this.overdriveTimer = this.homeRelics.has('zone_capacitor') ? 16 : 12;
    } else {
      this.awayHype = 0;
      this.awayOverdriveTimer = 12;
    }
    for (const p of this.players) {
      if (p.team === team) {
        p.skillCooldown = 0;
        p.stamina = 100;
      }
    }
    this.events.push({ type: 'overdrive', team });
    this.events.push({ type: 'camera_shake', trauma: 0.72 });
    const name = home ? this.config.homeName : this.config.awayName;
    this.addCommentary(`🔥 ${name} 全隊覺醒！進入 ZONE，體力全滿、特技冷卻歸零！`, 'fire');
  }

  private rotateAtDeadBall(): void {
    const swap = this.config.rotation;
    if (!swap || this.subsUsed || Math.max(this.homeScore, this.awayScore) < 11) return;
    const benchIndex = this.homeBench.findIndex((p) => p.id === swap.inId);
    const idx = this.players.findIndex((p) => p.team === 'home' && p.data.id === swap.outId);
    if (benchIndex < 0 || idx < 0) return;
    const [benchPlayer] = this.homeBench.splice(benchIndex, 1);
    const outgoing = this.players[idx];
    const incoming = this.createCourtPlayer(benchPlayer, 'home', outgoing.slotIndex);
    incoming.subBuffTimer = this.homeRelics.has('bench_microwave') ? 30 : 20;
    if (this.homeRelics.has('bench_microwave')) incoming.streak = 2;

    this.players[idx] = incoming;
    this.participants.push(incoming);
    this.refreshChemistry('home');
    this.subsUsed++;
    this.triggerCutIn(benchPlayer, 'home', '超級第六人登場', 'MICROWAVE SUB', '#facc15', '#fef08a', true);
    this.addCommentary(`🔄 預定輪替！${benchPlayer.name} 替換 ${outgoing.data.name} 登場！`, 'hype');
  }

  private triggerSkillCounter(
    winner: CourtPlayerState,
    loser: CourtPlayerState | null,
    winnerStyle: SkillStyle,
  ): void {
    const meta = STYLE_META[winnerStyle];
    const loserStyle = meta.beats;
    const loserMeta = STYLE_META[loserStyle];
    if (winner.team === 'home') this.stats.homeCounters++;
    else this.stats.awayCounters++;

    const bonusHype = winner.data.counterBonus ? 14 : 8;
    this.addHype(winner.team, bonusHype);

    const label = `${meta.icon} ${meta.short}剋${loserMeta.short}!!`;
    this.events.push({
      type: 'skill_counter',
      x: winner.x,
      y: winner.y,
      winnerTeam: winner.team,
      winnerStyle,
      loserStyle,
      label,
      color: meta.color,
    });
    this.addCommentary(
      `⚡ 特技互剋！${winner.data.name}【${meta.name}】壓制 ${loser ? `${loser.data.name}【${loserMeta.name}】` : `對手【${loserMeta.name}】`}！`,
      'hype',
    );
  }

  // ============================================================
  // Main Loop
  // ============================================================

  update(realDt: number): void {
    const clampedDt = Math.min(0.05, realDt);

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - clampedDt);
      return;
    }

    if (this.cutIn && this.cutIn.active) {
      this.cutIn.timer -= clampedDt;
      if (this.cutIn.timer <= 0) this.cutIn = null;
    }

    if (this.scoreBanner && this.scoreBanner.active) {
      this.scoreBanner.timer -= clampedDt;
      if (this.scoreBanner.timer <= 0) this.scoreBanner = null;
    }

    if (this.phase === 'fulltime') return;

    const buzzerSlow =
      this.ball.flightMode === 'shot' &&
      (this.ball.isBuzzerShot ||
        this.isOvertime ||
        (this.clockSec <= 8 && Math.abs(this.homeScore - this.awayScore) <= 3));

    const timeScale =
      this.cutIn && this.cutIn.active
        ? 0.18
        : buzzerSlow
          ? 0.42
          : this.phase === 'score_celebration'
            ? 0.72
            : this.speedMultiplier;

    this.stepAccumulated(clampedDt * timeScale);
  }

  private stepAccumulated(scaledDt: number): void {
    this.accumulator += scaledDt;
    let guard = 0;
    while (this.accumulator >= SIM_DT && guard < 8) {
      this.stepSimulation(SIM_DT);
      this.accumulator -= SIM_DT;
      guard++;
    }
  }

  stepSimulation(dt: number): void {
    this.simTime += dt;
    stepHoopSpring(this.leftHoop, dt);
    stepHoopSpring(this.rightHoop, dt);

    if (this.phase === 'tipoff' || this.phase === 'check_ball' || this.phase === 'overtime_intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const wasTip = this.phase === 'tipoff';
        this.phase = 'playing';
        if (wasTip) this.events.push({ type: 'buzzer', kind: 'start' });
      }
      return;
    }

    if (this.phase === 'score_celebration') {
      stepBasketballPhysics(this.ball, dt, this.leftHoop, this.rightHoop, this.offenseTeam);
      for (const p of this.players) {
        p.animTime += dt;
        if (p.rimHangTimer > 0) {
          p.rimHangTimer = Math.max(0, p.rimHangTimer - dt);
          p.x = getTargetHoopX(p.team) - getAttackDir(p.team) * 8;
          p.y = HOOP_Y;
          p.z = 56 + Math.sin(p.animTime * 16) * 4;
          continue;
        }
        if (p.action === 'celebrate') p.vz = p.z <= 0 ? 110 : p.vz - 520 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
      }
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.finishPostScoreTransition();
      return;
    }

    if (this.phase !== 'playing') return;

    if (!this.isOvertime) this.clockSec = Math.max(0, this.clockSec - dt);
    this.shotClock = Math.max(0, this.shotClock - dt);

    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.awayOverdriveTimer > 0) this.awayOverdriveTimer = Math.max(0, this.awayOverdriveTimer - dt);
    this.startZone('home');
    this.startZone('away');
    if (this.cutInCooldown > 0) this.cutInCooldown = Math.max(0, this.cutInCooldown - dt);

    if (this.shotClock <= 0 && this.ball.flightMode !== 'shot') {
      this.events.push({ type: 'buzzer', kind: 'shot_clock' });
      const nextOff: TeamSide = this.offenseTeam === 'home' ? 'away' : 'home';
      this.addCommentary(`⏱️ ${SHOT_CLOCK_SEC} 秒進攻違例！交換球權快攻！`, 'defense');
      this.setupFastInbound(nextOff);
      this.phase = 'check_ball';
      this.phaseTimer = 0.4;
      return;
    }

    stepBasketballAI(
      {
        ball: this.ball,
        players: this.players,
        offenseTeam: this.offenseTeam,
        shotClock: this.shotClock,
        clockSec: this.clockSec,
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        homeRelics: this.homeRelics,
        homeOverdrive: this.inZone('home'),
        awayOverdrive: this.inZone('away'),
        onShoot: (s, is3, skill, fade, def, counter) => this.executeShoot(s, is3, skill, fade, def, counter),
        onStartDunk: (d, skill, def, counter) => this.executeStartDunk(d, skill, def, counter),
        onCompleteDunk: (d) => this.executeCompleteDunk(d),
        onPass: (p, r, skill, oop, gold) => this.executePass(p, r, skill, oop, gold),
        onAnkleBreaker: (d, v, skill, counter) => this.executeAnkleBreaker(d, v, skill, counter),
        onSteal: (s, v, skill, counter) => this.executeSteal(s, v, skill, counter),
        onBlock: (b, s, skill, counter) => this.executeBlock(b, s, skill, counter),
        onRebound: (r, putback) => this.executeRebound(r, putback),
        onReceivePass: (r, oop) => this.executeReceivePass(r, oop),
      },
      dt,
      this.simTime,
    );

    if (this.phase !== 'playing') return;

    const phys = stepBasketballPhysics(
      this.ball,
      dt,
      this.leftHoop,
      this.rightHoop,
      this.offenseTeam,
    );
    if (phys.floorBounce) {
      this.events.push({ type: 'dribble_bounce', x: phys.floorBounce.x, y: phys.floorBounce.y });
    }
    if (phys.rimMissed && phys.hoopSide) {
      const hx = phys.hoopSide === 'left' ? LEFT_HOOP_X : COURT_W - LEFT_HOOP_X;
      this.events.push({ type: 'rim_clang', hoopSide: phys.hoopSide, x: hx, y: HOOP_Y });
      this.events.push({ type: 'camera_shake', trauma: 0.25 });
      const shooter = this.players.find((p) => p.data.id === this.ball.shotShooterId);
      if (shooter) shooter.streak = 0;
      this.resetAssist();
      this.addCommentary(`💥 噹！打鐵彈框，籃下瘋狂爭搶籃板！`, 'normal');
    }
    if (phys.madeBasket && phys.hoopSide) {
      const shooter =
        this.players.find((p) => p.data.id === this.ball.shotShooterId) ??
        this.players.find((p) => p.team === this.offenseTeam)!;
      const playType = this.ball.isBuzzerShot
        ? 'BUZZER'
        : this.ball.shotValue === 3
          ? 'THREE'
          : 'SWISH';
      const threeDef =
        this.ball.activeThreeId != null ? getThreeById(this.ball.activeThreeId) : undefined;
      this.ball.activeThreeId = null;
      this.handleBasketScored(
        shooter,
        this.ball.shotValue,
        playType,
        this.ball.activeSkill,
        phys.hoopSide,
        undefined,
        threeDef,
      );
      return;
    }

    if (!this.isOvertime && this.clockSec <= 0 && this.ball.flightMode !== 'shot') {
      if (this.homeScore === this.awayScore) {
        this.isOvertime = true;
        this.phase = 'overtime_intro';
        this.phaseTimer = 1.0;
        this.events.push({ type: 'buzzer', kind: 'overtime' });
        this.setupTipoffPositions(this.tipoff === 'home' ? 'away' : 'home');
        this.addCommentary(`🔥 讀秒戰平！進入【黃金絕殺加時賽】——先進球者奪勝！`, 'fire');
      } else {
        this.phase = 'fulltime';
        this.events.push({ type: 'buzzer', kind: 'final' });
        this.addCommentary(`🏁 終場蜂鳴器響起！最終比分 ${this.homeScore} : ${this.awayScore}！`, 'score');
      }
    }
  }

  // ============================================================
  // Action Executions (With Live 4-Way Skill Counter!)
  // ============================================================

  private executeShoot(
    shooter: CourtPlayerState,
    isThree: boolean,
    skill: SkillId | null,
    isFadeaway: boolean,
    defender: CourtPlayerState | null,
    counterOutcome: CounterOutcome,
  ): void {
    const targetHoopX = getTargetHoopX(shooter.team);
    const shtStat = getEffectiveStat(shooter, 'sht', ctxLike(this));
    const nearestDefDist = defender ? Math.hypot(defender.x - shooter.x, defender.y - shooter.y) : 160;
    const hasClamp = defender != null && hasSkill(defender, 'perimeter_lock');
    const hasFortress = defender != null && !isThree && hasSkill(defender, 'rim_fortress');

    let contestPenalty =
      nearestDefDist < 34 ? (isFadeaway ? 0.08 : 0.22) : nearestDefDist < 54 ? 0.08 : 0;
    if (hasClamp && nearestDefDist < 54) contestPenalty += 0.1;
    if (hasFortress && nearestDefDist < 60) contestPenalty += 0.12;

    const isOnFire = isPlayerOnFire(shooter, this.homeRelics);
    const hasSplashRelic = shooter.team === 'home' && isThree && this.homeRelics.has('splash_brothers');
    const hasBuzzerRelic = shooter.team === 'home' && this.shotClock <= 4 && this.homeRelics.has('buzzer_aura');
    const hasTriRelic =
      shooter.team === 'home' &&
      this.homeRelics.has('triangle_gold') &&
      this.lastPasserIdByTeam.home !== null &&
      shooter.chemistryPartners.includes(this.lastPasserIdByTeam.home);
    const catchSplashBonus =
      hasSkill(shooter, 'catch_splash') && this.lastPasserIdByTeam[shooter.team] !== null ? 0.15 : 0;
    const noLookBonus = this.lastPassWasNoLook[shooter.team] ? 0.14 : 0;

    // 4-Way Skill Counter: 🎯 Shoot beats 🛡️ Defense (+18% & halves contest), weak vs 🔥 Dunk (-12%)!
    let counterMod = 0;
    if (counterOutcome === 'counter') {
      counterMod = 0.18;
      contestPenalty *= 0.45;
      this.triggerSkillCounter(shooter, defender, 'shoot');
    } else if (counterOutcome === 'countered' && defender && nearestDefDist < 72) {
      counterMod = -0.12;
      this.triggerSkillCounter(defender, shooter, 'dunk');
    }

    const baseProb = (isThree ? 0.38 : 0.55) + (shtStat - 74) * 0.0065;
    const bonus =
      (skill ? 0.19 : 0) +
      (isOnFire ? 0.16 : 0) +
      (hasSplashRelic ? 0.14 : 0) +
      (hasBuzzerRelic ? 0.22 : 0) +
      (hasTriRelic ? 0.14 : 0) +
      catchSplashBonus +
      noLookBonus +
      shooter.bondLevel * 0.04 +
      counterMod;

    const willMake = Math.random() < Math.max(0.14, Math.min(0.94, baseProb + bonus - contestPenalty));
    const isBuzzer = this.clockSec <= 3.5 || this.shotClock <= 1.8 || this.isOvertime;
    const effectiveSkill = skill ?? (hasBuzzerRelic ? 'stepback_three' : null);

    const threeMove: ThreeMoveDef | null = !isThree
      ? null
      : shooter.data.signature?.kind === 'three'
        ? getThreeById(shooter.data.signature.id)
        : pickRandomThree(isOnFire || this.inZone(shooter.team) ? 'fire' : effectiveSkill ? 'skill' : 'normal');

    shooter.action = 'jump_shot';
    shooter.actionTimer = threeMove ? threeMove.releaseDuration : 0.44;
    shooter.vz = threeMove ? 0 : 175;
    shooter.cooldown = 0.72;
    shooter.facingX = getAttackDir(shooter.team);
    if (threeMove) {
      shooter.activeThreeReleaseId = threeMove.id;
      shooter.threeReleaseProgress = 0;
      shooter.threeOriginX = shooter.x;
      shooter.threeOriginY = shooter.y;
    } else {
      shooter.activeThreeReleaseId = null;
    }

    this.ball.ownerId = null;
    this.ball.flightMode = 'shot';
    this.ball.lastTouchTeam = shooter.team;
    this.ball.lastTouchPlayerId = shooter.data.id;
    this.ball.shotShooterId = shooter.data.id;
    this.ball.shotValue = isThree ? 3 : 2;
    this.ball.shotWillMake = willMake;
    this.ball.activeSkill = effectiveSkill;
    this.ball.isOnFireBall = isOnFire;
    this.ball.isBuzzerShot = isBuzzer;
    this.ball.tetherFrom = null;

    const dist = Math.hypot(targetHoopX - shooter.x, HOOP_Y - shooter.y);
    const missOffsetX = Math.random() > 0.5 ? 12 : -12;
    const destX = willMake ? targetHoopX : targetHoopX + missOffsetX;
    const destY = willMake ? HOOP_Y : HOOP_Y + 8;

    if (threeMove) {
      this.ball.activeThreeId = threeMove.id;
      this.ball.shotStartX = shooter.x;
      this.ball.shotStartY = shooter.y;
      this.ball.shotStartZ = shooter.z + 38;
      this.ball.shotTargetX = destX;
      this.ball.shotTargetY = destY;
      this.ball.shotTargetZ = RIM_Z;
      this.ball.shotFlightDur = threeMove.flightDuration;
      this.ball.shotElapsed = 0;
      this.ball.x = shooter.x;
      this.ball.y = shooter.y;
      this.ball.z = shooter.z + 38;
      this.ball.ballScale = 1;
      this.ball.ballVisible = true;
      this.ball.portalEntry = null;
      this.ball.portalExit = null;
    } else {
      this.ball.activeThreeId = null;
      this.ball.ballScale = 1;
      this.ball.ballVisible = true;
      this.ball.portalEntry = null;
      this.ball.portalExit = null;
      const flightTime = Math.max(0.56, Math.min(1.02, 0.46 + dist / 430));
      launchBallisticArc(
        this.ball,
        shooter.x,
        shooter.y,
        shooter.z + 36,
        destX,
        destY,
        RIM_Z,
        flightTime,
      );
    }

    if (shooter.team === 'home') {
      this.stats.homeFgAtt++;
      if (isThree) this.stats.home3Att++;
    } else {
      this.stats.awayFgAtt++;
      if (isThree) this.stats.away3Att++;
    }

    this.addHype(shooter.team, isThree ? 6 : 4);
    this.events.push({
      type: 'shot_release',
      x: shooter.x,
      y: shooter.y,
      isThree,
      skill: effectiveSkill,
      isOnFire,
      threeCode: threeMove?.code,
      threeName: threeMove?.name,
      trailColor: threeMove?.trailColor,
    });

    if (effectiveSkill) {
      if (shooter.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META[effectiveSkill];
      this.hitStopTimer = 0.07;
      this.triggerCutIn(
        shooter.data,
        shooter.team,
        threeMove ? `${threeMove.code} ${threeMove.name}` : meta.name,
        threeMove ? threeMove.enName : meta.enName,
        threeMove ? threeMove.trailColor : meta.color,
        threeMove ? threeMove.accentColor : meta.accent,
      );
      this.addCommentary(
        threeMove
          ? `🎯 ${threeMove.code}【${threeMove.name}】！${shooter.data.name}「${shooter.data.nickname}」魔球三分出手！`
          : `🎯 ${shooter.data.name}「${shooter.data.nickname}」祭出【${meta.name}】！`,
        isOnFire ? 'fire' : 'hype',
      );
    } else if (threeMove) {
      this.addCommentary(
        `🎯 ${threeMove.code}【${threeMove.name}】！${shooter.data.name} 外線華麗拔起！`,
        isOnFire ? 'fire' : 'normal',
      );
    } else if (isBuzzer && !this.lastBuzzerTriggered) {
      this.lastBuzzerTriggered = true;
      this.addCommentary(`⏱️ 壓哨出手！！${shooter.data.name} 讀秒拔起投籃！`, 'fire');
    }
  }

  private executeStartDunk(
    dunker: CourtPlayerState,
    skill: SkillId | null,
    defender: CourtPlayerState | null,
    counterOutcome: CounterOutcome,
  ): void {
    const isFire = isPlayerOnFire(dunker, this.homeRelics) || this.inZone(dunker.team);
    const dunkDef =
      dunker.data.signature?.kind === 'dunk'
        ? getDunkById(dunker.data.signature.id)
        : pickRandomDunk(isFire ? 'fire' : skill ? 'skill' : 'normal');
    const targetHoopX = getTargetHoopX(dunker.team);

    dunker.action = 'dunk_flight';
    dunker.dunkStartX = dunker.x;
    dunker.dunkStartY = dunker.y;
    dunker.dunkTargetX = targetHoopX;
    dunker.dunkTargetY = HOOP_Y;
    dunker.dunkProgress = 0;
    dunker.dunkSkill = skill;
    dunker.activeDunkId = dunkDef.id;
    dunker.cooldown = 0.9;

    this.ball.activeSkill = skill;
    this.ball.isOnFireBall = isFire;

    // 🔥 Dunk counters 🎯 Shoot!
    if (counterOutcome === 'counter' && defender && Math.hypot(defender.x - dunker.x, defender.y - dunker.y) < 110) {
      this.triggerSkillCounter(dunker, defender, 'dunk');
    }

    if (skill) {
      if (dunker.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META[skill];
      this.hitStopTimer = 0.085;
      this.triggerCutIn(
        dunker.data,
        dunker.team,
        `${dunkDef.code} ${dunkDef.name}`,
        dunkDef.enName,
        dunkDef.trailColor,
        dunkDef.accentColor || meta.accent,
      );
    }
  }

  private executeCompleteDunk(dunker: CourtPlayerState): void {
    const isAlleyOop = dunker.dunkSkill === 'sky_alley_oop';
    const isOnFire = isPlayerOnFire(dunker, this.homeRelics);
    const skillUsed = dunker.dunkSkill;
    const dunkDef = getDunkById(dunker.activeDunkId ?? 1);
    const targetHoopX = getTargetHoopX(dunker.team);
    const hoopSide: 'left' | 'right' = targetHoopX === LEFT_HOOP_X ? 'left' : 'right';
    const activeHoop = hoopSide === 'left' ? this.leftHoop : this.rightHoop;

    dunker.dunkBodyRotation = 0;
    dunker.dunkSpinScaleX = 1;
    dunker.dunkBallScale = 1;
    dunker.dunkSkill = null;
    dunker.activeDunkId = null;

    if (dunkDef.impact === 'rim_hang_swing' || dunkDef.ballTrick === 'elbow_hang') {
      dunker.rimHangTimer = 0.55;
      dunker.action = 'dunk_flight';
    } else {
      dunker.action = 'celebrate';
      dunker.actionTimer = 0;
      dunker.z = 26;
      dunker.vz = 40;
    }

    if (skillUsed === 'windmill_flight') {
      this.addHype(dunker.team, 10);
    }

    // Shockwave or poster_slam knocks nearby paint defenders flying!
    if (
      skillUsed === 'poster_slam' ||
      dunkDef.impact === 'shockwave_crater' ||
      dunkDef.impact === 'blackhole_vortex' ||
      dunkDef.impact === 'sonic_boom'
    ) {
      for (const d of this.players) {
        if (d.team !== dunker.team && Math.hypot(d.x - targetHoopX, d.y - HOOP_Y) < 145) {
          d.action = 'ankle_broken';
          d.actionTimer = 0.95;
          d.vx = -getAttackDir(dunker.team) * 165;
          d.vy = (d.y >= HOOP_Y ? 1 : -1) * 75;
        }
      }
    }

    this.ball.ownerId = null;
    this.ball.flightMode = 'loose';
    this.ball.x = targetHoopX;
    this.ball.y = HOOP_Y;
    this.ball.z = RIM_Z - 6;
    this.ball.vx = -getAttackDir(dunker.team) * 35;
    this.ball.vy = (Math.random() - 0.5) * 40;
    this.ball.vz = -180;

    triggerRimDunkImpulse(activeHoop, dunkDef.tier === 'mythic' ? 1.85 : skillUsed || isOnFire ? 1.5 : 1.15);

    if (dunker.team === 'home') {
      this.stats.homeFgAtt++;
      this.stats.homeDunks++;
    } else {
      this.stats.awayFgAtt++;
      this.stats.awayDunks++;
    }

    this.events.push({
      type: 'dunk_slam',
      hoopSide,
      x: targetHoopX,
      y: HOOP_Y,
      skill: skillUsed,
      isAlleyOop,
      isOnFire,
      dunkId: dunkDef.id,
      dunkCode: dunkDef.code,
      dunkName: dunkDef.name,
      impact: dunkDef.impact,
      trailColor: dunkDef.trailColor,
      accentColor: dunkDef.accentColor,
    });
    this.events.push({
      type: 'camera_shake',
      trauma: dunkDef.impact === 'shatter_glass' || dunkDef.tier === 'mythic' ? 1.0 : 0.78,
    });
    this.hitStopTimer = dunkDef.tier === 'mythic' ? 0.13 : 0.1;

    this.handleBasketScored(
      dunker,
      2,
      isAlleyOop ? 'ALLEY-OOP' : 'DUNK',
      skillUsed,
      hoopSide,
      dunkDef,
    );
  }

  private executePass(
    passer: CourtPlayerState,
    receiver: CourtPlayerState,
    skill: SkillId | null,
    isAlleyOop: boolean,
    isGoldenLink: boolean,
  ): void {
    const targetHoopX = getTargetHoopX(passer.team);
    const dir = getAttackDir(passer.team);
    const isFire = isPlayerOnFire(passer, this.homeRelics) || this.inZone(passer.team);
    const passMove =
      passer.data.signature?.kind === 'pass'
        ? getPassById(passer.data.signature.id)
        : pickRandomPass(isFire ? 'fire' : skill || isGoldenLink ? 'skill' : 'normal', isAlleyOop);
    recordUnlockedPass(passMove.id);

    passer.activePassReleaseId = passMove.id;
    passer.passReleaseProgress = 0;
    passer.actionTimer = passMove.releaseDuration;

    this.ball.ownerId = null;
    this.ball.flightMode = isAlleyOop ? 'alley_oop' : 'pass';
    this.ball.targetPlayerId = receiver.data.id;
    this.ball.lastTouchTeam = passer.team;
    this.ball.lastTouchPlayerId = passer.data.id;
    this.resetAssist();
    this.lastPassWasNoLook[passer.team] = skill === 'nolook_dime' || hasSkill(passer, 'nolook_dime');
    this.ball.activeSkill = skill;
    this.ball.activeThreeId = null;
    this.ball.activePassId = passMove.id;
    this.ball.isOnFireBall = isPlayerOnFire(passer, this.homeRelics);
    this.ball.tetherFrom = null;

    const destX = isAlleyOop ? targetHoopX - dir * 56 : receiver.x + dir * 20;
    const destY = isAlleyOop ? HOOP_Y + (receiver.y < HOOP_Y ? -14 : 14) : receiver.y;
    const destZ = isAlleyOop ? RIM_Z + 12 : 28;
    const flightDur = isAlleyOop ? Math.max(0.42, passMove.flightDuration * 0.92) : passMove.flightDuration;

    this.ball.shotStartX = passer.x;
    this.ball.shotStartY = passer.y;
    this.ball.shotStartZ = 30;
    this.ball.shotTargetX = destX;
    this.ball.shotTargetY = destY;
    this.ball.shotTargetZ = destZ;
    this.ball.shotFlightDur = flightDur;
    this.ball.shotElapsed = 0;
    this.ball.x = passer.x;
    this.ball.y = passer.y;
    this.ball.z = 30;
    this.ball.ballScale = 1;
    this.ball.ballVisible = true;
    this.ball.portalEntry = null;
    this.ball.portalExit = null;

    if (isAlleyOop) {
      receiver.x = destX - dir * 24;
      receiver.y = destY;
      receiver.vz = 210;
    }

    this.addHype(passer.team, isAlleyOop ? 10 : isGoldenLink ? 5 : 2);

    this.events.push({
      type: 'pass_beam',
      fromX: passer.x,
      fromY: passer.y,
      toX: destX,
      toY: destY,
      color: passMove.trailColor,
      isAlleyOop,
      passCode:
        skill || isAlleyOop || passMove.tier === 'mythic' || passMove.tier === 'insane'
          ? passMove.code
          : undefined,
      passName:
        skill || isAlleyOop || passMove.tier === 'mythic' || passMove.tier === 'insane'
          ? passMove.name
          : undefined,
    });

    if (skill) {
      if (passer.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      this.triggerCutIn(
        passer.data,
        passer.team,
        `${passMove.code} ${passMove.name}`,
        passMove.enName,
        passMove.trailColor,
        passMove.accentColor,
      );
      this.addCommentary(
        `🤝 ${passMove.code}【${passMove.name}】！${passer.data.name} 神級妙傳給 ${receiver.data.name}！`,
        'hype',
      );
    } else if (passMove.tier === 'mythic' || isAlleyOop) {
      this.addCommentary(
        `🤝 ${passMove.code}【${passMove.name}】！${passer.data.name} 華麗連線 ${receiver.data.name}！`,
        'hype',
      );
    }
  }

  private executeReceivePass(receiver: CourtPlayerState, wasAlleyOop: boolean): void {
    this.ball.activePassId = null;
    this.ball.ballScale = 1;
    this.ball.ballVisible = true;
    this.ball.portalEntry = null;
    this.ball.portalExit = null;

    const passer = this.players.find((p) => p.team === receiver.team && p.data.id === this.ball.lastTouchPlayerId);
    if (passer && passer !== receiver) {
      this.lastPasserIdByTeam[receiver.team] = passer.data.id;
      if (receiver.team === 'home') receiver.bondLevel = this.bondLevel(passer.data.id, receiver.data.id);
    }
    this.ball.ownerId = receiver.data.id;
    this.ball.flightMode = 'held';
    this.ball.targetPlayerId = null;
    this.ball.lastTouchTeam = receiver.team;
    this.ball.lastTouchPlayerId = receiver.data.id;

    if (wasAlleyOop) {
      const oopDunk =
        receiver.data.signature?.kind === 'dunk'
          ? getDunkById(receiver.data.signature.id)
          : pickRandomDunk('fire');
      const targetHoopX = getTargetHoopX(receiver.team);
      receiver.dunkStartX = receiver.x;
      receiver.dunkStartY = receiver.y;
      receiver.dunkTargetX = targetHoopX;
      receiver.dunkTargetY = HOOP_Y;
      receiver.dunkProgress = 0.28;
      receiver.dunkSkill = 'sky_alley_oop';
      receiver.activeDunkId = oopDunk.id;
      receiver.action = 'dunk_flight';
      return;
    }

    this.ball.activeSkill = null;
  }

  private executeAnkleBreaker(
    dribbler: CourtPlayerState,
    victim: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ): void {
    const isFire = isPlayerOnFire(dribbler, this.homeRelics) || this.inZone(dribbler.team);
    const move =
      dribbler.data.signature?.kind === 'cross'
        ? getCrossoverById(dribbler.data.signature.id)
        : pickRandomCrossover(isFire ? 'fire' : skill ? 'skill' : 'normal');
    recordUnlockedCrossover(move.id);

    dribbler.action = 'crossover';
    dribbler.activeCrossoverId = move.id;
    dribbler.crossoverProgress = 0;
    dribbler.crossoverStartX = dribbler.x;
    dribbler.crossoverStartY = dribbler.y;
    dribbler.crossoverVictimId = victim.data.id;
    dribbler.crossoverVictimX = victim.x;
    dribbler.crossoverVictimY = victim.y;
    dribbler.actionTimer = move.duration;
    dribbler.cooldown = move.duration + 0.14;

    const stunDur = counterOutcome === 'counter' ? 1.65 : 1.3;
    victim.action = 'ankle_broken';
    victim.actionTimer = stunDur;
    victim.vx = -getAttackDir(dribbler.team) * 85;
    victim.vy = (victim.y >= dribbler.y ? 1 : -1) * 78;
    victim.cooldown = stunDur + 0.1;

    // ⚡ Trick counters 🔥 Dunk!
    if (counterOutcome === 'counter') {
      this.triggerSkillCounter(dribbler, victim, 'trick');
    }

    this.addHype(dribbler.team, 14);
    if (dribbler.team === 'home') {
      this.stats.homeSkillsUsed++;
      if (this.homeRelics.has('ankle_reaper')) {
        for (const m of this.players) if (m.team === 'home') m.skillCooldown = 0;
      }
    } else {
      this.stats.awaySkillsUsed++;
    }

    this.hitStopTimer = move.tier === 'mythic' ? 0.08 : 0.06;
    this.events.push({
      type: 'ankle_broken',
      x: victim.x,
      y: victim.y,
      moveCode: move.code,
      moveName: move.name,
      ballTrick: move.ballTrick,
      trailColor: move.trailColor,
      accentColor: move.accentColor,
    });
    this.events.push({ type: 'camera_shake', trauma: move.tier === 'mythic' ? 0.62 : 0.46 });
    this.triggerCutIn(
      dribbler.data,
      dribbler.team,
      `${move.code} ${move.name}`,
      move.enName,
      move.trailColor,
      move.accentColor,
    );
    this.addCommentary(
      `⚡ ${move.code}【${move.name}】！${dribbler.data.name} 直接把 ${victim.data.name} 晃飛在地！`,
      'hype',
    );
  }

  private executeSteal(
    stealer: CourtPlayerState,
    victim: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ): void {
    this.resetAssist();
    stealer.steals += 1;
    victim.cooldown = 0.9;
    this.offenseTeam = stealer.team;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball.ownerId = stealer.data.id;
    this.ball.flightMode = 'held';
    this.ball.lastTouchTeam = stealer.team;
    this.ball.lastTouchPlayerId = stealer.data.id;
    this.ball.activeSkill = null;

    // 🛡️ Defense counters ⚡ Trick!
    if (counterOutcome === 'counter') {
      this.triggerSkillCounter(stealer, victim, 'defense');
    }

    this.addHype(stealer.team, 14);
    if (stealer.team === 'home') {
      this.stats.homeSteals++;
      if (skill) this.stats.homeSkillsUsed++;
    } else if (skill) {
      this.stats.awaySkillsUsed++;
    }

    if (skill) {
      const meta = SKILL_META[skill];
      this.triggerCutIn(stealer.data, stealer.team, meta.name, meta.enName, meta.color, meta.accent);
    }

    this.events.push({ type: 'steal', x: stealer.x, y: stealer.y });
    this.addCommentary(`💨 死亡抄截！${stealer.data.name} 斷球立刻全場一條龍反擊！`, 'defense');
  }

  private executeBlock(
    blocker: CourtPlayerState,
    shooter: CourtPlayerState,
    skill: SkillId | null,
    counterOutcome: CounterOutcome,
  ): void {
    this.resetAssist();
    if (this.ball.flightMode === 'held') {
      if (shooter.team === 'home') this.stats.homeFgAtt++;
      else this.stats.awayFgAtt++;
    }
    blocker.blocks += 1;
    shooter.streak = 0;

    this.ball.ownerId = null;
    this.ball.flightMode = 'rebound';
    this.ball.activeSkill = null;
    this.ball.activeThreeId = null;
    this.ball.ballScale = 1;
    this.ball.ballVisible = true;
    this.ball.portalEntry = null;
    this.ball.portalExit = null;
    this.ball.tetherFrom = null;
    this.ball.isOnFireBall = false;
    this.ball.vx = getAttackDir(blocker.team) * (170 + Math.random() * 110);
    this.ball.vy = (Math.random() - 0.5) * 140;
    this.ball.vz = 145;

    // 🛡️ Defense counters ⚡ Trick!
    if (counterOutcome === 'counter') {
      this.triggerSkillCounter(blocker, shooter, 'defense');
    }

    this.addHype(blocker.team, blocker.team === 'home' && this.homeRelics.has('block_party') ? 22 : 14);
    if (blocker.team === 'home') {
      this.stats.homeBlocks++;
      if (skill) this.stats.homeSkillsUsed++;
    } else {
      this.stats.awayBlocks++;
      if (skill) this.stats.awaySkillsUsed++;
    }

    this.hitStopTimer = 0.1;
    this.events.push({ type: 'block_swat', x: blocker.x, y: blocker.y, isSkill: skill !== null });
    this.events.push({ type: 'camera_shake', trauma: 0.72 });

    if (skill) {
      const meta = SKILL_META[skill];
      this.triggerCutIn(blocker.data, blocker.team, meta.name, meta.enName, meta.color, meta.accent);
    }
    this.addCommentary(`🖐️ 釘板大火鍋！！${blocker.data.name} 把 ${shooter.data.name} 扇飛！`, 'defense');
  }

  private executeRebound(rebounder: CourtPlayerState, isPutback: boolean): void {
    this.resetAssist();
    if (this.ball.flightMode === 'rebound') rebounder.rebounds += 1;
    const prevOffense = this.offenseTeam;
    this.offenseTeam = rebounder.team;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball.ownerId = rebounder.data.id;
    this.ball.flightMode = 'held';
    this.ball.lastTouchTeam = rebounder.team;
    this.ball.lastTouchPlayerId = rebounder.data.id;
    this.ball.activeSkill = null;

    this.addHype(rebounder.team, isPutback ? 12 : 6);

    if (rebounder.team !== prevOffense) {
      this.addCommentary(`💪 ${rebounder.data.name} 抓下防守籃板，全隊發動快攻！`, 'defense');
    } else if (isPutback) {
      this.addCommentary(`🔥 ${rebounder.data.name} 進攻籃板直接空中補扣炸框！！`, 'fire');
      this.executeStartDunk(rebounder, 'titan_board', null, 'neutral');
    } else {
      this.addCommentary(`💪 ${rebounder.data.name} 搶下關鍵進攻籃板！`, 'hype');
    }
  }

  private handleBasketScored(
    scorer: CourtPlayerState,
    points: 2 | 3,
    playType: ScoreBannerState['playType'],
    skill: SkillId | null,
    hoopSide: 'left' | 'right',
    dunkDef?: DunkMoveDef,
    threeDef?: ThreeMoveDef,
  ): void {
    scorer.points += points;
    scorer.streak += 1;

    if (scorer.team === 'home') {
      this.homeScore += points;
      this.stats.homeFgMade++;
      if (points === 3) this.stats.home3Made++;
      if (points === 3 && this.homeRelics.has('splash_brothers')) {
        for (const p of this.players) if (p.team === 'home') p.stamina = Math.min(100, p.stamina + 12);
      }
    } else {
      this.awayScore += points;
      this.stats.awayFgMade++;
      if (points === 3) this.stats.away3Made++;
    }

    let hype = points === 3 ? 16 : 12;
    if (playType === 'DUNK' || playType === 'ALLEY-OOP') {
      hype += scorer.team === 'home' && this.homeRelics.has('lob_city_wires') ? 14 : 6;
    }
    const clutch = this.clockSec <= 45 || Math.max(this.homeScore, this.awayScore) >= 16;
    if (clutch) {
      this.stats.clutchSuccesses++;
      hype += scorer.team === 'home' && this.homeRelics.has('clutch_mamba') ? 12 : 6;
    }
    const assistId = this.lastPasserIdByTeam[scorer.team];
    const passer = this.players.find((p) => p.team === scorer.team && p.data.id === assistId && p !== scorer);
    const level = scorer.bondLevel;
    let linkText = '';
    if (passer) {
      passer.assists++;
      if (scorer.team === 'home') {
        const combo = this.combos.find((c) => c.from === passer.data.id && c.to === scorer.data.id);
        if (combo) combo.count++;
        else this.combos.push({ from: passer.data.id, to: scorer.data.id, count: 1 });
        if (level > 0) {
          hype += level * 3;
          linkText = `羈絆合擊 Lv.${level}  ${passer.data.name} → ${scorer.data.name}`;
          this.events.push({ type: 'clutch_resolve', label: linkText, color: '#68f8ca' });
        }
      }
    }
    this.resetAssist();
    this.addHype(scorer.team, hype);
    this.addHype(scorer.team === 'home' ? 'away' : 'home', 8);

    const isOnFire = isPlayerOnFire(scorer, this.homeRelics);
    const skillName = skill ? SKILL_META[skill].name : undefined;

    if (playType !== 'DUNK' && playType !== 'ALLEY-OOP') {
      const hx = hoopSide === 'left' ? LEFT_HOOP_X : COURT_W - LEFT_HOOP_X;
      this.events.push({
        type: 'swish',
        hoopSide,
        x: hx,
        y: HOOP_Y,
        points,
        isOnFire,
        threeCode: threeDef?.code,
        threeName: threeDef?.name,
        swishFinish: threeDef?.swishFinish,
        trailColor: threeDef?.trailColor,
        accentColor: threeDef?.accentColor,
      });
    }

    this.nextInboundTeam = scorer.team === 'home' ? 'away' : 'home';
    this.phase = 'score_celebration';
    this.phaseTimer =
      playType === 'DUNK' || playType === 'ALLEY-OOP' || playType === 'BUZZER' ? 1.05 : 0.85;
    this.lastBuzzerTriggered = false;
    scorer.action = 'celebrate';
    scorer.activeThreeReleaseId = null;
    scorer.dunkBodyRotation = 0;
    scorer.dunkSpinScaleX = 1;

    const isNewUnlock = dunkDef
      ? recordUnlockedDunk(dunkDef.id)
      : threeDef
        ? recordUnlockedThree(threeDef.id)
        : false;
    const featuredMove = dunkDef ?? threeDef;

    this.scoreBanner = {
      active: true,
      scoringTeam: scorer.team,
      scorerName: scorer.data.name,
      scorerNickname: scorer.data.nickname,
      pointsAdded: points,
      playType,
      skillUsed: skillName,
      dunkCode: featuredMove?.code,
      dunkName: featuredMove?.name,
      dunkEnName: featuredMove?.enName,
      isNewDunkUnlock: isNewUnlock,
      isOnFire,
      timer: 1.4,
      duration: 1.4,
    };

    const tag = dunkDef
      ? `💥 ${dunkDef.code}【${dunkDef.name}】`
      : threeDef
        ? `🎯 ${threeDef.code}【${threeDef.name}】`
        : playType === 'BUZZER'
          ? '⏱️ 壓哨絕殺'
          : points === 3
            ? '🎯 空心三分雨'
            : '🏀 精準刷網';

    const line = linkText
      ? `${linkText}  +${points} 分！${tag}`
      : `${tag}！${scorer.data.name}「${scorer.data.nickname}」+${points}分${isOnFire ? ' 🔥 ON FIRE!!' : ''} (${this.homeScore}:${this.awayScore})`;
    this.addCommentary(line, linkText ? 'hype' : isOnFire ? 'fire' : 'score');
    this.highlights.push({ text: line, team: scorer.team });
  }

  private finishPostScoreTransition(): void {
    const wonByTarget = this.homeScore >= TARGET_SCORE || this.awayScore >= TARGET_SCORE;
    const wonByOT = this.isOvertime && this.homeScore !== this.awayScore;
    const wonByBuzzer = !this.isOvertime && this.clockSec <= 0 && this.homeScore !== this.awayScore;

    if (wonByTarget || wonByOT || wonByBuzzer) {
      this.phase = 'fulltime';
      this.events.push({ type: 'buzzer', kind: 'final' });
      return;
    }

    if (!this.isOvertime && this.clockSec <= 0 && this.homeScore === this.awayScore) {
      this.isOvertime = true;
      this.phase = 'overtime_intro';
      this.phaseTimer = 0.9;
      this.setupTipoffPositions(this.tipoff === 'home' ? 'away' : 'home');
      this.events.push({ type: 'buzzer', kind: 'overtime' });
      this.addCommentary(`🔥 壓哨追平！進入【黃金絕殺加時賽】！`, 'fire');
      return;
    }

    this.rotateAtDeadBall();
    this.setupFastInbound(this.nextInboundTeam);
    this.phase = 'check_ball';
    this.phaseTimer = 0.42;
  }

  private triggerCutIn(
    player: PlayerData,
    team: TeamSide,
    skillName: string,
    skillEnName: string,
    color: string,
    accent: string,
    force = false,
  ): void {
    if (!force && this.cutInCooldown > 0) return;
    this.cutInCooldown = 9.5;
    this.cutIn = {
      active: true,
      player,
      team,
      kit: team === 'home' ? this.config.homeKit : this.config.awayKit,
      skillName,
      skillEnName,
      color,
      accent,
      timer: 0.86,
      duration: 0.86,
    };
  }

  private addHype(team: TeamSide, amount: number): void {
    if (this.inZone(team)) return;
    if (team === 'home') this.homeHype = Math.min(100, this.homeHype + amount);
    else this.awayHype = Math.min(100, this.awayHype + amount);
  }

  private formatClock(): string {
    if (this.isOvertime) return 'OT';
    const sec = Math.ceil(this.clockSec);
    return `${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, '0')}`;
  }

  private addCommentary(text: string, tone: CommentaryLine['tone']): void {
    this.commentary.unshift({
      id: this.nextCommentaryId++,
      clockLabel: this.formatClock(),
      text,
      tone,
    });
    if (this.commentary.length > 12) this.commentary.pop();
  }

  getWinner(): TeamSide | null {
    if (this.phase !== 'fulltime') return null;
    return this.homeScore >= this.awayScore ? 'home' : 'away';
  }

  getMvp(): CourtPlayerState {
    return [...this.participants].sort((a, b) => {
      const sa = a.points * 2 + a.assists * 2.5 + a.blocks * 3 + a.rebounds * 1.5 + a.steals * 2.5;
      const sb = b.points * 2 + b.assists * 2.5 + b.blocks * 3 + b.rebounds * 1.5 + b.steals * 2.5;
      return sb - sa;
    })[0];
  }

  private homeBox(): PlayerLine[] {
    return this.participants
      .filter((p) => p.team === 'home')
      .map(({ data, points, assists, rebounds, blocks, steals }) => ({
        id: data.id,
        points,
        assists,
        rebounds,
        blocks,
        steals,
      }));
  }

  getMatchResult(): MatchResult {
    const mvp = this.getMvp();
    return {
      winner: this.getWinner() ?? 'home',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      wentOvertime: this.isOvertime,
      mvpPlayerId: mvp.data.id,
      mvpName: `${mvp.data.name}「${mvp.data.nickname}」`,
      stats: { ...this.stats },
      box: this.homeBox(),
      combos: this.combos.map((pair) => ({ ...pair })),
      highlights: this.highlights.slice(-8),
    };
  }

  getHudState(): MatchHudState {
    const mvp = this.getMvp();
    return {
      phase: this.phase,
      goalCount: this.config.goal?.count(this.getMatchResult(), this.config.rotation?.inId),
      clockSec: this.clockSec,
      shotClock: Math.ceil(this.shotClock),
      isOvertime: this.isOvertime,
      targetScore: TARGET_SCORE,
      offenseTeam: this.offenseTeam,
      needsClearArc: false,
      homeName: this.config.homeName,
      awayName: this.config.awayName,
      homeColor: this.config.homeKit.primary,
      awayColor: this.config.awayKit.primary,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      homeHype: Math.round(this.homeHype),
      overdriveTimer: Number(this.overdriveTimer.toFixed(1)),
      speedMultiplier: this.speedMultiplier,
      awayHype: Math.round(this.awayHype),
      awayOverdriveTimer: Number(this.awayOverdriveTimer.toFixed(1)),
      commentary: this.commentary.slice(0, 4),
      homeStarters: this.players
        .filter((p) => p.team === 'home')
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((p) => ({
          id: p.data.id,
          name: p.data.name,
          role: p.data.role,
          stamina: Math.round(p.stamina),
          points: p.points,
          streak: p.streak,
          subBuff: p.subBuffTimer > 0,
          skills: [...p.equippedSkills],
        })),
      awayStarters: this.players
        .filter((p) => p.team === 'away')
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map((p) => ({
          id: p.data.id,
          name: p.data.name,
          role: p.data.role,
          skills: [...p.equippedSkills],
        })),
      homeBench: [...this.homeBench],
      subsUsed: this.subsUsed,
      maxSubs: this.config.rotation ? 1 : 0,
      stats: { ...this.stats },
      box: this.homeBox(),
      combos: this.combos.map((pair) => ({ ...pair })),
      courtName: this.config.courtName,
      weatherLabel: this.config.weatherLabel,
      mvpName: `${mvp.data.name}「${mvp.data.nickname}」`,
      winner: this.getWinner(),
    };
  }

  drainEvents(): EngineVisualEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }
}

function ctxLike(engine: MatchEngine) {
  return {
    homeRelics: engine.homeRelics,
    homeOverdrive: engine.inZone('home'),
    awayOverdrive: engine.inZone('away'),
    clockSec: engine.clockSec,
    homeScore: engine.homeScore,
    awayScore: engine.awayScore,
  };
}
