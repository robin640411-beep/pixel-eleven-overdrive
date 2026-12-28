import { describe, expect, it } from 'vitest';
import { getPlayerOverall } from '../data/formations';
import { CUP_OPPONENTS, DRAFT_POOL, STARTER_CLUBS } from '../data/roster';
import { CHAPTERS, EVENT_CARDS } from '../tour';
import type { OpponentClub } from '../types';

function teamRating(club: OpponentClub) {
  return club.starters.reduce((total, p) => total + getPlayerOverall(p), 0) / club.starters.length;
}

describe('Career tour roster', () => {
  it('visits five distinct venues with three challengers and a stronger champion at each', () => {
    expect(CHAPTERS.map(c => c.court)).toEqual([
      'sunset_cage', 'neon_rooftop', 'harbor_storm', 'underground', 'starlight_dome',
    ]);
    let previousBoss = 0;
    for (const { court, opponents, boss } of CHAPTERS) {
      expect(opponents).toHaveLength(3);
      expect(teamRating(boss)).toBeGreaterThan(previousBoss);
      previousBoss = teamRating(boss);
      for (const club of [...opponents, boss]) {
        expect(club.court).toBe(court);
        expect(club.starters.map(p => p.role)).toEqual(['PG', 'WING', 'BIG']);
        expect(new Set(club.starters.map(p => p.appearance.number)).size).toBe(3);
        if (club !== boss) expect(teamRating(club)).toBeLessThan(teamRating(boss));
      }
    }
  });

  it('keeps all opponents distinct from one another and from recruitable players', () => {
    const clubs = CHAPTERS.flatMap(c => [...c.opponents, c.boss]);
    expect(new Set(clubs.map(c => c.name)).size).toBe(20);
    const players = [
      ...STARTER_CLUBS.flatMap(c => [...c.starters, ...c.bench]),
      ...DRAFT_POOL,
      ...clubs.flatMap(c => c.starters),
    ];
    expect(new Set(players.map(p => p.id)).size).toBe(players.length);
    expect(new Set(players.map(p => p.name)).size).toBe(players.length);
    for (const p of players) {
      expect(Object.values(p.stats).every(v => Number.isInteger(v) && v >= 1 && v <= 99)).toBe(true);
    }
  });

  it('keeps the short cup roster separate from its career counterparts', () => {
    const cup = CUP_OPPONENTS[3].starters;
    const tour = CHAPTERS[4].boss.starters;
    expect(tour.map(p => p.id)).toEqual(cup.map(p => p.id));
    expect(teamRating(CHAPTERS[4].boss)).toBeGreaterThan(teamRating(CUP_OPPONENTS[3]));
    tour.forEach((p, i) => {
      expect(p.stats).not.toBe(cup[i].stats);
      expect(p.appearance).not.toBe(cup[i].appearance);
    });
  });
});

describe('Street encounters', () => {
  it('offers distinct choices and covers every effect', () => {
    expect(EVENT_CARDS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(EVENT_CARDS.map(card => card.title)).size).toBe(EVENT_CARDS.length);
    for (const { choices } of EVENT_CARDS) {
      expect(choices).toHaveLength(2);
      expect(choices[0].effect).not.toBe(choices[1].effect);
      expect(choices.every(c => c.label && c.desc)).toBe(true);
    }
    const effects = EVENT_CARDS.flatMap(card => card.choices.map(c => c.effect));
    expect([...new Set(effects)].sort()).toEqual(['bond', 'cash', 'fans', 'rest', 'skill', 'train']);
  });
});
