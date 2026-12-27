import { describe, expect, it } from 'vitest';
import { computeChemistryLinks } from '../data/formations';
import { STARTER_CLUBS } from '../data/roster';
import {
  applyMatchFinished,
  completeDraftSelection,
  createNewCupRun,
  swapSquadSlots,
} from '../runState';
import type { MatchResult } from '../types';

function mockWin(): MatchResult {
  return {
    winner: 'home',
    homeScore: 3,
    awayScore: 1,
    decidedByPk: false,
    pkHomeScore: 0,
    pkAwayScore: 0,
    mvpPlayerId: 'cb_f1',
    mvpName: '炎刃翔',
    stats: {
      homeShots: 10,
      awayShots: 5,
      homeShotsOnTarget: 6,
      awayShotsOnTarget: 2,
      homePossessionTicks: 600,
      awayPossessionTicks: 400,
      homeSkillsUsed: 4,
      awaySkillsUsed: 2,
      clutchSuccesses: 2,
    },
    scorerSummary: [],
  };
}

describe('Roguelike Cup Run State & Chemistry', () => {
  it('computes golden chemistry links for starter formations', () => {
    const club = STARTER_CLUBS[0];
    const links = computeChemistryLinks(club.formation, club.starters);
    expect(links.length).toBeGreaterThan(3);
    expect(links.some((l) => l.strength === 2)).toBe(true);
  });

  it('progresses cleanly across 4 rounds to championship with unique drafts', () => {
    let run = createNewCupRun(STARTER_CLUBS[0]);
    expect(run.screen).toBe('locker');
    expect(run.currentRound).toBe(1);

    // Swap starter and bench slot
    const prevStarter = run.starters[6].id;
    const prevBench = run.bench[0].id;
    run = swapSquadSlots(run, { zone: 'starter', index: 6 }, { zone: 'bench', index: 0 });
    expect(run.starters[6].id).toBe(prevBench);
    expect(run.bench[0].id).toBe(prevStarter);

    // Win R1 -> R3 and complete drafts
    for (let r = 1; r <= 3; r++) {
      run = applyMatchFinished(run, mockWin());
      expect(run.screen).toBe('draft');
      expect(run.draftCandidates.length).toBe(3);
      expect(run.relicCandidates.length).toBe(3);

      // Ensure no duplicate relics offered
      for (const offered of run.relicCandidates) {
        expect(run.relics.includes(offered)).toBe(false);
      }

      run = completeDraftSelection(
        run,
        run.draftCandidates[0],
        { zone: 'bench', index: 2 },
        run.relicCandidates[0],
      );
      expect(run.screen).toBe('locker');
      expect(run.currentRound).toBe(r + 1);
      expect(run.relics.length).toBe(r);
    }

    // Win R4 Final -> Champion!
    run = applyMatchFinished(run, mockWin());
    expect(run.screen).toBe('champion');
    expect(run.history.length).toBe(4);
  });

  it('transitions to eliminated on defeat', () => {
    let run = createNewCupRun(STARTER_CLUBS[1]);
    run = applyMatchFinished(run, { ...mockWin(), winner: 'away', homeScore: 1, awayScore: 2 });
    expect(run.screen).toBe('eliminated');
  });
});
