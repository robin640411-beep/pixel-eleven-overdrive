import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CAREER_KEY,
  GEAR,
  GAMES_PER_CHAPTER,
  LEVELS,
  MAX_ROSTER,
  availablePoolSkills,
  claimSkillPick,
  completeGame,
  customizeAppearance,
  effective,
  enterRoute,
  fameDiscount,
  getOpponent,
  gymMoveOffers,
  gymSkillOffers,
  kickoff,
  learn,
  level,
  levelUpPending,
  newCareer,
  opponent,
  pair,
  pendingSkillPicks,
  player,
  price,
  rank,
  readSave,
  resolveReport,
  routes,
  seasonAwards,
  skillSlots,
  swap,
  toggleEquipSkill,
  visit,
  workout,
  type Career,
  type Reward,
  type Route,
} from '../career';
import {
  EYEWEAR_OPTIONS,
  FACE_DETAIL_OPTIONS,
  HAIR_OPTIONS,
  HEADGEAR_OPTIONS,
} from '../data/cosmetics';
import { getEquippedSkills } from '../data/formations';
import { DRAFT_POOL, STARTER_CLUBS } from '../data/roster';
import { EVENT_CARDS } from '../tour';
import type { MatchResult, PlayerLine } from '../types';

const club = STARTER_CLUBS[0];
const [a, b, big] = club.starters.map((p) => p.id);
const season = () => newCareer(club, 31337);
const duo = { a, b };

function at(stop: Route['stop'], event = 0, base = season()): Career {
  const c = enterRoute(base, 0);
  return { ...c, route: { ...c.route!, stop, event } };
}
function play(c = season(), route = 0) {
  const stop = enterRoute(c, route);
  const prep = visit(stop, { ...duo, skip: true, choice: 0, stat: 'pas' });
  expect(prep.phase).toBe('prep');
  return kickoff(prep);
}
function line(id: string, points: number, assists = 0): PlayerLine {
  return { id, points, assists, steals: 0, rebounds: 0, blocks: 0 };
}
function score(won = true, counters = 4): MatchResult {
  return {
    winner: won ? 'home' : 'away',
    homeScore: won ? 21 : 17,
    awayScore: won ? 17 : 21,
    wentOvertime: false,
    mvpPlayerId: won ? a : 'r1_pg',
    mvpName: won ? '凱伊「閃電」' : '里科「滑板」',
    box: [line(a, 8, 2), line(b, won ? 7 : 3), line(big, 6)],
    combos: [{ from: a, to: b, count: 2 }],
    stats: {
      homeFgMade: won ? 10 : 8,
      homeFgAtt: 14,
      home3Made: 1,
      home3Att: 3,
      homeDunks: 5,
      homeBlocks: 1,
      homeSteals: 1,
      awayFgMade: won ? 8 : 10,
      awayFgAtt: 14,
      away3Made: 1,
      away3Att: 2,
      awayDunks: 4,
      awayBlocks: 1,
      homeSkillsUsed: 3,
      awaySkillsUsed: 2,
      homeCounters: counters,
      awayCounters: 1,
      clutchSuccesses: 0,
    },
    highlights: [],
  };
}
const reward: Reward = { ...duo, kind: 'cash' };
function finish(c: Career, won: boolean) {
  return resolveReport(completeGame(play(c), score(won)), reward);
}
function finishPrep(c: Career) {
  return resolveReport(completeGame(kickoff(c), score()), reward);
}

afterEach(() => vi.unstubAllGlobals());

