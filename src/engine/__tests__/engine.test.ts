import { describe, expect, it } from 'vitest';
import { HOOP_X, HOOP_Y, isBehindThreePointArc, RIM_Z, SIM_DT } from '../constants';
import { DUNK_CATALOG, evaluateDunkChoreography } from '../dunkCatalog';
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

describe('3v3 Half-Court 3D Ballistic Physics & Hoop Springs', () => {
  it('accurately detects inside vs behind the 3-point arc', () => {
    expect(isBehindThreePointArc(HOOP_X, HOOP_Y + 60)).toBe(false);
    expect(isBehindThreePointArc(HOOP_X, HOOP_Y + 215)).toBe(true);
    expect(isBehindThreePointArc(55, 95)).toBe(true); // corner 3!
  });

  it('arcs a ballistic 3-pointer cleanly through the rim and triggers net swish', () => {
    const hoop = createHoopSpring();
    const ball: BallState = {
      x: HOOP_X,
      y: 300,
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

    launchBallisticArc(ball, HOOP_X, 300, 36, HOOP_X, HOOP_Y, RIM_Z, 0.85);

    let made = false;
    for (let i = 0; i < 90; i++) {
      const res = stepBasketballPhysics(ball, SIM_DT, hoop);
      if (res.madeBasket) {
        made = true;
        break;
      }
    }

    expect(made).toBe(true);
    expect(Math.abs(hoop.netVel)).toBeGreaterThan(20);
    expect(ball.trail.length).toBeGreaterThan(5);
  });
});

describe('3v3 MatchEngine Headless Stress & Telemetry', () => {
  it('simulates all 4 streetball courts cleanly without NaN, generating dunks, threes, blocks, and clutch plays', () => {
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

    console.log('\n[3v3 Streetball Telemetry]\n' + summary.join('\n'));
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

  it('provides 100 unique physical dunk choreographies that evaluate cleanly', () => {
    expect(DUNK_CATALOG.length).toBe(100);
    const sigs = new Set<string>();
    for (const d of DUNK_CATALOG) {
      const sig = `${d.trajectory}|${d.acrobatics}|${d.ballTrick}|${d.impact}`;
      sigs.add(sig);
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const pose = evaluateDunkChoreography(d, t, 150, 260, HOOP_X, HOOP_Y);
        expect(Number.isNaN(pose.x)).toBe(false);
        expect(Number.isNaN(pose.y)).toBe(false);
        expect(Number.isNaN(pose.z)).toBe(false);
        expect(Number.isNaN(pose.ballX)).toBe(false);
        expect(Number.isNaN(pose.ballZ)).toBe(false);
      }
    }
    expect(sigs.size).toBe(100);
  });
});
