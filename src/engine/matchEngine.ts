import { computeChemistryLinks, FORMATIONS, SKILL_META, TACTIC_META } from '../game/data/formations';
import type {
  BallState,
  ClutchOption,
  ClutchOptionId,
  ClutchPrompt,
  CommentaryLine,
  CutInState,
  FormationId,
  GoalBannerState,
  MatchHudState,
  MatchPhase,
  MatchResult,
  MatchStats,
  PitchPlayerState,
  PkShootoutState,
  PlayerData,
  RelicId,
  ReplayFrame,
  SkillId,
  StadiumTheme,
  TacticStyle,
  TeamKit,
  TeamSide,
} from '../game/types';
import { getAttackDirection, stepPlayersAI } from './ai';
import {
  GOAL_BOTTOM,
  GOAL_TOP,
  MATCH_MINUTES_PER_HALF,
  PITCH_H,
  PITCH_W,
  REAL_SECONDS_PER_HALF,
  REPLAY_BUFFER_FRAMES,
  SIM_DT,
} from './constants';
import { createNetMesh, stepBallPhysics, stepNetMesh, type NetSpringMesh } from './physics';

export type EngineVisualEvent =
  | { type: 'kick'; x: number; y: number; power: number; skill: SkillId | null }
  | { type: 'pass_beam'; fromX: number; fromY: number; toX: number; toY: number; color: string; isLaser: boolean }
  | { type: 'tackle'; x: number; y: number; isSkill: boolean }
  | { type: 'phantom_burst'; x: number; y: number; color: string }
  | { type: 'save'; x: number; y: number; isSkill: boolean }
  | { type: 'post_hit'; x: number; y: number; z: number }
  | { type: 'bounce'; x: number; y: number; intensity: number }
  | { type: 'goal'; team: TeamSide; x: number; y: number; scorerName: string; skill: SkillId | null }
  | { type: 'whistle'; kind: 'start' | 'half' | 'full' }
  | { type: 'overdrive'; team: TeamSide }
  | { type: 'clutch_trigger'; mode: 'attack' | 'defense' }
  | { type: 'clutch_resolve'; label: string; color: string }
  | { type: 'header_boom'; x: number; y: number }
  | { type: 'camera_shake'; trauma: number };

export interface MatchConfig {
  homeName: string;
  awayName: string;
  homeKit: TeamKit;
  awayKit: TeamKit;
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeStarters: PlayerData[];
  homeBench: PlayerData[];
  awayStarters: PlayerData[];
  homeRelics: RelicId[];
  stadium: StadiumTheme;
  stadiumName: string;
  weatherLabel: string;
  allowPenaltyShootout: boolean;
}

export class MatchEngine {
  readonly config: MatchConfig;
  readonly homeRelics: Set<RelicId>;

  phase: MatchPhase = 'kickoff';
  half: 1 | 2 = 1;
  elapsedHalfSimSec = 0;
  minute = 0;
  stoppageTime = 2;

  homeScore = 0;
  awayScore = 0;
  homeHype = 12;
  overdriveTimer = 0;

  homeTactic: TacticStyle;
  awayTactic: TacticStyle;
  homeFormation: FormationId;
  awayFormation: FormationId;

  speedMultiplier: 1 | 1.5 | 2 = 1;
  autoClutch = false;

  ball: BallState;
  players: PitchPlayerState[] = [];
  homeBench: PlayerData[];
  subsUsed = 0;
  maxSubs = 3;

  leftNet: NetSpringMesh = createNetMesh();
  rightNet: NetSpringMesh = createNetMesh();

  // Juice & Drama state
  hitStopTimer = 0;
  cutIn: CutInState | null = null;
  goalBanner: GoalBannerState | null = null;
  clutchPrompt: ClutchPrompt | null = null;
  clutchCooldown = 18; // sim seconds before next clutch
  private cutInCooldown = 0;
  private nextClutchId = 1;

  // Replay system
  private replayRing: ReplayFrame[] = [];
  replayPlaybackFrames: ReplayFrame[] = [];
  replayCursor = 0;
  phaseTimer = 1.1;
  private lastScoringTeam: TeamSide = 'home';

  // Commentary & stats
  commentary: CommentaryLine[] = [];
  private nextCommentaryId = 1;
  stats: MatchStats = {
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossessionTicks: 1,
    awayPossessionTicks: 1,
    homeSkillsUsed: 0,
    awaySkillsUsed: 0,
    clutchSuccesses: 0,
  };
  scorerSummary: Array<{ name: string; team: TeamSide; minute: number; skill?: string }> = [];
  lastPasserIdByTeam: Record<TeamSide, string | null> = { home: null, away: null };
  private thunderHealAcc = 0;
  private awayTacticTimer = 28;
  private simTime = 0;
  private accumulator = 0;

  // Penalty shootout
  pk: PkShootoutState | null = null;

  // Event sink consumed by renderer / audio
  events: EngineVisualEvent[] = [];

  constructor(config: MatchConfig) {
    this.config = config;
    this.homeRelics = new Set(config.homeRelics);
    this.homeTactic = config.homeTactic;
    this.awayTactic = config.awayTactic;
    this.homeFormation = config.homeFormation;
    this.awayFormation = config.awayFormation;
    this.homeBench = [...config.homeBench];

    if (this.homeRelics.has('overdrive_capacitor')) {
      this.homeHype = 35;
    }

    this.ball = this.createInitialBall();
    this.spawnPlayers();
    this.resetKickoffPositions('home');
    this.addCommentary(
      `歡迎來到${config.stadiumName}！${config.homeName} 對決 ${config.awayName}，大戰一觸即發！`,
      'hype',
    );
  }

  private createInitialBall(): BallState {
    return {
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      rotAngle: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: null,
      activeSkill: null,
      shotPower: 0,
      trail: [],
    };
  }

  private spawnPlayers(): void {
    const homeLinks = computeChemistryLinks(this.homeFormation, this.config.homeStarters);
    const homePartnerMap = new Map<number, string[]>();
    for (const link of homeLinks) {
      const a = this.config.homeStarters[link.fromIndex];
      const b = this.config.homeStarters[link.toIndex];
      if (!a || !b) continue;
      if (!homePartnerMap.has(link.fromIndex)) homePartnerMap.set(link.fromIndex, []);
      if (!homePartnerMap.has(link.toIndex)) homePartnerMap.set(link.toIndex, []);
      homePartnerMap.get(link.fromIndex)!.push(b.id);
      homePartnerMap.get(link.toIndex)!.push(a.id);
    }

    this.players = [];

    this.config.homeStarters.forEach((data, idx) => {
      const partners = homePartnerMap.get(idx) ?? [];
      this.players.push(this.createPitchPlayer(data, 'home', idx, partners));
    });

    this.config.awayStarters.forEach((data, idx) => {
      this.players.push(this.createPitchPlayer(data, 'away', idx, []));
    });
  }

