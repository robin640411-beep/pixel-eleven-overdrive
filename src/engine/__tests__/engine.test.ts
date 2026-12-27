import { describe, expect, it } from 'vitest';
import { PITCH_H, PITCH_W, SIM_DT } from '../constants';
import { MatchEngine, type MatchConfig } from '../matchEngine';
import { createNetMesh, stepBallPhysics } from '../physics';
import { CUP_OPPONENTS, STARTER_CLUBS } from '../../game/data/roster';
import type { BallState } from '../../game/types';

function makeTestConfig(): MatchConfig {
  const home = STARTER_CLUBS[0];
  const away = CUP_OPPONENTS[0];
  return {
    homeName: home.name,
    awayName: away.name,
    homeKit: home.kit,
    awayKit: away.kit,
    homeFormation: home.formation,
    awayFormation: away.formation,
    homeTactic: home.tactic,
    awayTactic: away.tactic,
    homeStarters: home.starters,
    homeBench: home.bench,
    awayStarters: away.starters,
    homeRelics: ['banana_physics', 'overdrive_capacitor'],
    stadium: away.stadium,
    stadiumName: away.stadiumName,
    weatherLabel: away.weatherLabel,
    allowPenaltyShootout: true,
  };
}

describe('3D Ball Physics & Net Mesh', () => {
  it('applies Magnus banana spin perpendicular to velocity', () => {
    const leftNet = createNetMesh();
    const rightNet = createNetMesh();
    const ball: BallState = {
      x: 300,
      y: 270,
      z: 10,
      vx: 450,
      vy: 0,
      vz: 120,
      spin: 2.0,
      rotAngle: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: 'p1',
      activeSkill: 'crescent_curve',
      shotPower: 0.9,
      trail: [],
    };

    for (let i = 0; i < 20; i++) {
      stepBallPhysics(ball, SIM_DT, false, leftNet, rightNet, true);
    }

    // Positive spin with +vx curves +y
    expect(ball.vy).toBeGreaterThan(80);
    expect(ball.y).toBeGreaterThan(280);
    expect(ball.trail.length).toBeGreaterThan(5);
  });

  it('detects right goal scoring and triggers spring net deformation', () => {
    const leftNet = createNetMesh();
    const rightNet = createNetMesh();
    const ball: BallState = {
      x: PITCH_W - 8,
      y: PITCH_H / 2,
      z: 12,
      vx: 620,
      vy: 0,
      vz: 10,
      spin: 0,
      rotAngle: 0,
      ownerId: null,
      lastTouchTeam: 'home',
      lastTouchPlayerId: 'cb_f1',
      activeSkill: 'blaze_cannon',
      shotPower: 1,
      trail: [],
    };

    let scored: string | null = null;
    for (let i = 0; i < 15; i++) {
      const res = stepBallPhysics(ball, SIM_DT, false, leftNet, rightNet, scored === null);
      if (res.scoredTeam) scored = res.scoredTeam;
    }

    expect(scored).toBe('home');
    expect(rightNet.velocities.some((v) => v > 0)).toBe(true);
  });
});