describe('3-to-6 Career routes, stops, personal skill pools and Lv.10 training', () => {
  it('starts strictly with 3 core players, stable route draws, and non-mutating elite opponents', () => {
    const c = season();
    expect(c.members).toHaveLength(3);
    expect(MAX_ROSTER).toBe(6);
    expect(GAMES_PER_CHAPTER).toBe(6);
    expect(LEVELS).toHaveLength(10);

    const draw = routes(c);
    expect(draw).toEqual(routes(structuredClone(c)));
    expect(draw.map((r) => r.stop)).toEqual(['gym', 'event']);
    expect(draw[1].opponent).not.toBe(draw[0].opponent);
    const original = getOpponent(c.chapter, draw[1].opponent);
    const speed = original.starters[0].stats.spd;
    expect(opponent(c, draw[1]).starters[0].stats.spd).toBe(speed + 4);
    expect(getOpponent(c.chapter, draw[1].opponent).starters[0].stats.spd).toBe(speed);
    expect(enterRoute(c, 2)).toBe(c);
    const stop = enterRoute(c, 1);
    expect(enterRoute(stop, 0)).toBe(stop);
    expect(kickoff(stop)).toBe(stop);
  });

  it('applies all 18 street events cleanly including learning personal-pool skills', () => {
    expect(EVENT_CARDS).toHaveLength(18);
    EVENT_CARDS.forEach((card, index) =>
      card.choices.forEach(({ effect }, choice) => {
        const c = at('event', index);
        c.members.forEach((m) => {
          m.fatigue = 40;
        });
        const next = visit(c, { ...duo, choice });
        expect(next.phase).toBe('prep');
        expect(next.money - c.money).toBe(effect === 'cash' ? 80 : 0);
        expect(next.fame).toBe(effect === 'fans' ? 55 : 0);
        expect(player(next, a).xp).toBe(effect === 'train' ? 30 : 0);
        expect(pair(next, b, a).xp).toBe(effect === 'bond' ? 3 : 0);
        expect(player(next, a).learnedSkills.length).toBe(effect === 'skill' ? 2 : 1);
        expect(next.members.every((m) => m.fatigue === (effect === 'rest' ? 5 : 40))).toBe(true);
        expect(visit(next, { ...duo, choice })).toBe(next);
        expect(c.phase).toBe('stop');
      }),
    );
  });

  it('supports Gym skill learning, stat training, 3-pick signature moves, and paid pre-game workouts', () => {
    const start = at('gym');
    // 1. Gym Skill Offers from personal pool
    const skOffers = gymSkillOffers(start, a);
    expect(skOffers).toHaveLength(3);
    expect(skOffers).toEqual(gymSkillOffers(structuredClone(start), a));
    const learnedSkillState = visit(start, { ...duo, skill: skOffers[0] });
    expect(player(learnedSkillState, a).learnedSkills).toContain(skOffers[0]);
    expect(player(learnedSkillState, a).xp).toBe(10);

    // 2. Gym Stat Training + Paid Workout
    const prep = visit(start, { ...duo, stat: 'dnk' });
    expect(player(prep, a).data.stats.dnk).toBe(club.starters[0].stats.dnk + 3);
    expect(player(prep, a).xp).toBe(20);
    const trained = workout(prep, a, 'spd');
    expect(player(trained, a).data.stats.spd).toBe(club.starters[0].stats.spd + 2);
    expect(trained.money).toBe(prep.money - 60);
    expect(player(trained, a).xp).toBe(30);
    expect(workout({ ...trained, money: 500 }, b, 'spd').money).toBe(500);
    const next = finishPrep(trained);
    expect(next.workedOut).toBe(false);

    // 3. Gym 3-Pick Signature Move
    const offers = gymMoveOffers(start, a, 'dunk');
    expect(offers).toHaveLength(3);
    const learnedSpecific = player(visit(start, { ...duo, move: 'dunk', moveId: offers[1].id }), a);
    expect(learnedSpecific.data.signature).toEqual(offers[1]);
  });

  it('unlocks 1 -> 2 -> 3 skill slots, personal skill picks at Lv.3/6/8, Lv.5 trait, and allows equip toggling', () => {
    let c = at('gym');
    expect(skillSlots(player(c, a))).toBe(1);
    expect(pendingSkillPicks(player(c, a))).toBe(0);

    // Level 3 unlocks slot 2 + 1 free skill pick
    player(c, a).xp = LEVELS[2];
    expect(level(player(c, a))).toBe(3);
    expect(skillSlots(player(c, a))).toBe(2);
    expect(pendingSkillPicks(player(c, a))).toBe(1);
    expect(levelUpPending(player(c, a))).toBe(true);

    const pick1 = availablePoolSkills(player(c, a))[0];
    c = claimSkillPick(c, a, pick1);
    expect(getEquippedSkills(effective(player(c, a)))).toHaveLength(2);
    expect(pendingSkillPicks(player(c, a))).toBe(0);

    // Level 5 unlocks Passive Trait (including 剋制大師 index 3!)
    player(c, a).xp = LEVELS[4];
    expect(levelUpPending(player(c, a))).toBe(true);
    const beforeSpd = effective(player(c, a)).stats.spd;
    c = learn(c, a, 'trait', 3);
    expect(effective(player(c, a)).counterBonus).toBe(true);
    expect(effective(player(c, a)).stats.spd).toBe(Math.min(99, beforeSpd + 2));

    // Level 6 unlocks slot 3 + 2nd free skill pick
    player(c, a).xp = LEVELS[5];
    expect(skillSlots(player(c, a))).toBe(3);
    const pick2 = availablePoolSkills(player(c, a))[0];
    c = claimSkillPick(c, a, pick2);
    expect(getEquippedSkills(effective(player(c, a)))).toHaveLength(3);

    // Level 8 grants 4th skill for flexible equip swapping!
    player(c, a).xp = LEVELS[7];
    const pick3 = availablePoolSkills(player(c, a))[0];
    c = claimSkillPick(c, a, pick3);
    expect(player(c, a).learnedSkills).toHaveLength(4);
    // Toggle unequip one, then equip pick3!
    const firstSkill = getEquippedSkills(player(c, a).data)[0];
    c = toggleEquipSkill(c, a, firstSkill);
    expect(getEquippedSkills(player(c, a).data)).toHaveLength(2);
    c = toggleEquipSkill(c, a, pick3);
    expect(getEquippedSkills(player(c, a).data)).toContain(pick3);
    expect(getEquippedSkills(player(c, a).data)).toHaveLength(3);
  });

  it('grows roster from 3 up to max 6 and replaces an existing player cleanly when full', () => {
    let c = at('scout');
    c.money = 500;
    const offer = c.route!.recruits;
    const other = DRAFT_POOL.find((p) => !offer.includes(p.id))!;
    expect(visit(c, { ...duo, recruit: other.id })).toBe(c);

    // 3 -> 4
    c = visit(c, { ...duo, recruit: offer[0] });
    expect(c.members).toHaveLength(4);
    expect(c.money).toBe(400);

    // Recruit 5th & 6th via opponent invites
    for (let i = 0; i < 2; i++) {
      const live = play(finishPrep(c));
      c = resolveReport(completeGame(live, score()), { ...duo, kind: 'invite' });
      c = enterRoute(c, 0);
      c = visit(c, { ...duo, skip: true, choice: 0, stat: 'pas' });
    }
    expect(c.members).toHaveLength(6);

    // At 6 players, inviting without replaceMember is rejected; with replaceMember replaces cleanly!
    const liveFull = play(finishPrep(c));
    const newAce = opponent(liveFull).starters[1];
    const recapFull = completeGame(liveFull, score());
    expect(resolveReport(recapFull, { ...duo, kind: 'invite' })).toBe(recapFull);
    const replaced = resolveReport(recapFull, { ...duo, kind: 'invite', replaceMember: 5 });
    expect(replaced.members).toHaveLength(6);
    expect(replaced.members[5].data.id).toBe(newAce.id);
  });

  it('supports dual-stat gear, fame discounts, and skill-counter challenge goal', () => {
    expect(GEAR).toHaveLength(8);
    const c = at('shop');
    c.money = 200;
    c.fame = 1200;
    expect(fameDiscount(c)).toBe(30);
    expect(price(c, GEAR[2].price)).toBe(77);
    const equipped = visit(c, { ...duo, gear: 5 }); // hybrid dnk +4, sht +4
    const eff = effective(player(equipped, a));
    expect(eff.stats.dnk).toBe(club.starters[0].stats.dnk + 4);
    expect(eff.stats.sht).toBe(club.starters[0].stats.sht + 4);

    // Goal 0 is 特技壓制 (homeCounters >= 3)
    const recap = completeGame(kickoff(equipped), score(true, 4));
    expect(recap.report?.achieved).toBe(true);
    expect(recap.report?.goalValue).toBe(4);
  });

  it('teaches opponent skills via mentor into learnedSkills without erasing existing skills', () => {
    const start = season();
    const initialSkill = player(start, a).data.skill;
    const live = play(start);
    const oppAce = opponent(live).starters[1];
    const taught = resolveReport(completeGame(live, score()), { ...duo, kind: 'mentor' });
    expect(player(taught, a).learnedSkills).toContain(initialSkill);
    expect(player(taught, a).learnedSkills).toContain(oppAce.skill);
  });
});

