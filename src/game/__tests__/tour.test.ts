import { describe, expect, it } from 'vitest';
import { getEquippedSkills, getPlayerOverall } from '../data/formations';
import { CUP_OPPONENTS, DRAFT_POOL, STARTER_CLUBS } from '../data/roster';
import { CHAPTERS, EVENT_CARDS } from '../tour';
import type { OpponentClub } from '../types';

function teamRating(club: OpponentClub) {
  return club.starters.reduce((total, p) => total + getPlayerOverall(p), 0) / club.starters.length;
}

describe('30-Game 5-District Career Tour Roster', () => {
  it('visits five distinct venues with five challengers and a stronger boss at each (30 teams total)', () => {
    expect(CHAPTERS.map((c) => c.court)).toEqual([
      'sunset_cage',
      'neon_rooftop',
      'harbor_storm',
      'underground',
      'starlight_dome',
    ]);
    let previousBoss = 0;
    for (const [chapterIdx, { court, opponents, boss }] of CHAPTERS.entries()) {
      expect(opponents).toHaveLength(5);
      expect(teamRating(boss)).toBeGreaterThan(previousBoss);
      previousBoss = teamRating(boss);
      for (const club of [...opponents, boss]) {
        expect(club.court).toBe(court);
        expect(club.starters.map((p) => p.role)).toEqual(['PG', 'WING', 'BIG']);
        expect(new Set(club.starters.map((p) => p.appearance.number)).size).toBe(3);
        if (club !== boss) expect(teamRating(club)).toBeLessThan(teamRating(boss));
        // Progressive multi-skill enemy scaling: Chapter 3 has >= 2 skills, Chapter 5 has 3 skills!
        if (chapterIdx === 2) {
          expect(club.starters.every((p) => getEquippedSkills(p).length >= 2)).toBe(true);
        }
        if (chapterIdx === 4) {
          expect(club.starters.every((p) => getEquippedSkills(p).length === 3)).toBe(true);
        }
      }
    }
  });

  it('keeps all 30 opponent teams and all characters distinct with 100% Chinese transliterated names', () => {
    const clubs = CHAPTERS.flatMap((c) => [...c.opponents, c.boss]);
    expect(new Set(clubs.map((c) => c.name)).size).toBe(30);

    // Note: STARTER_CLUBS bench overlaps intentionally with DRAFT_POOL so Career (3-player start) can recruit them!
    const uniqueRoster = [
      ...STARTER_CLUBS.flatMap((c) => c.starters),
      ...DRAFT_POOL,
      ...clubs.flatMap((c) => c.starters),
    ];
    expect(new Set(uniqueRoster.map((p) => p.id)).size).toBe(uniqueRoster.length);
    expect(new Set(uniqueRoster.map((p) => p.name)).size).toBe(uniqueRoster.length);

    for (const p of uniqueRoster) {
      expect(p.name).not.toMatch(/[A-Za-z]/);
      expect(p.nickname).not.toMatch(/[A-Za-z]/);
      expect(Object.values(p.stats).every((v) => Number.isInteger(v) && v >= 1 && v <= 99)).toBe(true);
    }
  });

  it('keeps the short cup roster separate from its career counterparts', () => {
    const cup = CUP_OPPONENTS[3].starters;
    const tour = CHAPTERS[4].boss.starters;
    expect(tour.map((p) => p.id)).toEqual(cup.map((p) => p.id));
    expect(teamRating(CHAPTERS[4].boss)).toBeGreaterThan(teamRating(CUP_OPPONENTS[3]));
    tour.forEach((p, i) => {
      expect(p.stats).not.toBe(cup[i].stats);
      expect(p.appearance).not.toBe(cup[i].appearance);
    });
  });
});

describe('Street encounters', () => {
  it('offers 18 distinct street events covering every effect', () => {
    expect(EVENT_CARDS).toHaveLength(18);
    expect(new Set(EVENT_CARDS.map((card) => card.title)).size).toBe(EVENT_CARDS.length);
    for (const { choices } of EVENT_CARDS) {
      expect(choices).toHaveLength(2);
      expect(choices[0].effect).not.toBe(choices[1].effect);
      expect(choices.every((c) => c.label && c.desc)).toBe(true);
    }
    const effects = EVENT_CARDS.flatMap((card) => card.choices.map((c) => c.effect));
    expect([...new Set(effects)].sort()).toEqual(['bond', 'cash', 'fans', 'rest', 'skill', 'train']);
  });
});
