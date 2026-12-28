import { describe, expect, it, vi } from 'vitest';
import {
  HOOP_Y,
  isBehindThreePointArc,
  LEFT_HOOP_X,
  RIGHT_HOOP_X,
  RIM_Z,
  SIM_DT,
} from '../constants';
import { CROSSOVER_CATALOG, evaluateCrossoverChoreography } from '../crossoverCatalog';
import { DUNK_CATALOG, evaluateDunkChoreography } from '../dunkCatalog';
import { evaluatePasserPose, evaluatePassFlight, PASS_CATALOG } from '../passCatalog';
import { evaluateThreeFlight, evaluateThreeShooterPose, THREE_CATALOG } from '../threeCatalog';
import { MatchEngine, type MatchConfig } from '../matchEngine';
import { createHoopSpring, launchBallisticArc, stepBasketballPhysics } from '../physics';
import {
  ALL_SKILL_IDS,
  doesStyleBeat,
  evaluateMatchupAdvantage,
  SKILL_META,
} from '../../game/data/formations';
import { CUP_OPPONENTS, DRAFT_POOL, STARTER_CLUBS } from '../../game/data/roster';
import type { BallState } from '../../game/types';

function makeTestConfig(clubIdx = 0, roundIdx = 0): MatchConfig {
  const home = STARTER_CLUBS[clubIdx];
  const away = CUP_OPPONENTS[roundIdx];
  return {
    homeName: home.name,
    awayName: away.name,
    homeKit: home.kit,
    awayKit: away.kit,
    homeStarters: home.starters,
    homeBench: home.bench,
    awayStarters: away.starters,
    homeRelics: roundIdx >= 2 ? ['nba_jam_fire', 'lob_city_wires'] : ['zone_capacitor'],
    court: away.court,
    courtName: away.courtName,
    weatherLabel: away.weatherLabel,
  };
}

describe('16-Skill 4-Way Counter Matrix', () => {
  it('enforces the circular 4-way counter cycle: dunk > shoot > defense > trick > dunk', () => {
    expect(ALL_SKILL_IDS).toHaveLength(16);
    expect(doesStyleBeat('dunk', 'shoot')).toBe(true);
    expect(doesStyleBeat('shoot', 'defense')).toBe(true);
    expect(doesStyleBeat('defense', 'trick')).toBe(true);
    expect(doesStyleBeat('trick', 'dunk')).toBe(true);

    expect(doesStyleBeat('shoot', 'dunk')).toBe(false);
    expect(doesStyleBeat('defense', 'shoot')).toBe(false);
    expect(doesStyleBeat('trick', 'defense')).toBe(false);
    expect(doesStyleBeat('dunk', 'trick')).toBe(false);

    // 4 skills per style
    for (const style of ['dunk', 'shoot', 'defense', 'trick'] as const) {
      const count = ALL_SKILL_IDS.filter((id) => SKILL_META[id].style === style).length;
      expect(count).toBe(4);
    }

    // Matchup evaluator detects counter vs countered cleanly
    const dunker = { skill: 'meteor_dunk' as const, skills: ['meteor_dunk' as const] };
    const shooter = { skill: 'stepback_three' as const, skills: ['stepback_three' as const] };
    expect(evaluateMatchupAdvantage(dunker, shooter).score).toBe(1);
    expect(evaluateMatchupAdvantage(shooter, dunker).score).toBe(-1);
  });
});

