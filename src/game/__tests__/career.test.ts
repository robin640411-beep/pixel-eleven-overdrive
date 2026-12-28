import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CAREER_KEY, GEAR, LEVELS, PATHS, completeGame, effective, enterRoute, fameDiscount,
  getOpponent, gymMoveOffers, kickoff, learn, level, levelUpPending, matchOptions, newCareer, opponent,
  pair, player, price, rank, readSave, resolveReport, routes, seasonAwards, swap, visit, workout,
  type Career, type Reward, type Route,
} from '../career';
import { DRAFT_POOL, STARTER_CLUBS } from '../data/roster';
import { EVENT_CARDS } from '../tour';
import type { MatchResult, PlayerLine } from '../types';

const club = STARTER_CLUBS[0];
const [a, b, big, sub, spare] = [...club.starters, ...club.bench].map(p => p.id);
const season = () => newCareer(club, 31337);
const duo = { a, b };

// Force only the stop being exercised. The season tests below use the actual route draw.
function at(stop: Route['stop'], event = 0): Career {
  const c = enterRoute(season(), 0);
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
function score(won = true): MatchResult {
  return {
    winner: won ? 'home' : 'away', homeScore: won ? 21 : 17, awayScore: won ? 17 : 21,
    wentOvertime: false, mvpPlayerId: won ? a : 'r1_pg', mvpName: won ? 'KAI' : 'RICO',
    box: [line(a, 8, 2), line(b, won ? 7 : 3), line(big, 6)], combos: [{ from: a, to: b, count: 2 }],
    stats: {
      homeFgMade: won ? 10 : 8, homeFgAtt: 14, home3Made: 1, home3Att: 3,
      homeDunks: 5, homeBlocks: 1, homeSteals: 1, awayFgMade: won ? 8 : 10,
      awayFgAtt: 14, away3Made: 1, away3Att: 2, awayDunks: 4, awayBlocks: 1,
      homeSkillsUsed: 3, awaySkillsUsed: 2, clutchSuccesses: 0,
    },
    highlights: [],
  };
}
const reward: Reward = { ...duo, kind: 'cash' };
function finish(c: Career, won: boolean) {
  return resolveReport(completeGame(play(c), score(won)), reward);
}

afterEach(() => vi.unstubAllGlobals());

describe('Career routes, stops and training', () => {
  it('keeps the route draw stable and never strengthens the base team when rolling an elite', () => {
    const c = season();
    const draw = routes(c);
    expect(draw).toEqual(routes(structuredClone(c)));
    expect(draw.map(r => r.stop)).toEqual(['duo', 'event']);
    expect(draw[1].opponent).not.toBe(draw[0].opponent);
    const original = getOpponent(c.chapter, draw[1].opponent);
    const speed = original.starters[0].stats.spd;
    expect(opponent(c, draw[1]).starters[0].stats.spd).toBe(speed + 5);
    expect(getOpponent(c.chapter, draw[1].opponent).starters[0].stats.spd).toBe(speed);
    expect(enterRoute(c, 2)).toBe(c);
    const stop = enterRoute(c, 1);
    expect(enterRoute(stop, 0)).toBe(stop);
    expect(kickoff(stop)).toBe(stop);
  });

  it('applies only one event outcome, including all choices and all six effects', () => {
    EVENT_CARDS.forEach((card, index) => card.choices.forEach(({ effect }, choice) => {
      const c = at('event', index);
      c.members.forEach(m => { m.fatigue = 40; });
      const next = visit(c, { ...duo, choice });
      expect(next.phase).toBe('prep');
      expect(next.money - c.money).toBe(effect === 'cash' ? 75 : 0);
      expect(next.fame).toBe(effect === 'fans' ? 55 : 0);
      expect(player(next, a).xp).toBe(effect === 'train' ? 28 : 0);
      expect(pair(next, b, a).xp).toBe(effect === 'bond' ? 3 : 0);
      expect(player(next, a).moves.length).toBe(effect === 'skill' ? 1 : 0);
      expect(next.members.every(m => m.fatigue === (effect === 'rest' ? 5 : 40))).toBe(true);
      expect(visit(next, { ...duo, choice })).toBe(next);
      expect(c.phase).toBe('stop');
    }));
  });

  it('trains one stat or one move, adds a single paid workout, and caps stats and experience', () => {
    const start = at('gym');
    const prep = visit(start, { ...duo, stat: 'dnk' });
    expect(player(prep, a).data.stats.dnk).toBe(club.starters[0].stats.dnk + 3);
    expect(player(prep, a).xp).toBe(18);
    const trained = workout(prep, a, 'spd');
    expect(player(trained, a).data.stats.spd).toBe(club.starters[0].stats.spd + 2);
    expect(trained.money).toBe(prep.money - 60);
    expect(player(trained, a).xp).toBe(26);
    expect(workout({ ...trained, money: 500 }, b, 'spd').money).toBe(500);
    const next = finishPrep(trained);
    expect(next.workedOut).toBe(false);
    const move = player(visit(start, { ...duo, move: 'three' }), a);
    expect(move.moves).toHaveLength(1);
    expect(move.data.signature).toEqual(move.moves[0]);
    expect(move.data.signature?.kind).toBe('three');
    player(start, a).data.stats.spd = 98;
    player(start, a).xp = LEVELS[5] - 1;
    const maxed = player(visit(start, { ...duo, stat: 'spd' }), a);
    expect(maxed.data.stats.spd).toBe(99);
    expect(maxed.xp).toBe(LEVELS[5]);
    expect(maxed.moves).toHaveLength(1);

    // 3-pick deterministic move training lets the player choose a specific moveId!
    const offers = gymMoveOffers(start, a, 'dunk');
    expect(offers).toHaveLength(3);
    expect(offers).toEqual(gymMoveOffers(structuredClone(start), a, 'dunk'));
    const pickedMove = offers[1];
    const learnedSpecific = player(visit(start, { ...duo, move: 'dunk', moveId: pickedMove.id }), a);
    expect(learnedSpecific.data.signature).toEqual(pickedMove);
  });

  it('supports dual-stat hybrid gear items and unlocks season awards', () => {
    expect(GEAR.length).toBe(8);
    expect(EVENT_CARDS.length).toBe(18);
    const c = at('shop');
    c.money = 200;
    const hybridIdx = 5; // 火焰飛人護肘 (dnk +4, sht +4)
    const equipped = visit(c, { ...duo, gear: hybridIdx });
    const eff = effective(player(equipped, a));
    expect(eff.stats.dnk).toBe(club.starters[0].stats.dnk + 4);
    expect(eff.stats.sht).toBe(club.starters[0].stats.sht + 4);

    let streak = season();
    for (let i = 0; i < 4; i++) streak = finish(streak, true);
    expect(seasonAwards(streak).some((aw) => aw.title === '不敗神話')).toBe(true);
  });

  it('applies fame discounts and rejects unaffordable or duplicate gear without spending money', () => {
    const c = at('shop');
    expect(visit(c, { ...duo, gear: 2 })).toBe(c);
    c.fame = 1200;
    expect(fameDiscount(c)).toBe(30);
    expect(price(c, GEAR[2].price)).toBe(77);
    const equipped = visit(c, { ...duo, gear: 2 });
    expect(equipped.money).toBe(23);
    expect(effective(player(equipped, a)).stats.sht).toBe(club.starters[0].stats.sht + GEAR[2].value);
    const again: Career = { ...equipped, money: 200, phase: 'stop' };
    expect(visit(again, { ...duo, gear: 2 })).toBe(again);
    expect(visit(c, { ...duo, skip: true }).money).toBe(100);
  });

  it('recruits only an offered free agent and excludes them from later offers', () => {
    const c = at('scout');
    const offer = c.route!.recruits;
    const other = DRAFT_POOL.find(p => !offer.includes(p.id))!;
    expect(visit(c, { ...duo, recruit: other.id })).toBe(c);
    const prep = visit(c, { ...duo, recruit: offer[0] });
    expect(prep.members).toHaveLength(6);
    expect(prep.money).toBe(0);
    const next = finishPrep(prep);
    for (const r of routes(next)) expect(r.recruits).not.toContain(offer[0]);
    const rest = at('rest');
    player(rest, b).fatigue = 80;
    expect(visit(rest, duo).members.map(m => m.fatigue)).toEqual([0, 35, 0, 0, 0]);
  });

  it('unlocks traits, signature moves and specializations at the correct levels', () => {
    const c = at('gym');
    expect(learn(c, a, 'trait', 1)).toBe(c);
    player(c, a).xp = LEVELS[2];
    expect(levelUpPending(player(c, a))).toBe(true);
    const trait = learn(c, a, 'trait', 2);
    expect(learn(trait, a, 'trait', 0)).toBe(trait);
    expect(learn(trait, a, 'path', 1)).toBe(trait);
    const m = player(trait, a);
    expect(effective(m, true).stats.dnk - effective(m).stats.dnk).toBe(5);
    m.xp = LEVELS[3] - 1;
    const prep = visit(trait, { ...duo, stat: 'pas' });
    expect(level(player(prep, a))).toBe(4);
    expect(player(prep, a).data.signature?.kind).toBe('pass');
    player(prep, a).xp = LEVELS[4];
    const specialized = learn(prep, a, 'path', 1);
    expect(levelUpPending(player(specialized, a))).toBe(false);
    expect(effective(player(specialized, a)).skill).toBe(PATHS[1].skill);
    expect(learn(specialized, a, 'path', 2)).toBe(specialized);
  });
});

function finishPrep(c: Career) {
  return resolveReport(completeGame(kickoff(c), score()), reward);
}

describe('Career match, bonds and rewards', () => {
  it('shares credit only between teammates who played together and keeps the first assist memory', () => {
    const prep = visit(at('duo'), duo);
    expect(pair(prep, a, b)).toMatchObject({ xp: 3, games: 0 });
    expect(matchOptions(prep).bonds).toEqual([{ a, b, level: 1 }]);
    expect(player(prep, b).xp).toBe(10);
    prep.rotation = { outId: b, inId: sub };
    prep.goal = 4;
    player(prep, big).trait = 1;
    player(prep, a).trait = 0;
    const recap = completeGame(kickoff(prep), {
      ...score(), box: [line(a, 8, 2), line(b, 5, 1), line(big, 4), line(sub, 4, 1)],
      combos: [
        { from: a, to: b, count: 2 }, { from: b, to: a, count: 1 }, { from: sub, to: big, count: 1 },
      ],
    });
    expect(recap.report).toMatchObject({ achieved: true, goalValue: 3, money: 110, fame: 40 });
    expect(recap.report?.pairs).toHaveLength(5);
    expect(pair(recap, b, a)).toMatchObject({ xp: 7, games: 1, links: 3 });
    expect(pair(recap, sub, big)).toMatchObject({ xp: 4, games: 1, links: 1 });
    expect(pair(recap, sub, a).xp).toBe(2);
    expect(pair(recap, sub, b).xp).toBe(0);
    expect(pair(recap, spare, a).xp).toBe(0);
    expect(player(recap, a)).toMatchObject({ points: 8, assists: 2, mvp: 1, fatigue: 8, xp: 40 });
    expect(player(recap, sub)).toMatchObject({ games: 1, fatigue: 8 });
    expect(player(recap, b).fatigue).toBe(8);
    expect(player(recap, big).fatigue).toBe(16);
    expect(player(recap, spare)).toMatchObject({ xp: 4, games: 0, fatigue: 0 });
    const first = pair(recap, a, b).first;
    expect(first).toContain(opponent(prep).name);
    const next = resolveReport(recap, { ...duo, kind: 'duo' });
    expect(rank(pair(next, a, b).xp)).toBe(2);
    const second = completeGame(play(next), score());
    expect(pair(second, a, b).first).toBe(first);
    expect(pair(second, a, b).links).toBe(5);
    expect(pair(second, a, b).games).toBe(2);
    expect(player(second, sub).games).toBe(1);
  });

  it('counts bench points only for an actual rotation and clears invalid assignments on a swap', () => {
    const prep = visit(at('duo'), duo);
    prep.rotation = { outId: big, inId: sub };
    prep.goal = 5;
    const changed = swap(prep, 2, 3);
    expect(changed.rotation).toBeUndefined();
    expect(changed.goal).not.toBe(5);
    const live = kickoff(prep);
    expect(swap(live, 0, 1)).toBe(live);
    expect(completeGame(live, score()).report?.goalValue).toBe(0);
    const bench = { ...score(), box: [line(a, 8), line(b, 5), line(big, 4), line(sub, 4)] };
    expect(completeGame(live, bench).report).toMatchObject({ achieved: true, goalValue: 4 });
  });

  it('retains the full roster and bonds when newly recruited players push the team past six', () => {
    let c = season();
    const roster = c.members.map(m => m.data.id);
    for (let i = 0; i < 2; i++) {
      const live = play(c);
      const invite = opponent(live).starters[1].id;
      roster.push(invite);
      c = resolveReport(completeGame(live, score()), { ...duo, kind: 'invite' });
    }
    expect(c.members.map(m => m.data.id)).toEqual(roster);
    expect(c.members).toHaveLength(7);
    const bond = pair(c, a, b);
    const past = structuredClone(player(c, a));
    const exchanged = swap(c, 0, 6);
    const config = matchOptions(enterRoute(exchanged, 0));
    expect(config.homeStarters[0].id).toBe(roster[6]);
    expect(config.homeBench).toHaveLength(3);
    expect([...config.homeBench, ...config.homeStarters].map(p => p.id)).not.toContain(a);
    expect(config.bonds?.some(x => x.a === a || x.b === a)).toBe(false);
    expect(player(exchanged, a)).toEqual(past);
    const restored = swap(exchanged, 6, 0);
    expect(restored.members).toEqual(c.members);
    expect(pair(restored, a, b)).toEqual(bond);
    expect(matchOptions(enterRoute(restored, 0)).bonds).toContainEqual({ a, b, level: rank(bond.xp) });
  });

  it('lets an advanced player use the latest move taught by a defeated opponent', () => {
    const start = season();
    player(start, a).xp = LEVELS[4];
    const live = play(learn(start, a, 'path', 0));
    const skill = opponent(live).starters[1].skill;
    expect(skill).not.toBe(PATHS[0].skill);
    const taught = resolveReport(completeGame(live, score()), { ...duo, kind: 'mentor' });
    expect(effective(player(taught, a)).skill).toBe(skill);
  });

  it('rejects duplicate reports and payments and admits only legal badge replacements', () => {
    const live = play(season(), 1);
    const recap = completeGame(live, score());
    expect(completeGame(recap, score())).toBe(recap);
    expect(recap.log).toHaveLength(1);
    expect(recap.report?.badges).toHaveLength(3);
    const [badge] = recap.report!.badges;
    const cash = resolveReport(recap, { ...reward, badge });
    expect(cash.money).toBe(recap.money + 80);
    expect(cash.relics).toEqual([badge]);
    expect(resolveReport(cash, reward)).toBe(cash);
    const four = season();
    four.relics = ['splash_brothers', 'block_party', 'ankle_reaper', 'nba_jam_fire'];
    const full = completeGame(play(four, 1), score());
    const next = full.report!.badges[0];
    expect(four.relics).not.toContain(next);
    expect(resolveReport(full, { ...reward, badge: four.relics[0], replace: 1 })).toBe(full);
    expect(resolveReport(full, { ...reward, badge: next })).toBe(full);
    const equipped = resolveReport(full, { ...reward, badge: next, replace: 1 });
    expect(equipped.relics).toEqual([four.relics[0], next, ...four.relics.slice(2)]);
  });
});

describe('Career season progression and saves', () => {
  it('advances after ordinary losses but ends the season after losing three boss challenges', () => {
    let c = season();
    for (let round = 0; round < 3; round++) {
      const live = play(c);
      const recap = completeGame(live, score(false));
      expect(recap.report).toMatchObject({ money: 30, fame: 10, badges: [] });
      c = resolveReport(recap, reward);
      expect(c.money).toBe(recap.money);
      expect(c.beaten).toHaveLength(round + 1);
      expect(c.lives).toBe(3);
    }
    for (const left of [2, 1, 0]) {
      expect(routes(c).map(r => r.opponent)).toEqual([3, 3]);
      c = finish(c, false);
      expect(c.lives).toBe(left);
      expect(c.phase).toBe(left ? 'map' : 'end');
      expect(c.chapter).toBe(0);
    }
    expect(c.champion).toBe(false);
    expect(enterRoute(c, 0)).toBe(c);
  });

  it('finishes twenty unique games across five chapters and resets lives on advancement', () => {
    let c = season();
    for (let i = 0; i < 20; i++) {
      expect(c.chapter).toBe(Math.floor(i / 4));
      expect(c.beaten).toHaveLength(i % 4);
      const live = play(c, i % 2);
      expect(live.route!.opponent === 3).toBe(i % 4 === 3);
      const recap = completeGame(live, score());
      c = resolveReport(recap, reward);
      expect(c.phase).toBe(i === 19 ? 'end' : 'map');
    }
    expect(c.champion).toBe(true);
    expect(new Set(c.log.map(l => getOpponent(l.chapter, l.opponent).name)).size).toBe(20);
    expect(c.log.every(l => l.won)).toBe(true);
    let retry = season();
    for (const won of [true, true, false, false, true]) retry = finish(retry, won);
    expect(retry).toMatchObject({ chapter: 1, lives: 3, beaten: [] });
    const legacy = newCareer(club, 7, 1);
    expect(rank(pair(legacy, a, b).xp)).toBe(1);
    expect(pair(season(), a, b).xp).toBe(0);
  });

  it('resumes at the same route, selected choices or report, never replaying the rewards', () => {
    function reload(current: Career) {
      const json = JSON.stringify({ current, titles: 2 });
      vi.stubGlobal('localStorage', { getItem: (key: string) => key === CAREER_KEY ? json : null });
      const loaded = readSave()!;
      expect(loaded.titles).toBe(2);
      return loaded.current;
    }
    const c = season();
    expect(routes(reload(c))).toEqual(routes(c));
    const stop = enterRoute(c, 1);
    expect(reload(stop)).toEqual(stop);
    const prep = visit(stop, { ...duo, choice: 1 });
    prep.rotation = { outId: a, inId: sub };
    const live = kickoff(prep);
    expect(reload(live)).toEqual({ ...live, phase: 'prep' });
    const recap = completeGame(live, score());
    const loaded = reload(recap);
    expect(loaded).toEqual(recap);
    expect(completeGame(loaded, score())).toBe(loaded);
    const settled = reload(resolveReport(loaded, reward));
    expect(resolveReport(settled, reward)).toBe(settled);
    expect(settled.log).toHaveLength(1);
    expect(pair(settled, a, b).first).toEqual(pair(recap, a, b).first);
  });

  it('ignores unusable or incompatible local saves', () => {
    for (const content of ['{', '', '{"current":{"version":2}}', JSON.stringify({ current: { ...season(), members: [] } })]) {
      vi.stubGlobal('localStorage', { getItem: () => content });
      expect(readSave()).toBeUndefined();
    }
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('storage unavailable'); } });
    expect(readSave()).toBeUndefined();
  });
});