  private createPitchPlayer(
    data: PlayerData,
    team: TeamSide,
    slotIndex: number,
    chemistryPartners: string[],
  ): PitchPlayerState {
    return {
      data,
      team,
      slotIndex,
      x: PITCH_W / 2,
      y: PITCH_H / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingX: team === 'home' ? 1 : -1,
      facingY: 0,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      animTime: Math.random() * 2,
      cooldown: 0,
      skillCooldown: 0,
      subBuffTimer: 0,
      clutchBuffTimer: 0,
      hasChemistryBonus: chemistryPartners.length > 0,
      chemistryPartners,
      afterimages: [],
      goalsScored: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
    };
  }

  private resetKickoffPositions(kickoffTeam: TeamSide): void {
    this.ball = this.createInitialBall();
    this.ball.lastTouchTeam = kickoffTeam;

    for (const p of this.players) {
      const form = FORMATIONS[p.team === 'home' ? this.homeFormation : this.awayFormation];
      const slot = form.slots[p.slotIndex] ?? form.slots[0];
      const dir = getAttackDirection(p.team);
      const halfX = Math.min(0.46, slot.x * 0.56);
      p.x = dir === 1 ? halfX * PITCH_W : (1 - halfX) * PITCH_W;
      p.y = slot.y * PITCH_H;
      p.z = 0;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.facingX = dir;
      p.facingY = 0;
      p.action = 'idle';
      p.actionTimer = 0;
      p.cooldown = 0.25;
      p.afterimages = [];
    }

    // Place kickoff striker right next to center spot
    const striker =
      this.players.find((p) => p.team === kickoffTeam && p.data.role === 'FWD') ??
      this.players.find((p) => p.team === kickoffTeam && p.slotIndex === 6);
    if (striker) {
      striker.x = PITCH_W / 2 - getAttackDirection(kickoffTeam) * 16;
      striker.y = PITCH_H / 2;
      this.ball.ownerId = striker.data.id;
      this.ball.lastTouchPlayerId = striker.data.id;
    }
  }

  // ============================================================
  // Coach Live Commands
  // ============================================================

  setTactic(tactic: TacticStyle): void {
    if (this.homeTactic === tactic) return;
    this.homeTactic = tactic;
    const meta = TACTIC_META[tactic];
    this.addCommentary(`教練場邊變陣！切換為【${meta.name}】！`, 'tactic');
  }

  setFormation(formation: FormationId): void {
    if (this.homeFormation === formation) return;
    this.homeFormation = formation;
    this.addCommentary(`場邊手勢指揮！陣型即時調整為 ${formation}！`, 'tactic');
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
    this.overdriveTimer = this.homeRelics.has('overdrive_capacitor') ? 16 : 12;
    for (const p of this.players) {
      if (p.team === 'home') {
        p.skillCooldown = 0;
        p.stamina = Math.min(100, p.stamina + 25);
      }
    }
    this.events.push({ type: 'overdrive', team: 'home' });
    this.events.push({ type: 'camera_shake', trauma: 0.65 });
    this.addCommentary(`⚡ 全隊覺醒 OVERDRIVE！${this.config.homeName} 全員燃燒金色氣焰！`, 'hype');
    return true;
  }

  substitutePlayer(outPlayerId: string, benchIndex: number): boolean {
    if (this.subsUsed >= this.maxSubs) return false;
    const benchPlayer = this.homeBench[benchIndex];
    if (!benchPlayer) return false;
    const pitchIdx = this.players.findIndex(
      (p) => p.team === 'home' && p.data.id === outPlayerId && p.data.role !== 'GK',
    );
    if (pitchIdx === -1) return false;

    const outgoing = this.players[pitchIdx];
    const incoming = this.createPitchPlayer(
      benchPlayer,
      'home',
      outgoing.slotIndex,
      outgoing.chemistryPartners,
    );
    incoming.x = outgoing.x;
    incoming.y = Math.max(24, Math.min(PITCH_H - 24, outgoing.y));
    incoming.facingX = outgoing.facingX;

    // Super-Sub / Bench Inferno buff!
    if (benchPlayer.skill === 'impact_spark' || this.homeRelics.has('super_sub_flame')) {
      incoming.subBuffTimer = this.homeRelics.has('super_sub_flame') ? 26 : 20;
      this.triggerCutIn(benchPlayer, 'home', SKILL_META.impact_spark.name, SKILL_META.impact_spark.enName, '#facc15', '#fef9c3', true);
    }

    if (this.ball.ownerId === outgoing.data.id) {
      this.ball.ownerId = incoming.data.id;
    }

    this.players[pitchIdx] = incoming;
    this.homeBench.splice(benchIndex, 1);
    this.subsUsed += 1;
    this.addCommentary(
      `🔄 換人調度！${benchPlayer.name} 替換 ${outgoing.data.name} 登場${incoming.subBuffTimer > 0 ? '，燃起超級替補電光！' : '！'}`,
      'tactic',
    );
    return true;
  }

