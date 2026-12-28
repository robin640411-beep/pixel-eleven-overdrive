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
    homeScore: 21,
    awayScore: 16,
    wentOvertime: false,
    mvpPlayerId: 'bd_wg',
    mvpName: '流川焰',
    stats: {
      homeFgMade: 9,
      homeFgAtt: 14,
      home3Made: 3,
      home3Att: 6,
      homeDunks: 4,
      homeBlocks: 2,
      homeSteals: 2,
      awayFgMade: 7,
      awayFgAtt: 14,
      away3Made: 2,
      away3Att: 5,
      awayDunks: 2,
      awayBlocks: 1,
      homeSkillsUsed: 5,
      awaySkillsUsed: 3,
      homeCounters: 4,
      awayCounters: 1,
      clutchSuccesses: 2,
    },
    highlights: [],
  };
}

describe('3v3 Roguelike Street Cup State & Triangle Chemistry', () => {
  it('computes triangle chemistry links for all starter squads', () => {
    for (const club of STARTER_CLUBS) {
      const links = computeChemistryLinks(club.starters);
      expect(links.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('progresses cleanly across 4 streetball courts to Dome Championship', () => {
    let run = createNewCupRun(STARTER_CLUBS[0]);
    expect(run.starters.length).toBe(3);
    expect(run.bench.length).toBe(2);

    const prev0 = run.starters[0].id;
    const prevB = run.bench[0].id;
    run = swapSquadSlots(run, { zone: 'starter', index: 0 }, { zone: 'bench', index: 0 });
    expect(run.starters[0].id).toBe(prevB);
    expect(run.bench[0].id).toBe(prev0);

    for (let r = 1; r <= 3; r++) {
      run = applyMatchFinished(run, mockWin());
      expect(run.screen).toBe('draft');
      expect(run.draftCandidates.length).toBe(3);
      expect(run.relicCandidates.length).toBe(3);
      for (const rel of run.relicCandidates) expect(run.relics.includes(rel)).toBe(false);

      run = completeDraftSelection(
        run,
        run.draftCandidates[0],
        { zone: 'starter', index: 2 },
        run.relicCandidates[0],
      );
      expect(run.screen).toBe('locker');
      expect(run.currentRound).toBe(r + 1);
      expect(run.relics.length).toBe(r);
    }

    run = applyMatchFinished(run, mockWin());
    expect(run.screen).toBe('champion');
    expect(run.history.length).toBe(4);
  });

  it('handles knockout defeat cleanly', () => {
    let run = createNewCupRun(STARTER_CLUBS[2]);
    run = applyMatchFinished(run, { ...mockWin(), winner: 'away', homeScore: 18, awayScore: 21 });
    expect(run.screen).toBe('eliminated');
  });
});
