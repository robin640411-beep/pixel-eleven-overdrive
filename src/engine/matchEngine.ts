import { computeChemistryLinks, SKILL_META, TACTIC_META } from '../game/data/formations';
import type {
  BallState,
  ClutchOption,
  ClutchOptionId,
  ClutchPrompt,
  CommentaryLine,
  CourtPlayerState,
  CourtTheme,
  CutInState,
  MatchHudState,
  MatchPhase,
  MatchResult,
  MatchStats,
  PlayerData,
  RelicId,
  ScoreBannerState,
  SkillId,
  TacticStyle,
  TeamKit,
  TeamSide,
} from '../game/types';
import { getEffectiveStat, isPlayerOnFire, stepBasketballAI } from './ai';
import {
  ARC_RADIUS,
  CHECK_BALL_X,
  CHECK_BALL_Y,
  COURT_W,
  HOOP_X,
  HOOP_Y,
  isBehindThreePointArc,
  MATCH_CLOCK_SEC,
  RIM_Z,
  SHOT_CLOCK_SEC,
  SIM_DT,
  TARGET_SCORE,
} from './constants';
import {
  createHoopSpring,
  launchBallisticArc,
  stepBasketballPhysics,
  stepHoopSpring,
  triggerRimDunkImpulse,
  type HoopSpringState,
} from './physics';
import {
  getDunkById,
  pickRandomDunk,
  type DunkImpactFinish,
  type DunkMoveDef,
} from './dunkCatalog';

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
  | { type: 'pass_beam'; fromX: number; fromY: number; toX: number; toY: number; color: string; isAlleyOop: boolean }
  | { type: 'shot_release'; x: number; y: number; isThree: boolean; skill: SkillId | null; isOnFire: boolean }
  | {
      type: 'dunk_slam';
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
  | { type: 'swish'; x: number; y: number; points: 2 | 3; isOnFire: boolean }
  | { type: 'rim_clang'; x: number; y: number }
  | { type: 'block_swat'; x: number; y: number; isSkill: boolean }
  | { type: 'ankle_broken'; x: number; y: number }
  | { type: 'steal'; x: number; y: number }
  | { type: 'buzzer'; kind: 'start' | 'shot_clock' | 'overtime' | 'final' }
  | { type: 'overdrive'; team: TeamSide }
  | { type: 'clutch_trigger'; mode: 'offense' | 'defense' }
  | { type: 'clutch_resolve'; label: string; color: string }
  | { type: 'camera_shake'; trauma: number };

export interface MatchConfig {
  homeName: string;
  awayName: string;
  homeKit: TeamKit;
  awayKit: TeamKit;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeStarters: PlayerData[]; // 3
  homeBench: PlayerData[]; // 2
  awayStarters: PlayerData[]; // 3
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
  overdriveTimer = 0;

  offenseTeam: TeamSide = 'home';
  needsClearArc = false;

  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  speedMultiplier: 1 | 1.5 | 2 = 1;
  autoClutch = false;

  ball: BallState;
  players: CourtPlayerState[] = [];
  homeBench: PlayerData[];
  subsUsed = 0;
  maxSubs = 2;

  hoop: HoopSpringState = createHoopSpring();

  // Juice & Drama
  hitStopTimer = 0;
  cutIn: CutInState | null = null;
  scoreBanner: ScoreBannerState | null = null;
  clutchPrompt: ClutchPrompt | null = null;
  clutchCooldown = 14;
  private cutInCooldown = 0;
  private nextClutchId = 1;

  private nextCheckBallTeam: TeamSide = 'away';
  phaseTimer = 0.85;

  // Commentary & Stats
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
    clutchSuccesses: 0,
  };
  highlights: Array<{ text: string; team: TeamSide }> = [];
  lastPasserIdByTeam: Record<TeamSide, string | null> = { home: null, away: null };
  private awayTacticTimer = 24;
  private simTime = 0;
  private accumulator = 0;
  private lastBuzzerTriggered = false;

  events: EngineVisualEvent[] = [];

  constructor(config: MatchConfig) {
    this.config = config;
    this.homeRelics = new Set(config.homeRelics);
    this.homeTactic = config.homeTactic;
    this.awayTactic = config.awayTactic;
    this.homeBench = [...config.homeBench];

    if (this.homeRelics.has('zone_capacitor')) {
      this.homeHype = 40;
    }

    this.ball = this.createFreshBall();
    this.spawnPlayers();
    this.setupCheckBall('home');
    this.addCommentary(
      `歡迎來到${config.courtName}！3v3 搶 ${TARGET_SCORE} 分制大戰正式點燃！`,
      'hype',
    );
  }

  private createFreshBall(): BallState {
    return {
      x: CHECK_BALL_X,
      y: CHECK_BALL_Y,
      z: 22,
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
    };
  }

  private spawnPlayers(): void {
    const links = computeChemistryLinks(this.config.homeStarters);
    const partnerMap = new Map<number, string[]>();
    for (const l of links) {
      const a = this.config.homeStarters[l.fromIndex];
      const b = this.config.homeStarters[l.toIndex];
      if (!a || !b) continue;
      if (!partnerMap.has(l.fromIndex)) partnerMap.set(l.fromIndex, []);
      if (!partnerMap.has(l.toIndex)) partnerMap.set(l.toIndex, []);
      partnerMap.get(l.fromIndex)!.push(b.id);
      partnerMap.get(l.toIndex)!.push(a.id);
    }

    this.players = [];
    this.config.homeStarters.forEach((data, idx) => {
      this.players.push(this.createCourtPlayer(data, 'home', idx, partnerMap.get(idx) ?? []));
    });
    this.config.awayStarters.forEach((data, idx) => {
      this.players.push(this.createCourtPlayer(data, 'away', idx, []));
    });
  }

  private createCourtPlayer(
    data: PlayerData,
    team: TeamSide,
    slotIndex: number,
    chemistryPartners: string[],
  ): CourtPlayerState {
    return {
      data,
      team,
      slotIndex,
      x: CHECK_BALL_X,
      y: CHECK_BALL_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingX: 1,
      facingY: -1,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      animTime: Math.random() * 2,
      cooldown: 0,
      skillCooldown: 0,
      streak: 0,
      subBuffTimer: 0,
      clutchBuffTimer: 0,
      dunkTargetX: HOOP_X,
      dunkTargetY: HOOP_Y,
      dunkStartX: HOOP_X,
      dunkStartY: HOOP_Y + 60,
      dunkProgress: 0,
      dunkSkill: null,
      activeDunkId: null,
      dunkBodyRotation: 0,
      dunkSpinScaleX: 1,
      dunkBallScale: 1,
      rimHangTimer: 0,
      chemistryPartners,
      afterimages: [],
      points: 0,
      assists: 0,
      rebounds: 0,
      blocks: 0,
      steals: 0,
    };
  }

  private setupCheckBall(offense: TeamSide): void {
    this.offenseTeam = offense;
    this.needsClearArc = false;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball = this.createFreshBall();
    this.ball.lastTouchTeam = offense;

    const offSpots = [
      { x: CHECK_BALL_X, y: CHECK_BALL_Y },
      { x: 112, y: 242 },
      { x: COURT_W - 112, y: 235 },
    ];
    const defSpots = [
      { x: CHECK_BALL_X, y: CHECK_BALL_Y - 46 },
      { x: 158, y: 196 },
      { x: COURT_W - 158, y: 192 },
    ];

    for (const p of this.players) {
      const spot = p.team === offense ? offSpots[p.slotIndex] : defSpots[p.slotIndex];
      p.x = spot.x;
      p.y = spot.y;
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.action = 'idle';
      p.actionTimer = 0;
      p.cooldown = 0.3;
      p.afterimages = [];
    }

    const pg = this.players.find((p) => p.team === offense && p.slotIndex === 0) ?? this.players[0];
    this.ball.ownerId = pg.data.id;
    this.ball.lastTouchPlayerId = pg.data.id;
    this.ball.x = pg.x + 12;
    this.ball.y = pg.y;
  }

  // ============================================================
  // Coach Live Controls
  // ============================================================

  setTactic(tactic: TacticStyle): void {
    if (this.homeTactic === tactic) return;
    this.homeTactic = tactic;
    this.addCommentary(`場邊變陣！切換為【${TACTIC_META[tactic].name}】！`, 'hype');
  }

  setSpeed(speed: 1 | 1.5 | 2): void {
    this.speedMultiplier = speed;
  }

  toggleAutoClutch(): void {
    this.autoClutch = !this.autoClutch;
  }

  triggerOverdrive(): boolean {
    if (this.homeHype < 100 || this.overdriveTimer > 0 || this.phase !== 'playing') {
      return false;
    }
    this.homeHype = 0;
    this.overdriveTimer = this.homeRelics.has('zone_capacitor') ? 16 : 12;
    for (const p of this.players) {
      if (p.team === 'home') {
        p.skillCooldown = 0;
        p.stamina = 100;
      }
    }
    this.events.push({ type: 'overdrive', team: 'home' });
    this.events.push({ type: 'camera_shake', trauma: 0.72 });
    this.addCommentary(`🔥 全隊進入 ZONE / OVERDRIVE！${this.config.homeName} 火焰全開！`, 'fire');
    return true;
  }

  substitutePlayer(outPlayerId: string, benchIndex: number): boolean {
    if (this.subsUsed >= this.maxSubs) return false;
    const benchPlayer = this.homeBench[benchIndex];
    if (!benchPlayer) return false;
    const idx = this.players.findIndex((p) => p.team === 'home' && p.data.id === outPlayerId);
    if (idx === -1) return false;

    const outgoing = this.players[idx];
    const incoming = this.createCourtPlayer(
      benchPlayer,
      'home',
      outgoing.slotIndex,
      outgoing.chemistryPartners,
    );
    incoming.x = outgoing.x;
    incoming.y = outgoing.y;
    incoming.subBuffTimer = this.homeRelics.has('bench_microwave') ? 30 : 20;
    if (this.homeRelics.has('bench_microwave')) {
      incoming.streak = 2; // Instant blue flame heat!
    }

    if (this.ball.ownerId === outgoing.data.id) {
      this.ball.ownerId = incoming.data.id;
    }

    this.players[idx] = incoming;
    this.homeBench.splice(benchIndex, 1);
    this.subsUsed += 1;
    this.triggerCutIn(
      benchPlayer,
      'home',
      '超級第六人登場',
      'MICROWAVE SUB',
      '#facc15',
      '#fef08a',
      true,
    );
    this.addCommentary(`🔄 換人奇兵！${benchPlayer.name} 替換 ${outgoing.data.name} 燃火登場！`, 'hype');
    return true;
  }

  resolveClutchOption(optionId: ClutchOptionId): void {
    if (!this.clutchPrompt) return;
    const prompt = this.clutchPrompt;
    this.clutchPrompt = null;
    this.clutchCooldown = 26;
    this.stats.clutchSuccesses += 1;

    const hypeBonus = this.homeRelics.has('clutch_mamba') ? 26 : 14;
    this.addHomeHype(hypeBonus);

    const carrier = this.ball.ownerId
      ? this.players.find((p) => p.data.id === this.ball.ownerId) ?? null
      : null;

    if (prompt.mode === 'offense' && carrier && carrier.team === 'home') {
      carrier.clutchBuffTimer = 5;
      carrier.cooldown = 0;

      if (optionId === 'alley_oop') {
        const flyer = this.players
          .filter((m) => m.team === 'home' && m.data.id !== carrier.data.id)
          .sort((a, b) => b.data.stats.dnk - a.data.stats.dnk)[0];
        if (flyer) {
          flyer.clutchBuffTimer = 5;
          flyer.x = HOOP_X + (carrier.x < HOOP_X ? 34 : -34);
          flyer.y = HOOP_Y + 62;
          this.executePass(carrier, flyer, 'sky_alley_oop', true, true);
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！天際空中接力！', color: '#f59e0b' });
      } else if (optionId === 'stepback_3') {
        const ang = Math.atan2(carrier.y - HOOP_Y, carrier.x - HOOP_X);
        carrier.x = Math.max(40, Math.min(COURT_W - 40, HOOP_X + Math.cos(ang) * (ARC_RADIUS + 18)));
        carrier.y = Math.min(395, HOOP_Y + Math.sin(ang) * (ARC_RADIUS + 18));
        this.executeShoot(carrier, true, 'stepback_three', false);
        this.events.push({ type: 'clutch_resolve', label: '神指揮！後撤絕殺三分！', color: '#a855f7' });
      } else if (optionId === 'ankle_iso') {
        const defender = this.players
          .filter((d) => d.team === 'away')
          .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))[0];
        if (defender) {
          this.executeAnkleBreaker(carrier, defender);
        }
        this.executeStartDunk(carrier, 'meteor_dunk');
        this.events.push({ type: 'clutch_resolve', label: '神指揮！晃倒直殺暴扣！', color: '#22d3ee' });
      }
    } else if (prompt.mode === 'defense') {
      if (optionId === 'rip_steal') {
        const stealer = this.players
          .filter((p) => p.team === 'home')
          .sort((a, b) => Math.hypot(a.x - this.ball.x, a.y - this.ball.y) - Math.hypot(b.x - this.ball.x, b.y - this.ball.y))[0];
        if (stealer && carrier && carrier.team === 'away') {
          this.executeSteal(stealer, carrier);
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！死亡抄截！', color: '#22d3ee' });
      } else if (optionId === 'close_out') {
        for (const p of this.players) {
          if (p.team === 'home') p.clutchBuffTimer = 6;
        }
        if (carrier && carrier.team === 'away') carrier.cooldown = 0.8;
        this.events.push({ type: 'clutch_resolve', label: '神指揮！全面鎖死外線！', color: '#a855f7' });
      } else if (optionId === 'block_party') {
        for (const p of this.players) {
          if (p.team === 'home') {
            p.clutchBuffTimer = 6.5;
            p.skillCooldown = 0;
          }
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！雙塔禁飛火鍋！', color: '#10b981' });
      }
    }
  }

  // ============================================================
  // Fixed-Timestep Main Loop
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

    if (this.clutchPrompt) {
      this.clutchPrompt.timeRemaining -= clampedDt;
      if (this.autoClutch || this.clutchPrompt.timeRemaining <= 0) {
        this.resolveClutchOption(this.clutchPrompt.options[0].id);
      } else {
        this.stepAccumulated(clampedDt * 0.14);
        return;
      }
    }

    if (this.phase === 'fulltime') return;

    // Dramatic Buzzer-Beater / Match-Point Slow-Motion!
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
    stepHoopSpring(this.hoop, dt);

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
      stepBasketballPhysics(this.ball, dt, this.hoop);
      for (const p of this.players) {
        p.animTime += dt;
        if (p.rimHangTimer > 0) {
          p.rimHangTimer = Math.max(0, p.rimHangTimer - dt);
          p.x = HOOP_X;
          p.y = HOOP_Y + 6;
          p.z = 54 + Math.sin(p.animTime * 16) * 4;
          continue;
        }
        if (p.action === 'celebrate') p.vz = p.z <= 0 ? 110 : p.vz - 520 * dt;
        p.z = Math.max(0, p.z + p.vz * dt);
      }
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.finishPostScoreTransition();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Clocks!
    if (!this.isOvertime) {
      this.clockSec = Math.max(0, this.clockSec - dt);
    }
    this.shotClock = Math.max(0, this.shotClock - dt);

    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.cutInCooldown > 0) this.cutInCooldown = Math.max(0, this.cutInCooldown - dt);

    // Away coach adapts tactic dynamically
    this.awayTacticTimer -= dt;
    if (this.awayTacticTimer <= 0) {
      this.awayTacticTimer = 22;
      if (this.awayScore + 4 < this.homeScore) this.awayTactic = 'splash_three';
      else if (this.awayScore > this.homeScore + 3) this.awayTactic = 'lockdown_d';
    }

    // Shot clock violation!
    if (this.shotClock <= 0 && this.ball.flightMode !== 'shot') {
      this.events.push({ type: 'buzzer', kind: 'shot_clock' });
      const nextOff: TeamSide = this.offenseTeam === 'home' ? 'away' : 'home';
      this.addCommentary(`⏱️ 12 秒進攻違例！交換球權由 ${nextOff === 'home' ? this.config.homeName : this.config.awayName} 進攻！`, 'defense');
      this.setupCheckBall(nextOff);
      this.phase = 'check_ball';
      this.phaseTimer = 0.5;
      return;
    }

    // Step AI & 3D Ball Physics
    stepBasketballAI(
      {
        ball: this.ball,
        players: this.players,
        offenseTeam: this.offenseTeam,
        needsClearArc: this.needsClearArc,
        shotClock: this.shotClock,
        clockSec: this.clockSec,
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        homeTactic: this.homeTactic,
        awayTactic: this.awayTactic,
        homeRelics: this.homeRelics,
        homeOverdrive: this.overdriveTimer > 0,
        onShoot: (s, is3, skill, fade) => this.executeShoot(s, is3, skill, fade),
        onStartDunk: (d, skill) => this.executeStartDunk(d, skill),
        onCompleteDunk: (d) => this.executeCompleteDunk(d),
        onPass: (p, r, skill, oop, gold) => this.executePass(p, r, skill, oop, gold),
        onAnkleBreaker: (d, v) => this.executeAnkleBreaker(d, v),
        onSteal: (s, v) => this.executeSteal(s, v),
        onBlock: (b, s, skill) => this.executeBlock(b, s, skill),
        onRebound: (r, putback) => this.executeRebound(r, putback),
        onReceivePass: (r, oop) => this.executeReceivePass(r, oop),
        onClearArc: () => {
          this.needsClearArc = false;
          this.addCommentary(`✅ 已退至三分線外！進攻全面啟動！`, 'normal');
        },
      },
      dt,
      this.simTime,
    );

    const phys = stepBasketballPhysics(this.ball, dt, this.hoop);
    if (phys.floorBounce) {
      this.events.push({ type: 'dribble_bounce', x: phys.floorBounce.x, y: phys.floorBounce.y });
    }
    if (phys.rimMissed) {
      this.events.push({ type: 'rim_clang', x: HOOP_X, y: HOOP_Y });
      this.events.push({ type: 'camera_shake', trauma: 0.25 });
      const shooter = this.players.find((p) => p.data.id === this.ball.shotShooterId);
      if (shooter) shooter.streak = 0; // cools off streak!
      this.addCommentary(`💥 噹！打鐵彈框而出，籃下激戰搶籃板！`, 'normal');
    }
    if (phys.madeBasket) {
      const shooter =
        this.players.find((p) => p.data.id === this.ball.shotShooterId) ??
        this.players.find((p) => p.team === this.offenseTeam)!;
      const playType = this.ball.isBuzzerShot
        ? 'BUZZER'
        : this.ball.shotValue === 3
          ? 'THREE'
          : 'SWISH';
      this.handleBasketScored(shooter, this.ball.shotValue, playType, this.ball.activeSkill);
      return;
    }

    // Clutch Time Check
    this.clutchCooldown -= dt;
    if (this.clutchCooldown <= 0 && !this.clutchPrompt && !this.cutIn && !this.needsClearArc) {
      this.maybeTriggerClutchTime();
    }

    // End of regulation clock (let any airborne shot finish for BUZZER BEATER drama!)
    if (!this.isOvertime && this.clockSec <= 0 && this.ball.flightMode !== 'shot') {
      if (this.homeScore === this.awayScore) {
        this.isOvertime = true;
        this.phase = 'overtime_intro';
        this.phaseTimer = 1.1;
        this.events.push({ type: 'buzzer', kind: 'overtime' });
        this.setupCheckBall('home');
        this.addCommentary(`🔥 時間歸零戰平！進入【黃金絕殺加時賽】——誰先進球就贏！`, 'fire');
      } else {
        this.phase = 'fulltime';
        this.events.push({ type: 'buzzer', kind: 'final' });
        this.addCommentary(`🏁 終場哨響！最終比分 ${this.homeScore} : ${this.awayScore}！`, 'score');
      }
    }
  }

  // ============================================================
  // Action Executions
  // ============================================================

  private executeShoot(
    shooter: CourtPlayerState,
    isThree: boolean,
    skill: SkillId | null,
    isFadeaway: boolean,
  ): void {
    const shtStat = getEffectiveStat(shooter, 'sht', ctxLike(this));
    const nearestDef = Math.min(
      ...this.players
        .filter((d) => d.team !== shooter.team && d.action !== 'ankle_broken')
        .map((d) => Math.hypot(d.x - shooter.x, d.y - shooter.y)),
      160,
    );
    const contestPenalty = nearestDef < 32 ? (isFadeaway ? 0.08 : 0.22) : nearestDef < 52 ? 0.08 : 0;
    const isOnFire = isPlayerOnFire(shooter, this.homeRelics);
    const hasSplashRelic = shooter.team === 'home' && isThree && this.homeRelics.has('splash_brothers');
    const hasBuzzerRelic = shooter.team === 'home' && this.shotClock <= 4 && this.homeRelics.has('buzzer_aura');
    const hasTriRelic =
      shooter.team === 'home' &&
      this.homeRelics.has('triangle_gold') &&
      this.lastPasserIdByTeam.home !== null &&
      shooter.chemistryPartners.includes(this.lastPasserIdByTeam.home);

    const baseProb = (isThree ? 0.37 : 0.54) + (shtStat - 74) * 0.0065;
    const bonus =
      (skill ? 0.2 : 0) +
      (isOnFire ? 0.16 : 0) +
      (hasSplashRelic ? 0.14 : 0) +
      (hasBuzzerRelic ? 0.22 : 0) +
      (hasTriRelic ? 0.14 : 0) +
      (shooter.clutchBuffTimer > 0 ? 0.15 : 0);

    const makeProb = Math.max(0.16, Math.min(0.92, baseProb + bonus - contestPenalty));
    const willMake = Math.random() < makeProb;

    const isBuzzer = this.clockSec <= 3.5 || this.shotClock <= 1.8 || this.isOvertime;
    const effectiveSkill = skill ?? (hasBuzzerRelic ? 'stepback_three' : null);

    shooter.action = 'jump_shot';
    shooter.actionTimer = 0.44;
    shooter.vz = 170;
    shooter.cooldown = 0.7;
    shooter.facingX = HOOP_X >= shooter.x ? 1 : -1;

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

    const dist = Math.hypot(HOOP_X - shooter.x, HOOP_Y - shooter.y);
    const flightTime = Math.max(0.58, Math.min(1.02, 0.48 + dist / 420));
    const targetX = willMake ? HOOP_X : HOOP_X + (Math.random() > 0.5 ? 12 : -12);
    const targetY = willMake ? HOOP_Y : HOOP_Y + 10;
    launchBallisticArc(
      this.ball,
      shooter.x,
      shooter.y,
      shooter.z + 36,
      targetX,
      targetY,
      RIM_Z,
      flightTime,
    );

    if (shooter.team === 'home') {
      this.stats.homeFgAtt++;
      if (isThree) this.stats.home3Att++;
      this.addHomeHype(isThree ? 6 : 4);
    } else {
      this.stats.awayFgAtt++;
      if (isThree) this.stats.away3Att++;
    }

    this.events.push({
      type: 'shot_release',
      x: shooter.x,
      y: shooter.y,
      isThree,
      skill: effectiveSkill,
      isOnFire,
    });

    if (effectiveSkill) {
      if (shooter.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META[effectiveSkill];
      this.hitStopTimer = 0.07;
      this.triggerCutIn(shooter.data, shooter.team, meta.name, meta.enName, meta.color, meta.accent);
      this.addCommentary(
        `🎯 ${shooter.data.name} 祭出【${meta.name}】！超高彩虹弧線直飛籃框！`,
        isOnFire ? 'fire' : 'hype',
      );
    } else if (isBuzzer && !this.lastBuzzerTriggered) {
      this.lastBuzzerTriggered = true;
      this.addCommentary(`⏱️ 壓哨出手！！${shooter.data.name} 讀秒拔起投射！`, 'fire');
    }
  }

  private executeStartDunk(dunker: CourtPlayerState, skill: SkillId | null): void {
    const isFire = isPlayerOnFire(dunker, this.homeRelics) || (dunker.team === 'home' && this.overdriveTimer > 0);
    const dunkDef = pickRandomDunk(isFire ? 'fire' : skill ? 'skill' : 'normal');

    dunker.action = 'dunk_flight';
    dunker.dunkStartX = dunker.x;
    dunker.dunkStartY = dunker.y;
    dunker.dunkTargetX = HOOP_X;
    dunker.dunkTargetY = HOOP_Y + 12;
    dunker.dunkProgress = 0;
    dunker.dunkSkill = skill;
    dunker.activeDunkId = dunkDef.id;
    dunker.cooldown = 0.9;

    this.ball.activeSkill = skill;
    this.ball.isOnFireBall = isFire;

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

    // Shockwave crater / lightning knocks nearby defenders back dramatically!
    if (dunkDef.impact === 'shockwave_crater' || dunkDef.impact === 'blackhole_vortex' || dunkDef.impact === 'sonic_boom') {
      for (const d of this.players) {
        if (d.team !== dunker.team && Math.hypot(d.x - HOOP_X, d.y - HOOP_Y) < 130) {
          d.action = 'ankle_broken';
          d.actionTimer = 0.95;
          d.vx = (d.x >= HOOP_X ? 1 : -1) * 145;
          d.vy = 95;
        }
      }
    }

    this.ball.ownerId = null;
    this.ball.flightMode = 'loose';
    this.ball.x = HOOP_X;
    this.ball.y = HOOP_Y;
    this.ball.z = RIM_Z - 6;
    this.ball.vx = (Math.random() - 0.5) * 40;
    this.ball.vy = 25;
    this.ball.vz = -180;

    triggerRimDunkImpulse(this.hoop, dunkDef.tier === 'mythic' ? 1.85 : skillUsed || isOnFire ? 1.5 : 1.15);

    if (dunker.team === 'home') {
      this.stats.homeFgAtt++;
      this.stats.homeDunks++;
    } else {
      this.stats.awayFgAtt++;
      this.stats.awayDunks++;
    }

    this.events.push({
      type: 'dunk_slam',
      x: HOOP_X,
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
    this.ball.ownerId = null;
    this.ball.flightMode = isAlleyOop ? 'alley_oop' : 'pass';
    this.ball.targetPlayerId = receiver.data.id;
    this.ball.lastTouchTeam = passer.team;
    this.ball.lastTouchPlayerId = passer.data.id;
    this.lastPasserIdByTeam[passer.team] = passer.data.id;
    this.ball.activeSkill = skill;
    this.ball.isOnFireBall = isPlayerOnFire(passer, this.homeRelics);

    const destX = isAlleyOop ? HOOP_X + (receiver.x < HOOP_X ? -18 : 18) : receiver.x;
    const destY = isAlleyOop ? HOOP_Y + 34 : receiver.y;
    const destZ = isAlleyOop ? RIM_Z + 12 : 28;
    const t = isAlleyOop ? 0.46 : Math.max(0.24, Math.hypot(destX - passer.x, destY - passer.y) / 560);

    launchBallisticArc(this.ball, passer.x, passer.y, 30, destX, destY, destZ, t);

    if (isAlleyOop) {
      receiver.x = destX;
      receiver.y = destY + 18;
      receiver.vz = 220;
    }

    if (passer.team === 'home') {
      this.addHomeHype(isAlleyOop ? 10 : isGoldenLink ? 5 : 2);
    }

    this.events.push({
      type: 'pass_beam',
      fromX: passer.x,
      fromY: passer.y,
      toX: destX,
      toY: destY,
      color: isAlleyOop ? '#f59e0b' : skill === 'nolook_dime' ? '#38bdf8' : '#facc15',
      isAlleyOop,
    });

    if (skill) {
      if (passer.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META[skill];
      this.triggerCutIn(passer.data, passer.team, meta.name, meta.enName, meta.color, meta.accent);
      this.addCommentary(
        isAlleyOop
          ? `🚀 ${passer.data.name} 高拋【天際空中接力】直掛籃框！`
          : `✨ ${passer.data.name} 祭出【不看人魔術傳】秒傳空檔！`,
        'hype',
      );
    }
  }

  private executeReceivePass(receiver: CourtPlayerState, wasAlleyOop: boolean): void {
    if (wasAlleyOop) {
      // Mid-air catch STRAIGHT INTO WILD ALLEY-OOP SLAM!
      const oopDunk = pickRandomDunk('fire');
      receiver.dunkStartX = receiver.x;
      receiver.dunkStartY = receiver.y;
      receiver.dunkTargetX = HOOP_X;
      receiver.dunkTargetY = HOOP_Y + 10;
      receiver.dunkProgress = 0.28;
      receiver.dunkSkill = 'sky_alley_oop';
      receiver.activeDunkId = oopDunk.id;
      receiver.action = 'dunk_flight';
      this.ball.ownerId = receiver.data.id;
      this.ball.flightMode = 'held';
      return;
    }

    this.ball.ownerId = receiver.data.id;
    this.ball.flightMode = 'held';
    this.ball.targetPlayerId = null;
    this.ball.lastTouchTeam = receiver.team;
    this.ball.lastTouchPlayerId = receiver.data.id;
    this.ball.activeSkill = null;
    if (this.needsClearArc && isBehindThreePointArc(receiver.x, receiver.y)) {
      this.needsClearArc = false;
    }
  }

  private executeAnkleBreaker(dribbler: CourtPlayerState, victim: CourtPlayerState): void {
    victim.action = 'ankle_broken';
    victim.actionTimer = 1.35;
    victim.vx = (victim.x >= dribbler.x ? 1 : -1) * 110;
    victim.vy = 55;
    victim.cooldown = 1.4;

    if (dribbler.team === 'home') {
      this.addHomeHype(14);
      this.stats.homeSkillsUsed++;
      if (this.homeRelics.has('ankle_reaper')) {
        for (const m of this.players) {
          if (m.team === 'home') m.skillCooldown = 0;
        }
      }
    } else {
      this.stats.awaySkillsUsed++;
    }

    this.hitStopTimer = 0.065;
    this.events.push({ type: 'ankle_broken', x: victim.x, y: victim.y });
    this.events.push({ type: 'camera_shake', trauma: 0.48 });
    const meta = SKILL_META.ankle_breaker;
    this.triggerCutIn(dribbler.data, dribbler.team, meta.name, meta.enName, meta.color, meta.accent);
    this.addCommentary(`⚡ 腳踝終結！！${dribbler.data.name} 直接把 ${victim.data.name} 晃倒在地！`, 'hype');
  }

  private executeSteal(stealer: CourtPlayerState, victim: CourtPlayerState): void {
    stealer.steals += 1;
    victim.cooldown = 0.9;
    this.offenseTeam = stealer.team;
    this.needsClearArc = !isBehindThreePointArc(stealer.x, stealer.y);
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball.ownerId = stealer.data.id;
    this.ball.flightMode = 'held';
    this.ball.lastTouchTeam = stealer.team;
    this.ball.lastTouchPlayerId = stealer.data.id;
    this.ball.activeSkill = null;

    if (stealer.team === 'home') {
      this.stats.homeSteals++;
      this.addHomeHype(14);
    }

    this.events.push({ type: 'steal', x: stealer.x, y: stealer.y });
    this.addCommentary(`💨 死亡抄截！${stealer.data.name} 瞬間斷走球權反攻！`, 'defense');
  }

  private executeBlock(blocker: CourtPlayerState, shooter: CourtPlayerState, isSkill: boolean): void {
    blocker.blocks += 1;
    shooter.streak = 0;

    this.ball.ownerId = null;
    this.ball.flightMode = 'rebound';
    this.ball.activeSkill = null;
    this.ball.isOnFireBall = false;
    this.ball.vx = (blocker.x < HOOP_X ? 1 : -1) * (160 + Math.random() * 110);
    this.ball.vy = 135 + Math.random() * 85;
    this.ball.vz = 140;

    if (blocker.team === 'home') {
      this.stats.homeBlocks++;
      this.addHomeHype(this.homeRelics.has('block_party') ? 22 : 14);
      if (isSkill) this.stats.homeSkillsUsed++;
    } else {
      this.stats.awayBlocks++;
      if (isSkill) this.stats.awaySkillsUsed++;
    }

    this.hitStopTimer = 0.1;
    this.events.push({ type: 'block_swat', x: blocker.x, y: blocker.y, isSkill });
    this.events.push({ type: 'camera_shake', trauma: 0.72 });

    if (isSkill) {
      const meta = SKILL_META.chasedown_block;
      this.triggerCutIn(blocker.data, blocker.team, meta.name, meta.enName, meta.color, meta.accent);
    }
    this.addCommentary(`🖐️ 釘板大火鍋！！${blocker.data.name} 把 ${shooter.data.name} 的出手直接扇飛！`, 'defense');
  }

  private executeRebound(rebounder: CourtPlayerState, isPutback: boolean): void {
    rebounder.rebounds += 1;
    const prevOffense = this.offenseTeam;
    this.offenseTeam = rebounder.team;
    this.shotClock = SHOT_CLOCK_SEC;
    this.ball.ownerId = rebounder.data.id;
    this.ball.flightMode = 'held';
    this.ball.lastTouchTeam = rebounder.team;
    this.ball.lastTouchPlayerId = rebounder.data.id;
    this.ball.activeSkill = null;

    if (rebounder.team === 'home') {
      this.addHomeHype(isPutback ? 12 : 6);
    }

    if (rebounder.team !== prevOffense) {
      this.needsClearArc = !isBehindThreePointArc(rebounder.x, rebounder.y);
      this.addCommentary(`💪 ${rebounder.data.name} 保護下關鍵防守籃板！`, 'defense');
    } else if (isPutback) {
      this.addCommentary(`🔥 ${rebounder.data.name} 霸王進攻板——空中直接補扣炸框！！`, 'fire');
      this.executeStartDunk(rebounder, 'titan_board');
    } else {
      this.needsClearArc = false;
      this.addCommentary(`💪 ${rebounder.data.name} 抓下關鍵進攻籃板，二次進攻！`, 'hype');
    }
  }

  private handleBasketScored(
    scorer: CourtPlayerState,
    points: 2 | 3,
    playType: ScoreBannerState['playType'],
    skill: SkillId | null,
    dunkDef?: DunkMoveDef,
  ): void {
    scorer.points += points;
    scorer.streak += 1;

    if (scorer.team === 'home') {
      this.homeScore += points;
      this.stats.homeFgMade++;
      if (points === 3) this.stats.home3Made++;
      let hype = points === 3 ? 16 : 12;
      if (playType === 'DUNK' || playType === 'ALLEY-OOP') {
        hype += this.homeRelics.has('lob_city_wires') ? 14 : 6;
      }
      this.addHomeHype(hype);

      if (points === 3 && this.homeRelics.has('splash_brothers')) {
        for (const p of this.players) {
          if (p.team === 'home') p.stamina = Math.min(100, p.stamina + 12);
        }
      }
    } else {
      this.awayScore += points;
      this.stats.awayFgMade++;
      if (points === 3) this.stats.away3Made++;
      this.addHomeHype(8);
    }

    const assistId = this.lastPasserIdByTeam[scorer.team];
    if (assistId && assistId !== scorer.data.id) {
      const a = this.players.find((p) => p.data.id === assistId);
      if (a) a.assists += 1;
    }

    const isOnFire = isPlayerOnFire(scorer, this.homeRelics);
    const skillName = skill ? SKILL_META[skill].name : undefined;

    if (playType !== 'DUNK' && playType !== 'ALLEY-OOP') {
      this.events.push({ type: 'swish', x: HOOP_X, y: HOOP_Y, points, isOnFire });
    }

    this.nextCheckBallTeam = scorer.team === 'home' ? 'away' : 'home';
    this.phase = 'score_celebration';
    this.phaseTimer =
      playType === 'DUNK' || playType === 'ALLEY-OOP' || playType === 'BUZZER' ? 1.1 : 0.82;
    this.clutchPrompt = null;
    this.lastBuzzerTriggered = false;
    scorer.action = 'celebrate';

    const isNewUnlock = dunkDef ? recordUnlockedDunk(dunkDef.id) : false;

    this.scoreBanner = {
      active: true,
      scoringTeam: scorer.team,
      scorerName: scorer.data.name,
      scorerNickname: scorer.data.nickname,
      pointsAdded: points,
      playType,
      skillUsed: skillName,
      dunkCode: dunkDef?.code,
      dunkName: dunkDef?.name,
      dunkEnName: dunkDef?.enName,
      isNewDunkUnlock: isNewUnlock,
      isOnFire,
      timer: 1.45,
      duration: 1.45,
    };

    const tag = dunkDef
      ? `💥 ${dunkDef.code}【${dunkDef.name}】`
      : playType === 'BUZZER'
        ? '⏱️ 壓哨絕殺'
        : points === 3
          ? '🎯 空心三分雨'
          : '🏀 精準刷網';

    const line = `${tag}！${scorer.data.name} "${scorer.data.nickname}" +${points}分${isOnFire ? ' 🔥 ON FIRE!!' : ''} (${this.homeScore}:${this.awayScore})`;
    this.addCommentary(line, isOnFire ? 'fire' : 'score');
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
      this.phaseTimer = 1.0;
      this.setupCheckBall('home');
      this.events.push({ type: 'buzzer', kind: 'overtime' });
      this.addCommentary(`🔥 壓哨追平！進入【黃金絕殺加時賽】！`, 'fire');
      return;
    }

    this.setupCheckBall(this.nextCheckBallTeam);
    this.phase = 'check_ball';
    this.phaseTimer = 0.55;
  }

  private maybeTriggerClutchTime(): void {
    const owner = this.ball.ownerId
      ? this.players.find((p) => p.data.id === this.ball.ownerId) ?? null
      : null;
    if (!owner) return;

    if (owner.team === 'home') {
      const flyer = this.players
        .filter((m) => m.team === 'home' && m.data.id !== owner.data.id)
        .sort((a, b) => b.data.stats.dnk - a.data.stats.dnk)[0];
      const options: ClutchOption[] = [
        {
          id: 'alley_oop',
          hotkey: 'Q',
          title: '天際空中接力',
          subtitle: '高拋空接暴扣炸框',
          color: '#f59e0b',
          hintVector: flyer ? { fromX: owner.x, fromY: owner.y, toX: HOOP_X, toY: HOOP_Y + 26 } : undefined,
        },
        {
          id: 'stepback_3',
          hotkey: 'W',
          title: '後撤步三分雨',
          subtitle: '彩虹空心 +3 分',
          color: '#a855f7',
          hintVector: { fromX: owner.x, fromY: owner.y, toX: HOOP_X, toY: HOOP_Y },
        },
        {
          id: 'ankle_iso',
          hotkey: 'E',
          title: '晃倒單挑暴扣',
          subtitle: '腳踝終結直殺籃下',
          color: '#22d3ee',
          hintVector: { fromX: owner.x, fromY: owner.y, toX: HOOP_X, toY: HOOP_Y + 55 },
        },
      ];

      this.clutchPrompt = {
        id: this.nextClutchId++,
        mode: 'offense',
        headline: 'CLUTCH TIME・關鍵進攻戰術！',
        playerName: owner.data.name,
        timeRemaining: 3.8,
        duration: 3.8,
        options,
      };
      this.events.push({ type: 'clutch_trigger', mode: 'offense' });
    } else {
      const options: ClutchOption[] = [
        {
          id: 'rip_steal',
          hotkey: 'Q',
          title: '死亡閃電抄截',
          subtitle: '立刻斷球發動反攻',
          color: '#22d3ee',
        },
        {
          id: 'close_out',
          hotkey: 'W',
          title: '全員封鎖外線',
          subtitle: '鎖死對手三分出手',
          color: '#a855f7',
        },
        {
          id: 'block_party',
          hotkey: 'E',
          title: '雙塔釘板火鍋',
          subtitle: '禁飛區模式賞大帽',
          color: '#10b981',
        },
      ];

      this.clutchPrompt = {
        id: this.nextClutchId++,
        mode: 'defense',
        headline: 'CLUTCH TIME・關鍵防守指令！',
        playerName: owner.data.name,
        timeRemaining: 3.6,
        duration: 3.6,
        options,
      };
      this.events.push({ type: 'clutch_trigger', mode: 'defense' });
    }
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
      timer: 0.88,
      duration: 0.88,
    };
  }

  private addHomeHype(amount: number): void {
    if (this.overdriveTimer > 0) return;
    this.homeHype = Math.min(100, this.homeHype + amount * TACTIC_META[this.homeTactic].hypeGainMult);
  }

  private formatClock(): string {
    if (this.isOvertime) return 'OT';
    const sec = Math.ceil(this.clockSec);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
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

  isRain(): boolean {
    return this.config.court === 'harbor_storm';
  }

  getWinner(): TeamSide | null {
    if (this.phase !== 'fulltime') return null;
    return this.homeScore >= this.awayScore ? 'home' : 'away';
  }

  getMvp(): CourtPlayerState {
    return [...this.players].sort((a, b) => {
      const sa = a.points * 2 + a.assists * 2.5 + a.blocks * 3 + a.rebounds * 1.5 + a.steals * 2.5;
      const sb = b.points * 2 + b.assists * 2.5 + b.blocks * 3 + b.rebounds * 1.5 + b.steals * 2.5;
      return sb - sa;
    })[0];
  }

  getMatchResult(): MatchResult {
    const mvp = this.getMvp();
    return {
      winner: this.getWinner() ?? 'home',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      wentOvertime: this.isOvertime,
      mvpPlayerId: mvp.data.id,
      mvpName: `${mvp.data.name} "${mvp.data.nickname}"`,
      stats: { ...this.stats },
      highlights: this.highlights.slice(-8),
    };
  }

  getHudState(): MatchHudState {
    const mvp = this.getMvp();
    return {
      phase: this.phase,
      clockSec: this.clockSec,
      shotClock: Math.ceil(this.shotClock),
      isOvertime: this.isOvertime,
      targetScore: TARGET_SCORE,
      offenseTeam: this.offenseTeam,
      needsClearArc: this.needsClearArc,
      homeName: this.config.homeName,
      awayName: this.config.awayName,
      homeColor: this.config.homeKit.primary,
      awayColor: this.config.awayKit.primary,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      homeHype: Math.round(this.homeHype),
      overdriveTimer: Number(this.overdriveTimer.toFixed(1)),
      homeTactic: this.homeTactic,
      awayTactic: this.awayTactic,
      speedMultiplier: this.speedMultiplier,
      autoClutch: this.autoClutch,
      clutchPrompt: this.clutchPrompt ? { ...this.clutchPrompt } : null,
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
        })),
      homeBench: [...this.homeBench],
      subsUsed: this.subsUsed,
      maxSubs: this.maxSubs,
      stats: { ...this.stats },
      courtName: this.config.courtName,
      weatherLabel: this.config.weatherLabel,
      mvpName: `${mvp.data.name} "${mvp.data.nickname}"`,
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
    homeOverdrive: engine.overdriveTimer > 0,
    clockSec: engine.clockSec,
    homeScore: engine.homeScore,
    awayScore: engine.awayScore,
  };
}