  resolveClutchOption(optionId: ClutchOptionId): void {
    if (!this.clutchPrompt) return;
    const prompt = this.clutchPrompt;
    this.clutchPrompt = null;
    this.clutchCooldown = 32;
    this.stats.clutchSuccesses += 1;

    const hypeBonus = this.homeRelics.has('clutch_maestro') ? 24 : 12;
    this.addHomeHype(hypeBonus);

    const carrier = this.ball.ownerId
      ? this.players.find((p) => p.data.id === this.ball.ownerId) ?? null
      : null;

    if (prompt.mode === 'attack' && carrier && carrier.team === 'home') {
      carrier.clutchBuffTimer = 5;
      carrier.cooldown = 0;

      if (optionId === 'power_shot') {
        const oppGk = this.players.find((p) => p.team === 'away' && p.data.role === 'GK');
        const targetY =
          oppGk && oppGk.y > PITCH_H / 2 ? GOAL_TOP + 14 : GOAL_BOTTOM - 14;
        const skill: SkillId =
          carrier.data.skill === 'crescent_curve' ? 'crescent_curve' : 'blaze_cannon';
        const spin = skill === 'crescent_curve' ? (targetY < carrier.y ? -2.0 : 2.0) : 0;
        this.executeShoot(carrier, PITCH_W, targetY, 1.0, 0.22, spin, skill);
        this.events.push({ type: 'clutch_resolve', label: '神指揮！必殺重砲！', color: '#ff4d2e' });
        this.addCommentary(`🎯 神指揮！${carrier.data.name} 接獲指示果斷起腳必殺轟門！`, 'hype');
      } else if (optionId === 'killer_through') {
        const runners = this.players
          .filter((m) => m.team === 'home' && m.data.id !== carrier.data.id && m.data.role !== 'GK')
          .sort((a, b) => b.x - a.x);
        const runner = runners[0];
        if (runner) {
          runner.clutchBuffTimer = 5.5;
          runner.vx = 180;
          const leadX = Math.min(PITCH_W - 65, runner.x + 85);
          const leadY = Math.max(70, Math.min(PITCH_H - 70, runner.y));
          this.executePass(carrier, runner, leadX, leadY, 560, 15, 0, 'laser_thread', true);
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！穿雲直塞！', color: '#a855f7' });
        this.addCommentary(`🎯 神指揮！一記穿透全場防線的手術刀直塞！`, 'hype');
      } else if (optionId === 'whipped_cross') {
        const strikers = this.players
          .filter((m) => m.team === 'home' && m.data.id !== carrier.data.id && m.data.role !== 'GK')
          .sort((a, b) => (b.data.archetype === 'aerial' ? 1 : 0) - (a.data.archetype === 'aerial' ? 1 : 0));
        const target = strikers[0];
        if (target) {
          target.clutchBuffTimer = 5.5;
          target.x = Math.max(target.x, PITCH_W - 150);
          target.y = PITCH_H / 2 + (carrier.y < PITCH_H / 2 ? 32 : -32);
          this.executePass(
            carrier,
            target,
            target.x + 15,
            target.y,
            410,
            250,
            carrier.y < PITCH_H / 2 ? 1.25 : -1.25,
            'sky_thunder',
            true,
          );
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！弧線高空轟炸！', color: '#38bdf8' });
        this.addCommentary(`🎯 神指揮！邊路拉出絕美香蕉弧線傳中直尋禁區！`, 'hype');
      }
    } else if (prompt.mode === 'defense') {
      if (optionId === 'double_press') {
        const defs = this.players
          .filter((p) => p.team === 'home' && p.data.role !== 'GK')
          .sort(
            (a, b) =>
              Math.hypot(a.x - this.ball.x, a.y - this.ball.y) -
              Math.hypot(b.x - this.ball.x, b.y - this.ball.y),
          )
          .slice(0, 2);
        for (const d of defs) {
          d.clutchBuffTimer = 5;
          d.skillCooldown = 0;
          d.cooldown = 0;
        }
        if (carrier && carrier.team === 'away' && defs[0]) {
          this.executeTackle(defs[0], carrier, true);
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！鐵血雙人絞殺！', color: '#f97316' });
        this.addCommentary(`🛡️ 神指揮！雙人鐵血夾擊瞬間瓦解對手攻勢！`, 'tactic');
      } else if (optionId === 'offside_trap') {
        for (const p of this.players) {
          if (p.team === 'home' && p.data.role !== 'GK') {
            p.clutchBuffTimer = 5;
            p.x = Math.min(PITCH_W - 80, p.x + 42);
          }
        }
        if (carrier && carrier.team === 'away') {
          carrier.vx *= 0.2;
          carrier.cooldown = 0.85;
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！防線壓迫反搶！', color: '#22c55e' });
        this.addCommentary(`🛡️ 神指揮！全線前壓壓縮空間，逼迫對手停滯！`, 'tactic');
      } else if (optionId === 'keeper_rush') {
        const gk = this.players.find((p) => p.team === 'home' && p.data.role === 'GK');
        if (gk) {
          gk.clutchBuffTimer = 6;
          gk.skillCooldown = 0;
          gk.x = Math.min(92, gk.x + 26);
        }
        this.events.push({ type: 'clutch_resolve', label: '神指揮！門神覺醒封角！', color: '#10b981' });
        this.addCommentary(`🧤 神指揮！門神目光如炬封死所有射門角度！`, 'save');
      }
    }
  }

  skipReplay(): void {
    if (this.phase === 'replay') {
      this.finishReplayToKickoff();
    }
  }

  continueSecondHalf(): void {
    if (this.phase !== 'halftime') return;
    this.half = 2;
    this.elapsedHalfSimSec = 0;
    this.minute = 45;
    this.phase = 'kickoff';
    this.phaseTimer = 0.9;
    this.resetKickoffPositions('away');
    // Slight halftime stamina recovery
    for (const p of this.players) {
      p.stamina = Math.min(100, p.stamina + 18);
    }
    this.events.push({ type: 'whistle', kind: 'start' });
    this.addCommentary(`下半場開球！最後 45 分鐘決戰開始！`, 'hype');
  }

  // Interactive PK Shootout direction input
  choosePkDirection(dir: 'left' | 'center' | 'right'): void {
    if (this.phase !== 'pk_shootout' || !this.pk || this.pk.phase !== 'choose') return;
    const dirs: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
    const aiDir = dirs[Math.floor(Math.random() * 3)];

    if (this.pk.turn === 'home') {
      this.pk.chosenDir = dir;
      this.pk.keeperDir = aiDir;
    } else {
      this.pk.chosenDir = aiDir;
      this.pk.keeperDir = dir;
    }

    this.pk.phase = 'kicking';
    this.pk.timer = 1.05;

    // Animate ball rocket into goal corner!
    const dirY =
      this.pk.chosenDir === 'left'
        ? GOAL_TOP + 24
        : this.pk.chosenDir === 'right'
          ? GOAL_BOTTOM - 24
          : PITCH_H / 2;
    const shooterX = PITCH_W - 125;
    this.ball.x = shooterX;
    this.ball.y = PITCH_H / 2;
    this.ball.z = 0;
    this.ball.ownerId = null;
    this.ball.vx = (PITCH_W + 18 - shooterX) * 4.4;
    this.ball.vy = (dirY - PITCH_H / 2) * 4.2;
    this.ball.vz = 75;
    this.ball.activeSkill = this.pk.turn === 'home' ? 'blaze_cannon' : 'crescent_curve';
    this.ball.shotPower = 0.95;

    this.events.push({ type: 'kick', x: shooterX, y: PITCH_H / 2, power: 1, skill: this.ball.activeSkill });
  }

  // ============================================================
  // Fixed-Timestep Main Update
  // ============================================================

  update(realDt: number): void {
    const clampedDt = Math.min(0.05, realDt);

    // Hit-stop freeze frame
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - clampedDt);
      return;
    }

    // Cut-in banner ticks in real time (slows simulation underneath!)
    if (this.cutIn && this.cutIn.active) {
      this.cutIn.timer -= clampedDt;
      if (this.cutIn.timer <= 0) {
        this.cutIn = null;
      }
    }

    if (this.goalBanner && this.goalBanner.active) {
      this.goalBanner.timer -= clampedDt;
      if (this.goalBanner.timer <= 0) {
        this.goalBanner = null;
      }
    }

    // Clutch Time bullet-time countdown
    if (this.clutchPrompt) {
      this.clutchPrompt.timeRemaining -= clampedDt;
      if (this.autoClutch || this.clutchPrompt.timeRemaining <= 0) {
        const autoChoice = this.clutchPrompt.options[0].id;
        this.resolveClutchOption(autoChoice);
      } else {
        // Run world at dramatic 0.14x slow-mo while coach picks!
        this.stepAccumulated(clampedDt * 0.14);
        return;
      }
    }

    // Replay playback at 0.48x slow-motion
    if (this.phase === 'replay') {
      this.replayCursor += clampedDt * 60 * 0.48;
      if (this.replayCursor >= this.replayPlaybackFrames.length - 1) {
        this.finishReplayToKickoff();
      }
      return;
    }

    // Penalty shootout phase
    if (this.phase === 'pk_shootout') {
      this.stepPkShootout(clampedDt);
      return;
    }

    if (this.phase === 'halftime' || this.phase === 'fulltime') {
      return;
    }

    const timeScale =
      this.cutIn && this.cutIn.active
        ? 0.18
        : this.phase === 'goal_celebration'
          ? 0.65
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
    stepNetMesh(this.leftNet, dt);
    stepNetMesh(this.rightNet, dt);

    if (this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        this.events.push({ type: 'whistle', kind: 'start' });
      }
      return;
    }

    if (this.phase === 'goal_celebration') {
      stepBallPhysics(this.ball, dt, this.isRain(), this.leftNet, this.rightNet, false);
      for (const p of this.players) {
        p.animTime += dt;
        if (p.action === 'celebrate') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.96;
          p.vy *= 0.96;
        }
      }
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.replayRing.length > 40) {
          this.phase = 'replay';
          this.replayPlaybackFrames = [...this.replayRing];
          this.replayCursor = Math.max(0, this.replayPlaybackFrames.length - 175);
        } else {
          this.finishReplayToKickoff();
        }
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Advance match clock
    this.elapsedHalfSimSec += dt;
    const rawMin = (this.elapsedHalfSimSec / REAL_SECONDS_PER_HALF) * MATCH_MINUTES_PER_HALF;
    this.minute = Math.floor((this.half === 1 ? 0 : 45) + rawMin);

    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
    if (this.cutInCooldown > 0) {
      this.cutInCooldown = Math.max(0, this.cutInCooldown - dt);
    }

    // Thunder tempo relic stamina regen
    if (this.homeRelics.has('thunder_tackle')) {
      this.thunderHealAcc += dt;
      if (this.thunderHealAcc >= 5) {
        this.thunderHealAcc = 0;
        for (const p of this.players) {
          if (p.team === 'home') p.stamina = Math.min(100, p.stamina + 4);
        }
      }
    }

    // Opponent AI coach adapts tactic dynamically when trailing late
    this.awayTacticTimer -= dt;
    if (this.awayTacticTimer <= 0) {
      this.awayTacticTimer = 26;
      if (this.awayScore < this.homeScore && this.minute >= 62) {
        this.awayTactic = 'all_out';
      } else if (this.awayScore > this.homeScore && this.minute >= 72) {
        this.awayTactic = 'counter';
      }
    }

    // Track possession
    if (this.ball.ownerId) {
      const owner = this.players.find((p) => p.data.id === this.ball.ownerId);
      if (owner?.team === 'home') this.stats.homePossessionTicks++;
      else if (owner?.team === 'away') this.stats.awayPossessionTicks++;
    }

    // Step AI & Ball Physics
    stepPlayersAI(
      {
        ball: this.ball,
        players: this.players,
        homeFormation: this.homeFormation,
        awayFormation: this.awayFormation,
        homeTactic: this.homeTactic,
        awayTactic: this.awayTactic,
        homeRelics: this.homeRelics,
        homeOverdrive: this.overdriveTimer > 0,
        minute: this.minute,
        isRain: this.isRain(),
        onShoot: (s, tx, ty, pow, loft, spin, skill) =>
          this.executeShoot(s, tx, ty, pow, loft, spin, skill),
        onPass: (passer, rec, lx, ly, spd, loft, spin, skill, golden) =>
          this.executePass(passer, rec, lx, ly, spd, loft, spin, skill, golden),
        onTackle: (t, v, skill) => this.executeTackle(t, v, skill),
        onPhantomBurst: (p) => this.executePhantomBurst(p),
        onGkSave: (gk, caught, skill, dvx, dvy) => this.executeGkSave(gk, caught, skill, dvx, dvy),
        onGainControl: (p) => this.executeGainControl(p),
      },
      dt,
      this.simTime,
    );

    const phys = stepBallPhysics(this.ball, dt, this.isRain(), this.leftNet, this.rightNet, true);

    if (phys.bounced) {
      this.events.push({
        type: 'bounce',
        x: phys.bounced.x,
        y: phys.bounced.y,
        intensity: phys.bounced.intensity,
      });
    }

    if (phys.postHit) {
      this.events.push({ type: 'post_hit', ...phys.postHit });
      this.events.push({ type: 'camera_shake', trauma: 0.65 });
      this.hitStopTimer = 0.055;
      this.addCommentary(`💥 噹！！球狠狠砸在門柱上彈出！差之毫釐！`, 'hype');
    }

    if (phys.scoredTeam) {
      this.handleGoal(phys.scoredTeam);
      return;
    }

    if (phys.outOfBounds !== 'none') {
      this.handleOutOfBounds(phys.outOfBounds);
    }

    // Record frame for Instant Goal Replay
    this.recordReplayFrame();

    // Check Clutch Time trigger
    this.clutchCooldown -= dt;
    if (this.clutchCooldown <= 0 && !this.clutchPrompt && !this.cutIn) {
      this.maybeTriggerClutchTime();
    }

    // Check Half-Time / Full-Time
    const halfLimit = MATCH_MINUTES_PER_HALF + (this.half === 2 ? this.stoppageTime : 1);
    const currentHalfMin = this.minute - (this.half === 1 ? 0 : 45);
    if (currentHalfMin >= halfLimit) {
      if (this.half === 1) {
        this.phase = 'halftime';
        this.clutchPrompt = null;
        this.events.push({ type: 'whistle', kind: 'half' });
        this.addCommentary(
          `上半場哨響！目前比分 ${this.config.homeName} ${this.homeScore} : ${this.awayScore} ${this.config.awayName}`,
          'normal',
        );
      } else {
        this.clutchPrompt = null;
        if (this.homeScore === this.awayScore && this.config.allowPenaltyShootout) {
          this.startPkShootout();
        } else {
          this.phase = 'fulltime';
          this.events.push({ type: 'whistle', kind: 'full' });
          this.addCommentary(
            `全場結束！終場比分 ${this.homeScore} : ${this.awayScore}！`,
            'goal',
          );
        }
      }
    }
  }