describe('NBA Jam Full-Court Dual-Hoop 3D Physics & Springs', () => {
  it('accurately detects inside vs behind both left & right 3-point arcs', () => {
    expect(isBehindThreePointArc(RIGHT_HOOP_X - 80, HOOP_Y, 'home')).toBe(false);
    expect(isBehindThreePointArc(RIGHT_HOOP_X - 230, HOOP_Y, 'home')).toBe(true);
    expect(isBehindThreePointArc(RIGHT_HOOP_X + 10, 32, 'home')).toBe(true);

    expect(isBehindThreePointArc(LEFT_HOOP_X + 80, HOOP_Y, 'away')).toBe(false);
    expect(isBehindThreePointArc(LEFT_HOOP_X + 230, HOOP_Y, 'away')).toBe(true);
    expect(isBehindThreePointArc(LEFT_HOOP_X - 10, 348, 'away')).toBe(true);
  });

  it('arcs a ballistic 3-pointer cleanly through the right rim and triggers net swish', () => {
    const leftHoop = createHoopSpring();
    const rightHoop = createHoopSpring();
    const ball: BallState = {
      x: RIGHT_HOOP_X - 240,
      y: HOOP_Y + 35,
      z: 36,
      vx: 0,
      vy: 0,
      vz: 0,
      rotAngle: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: 'ns_pg',
      flightMode: 'shot',
      targetPlayerId: null,
      shotValue: 3,
      shotWillMake: true,
      shotShooterId: 'ns_pg',
      activeSkill: 'stepback_three',
      isOnFireBall: true,
      isBuzzerShot: false,
      dribblePhase: 0,
      trail: [],
    };

    launchBallisticArc(ball, RIGHT_HOOP_X - 240, HOOP_Y + 35, 36, RIGHT_HOOP_X, HOOP_Y, RIM_Z, 0.85);

    let made = false;
    let scoredSide: 'left' | 'right' | null = null;
    for (let i = 0; i < 90; i++) {
      const res = stepBasketballPhysics(ball, SIM_DT, leftHoop, rightHoop, 'home');
      if (res.madeBasket) {
        made = true;
        scoredSide = res.hoopSide;
        break;
      }
    }

    expect(made).toBe(true);
    expect(scoredSide).toBe('right');
    expect(Math.abs(rightHoop.netVel)).toBeGreaterThan(20);
    expect(Math.abs(leftHoop.netVel)).toBe(0);
    expect(ball.trail.length).toBeGreaterThan(5);
  });
});

