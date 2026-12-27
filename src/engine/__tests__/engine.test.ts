import { describe, expect, it } from 'vitest';
import {
  HOOP_Y,
  isBehindThreePointArc,
  LEFT_HOOP_X,
  RIGHT_HOOP_X,
  RIM_Z,
  SIM_DT,
} from '../constants';
import {
  CROSSOVER_CATALOG,
  evaluateCrossoverChoreography,
} from '../crossoverCatalog';
import { DUNK_CATALOG, evaluateDunkChoreography } from '../dunkCatalog';
import {
  evaluatePasserPose,
  evaluatePassFlight,
  PASS_CATALOG,
} from '../passCatalog';
import {
  evaluateThreeFlight,
  evaluateThreeShooterPose,
  THREE_CATALOG,
} from '../threeCatalog';
import { MatchEngine, type MatchConfig } from '../matchEngine';
import { createHoopSpring, launchBallisticArc, stepBasketballPhysics } from '../physics';
import { CUP_OPPONENTS, STARTER_CLUBS } from '../../game/data/roster';
import type { BallState } from '../../game/types';

function makeTestConfig(clubIdx = 0, roundIdx = 0): MatchConfig {
  const home = STARTER_CLUBS[clubIdx];
  const away = CUP_OPPONENTS[roundIdx];
  return {
    homeName: home.name,
    awayName: away.name,
    homeKit: home.kit,
    awayKit: away.kit,
    homeTactic: home.tactic,
    awayTactic: away.tactic,
    homeStarters: home.starters,
    homeBench: home.bench,
    awayStarters: away.starters,
    homeRelics: roundIdx >= 2 ? ['nba_jam_fire', 'lob_city_wires'] : ['zone_capacitor'],
    court: away.court,
    courtName: away.courtName,
    weatherLabel: away.weatherLabel,
  };
}

describe('NBA Jam Full-Court Dual-Hoop 3D Physics & Springs', () => {
  it('accurately detects inside vs behind both left & right 3-point arcs', () => {
    // Home attacks RIGHT hoop
    expect(isBehindThreePointArc(RIGHT_HOOP_X - 80, HOOP_Y, 'home')).toBe(false);
    expect(isBehindThreePointArc(RIGHT_HOOP_X - 230, HOOP_Y, 'home')).toBe(true);
    expect(isBehindThreePointArc(RIGHT_HOOP_X + 10, 32, 'home')).toBe(true); // right corner 3

    // Away attacks LEFT hoop
    expect(isBehindThreePointArc(LEFT_HOOP_X + 80, HOOP_Y, 'away')).toBe(false);
    expect(isBehindThreePointArc(LEFT_HOOP_X + 230, HOOP_Y, 'away')).toBe(true);
    expect(isBehindThreePointArc(LEFT_HOOP_X - 10, 348, 'away')).toBe(true); // left corner 3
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

    launchBallisticArc(
      ball,
      RIGHT_HOOP_X - 240,
      HOOP_Y + 35,
      36,
      RIGHT_HOOP_X,
      HOOP_Y,
      RIM_Z,
      0.85,
    );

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
  it('simulates all 4 streetball courts cleanly without NaN, generating fast breaks, dunks, threes, blocks, and clutch plays', () => {
    const summary: string[] = [];
    let totalPoints = 0;
    let totalDunks = 0;
    let totalClutch = 0;

    for (let r = 0; r < CUP_OPPONENTS.length; r++) {
      const engine = new MatchEngine(makeTestConfig(r % STARTER_CLUBS.length, r));
      engine.autoClutch = true;
      engine.setSpeed(2);

      let ticks = 0;
      while (engine.phase !== 'fulltime' && ticks < 14000) {
        engine.update(1 / 60);
        if (engine.homeHype >= 100 && engine.phase === 'playing') engine.triggerOverdrive();
        ticks++;
      }

      expect(engine.phase).toBe('fulltime');
      expect(Number.isNaN(engine.ball.x)).toBe(false);
      expect(Number.isNaN(engine.ball.y)).toBe(false);
      for (const p of engine.players) {
        expect(Number.isNaN(p.x)).toBe(false);
        expect(Number.isNaN(p.y)).toBe(false);
      }

      const res = engine.getMatchResult();
      totalPoints += res.homeScore + res.awayScore;
      totalDunks += res.stats.homeDunks + res.stats.awayDunks;
      totalClutch += res.stats.clutchSuccesses;
      summary.push(
        `R${r + 1} (${CUP_OPPONENTS[r].court}): ${res.homeScore}-${res.awayScore}${res.wentOvertime ? ' (OT)' : ''} | FG ${res.stats.homeFgMade}/${res.stats.homeFgAtt} vs ${res.stats.awayFgMade}/${res.stats.awayFgAtt} | 3PT ${res.stats.home3Made}/${res.stats.away3Made} | Dunks ${res.stats.homeDunks}/${res.stats.awayDunks} | Blk ${res.stats.homeBlocks}/${res.stats.awayBlocks} | Clutch ${res.stats.clutchSuccesses}`,
      );
    }

    console.log('\n[3v3 Full-Court NBA Jam Telemetry]\n' + summary.join('\n'));
    expect(totalPoints).toBeGreaterThan(80);
    expect(totalDunks).toBeGreaterThanOrEqual(2);
    expect(totalClutch).toBeGreaterThanOrEqual(4);
  });

  it('supports Sixth-Man microwave substitution and ZONE Overdrive ignition', () => {
    const engine = new MatchEngine(makeTestConfig(0, 0));
    engine.phase = 'playing';

    const outId = engine.players.find((p) => p.team === 'home')!.data.id;
    expect(engine.substitutePlayer(outId, 0)).toBe(true);
    expect(engine.subsUsed).toBe(1);
    expect(engine.cutIn?.active).toBe(true);

    engine.homeHype = 100;
    expect(engine.triggerOverdrive()).toBe(true);
    expect(engine.overdriveTimer).toBe(16); // zone_capacitor extends to 16s!
  });

  it('includes co-ed female & male stars with English names + nicknames across clubs', () => {
    const allStarters = STARTER_CLUBS.flatMap((c) => [...c.starters, ...c.bench]);
    const femaleCount = allStarters.filter((p) => p.appearance.gender === 'female').length;
    expect(femaleCount).toBeGreaterThanOrEqual(5);
    for (const p of allStarters) {
      expect(p.name).toMatch(/^[A-Z]+$/);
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

    // Verify Wormhole Portal 3-pointer hides the ball mid-warp and opens both portals!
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

    // Verify Spin Bounce hits hardwood at u=0.54 and Quantum Warp opens portals!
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