  // ============================================================
  // Action Execution & Drama Events
  // ============================================================

  private executeShoot(
    shooter: PitchPlayerState,
    targetX: number,
    targetY: number,
    power: number,
    loft: number,
    spin: number,
    skill: SkillId | null,
  ): void {
    const dx = targetX - shooter.x;
    const dy = targetY - shooter.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    // Slight accuracy spread reduced by high SHO or skill
    const accSpread = skill ? 5 : Math.max(8, (100 - shooter.data.stats.sho) * 0.42);
    const aimY = targetY + (Math.random() - 0.5) * accSpread * 2;
    const adx = targetX - shooter.x;
    const ady = aimY - shooter.y;
    const adist = Math.max(1, Math.hypot(adx, ady));

    const hasBanana = shooter.team === 'home' && this.homeRelics.has('banana_physics');
    const speed =
      (450 + power * 235 + (skill ? 85 : 0)) * (hasBanana ? 1.14 : 1);

    this.ball.ownerId = null;
    this.ball.lastTouchTeam = shooter.team;
    this.ball.lastTouchPlayerId = shooter.data.id;
    this.ball.vx = (adx / adist) * speed;
    this.ball.vy = (ady / adist) * speed;
    this.ball.vz = 95 + loft * 260;
    this.ball.spin = spin;
    this.ball.activeSkill = skill;
    this.ball.shotPower = power;

    if (shooter.team === 'home') {
      this.stats.homeShots++;
      if (aimY > GOAL_TOP - 8 && aimY < GOAL_BOTTOM + 8) this.stats.homeShotsOnTarget++;
      this.addHomeHype(6 + (hasBanana ? 6 : 0) + (skill ? 8 : 0));
    } else {
      this.stats.awayShots++;
      if (aimY > GOAL_TOP - 8 && aimY < GOAL_BOTTOM + 8) this.stats.awayShotsOnTarget++;
    }

    this.events.push({ type: 'kick', x: shooter.x, y: shooter.y, power, skill });

    if (skill) {
      if (shooter.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;

      const meta = SKILL_META[skill];
      this.hitStopTimer = 0.085;
      this.events.push({ type: 'camera_shake', trauma: 0.52 });
      if (skill === 'sky_thunder') {
        this.events.push({ type: 'header_boom', x: shooter.x, y: shooter.y });
      }
      this.triggerCutIn(
        shooter.data,
        shooter.team,
        meta.name,
        meta.enName,
        meta.color,
        meta.accent,
      );
      this.addCommentary(
        `🔥 ${shooter.data.name} 釋放招牌絕技【${meta.name}】！球如炮彈般飛向球門！`,
        'hype',
      );
    } else if (dist < 220) {
      this.addCommentary(`${shooter.data.name} 禁區起腳怒射！`, 'normal');
    }
  }

  private executePass(
    passer: PitchPlayerState,
    _receiver: PitchPlayerState,
    leadX: number,
    leadY: number,
    speed: number,
    loft: number,
    spin: number,
    skill: SkillId | null,
    isGoldenLink: boolean,
  ): void {
    const dx = leadX - passer.x;
    const dy = leadY - passer.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    this.ball.ownerId = null;
    this.ball.lastTouchTeam = passer.team;
    this.ball.lastTouchPlayerId = passer.data.id;
    this.lastPasserIdByTeam[passer.team] = passer.data.id;
    this.ball.vx = (dx / dist) * speed;
    this.ball.vy = (dy / dist) * speed;
    this.ball.vz = loft;
    this.ball.spin = spin;
    this.ball.activeSkill = skill;
    this.ball.shotPower = skill ? 0.85 : isGoldenLink ? 0.65 : 0.35;

    if (passer.team === 'home') {
      this.addHomeHype(isGoldenLink ? 5 : 2.5);
    }

    this.events.push({ type: 'kick', x: passer.x, y: passer.y, power: 0.45, skill });

    if (skill === 'laser_thread' || isGoldenLink) {
      this.events.push({
        type: 'pass_beam',
        fromX: passer.x,
        fromY: passer.y,
        toX: leadX,
        toY: leadY,
        color: skill === 'laser_thread' ? '#c084fc' : '#facc15',
        isLaser: skill === 'laser_thread',
      });
    }

    if (skill === 'laser_thread') {
      if (passer.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META.laser_thread;
      this.triggerCutIn(passer.data, passer.team, meta.name, meta.enName, meta.color, meta.accent);
      this.addCommentary(`✨ ${passer.data.name} 祭出【魔術直塞】！直接撕碎防線！`, 'hype');
    }
  }

  private executeTackle(
    tackler: PitchPlayerState,
    victim: PitchPlayerState,
    isSkill: boolean,
  ): void {
    const dx = victim.x - tackler.x;
    const dy = victim.y - tackler.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    tackler.action = 'slide_tackle';
    tackler.actionTimer = 0.38;
    tackler.vx = (dx / dist) * 240;
    tackler.vy = (dy / dist) * 240;
    tackler.cooldown = 0.45;
    tackler.tackles += 1;

    victim.action = 'knockback';
    victim.actionTimer = isSkill || (tackler.team === 'home' && this.homeRelics.has('iron_wall_bonus')) ? 0.62 : 0.42;
    victim.vx = (dx / dist) * 140;
    victim.vy = (dy / dist) * 140;
    victim.cooldown = 0.85;

    // Transfer ball cleanly to tackler!
    this.ball.ownerId = tackler.data.id;
    this.ball.lastTouchTeam = tackler.team;
    this.ball.lastTouchPlayerId = tackler.data.id;
    this.ball.activeSkill = null;

    if (tackler.team === 'home') {
      this.addHomeHype(isSkill ? 11 : 6);
      if (this.homeRelics.has('gegenpress_engine') && tackler.x > PITCH_W * 0.45) {
        for (const p of this.players) {
          if (p.team === 'home') p.clutchBuffTimer = Math.max(p.clutchBuffTimer, 2.5);
        }
      }
    }

    this.events.push({ type: 'tackle', x: victim.x, y: victim.y, isSkill });
    if (isSkill) {
      if (tackler.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      this.hitStopTimer = 0.065;
      this.events.push({ type: 'camera_shake', trauma: 0.45 });
      const meta = SKILL_META.iron_breaker;
      this.triggerCutIn(tackler.data, tackler.team, meta.name, meta.enName, meta.color, meta.accent);
      this.addCommentary(`💥 ${tackler.data.name} 施展【鐵血飛鏟】！乾淨俐落斷下球權！`, 'tactic');
    }
  }

  private executePhantomBurst(player: PitchPlayerState): void {
    const dir = getAttackDirection(player.team);
    player.vx = dir * 270;
    player.vy += (Math.random() - 0.5) * 90;
    player.clutchBuffTimer = Math.max(player.clutchBuffTimer, 2.5);
    for (let i = 0; i < 4; i++) {
      player.afterimages.push({
        x: player.x - dir * i * 10,
        y: player.y,
        facingX: dir,
        action: 'dribble',
        animFrame: i % 4,
        alpha: 0.85 - i * 0.16,
        color: '#22d3ee',
      });
    }
    this.events.push({ type: 'phantom_burst', x: player.x, y: player.y, color: '#22d3ee' });
    if (player.team === 'home') {
      this.stats.homeSkillsUsed++;
      this.addHomeHype(8);
    } else {
      this.stats.awaySkillsUsed++;
    }
    this.addCommentary(`💨 ${player.data.name} 發動【幽靈穿刺】！留下一道青色殘影甩開後衛！`, 'hype');
  }

  private executeGkSave(
    gk: PitchPlayerState,
    caught: boolean,
    isSkill: boolean,
    deflectVx: number,
    deflectVy: number,
  ): void {
    gk.saves += 1;
    this.ball.activeSkill = null;
    this.ball.shotPower = 0.25;
    this.ball.lastTouchTeam = gk.team;
    this.ball.lastTouchPlayerId = gk.data.id;

    if (caught) {
      this.ball.ownerId = gk.data.id;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      gk.cooldown = 0.55;
    } else {
      this.ball.ownerId = null;
      this.ball.vx = deflectVx;
      this.ball.vy = deflectVy;
      this.ball.vz = 115;
    }

    if (gk.team === 'home') {
      this.addHomeHype(this.homeRelics.has('keeper_counter_arm') ? 18 : 9);
    }

    this.hitStopTimer = isSkill ? 0.09 : 0.045;
    this.events.push({ type: 'save', x: gk.x, y: gk.y, isSkill });
    this.events.push({ type: 'camera_shake', trauma: isSkill ? 0.55 : 0.25 });

    if (isSkill) {
      if (gk.team === 'home') this.stats.homeSkillsUsed++;
      else this.stats.awaySkillsUsed++;
      const meta = SKILL_META.spider_reflex;
      this.triggerCutIn(gk.data, gk.team, meta.name, meta.enName, meta.color, meta.accent);
      this.addCommentary(`🧤 不可思議！！${gk.data.name} 發動【門線蜘蛛】飛身把必進球拍出！`, 'save');
    } else {
      this.addCommentary(`🧤 ${gk.data.name} 精彩倒地撲救力保球門不失！`, 'save');
    }
  }

  private executeGainControl(player: PitchPlayerState): void {
    const incomingWasGolden =
      this.ball.lastTouchTeam === player.team &&
      this.ball.lastTouchPlayerId !== null &&
      player.chemistryPartners.includes(this.ball.lastTouchPlayerId);

    this.ball.ownerId = player.data.id;
    this.ball.lastTouchTeam = player.team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.activeSkill = null;
    this.ball.shotPower = 0;
    this.ball.z = 0;
    this.ball.vz = 0;

    if (incomingWasGolden && player.team === 'home' && this.homeRelics.has('golden_chemistry')) {
      player.clutchBuffTimer = Math.max(player.clutchBuffTimer, 2.2);
    }
  }

  private handleGoal(scoringTeam: TeamSide): void {
    this.lastScoringTeam = scoringTeam;
    if (scoringTeam === 'home') {
      this.homeScore += 1;
      this.addHomeHype(22);
    } else {
      this.awayScore += 1;
      this.addHomeHype(15); // Conceding sparks fighting spirit!
    }

    const scorer =
      this.players.find((p) => p.data.id === this.ball.lastTouchPlayerId && p.team === scoringTeam) ??
      this.players.find((p) => p.team === scoringTeam && p.data.role === 'FWD') ??
      this.players[0];

    scorer.goalsScored += 1;
    const assistId = this.lastPasserIdByTeam[scoringTeam];
    const assister =
      assistId && assistId !== scorer.data.id
        ? this.players.find((p) => p.data.id === assistId)
        : undefined;
    if (assister) assister.assists += 1;

    const skillUsed = this.ball.activeSkill ? SKILL_META[this.ball.activeSkill].name : undefined;

    this.scorerSummary.push({
      name: scorer.data.name,
      team: scoringTeam,
      minute: Math.max(1, this.minute),
      skill: skillUsed,
    });

    // Celebration sprint!
    scorer.action = 'celebrate';
    scorer.actionTimer = 0;
    scorer.vx = -getAttackDirection(scoringTeam) * 90;
    scorer.vy = (PITCH_H / 2 - scorer.y) * 0.5;

    this.phase = 'goal_celebration';
    this.phaseTimer = 1.85;
    this.hitStopTimer = 0.11;
    this.clutchPrompt = null;

    this.goalBanner = {
      active: true,
      scoringTeam,
      scorerName: scorer.data.name,
      scorerNickname: scorer.data.nickname,
      assistName: assister?.data.name,
      minute: Math.max(1, this.minute),
      skillUsed,
      timer: 2.35,
      duration: 2.35,
    };

    this.events.push({
      type: 'goal',
      team: scoringTeam,
      x: this.ball.x,
      y: this.ball.y,
      scorerName: scorer.data.name,
      skill: this.ball.activeSkill,
    });
    this.events.push({ type: 'camera_shake', trauma: 0.95 });

    this.addCommentary(
      `⚽ GOOOAAAL!! ${this.minute}' ${scorer.data.name}${skillUsed ? ` 以【${skillUsed}】` : ''}轟破球門！(${this.homeScore} : ${this.awayScore})`,
      'goal',
    );
  }

  private handleOutOfBounds(edge: 'left_line' | 'right_line' | 'top_line' | 'bottom_line'): void {
    const oppTeam: TeamSide = this.ball.lastTouchTeam === 'home' ? 'away' : 'home';

    // Corner kick when defender/GK deflected over own goal line!
    if ((edge === 'left_line' && this.ball.lastTouchTeam === 'home') || (edge === 'right_line' && this.ball.lastTouchTeam === 'away')) {
      const attackingTeam: TeamSide = edge === 'left_line' ? 'away' : 'home';
      const cornerX = edge === 'left_line' ? 18 : PITCH_W - 18;
      const cornerY = this.ball.y < PITCH_H / 2 ? 22 : PITCH_H - 22;
      const kicker =
        this.players.find((p) => p.team === attackingTeam && p.data.role === 'MID') ??
        this.players.find((p) => p.team === attackingTeam && p.data.role !== 'GK');
      const target =
        this.players.find((p) => p.team === attackingTeam && p.data.archetype === 'aerial') ??
        this.players.find((p) => p.team === attackingTeam && p.data.role === 'FWD');

      if (kicker && target) {
        kicker.x = cornerX;
        kicker.y = cornerY;
        const boxX = edge === 'left_line' ? 92 : PITCH_W - 92;
        const boxY = PITCH_H / 2 + (Math.random() - 0.5) * 65;
        target.x = boxX;
        target.y = boxY;
        this.executePass(
          kicker,
          target,
          boxX,
          boxY,
          365,
          240,
          cornerY < PITCH_H / 2 ? 1.15 : -1.15,
          null,
          false,
        );
        this.addCommentary(`🚩 角球開出！弧線球直旋禁區門前！`, 'hype');
        return;
      }
    }

    // Goal kick when attacker shoots wide
    if (edge === 'left_line' || edge === 'right_line') {
      const gkTeam: TeamSide = edge === 'left_line' ? 'home' : 'away';
      const gk = this.players.find((p) => p.team === gkTeam && p.data.role === 'GK');
      if (gk) {
        this.ball.x = gk.x;
        this.ball.y = gk.y;
        this.ball.z = 0;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.vz = 0;
        this.ball.ownerId = gk.data.id;
        this.ball.lastTouchTeam = gkTeam;
        this.ball.activeSkill = null;
        gk.cooldown = 0.45;
        return;
      }
    }

    // Fast snappy touchline throw-in to nearest opposing outfield player
    const thrower = this.players
      .filter((p) => p.team === oppTeam && p.data.role !== 'GK')
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.ball.x, a.y - this.ball.y) -
          Math.hypot(b.x - this.ball.x, b.y - this.ball.y),
      )[0];
    if (thrower) {
      const clampedY = edge === 'top_line' ? 24 : PITCH_H - 24;
      thrower.x = Math.max(40, Math.min(PITCH_W - 40, this.ball.x));
      thrower.y = clampedY;
      this.ball.x = thrower.x;
      this.ball.y = clampedY;
      this.ball.z = 0;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.ownerId = thrower.data.id;
      this.ball.lastTouchTeam = oppTeam;
      this.ball.activeSkill = null;
    }
  }

  private maybeTriggerClutchTime(): void {
    const owner = this.ball.ownerId
      ? this.players.find((p) => p.data.id === this.ball.ownerId) ?? null
      : null;
    if (!owner) return;

    // Attacking Clutch Opportunity!
    if (owner.team === 'home' && owner.x > PITCH_W * 0.62 && owner.data.role !== 'GK') {
      const runners = this.players
        .filter((m) => m.team === 'home' && m.data.id !== owner.data.id && m.data.role !== 'GK')
        .sort((a, b) => b.x - a.x);
      const bestRunner = runners[0];

      const options: ClutchOption[] = [
        {
          id: 'killer_through',
          hotkey: 'Q',
          title: '穿雲直塞',
          subtitle: '撕裂防線單刀',
          color: '#a855f7',
          hintVector: bestRunner
            ? { fromX: owner.x, fromY: owner.y, toX: Math.min(PITCH_W - 60, bestRunner.x + 80), toY: bestRunner.y }
            : undefined,
        },
        {
          id: 'power_shot',
          hotkey: 'W',
          title: '王牌必殺射門',
          subtitle: '直接起腳轟炸死角',
          color: '#ff4d2e',
          hintVector: { fromX: owner.x, fromY: owner.y, toX: PITCH_W, toY: GOAL_TOP + 22 },
        },
        {
          id: 'whipped_cross',
          hotkey: 'E',
          title: '香蕉高空傳中',
          subtitle: '禁區頭槌落雷',
          color: '#38bdf8',
          hintVector: { fromX: owner.x, fromY: owner.y, toX: PITCH_W - 120, toY: PITCH_H / 2 },
        },
      ];

      this.clutchPrompt = {
        id: this.nextClutchId++,
        mode: 'attack',
        headline: 'CLUTCH TIME・絕佳進攻機會！',
        playerName: owner.data.name,
        timeRemaining: 3.8,
        duration: 3.8,
        options,
      };
      this.events.push({ type: 'clutch_trigger', mode: 'attack' });
      return;
    }

    // Defensive Clutch Opportunity!
    if (owner.team === 'away' && owner.x < PITCH_W * 0.34 && owner.data.role !== 'GK') {
      const options: ClutchOption[] = [
        {
          id: 'double_press',
          hotkey: 'Q',
          title: '鐵血雙人絞殺',
          subtitle: '立刻合圍飛鏟斷球',
          color: '#f97316',
        },
        {
          id: 'offside_trap',
          hotkey: 'W',
          title: '造越位反壓迫',
          subtitle: '防線瞬間收緊截斷',
          color: '#22c55e',
        },
        {
          id: 'keeper_rush',
          hotkey: 'E',
          title: '門神出擊封角',
          subtitle: '門線蜘蛛覺醒神撲',
          color: '#10b981',
        },
      ];

      this.clutchPrompt = {
        id: this.nextClutchId++,
        mode: 'defense',
        headline: 'CLUTCH TIME・門前危急關頭！',
        playerName: owner.data.name,
        timeRemaining: 3.6,
        duration: 3.6,
        options,
      };
      this.events.push({ type: 'clutch_trigger', mode: 'defense' });
    }
  }

  private finishReplayToKickoff(): void {
    this.replayPlaybackFrames = [];
    this.replayRing = [];
    this.phase = 'kickoff';
    this.phaseTimer = 0.85;
    const conceding: TeamSide =
      this.lastScoringTeam === 'home' ? 'away' : 'home';
    this.resetKickoffPositions(conceding);
  }

  private recordReplayFrame(): void {
    const snap: ReplayFrame = {
      ballX: this.ball.x,
      ballY: this.ball.y,
      ballZ: this.ball.z,
      ballRot: this.ball.rotAngle,
      activeSkill: this.ball.activeSkill,
      shotPower: this.ball.shotPower,
      players: this.players.map((p) => ({
        id: p.data.id,
        team: p.team,
        x: p.x,
        y: p.y,
        z: p.z,
        facingX: p.facingX,
        action: p.action,
        animTime: p.animTime,
        subBuff: p.subBuffTimer > 0,
        clutchBuff: p.clutchBuffTimer > 0,
      })),
      netLeftOffsets: [...this.leftNet.offsets],
      netRightOffsets: [...this.rightNet.offsets],
    };
    this.replayRing.push(snap);
    if (this.replayRing.length > REPLAY_BUFFER_FRAMES) {
      this.replayRing.shift();
    }
  }

  // ============================================================
  // Penalty Shootout (Knockout Tiebreaker!)
  // ============================================================

  private startPkShootout(): void {
    this.phase = 'pk_shootout';
    this.events.push({ type: 'whistle', kind: 'half' });
    this.addCommentary(`🔥 90 分鐘戰成平手！進入心跳破表的【像素點球大戰】！`, 'goal');

    const homeShooter = this.getPkShooter('home', 0);
    const awayGk = this.players.find((p) => p.team === 'away' && p.data.role === 'GK')!;
    this.pk = {
      active: true,
      round: 1,
      turn: 'home',
      phase: 'choose',
      homeScore: 0,
      awayScore: 0,
      history: [],
      currentShooterName: homeShooter.data.name,
      currentKeeperName: awayGk.data.name,
      chosenDir: null,
      keeperDir: null,
      resultText: '',
      timer: 0,
    };
    this.positionForPk();
  }

  private getPkShooter(team: TeamSide, index: number): PitchPlayerState {
    const candidates = this.players
      .filter((p) => p.team === team && p.data.role !== 'GK')
      .sort((a, b) => b.data.stats.sho - a.data.stats.sho);
    return candidates[index % candidates.length] ?? this.players[0];
  }

  private positionForPk(): void {
    if (!this.pk) return;
    const shooterIdx = Math.floor(this.pk.history.length / 2);
    const shooter = this.getPkShooter(this.pk.turn, shooterIdx);
    const keeper = this.players.find((p) => p.team !== this.pk!.turn && p.data.role === 'GK')!;

    for (const p of this.players) {
      p.x = PITCH_W * 0.48 + (p.team === 'home' ? -30 : 30);
      p.y = 140 + p.slotIndex * 42;
      p.vx = 0;
      p.vy = 0;
      p.action = 'idle';
      p.facingX = 1;
    }

    shooter.x = PITCH_W - 138;
    shooter.y = PITCH_H / 2;
    shooter.facingX = 1;

    keeper.x = PITCH_W - 16;
    keeper.y = PITCH_H / 2;
    keeper.facingX = -1;

    this.ball = this.createInitialBall();
    this.ball.x = PITCH_W - 122;
    this.ball.y = PITCH_H / 2;
    this.ball.ownerId = null;

    this.pk.currentShooterName = shooter.data.name;
    this.pk.currentKeeperName = keeper.data.name;
  }

  private stepPkShootout(dt: number): void {
    if (!this.pk) return;
    stepNetMesh(this.leftNet, dt);
    stepNetMesh(this.rightNet, dt);

    if (this.pk.phase === 'kicking') {
      stepBallPhysics(this.ball, dt, this.isRain(), this.leftNet, this.rightNet, false);
      this.pk.timer -= dt;

      // Move keeper visually toward dive direction
      const keeper = this.players.find((p) => p.team !== this.pk!.turn && p.data.role === 'GK');
      if (keeper && this.pk.keeperDir) {
        const targetY =
          this.pk.keeperDir === 'left'
            ? GOAL_TOP + 24
            : this.pk.keeperDir === 'right'
              ? GOAL_BOTTOM - 24
              : PITCH_H / 2;
        keeper.y += (targetY - keeper.y) * Math.min(1, dt * 11);
        keeper.action = 'gk_dive';
      }

      if (this.pk.timer <= 0) {
        const saved = this.pk.chosenDir === this.pk.keeperDir;
        const scored = !saved;
        if (scored) {
          if (this.pk.turn === 'home') this.pk.homeScore++;
          else this.pk.awayScore++;
          this.pk.resultText = `⚽ ${this.pk.currentShooterName} 穩穩罰進死角！`;
          this.events.push({
            type: 'goal',
            team: this.pk.turn,
            x: PITCH_W,
            y: PITCH_H / 2,
            scorerName: this.pk.currentShooterName,
            skill: null,
          });
        } else {
          this.pk.resultText = `🧤 神撲！！${this.pk.currentKeeperName} 猜對方向飛身撲出！`;
          this.events.push({ type: 'save', x: PITCH_W - 18, y: PITCH_H / 2, isSkill: true });
        }

        this.pk.history.push({
          team: this.pk.turn,
          scored,
          shooterName: this.pk.currentShooterName,
        });
        this.pk.phase = 'result';
        this.pk.timer = 1.25;
      }
    } else if (this.pk.phase === 'result') {
      this.pk.timer -= dt;
      if (this.pk.timer <= 0) {
        if (this.isPkDecided()) {
          this.phase = 'fulltime';
          this.events.push({ type: 'whistle', kind: 'full' });
          this.addCommentary(
            `🏆 點球大戰分出勝負！${this.pk.homeScore} : ${this.pk.awayScore}！`,
            'goal',
          );
          return;
        }
        // Next kick
        if (this.pk.turn === 'away') this.pk.round++;
        this.pk.turn = this.pk.turn === 'home' ? 'away' : 'home';
        this.pk.phase = 'choose';
        this.pk.chosenDir = null;
        this.pk.keeperDir = null;
        this.pk.resultText = '';
        this.positionForPk();
      }
    }
  }

  private isPkDecided(): boolean {
    if (!this.pk) return false;
    const homeTaken = this.pk.history.filter((h) => h.team === 'home').length;
    const awayTaken = this.pk.history.filter((h) => h.team === 'away').length;
    const maxReg = 5;

    if (homeTaken <= maxReg && awayTaken <= maxReg) {
      const homeRem = maxReg - homeTaken;
      const awayRem = maxReg - awayTaken;
      if (this.pk.homeScore > this.pk.awayScore + awayRem) return true;
      if (this.pk.awayScore > this.pk.homeScore + homeRem) return true;
      return false;
    }
    // Sudden death: decided when both took equal kicks and scores differ
    return homeTaken === awayTaken && this.pk.homeScore !== this.pk.awayScore;
  }

  // ============================================================
  // Helpers & Snapshots
  // ============================================================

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
      timer: 0.92,
      duration: 0.92,
    };
  }

  private addHomeHype(amount: number): void {
    if (this.overdriveTimer > 0) return;
    const mult = TACTIC_META[this.homeTactic].hypeGainMult;
    this.homeHype = Math.min(100, this.homeHype + amount * mult);
  }

  private addCommentary(text: string, tone: CommentaryLine['tone']): void {
    this.commentary.unshift({
      id: this.nextCommentaryId++,
      minute: Math.max(1, this.minute),
      text,
      tone,
    });
    if (this.commentary.length > 14) {
      this.commentary.pop();
    }
  }

  isRain(): boolean {
    return this.config.stadium === 'storm_night';
  }

  getWinner(): TeamSide | null {
    if (this.phase !== 'fulltime') return null;
    if (this.homeScore !== this.awayScore) {
      return this.homeScore > this.awayScore ? 'home' : 'away';
    }
    if (this.pk) {
      return this.pk.homeScore > this.pk.awayScore ? 'home' : 'away';
    }
    return 'home';
  }

  getMvp(): PitchPlayerState {
    const sorted = [...this.players].sort((a, b) => {
      const scoreA = a.goalsScored * 5 + a.assists * 3 + a.saves * 2.2 + a.tackles * 1.4;
      const scoreB = b.goalsScored * 5 + b.assists * 3 + b.saves * 2.2 + b.tackles * 1.4;
      return scoreB - scoreA;
    });
    return sorted[0];
  }

  getMatchResult(): MatchResult {
    const mvp = this.getMvp();
    return {
      winner: this.getWinner() ?? 'home',
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      decidedByPk: this.pk !== null,
      pkHomeScore: this.pk?.homeScore ?? 0,
      pkAwayScore: this.pk?.awayScore ?? 0,
      mvpPlayerId: mvp.data.id,
      mvpName: mvp.data.name,
      stats: { ...this.stats },
      scorerSummary: [...this.scorerSummary],
    };
  }

  getHudState(): MatchHudState {
    const mvp = this.getMvp();
    return {
      phase: this.phase,
      half: this.half,
      minute: Math.min(90 + this.stoppageTime, this.minute),
      stoppageTime: this.stoppageTime,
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
      homeFormation: this.homeFormation,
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
          goals: p.goalsScored,
          subBuff: p.subBuffTimer > 0,
        })),
      homeBench: [...this.homeBench],
      subsUsed: this.subsUsed,
      maxSubs: this.maxSubs,
      stats: { ...this.stats },
      pk: this.pk ? { ...this.pk, history: [...this.pk.history] } : null,
      isReplaying: this.phase === 'replay',
      stadiumName: this.config.stadiumName,
      weatherLabel: this.config.weatherLabel,
      mvpName: mvp.data.name,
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