describe('30-Game 5-District Career progression and v2 saves', () => {
  it('advances after ordinary losses across 5 regular matches, then ends after 3 boss losses', () => {
    let c = season();
    for (let round = 0; round < 5; round++) {
      const live = play(c);
      const recap = completeGame(live, score(false, 1));
      expect(recap.report).toMatchObject({ money: 35, fame: 10, badges: [] });
      c = resolveReport(recap, reward);
      expect(c.beaten).toHaveLength(round + 1);
      expect(c.lives).toBe(3);
    }
    for (const left of [2, 1, 0]) {
      expect(routes(c).map((r) => r.opponent)).toEqual([5, 5]);
      c = finish(c, false);
      expect(c.lives).toBe(left);
      expect(c.phase).toBe(left ? 'map' : 'end');
      expect(c.chapter).toBe(0);
    }
    expect(c.champion).toBe(false);
    expect(enterRoute(c, 0)).toBe(c);
  });

  it('completes all 30 unique games across 5 districts and unlocks season awards', () => {
    let c = season();
    for (let i = 0; i < 30; i++) {
      expect(c.chapter).toBe(Math.floor(i / 6));
      expect(c.beaten).toHaveLength(i % 6);
      const live = play(c, i % 2);
      expect(live.route!.opponent === 5).toBe(i % 6 === 5);
      const recap = completeGame(live, score());
      c = resolveReport(recap, reward);
      expect(c.phase).toBe(i === 29 ? 'end' : 'map');
    }
    expect(c.champion).toBe(true);
    expect(new Set(c.log.map((l) => getOpponent(l.chapter, l.opponent).name)).size).toBe(30);
    expect(c.log.every((l) => l.won)).toBe(true);
    expect(seasonAwards(c).some((aw) => aw.title === '世界之巔霸主')).toBe(true);
    expect(seasonAwards(c).some((aw) => aw.title === '不敗神話')).toBe(true);
    expect(level(player(c, a))).toBe(10);

    const legacy = newCareer(club, 7, 1);
    expect(rank(pair(legacy, a, b).xp)).toBe(1);
    expect(pair(season(), a, b).xp).toBe(0);
  });

  it('resumes v2 saves cleanly and rejects incompatible old v1 saves', () => {
    function reload(current: Career) {
      const json = JSON.stringify({ current, titles: 2 });
      vi.stubGlobal('localStorage', { getItem: (key: string) => (key === CAREER_KEY ? json : null) });
      const loaded = readSave()!;
      expect(loaded.titles).toBe(2);
      return loaded.current;
    }
    const c = season();
    expect(routes(reload(c))).toEqual(routes(c));
    const stop = enterRoute(c, 1);
    expect(reload(stop)).toEqual(stop);
    const prep = visit(stop, { ...duo, choice: 1 });
    const live = kickoff(prep);
    expect(reload(live)).toEqual({ ...live, phase: 'prep' });

    // Reject invalid / legacy v1 saves cleanly
    for (const bad of ['{', '', '{"current":{"version":1}}', JSON.stringify({ current: { ...season(), members: [] } })]) {
      vi.stubGlobal('localStorage', { getItem: () => bad });
      expect(readSave()).toBeUndefined();
    }
  });

  it('clears invalid rotation assignments after swapping a 4+ player roster', () => {
    const c = at('scout');
    const recruited = visit(c, { ...duo, recruit: c.route!.recruits[0] });
    const subId = recruited.members[3].data.id;
    recruited.rotation = { outId: big, inId: subId };
    recruited.goal = 5;
    const swapped = swap(recruited, 2, 3);
    expect(swapped.rotation).toBeUndefined();
    expect(swapped.goal).toBe(0);
  });

  it('supports 22 hairstyles, 13 headgear, 10 eyewear, and live Career appearance customization', () => {
    expect(HAIR_OPTIONS).toHaveLength(22);
    expect(HEADGEAR_OPTIONS).toHaveLength(13);
    expect(EYEWEAR_OPTIONS).toHaveLength(10);
    expect(FACE_DETAIL_OPTIONS).toHaveLength(9);

    const c = season();
    const styled = customizeAppearance(c, a, {
      hairStyle: 'samurai_bun',
      headgear: 'backwards_cap',
      eyewear: 'pixel_shades',
      faceTrait: 'star_tattoo',
      hair: '#22d3ee',
      accent: '#ec4899',
    });
    const eff = effective(player(styled, a));
    expect(eff.appearance.hairStyle).toBe('samurai_bun');
    expect(eff.appearance.headgear).toBe('backwards_cap');
    expect(eff.appearance.eyewear).toBe('pixel_shades');
    expect(eff.appearance.faceTrait).toBe('star_tattoo');
    expect(eff.appearance.hair).toBe('#22d3ee');
    expect(eff.appearance.accent).toBe('#ec4899');

    // Rejects appearance mutations during live watch phase
    const live = play(styled);
    expect(customizeAppearance(live, a, { headgear: 'king_crown' })).toBe(live);
  });
});