describe('NBA Jam Full-Court 3v3 MatchEngine Headless Stress & Telemetry', () => {
  it('simulates all 4 streetball courts cleanly without NaN, firing live skill counters, dunks, threes, and clutch plays', () => {
    const summary: string[] = [];
    let totalPoints = 0;
    let totalDunks = 0;
    let totalCounters = 0;
    let totalClutch = 0;

    for (let r = 0; r < CUP_OPPONENTS.length; r++) {
      const engine = new MatchEngine(makeTestConfig(r % STARTER_CLUBS.length, r));
      engine.setSpeed(2);

      let ticks = 0;
      while (engine.phase !== 'fulltime' && ticks < 14000) {
        engine.update(1 / 60);
        ticks++;
      }

      expect(engine.phase).toBe('fulltime');
      expect(Number.isNaN(engine.ball.x)).toBe(false);
      expect(Number.isNaN(engine.ball.y)).toBe(false);
      for (const p of engine.players) {
        expect(Number.isNaN(p.x)).toBe(false);
        expect(Number.isNaN(p.y)).toBe(false);
        expect(p.equippedSkills.length).toBeGreaterThanOrEqual(1);
      }

      const res = engine.getMatchResult();
      totalPoints += res.homeScore + res.awayScore;
      totalDunks += res.stats.homeDunks + res.stats.awayDunks;
      totalCounters += res.stats.homeCounters + res.stats.awayCounters;
      totalClutch += res.stats.clutchSuccesses;
      summary.push(
        `R${r + 1} (${CUP_OPPONENTS[r].court}): ${res.homeScore}-${res.awayScore}${res.wentOvertime ? ' (OT)' : ''} | Counters ${res.stats.homeCounters}/${res.stats.awayCounters} | 3PT ${res.stats.home3Made}/${res.stats.away3Made} | Dunks ${res.stats.homeDunks}/${res.stats.awayDunks} | Blk ${res.stats.homeBlocks}/${res.stats.awayBlocks}`,
      );
    }

    console.log('\n[3v3 Skill-Counter NBA Jam Telemetry]\n' + summary.join('\n'));
    expect(totalPoints).toBeGreaterThan(80);
    expect(totalDunks).toBeGreaterThanOrEqual(2);
    expect(totalCounters).toBeGreaterThanOrEqual(2);
    expect(totalClutch).toBeGreaterThanOrEqual(4);
  });

  it('uses the planned rotation once at a dead ball after either team reaches eleven', () => {
    const config = makeTestConfig();
    const outId = config.homeStarters[0].id;
    const inId = config.homeBench[0].id;
    const engine = new MatchEngine({ ...config, rotation: { outId, inId } });
    engine.players[0].points = 10;
    engine.homeScore = 10;
    engine.phase = 'score_celebration';
    engine.phaseTimer = 0;
    engine.update(SIM_DT);
    expect(engine.subsUsed).toBe(0);

    engine.awayScore = 11;
    engine.phase = 'score_celebration';
    engine.phaseTimer = 0;
    engine.update(SIM_DT);
    expect(engine.subsUsed).toBe(1);
    expect(engine.cutIn?.active).toBe(true);
    expect(engine.players[0].data.id).toBe(inId);
    expect(engine.players[0].subBuffTimer).toBe(20);
    expect(engine.getMatchResult().box).toHaveLength(4);
    expect(engine.getMatchResult().box?.find((p) => p.id === outId)?.points).toBe(10);
    expect(engine.getMvp().data.id).toBe(outId);
    expect(engine.players.every((p) => !p.chemistryPartners.includes(outId))).toBe(true);
    engine.phase = 'score_celebration';
    engine.phaseTimer = 0;
    engine.update(SIM_DT);
    expect(engine.getMatchResult().box).toHaveLength(4);
  });

  it('triggers ZONE automatically for either team and honors the capacitor', () => {
    const engine = new MatchEngine(makeTestConfig());
    engine.phase = 'playing';
    engine.homeHype = engine.awayHype = 100;
    engine.update(SIM_DT);
    expect(engine.overdriveTimer).toBe(16);
    expect(engine.awayOverdriveTimer).toBe(12);
    expect(engine.drainEvents().filter((e) => e.type === 'overdrive')).toEqual([
      { type: 'overdrive', team: 'home' },
      { type: 'overdrive', team: 'away' },
    ]);
    expect(engine.homeHype).toBe(0);
    expect(engine.awayHype).toBe(0);
  });

  it('counts a completed assist once, applies the pair bond and clears it across possessions', () => {
    const config = makeTestConfig();
    const [a, b] = config.homeStarters;
    const engine = new MatchEngine({ ...config, bonds: [{ a: b.id, b: a.id, level: 2 }] });
    const [sender, receiver] = engine.players;
    engine.phase = 'playing';
    engine.offenseTeam = 'home';
    engine.ball.ownerId = null;
    engine.ball.flightMode = 'alley_oop';
    engine.ball.targetPlayerId = b.id;
    engine.ball.lastTouchPlayerId = a.id;
    engine.ball.lastTouchTeam = 'home';
    engine.ball.x = receiver.x;
    engine.ball.y = receiver.y;
    engine.ball.z = 45;
    receiver.data = { ...receiver.data, signature: { kind: 'dunk', id: 51 } };
    engine.stepSimulation(SIM_DT);
    expect(receiver.bondLevel).toBe(2);
    expect(receiver.activeDunkId).toBe(51);
    receiver.dunkProgress = 1;
    engine.stepSimulation(SIM_DT);
    expect(sender.assists).toBe(1);
    expect(engine.getMatchResult().combos).toEqual([{ from: a.id, to: b.id, count: 1 }]);
    expect(engine.getMatchResult().highlights.at(-1)?.text).toContain('羈絆合擊');
    expect(receiver.bondLevel).toBe(0);
    expect(engine.lastPasserIdByTeam.home).toBeNull();

    engine.phase = 'playing';
    engine.lastPasserIdByTeam.home = a.id;
    engine.shotClock = 0;
    engine.stepSimulation(SIM_DT);
    expect(engine.lastPasserIdByTeam.home).toBeNull();
    expect(sender.assists).toBe(1);
  });

  it.each(['pass', 'cross', 'three'] as const)('equips the selected %s move in a live possession', (kind) => {
    const config = makeTestConfig();
    const engine = new MatchEngine(config);
    const [pg, wing, big, guard] = engine.players;
    pg.data = { ...pg.data, signature: { kind, id: 17 } };
    pg.x = kind === 'pass' ? 150 : RIGHT_HOOP_X - 255;
    pg.cooldown = 0;
    wing.x = big.x = 450;
    guard.x = kind === 'cross' ? pg.x + 25 : 330;
    guard.y = pg.y;
    engine.phase = 'playing';
    engine.offenseTeam = 'home';
    engine.ball.ownerId = pg.data.id;
    if (kind === 'three') engine.shotClock = 1;
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      engine.stepSimulation(SIM_DT);
    } finally {
      roll.mockRestore();
    }
    if (kind === 'cross') expect(pg.activeCrossoverId).toBe(17);
    if (kind === 'pass') expect(engine.ball.activePassId).toBe(17);
    if (kind === 'three') expect(engine.ball.activeThreeId).toBe(17);
  });

  it('gives the opposite team the overtime tipoff, then ends on the first basket', () => {
    const engine = new MatchEngine(makeTestConfig());
    const first = engine.offenseTeam;
    engine.phase = 'playing';
    engine.clockSec = SIM_DT;
    engine.update(SIM_DT);
    expect(engine.phase).toBe('overtime_intro');
    expect(engine.offenseTeam).not.toBe(first);
    for (let t = 0; t < 10000 && !engine.getWinner(); t++) engine.update(SIM_DT);
    expect(engine.getWinner()).toBeTruthy();
    expect(engine.getMatchResult().wentOvertime).toBe(true);
    expect([2, 3]).toContain(engine.homeScore + engine.awayScore);
  });

  it('preserves player totals, assists, and multi-skill HUD exports throughout automatic games', () => {
    const config = makeTestConfig();
    const engine = new MatchEngine({ ...config, awayStarters: config.homeStarters });
    expect(new Set(engine.players.map((p) => p.data.id)).size).toBe(6);
    for (let t = 0; t < 25000 && !engine.getWinner(); t++) engine.update(SIM_DT);
    expect(engine.getWinner()).toBeTruthy();
    const { box, combos, homeScore, stats } = engine.getMatchResult();
    expect(box).toHaveLength(3);
    expect(box!.reduce((n, p) => n + p.points, 0)).toBe(homeScore);
    expect(box!.reduce((n, p) => n + p.assists, 0)).toBe(combos!.reduce((n, p) => n + p.count, 0));
    expect(box!.reduce((n, p) => n + p.blocks, 0)).toBe(stats.homeBlocks);
    expect(box!.reduce((n, p) => n + p.steals, 0)).toBe(stats.homeSteals);
    expect(engine.subsUsed).toBe(0);

    const hud = engine.getHudState();
    expect(hud.homeStarters).toHaveLength(3);
    expect(hud.awayStarters).toHaveLength(3);
    expect(hud.homeStarters.every((p) => p.skills.length >= 1)).toBe(true);
  });

  it('localizes all co-ed starter & draft stars with Chinese transliterated names and nicknames', () => {
    const allRoster = [...STARTER_CLUBS.flatMap((c) => c.starters), ...DRAFT_POOL];
    const femaleCount = allRoster.filter((p) => p.appearance.gender === 'female').length;
    expect(femaleCount).toBeGreaterThanOrEqual(8);
    for (const p of allRoster) {
      expect(p.name).not.toMatch(/[A-Za-z]/);
      expect(p.nickname).not.toMatch(/[A-Za-z]/);
      expect(p.name.length).toBeGreaterThanOrEqual(2);
      expect(p.nickname.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('provides 100 unique physical side-view dunk choreographies toward BOTH left & right hoops', () => {
    expect(DUNK_CATALOG.length).toBe(100);
    const sigs = new Set<string>();
    for (const d of DUNK_CATALOG) {
      const sig = `${d.trajectory}|${d.acrobatics}|${d.ballTrick}|${d.impact}`;
      sigs.add(sig);
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const rightPose = evaluateDunkChoreography(d, t, 840, HOOP_Y, RIGHT_HOOP_X, HOOP_Y);
        const leftPose = evaluateDunkChoreography(d, t, 280, HOOP_Y, LEFT_HOOP_X, HOOP_Y);
        for (const pose of [rightPose, leftPose]) {
          expect(Number.isNaN(pose.x)).toBe(false);
          expect(Number.isNaN(pose.y)).toBe(false);
          expect(Number.isNaN(pose.z)).toBe(false);
          expect(Number.isNaN(pose.ballX)).toBe(false);
          expect(Number.isNaN(pose.ballZ)).toBe(false);
        }
      }
    }
    expect(sigs.size).toBe(100);
  });

  it('provides 40 unique physical crossover choreographies evaluating cleanly left & right', () => {
    expect(CROSSOVER_CATALOG.length).toBe(40);
    const sigs = new Set<string>();
    for (const c of CROSSOVER_CATALOG) {
      sigs.add(`${c.footwork}|${c.ballTrick}`);
      for (const dir of [1, -1] as const) {
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const ev = evaluateCrossoverChoreography(c, t, 560, HOOP_Y, 560 + dir * 70, HOOP_Y, dir);
          expect(Number.isNaN(ev.x)).toBe(false);
          expect(Number.isNaN(ev.y)).toBe(false);
          expect(Number.isNaN(ev.z)).toBe(false);
          expect(Number.isNaN(ev.ballX)).toBe(false);
          expect(Number.isNaN(ev.ballZ)).toBe(false);
        }
      }
    }
    expect(sigs.size).toBe(40);
  });

  it('provides 30 unique physical three-point shots with distinct release poses and 3D flight paths', () => {
    expect(THREE_CATALOG.length).toBe(30);
    const sigs = new Set<string>();
    for (const m of THREE_CATALOG) {
      sigs.add(`${m.releaseStyle}|${m.flightStyle}`);
      for (const t of [0, 0.35, 0.5, 0.75, 1]) {
        const pose = evaluateThreeShooterPose(m, t, 1);
        expect(Number.isNaN(pose.offsetX)).toBe(false);
        expect(Number.isNaN(pose.z)).toBe(false);

        const flR = evaluateThreeFlight(m, t, 720, HOOP_Y, 44, RIGHT_HOOP_X, HOOP_Y, RIM_Z);
        const flL = evaluateThreeFlight(m, t, 400, HOOP_Y, 44, LEFT_HOOP_X, HOOP_Y, RIM_Z);
        for (const fl of [flR, flL]) {
          expect(Number.isNaN(fl.x)).toBe(false);
          expect(Number.isNaN(fl.y)).toBe(false);
          expect(Number.isNaN(fl.z)).toBe(false);
        }
      }
    }
    expect(sigs.size).toBe(30);

    const portalThree = THREE_CATALOG.find((m) => m.flightStyle === 'wormhole_portal')!;
    const midWarp = evaluateThreeFlight(portalThree, 0.5, 720, HOOP_Y, 44, RIGHT_HOOP_X, HOOP_Y, RIM_Z);
    expect(midWarp.ballVisible).toBe(false);
    expect(midWarp.entryPortal).toBeDefined();
    expect(midWarp.exitPortal).toBeDefined();
  });

  it('provides 20 unique physical passes with distinct release poses, bounce/banana curves, and quantum portals', () => {
    expect(PASS_CATALOG.length).toBe(20);
    const sigs = new Set<string>();
    for (const p of PASS_CATALOG) {
      sigs.add(`${p.releaseStyle}|${p.flightStyle}`);
      for (const t of [0, 0.25, 0.54, 0.75, 1]) {
        const pose = evaluatePasserPose(p, t, 1);
        expect(Number.isNaN(pose.z)).toBe(false);

        const fl = evaluatePassFlight(p, t, 400, HOOP_Y, 32, 720, HOOP_Y - 40, 32);
        expect(Number.isNaN(fl.x)).toBe(false);
        expect(Number.isNaN(fl.y)).toBe(false);
        expect(Number.isNaN(fl.z)).toBe(false);
      }
    }
    expect(sigs.size).toBe(20);

    const bouncePass = PASS_CATALOG.find((m) => m.flightStyle === 'floor_bounce_spin')!;
    const midBounce = evaluatePassFlight(bouncePass, 0.54, 400, HOOP_Y, 32, 720, HOOP_Y, 32);
    expect(midBounce.z).toBeLessThan(1);
    expect(midBounce.bouncePoint).toBeDefined();

    const warpPass = PASS_CATALOG.find((m) => m.flightStyle === 'quantum_warp_dime')!;
    const midWarp = evaluatePassFlight(warpPass, 0.5, 400, HOOP_Y, 32, 720, HOOP_Y, 32);
    expect(midWarp.ballVisible).toBe(false);
    expect(midWarp.entryPortal).toBeDefined();
    expect(midWarp.exitPortal).toBeDefined();
  });
});