describe('MatchEngine Headless Simulation & Coach Controls', () => {
  it('runs multiple full 90-minute matches cleanly without NaN or stalls', () => {
    let totalShots = 0;
    let totalSkills = 0;

    for (let run = 0; run < 4; run++) {
      const engine = new MatchEngine(makeTestConfig());
      engine.autoClutch = true;
      engine.setSpeed(2);

      let ticks = 0;
      while (engine.phase !== 'fulltime' && ticks < 14000) {
        engine.update(1 / 60);
        if (engine.phase === 'halftime') {
          engine.continueSecondHalf();
        } else if (engine.phase === 'replay') {
          engine.skipReplay();
        } else if (engine.phase === 'pk_shootout' && engine.pk?.phase === 'choose') {
          engine.choosePkDirection('left');
        }
        if (engine.homeHype >= 100 && engine.phase === 'playing') {
          engine.triggerOverdrive();
        }
        ticks++;
      }

      expect(engine.phase).toBe('fulltime');
      expect(Number.isNaN(engine.ball.x)).toBe(false);
      expect(Number.isNaN(engine.ball.y)).toBe(false);
      for (const p of engine.players) {
        expect(Number.isNaN(p.x)).toBe(false);
        expect(Number.isNaN(p.y)).toBe(false);
      }

      const result = engine.getMatchResult();
      expect(result.winner === 'home' || result.winner === 'away').toBe(true);
      totalShots += result.stats.homeShots + result.stats.awayShots;
      totalSkills += result.stats.homeSkillsUsed + result.stats.awaySkillsUsed;
    }

    expect(totalShots).toBeGreaterThan(20);
    expect(totalSkills).toBeGreaterThan(2);
  });

  it('activates Super-Sub buff on substitution and allows Overdrive at 100% hype', () => {
    const engine = new MatchEngine(makeTestConfig());
    engine.phase = 'playing';

    // Bench index 0 is impact_spark super sub!
    const outId = engine.players.find((p) => p.team === 'home' && p.data.role === 'FWD')!.data.id;
    const subOk = engine.substitutePlayer(outId, 0);
    expect(subOk).toBe(true);
    expect(engine.subsUsed).toBe(1);
    expect(engine.cutIn?.active).toBe(true);

    const subbedIn = engine.players.find((p) => p.data.id === 'cb_b1');
    expect(subbedIn).toBeDefined();
    expect(subbedIn!.subBuffTimer).toBeGreaterThan(10);

    // Trigger Overdrive
    engine.homeHype = 100;
    expect(engine.triggerOverdrive()).toBe(true);
    expect(engine.overdriveTimer).toBeGreaterThan(10); // overdrive_capacitor extends to 16s!
  });

  it('produces exciting balanced match telemetry across all 4 cup stadiums', () => {
    const summary: string[] = [];
    let totalGoals = 0;
    let totalClutch = 0;

    for (let roundIdx = 0; roundIdx < CUP_OPPONENTS.length; roundIdx++) {
      const home = STARTER_CLUBS[roundIdx % STARTER_CLUBS.length];
      const away = CUP_OPPONENTS[roundIdx];
      const engine = new MatchEngine({
        homeName: home.name,
        awayName: away.name,
        homeKit: home.kit,
        awayKit: away.kit,
        homeFormation: home.formation,
        awayFormation: away.formation,
        homeTactic: home.tactic,
        awayTactic: away.tactic,
        homeStarters: home.starters,
        homeBench: home.bench,
        awayStarters: away.starters,
        homeRelics: roundIdx >= 2 ? ['banana_physics', 'golden_chemistry'] : [],
        stadium: away.stadium,
        stadiumName: away.stadiumName,
        weatherLabel: away.weatherLabel,
        allowPenaltyShootout: true,
      });
      engine.autoClutch = true;
      engine.setSpeed(2);

      let ticks = 0;
      while (engine.phase !== 'fulltime' && ticks < 14000) {
        engine.update(1 / 60);
        if (engine.phase === 'halftime') engine.continueSecondHalf();
        else if (engine.phase === 'replay') engine.skipReplay();
        else if (engine.phase === 'pk_shootout' && engine.pk?.phase === 'choose') {
          engine.choosePkDirection('center');
        }
        if (engine.homeHype >= 100 && engine.phase === 'playing') engine.triggerOverdrive();
        ticks++;
      }

      const r = engine.getMatchResult();
      totalGoals += r.homeScore + r.awayScore;
      totalClutch += r.stats.clutchSuccesses;
      summary.push(
        `R${away.round} (${away.stadium}): ${r.homeScore}-${r.awayScore}${r.decidedByPk ? ` (PK ${r.pkHomeScore}-${r.pkAwayScore})` : ''} | shots ${r.stats.homeShots}/${r.stats.awayShots} | skills ${r.stats.homeSkillsUsed}/${r.stats.awaySkillsUsed} | clutch ${r.stats.clutchSuccesses}`,
      );
      expect(engine.phase).toBe('fulltime');
    }

    console.log('\n[Cup Match Telemetry]\n' + summary.join('\n'));
    expect(totalGoals).toBeGreaterThanOrEqual(4);
    expect(totalClutch).toBeGreaterThanOrEqual(2);
  });
});
