import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CAREER_KEY,
  GEAR,
  GAMES_PER_CHAPTER,
  LEVELS,
  MAX_PASSIVES,
  MAX_ROSTER,
  availablePoolSkills,
  claimLoot,
  claimPassivePick,
  claimSkillPick,
  completeGame,
  customizeAppearance,
  effective,
  enterRoute,
  equipMove,
  getOpponent,
  gymMoveOffers,
  gymSkillOffers,
  innateStars,
  kickoff,
  level,
  levelUpPending,
  newCareer,
  opponent,
  pair,
  passiveOffersFor,
  pendingPassivePicks,
  pendingSkillPicks,
  player,
  rank,
  readSave,
  resolveReport,
  routes,
  seasonAwards,
  skillSlots,
  swap,
  toggleEquipSkill,
  type Career,
  type LootKind,
  type Reward,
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

function line(id: string, points: number, assists = 0): PlayerLine {
  return { id, points, assists, steals: 0, rebounds: 0, blocks: 0 };
}
function score(won = true, counters = 4, duoCombos = 2): MatchResult {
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
      homeDuoCombos: duoCombos,
      awayDuoCombos: 0,
      clutchSuccesses: 0,
    },
    highlights: [],
  };
}
const duoPerk: Reward = { ...duo, kind: 'duo' };

function reachLoot(loot: LootKind, event = 0, base = season()): Career {
  const prep = enterRoute(base, 0);
  const patched: Career = { ...prep, route: { ...prep.route!, loot, event } };
  const recap = completeGame(kickoff(patched), score(true));
  const atLoot = resolveReport(recap, duoPerk);
  expect(atLoot.phase).toBe('loot');
  return atLoot;
}

function claimAnyLoot(c: Career): Career {
  const r = c.route!;
  switch (r.loot) {
    case 'rest':
    case 'duo':
      return claimLoot(c, duo);
    case 'gym':
      return claimLoot(c, { ...duo, stat: 'pas' });
    case 'passive':
      return claimLoot(c, { ...duo, passive: passiveOffersFor(c, a, 9)[0] });
    case 'gear':
      return claimLoot(c, { ...duo, gear: r.gearDrops[0] });
    case 'scout':
      return claimLoot(c, { ...duo, skip: true });
    case 'event':
      return claimLoot(c, { ...duo, choice: 0 });
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('v3 Money-Free, Relic-Free, Fight-First → Post-Victory Loot Career', () => {
  it('starts with 3 core players, enters Prep directly from Map, and unlocks Loot only on victory', () => {
    const c = season();
    expect(c.version).toBe(3);
    expect(c.members).toHaveLength(3);
    expect(MAX_ROSTER).toBe(6);
    expect(MAX_PASSIVES).toBe(3);
    expect(GAMES_PER_CHAPTER).toBe(6);
    expect(LEVELS).toHaveLength(10);

    const draw = routes(c);
    expect(draw).toEqual(routes(structuredClone(c)));
    expect(draw.map((r) => r.loot)).toEqual(['gym', 'event']);
    expect(draw[1].opponent).not.toBe(draw[0].opponent);

    const original = getOpponent(c.chapter, draw[1].opponent);
    const speed = original.starters[0].stats.spd;
    expect(opponent(c, draw[1]).starters[0].stats.spd).toBe(speed + 4);
    expect(getOpponent(c.chapter, draw[1].opponent).starters[0].stats.spd).toBe(speed);

    // Fight-First: enterRoute skips pre-match stop and lands straight on Prep!
    const prep = enterRoute(c, 0);
    expect(prep.phase).toBe('prep');
    expect(enterRoute(prep, 0)).toBe(prep);

    // Win -> Recap -> Loot -> Map
    const recapWin = completeGame(kickoff(prep), score(true));
    expect(recapWin.phase).toBe('recap');
    const lootPhase = resolveReport(recapWin, duoPerk);
    expect(lootPhase.phase).toBe('loot');
    const afterLoot = claimAnyLoot(lootPhase);
    expect(afterLoot.phase).toBe('map');
    expect(afterLoot.beaten).toHaveLength(1);

    // Loss -> Recap -> directly back to Map (skips Loot!) with consolation fatigue recovery
    const prep2 = enterRoute(afterLoot, 0);
    const recapLoss = completeGame(kickoff(prep2), score(false));
    const afterLoss = resolveReport(recapLoss, duoPerk);
    expect(afterLoss.phase).toBe('map');
    expect(afterLoss.beaten).toHaveLength(2);
  });

  it('applies all 32 street events cleanly across all 7 effects (including passive & free gear)', () => {
    expect(EVENT_CARDS).toHaveLength(32);
    EVENT_CARDS.forEach((card, index) =>
      card.choices.forEach(({ effect }, choice) => {
        const atLoot = reachLoot('event', index);
        atLoot.members.forEach((m) => {
          m.fatigue = 40;
        });
        const beforeXp = player(atLoot, a).xp;
        const beforeBond = pair(atLoot, a, b).xp;
        const beforeFame = atLoot.fame;
        const beforeSkills = player(atLoot, a).learnedSkills.length;
        const beforePassives = player(atLoot, a).passives.length;

        const next = claimLoot(atLoot, { ...duo, choice });
        expect(next.phase).toBe('map');
        expect(next.fame - beforeFame).toBe(effect === 'fans' ? 60 : 0);
        expect(player(next, a).xp - beforeXp).toBe(effect === 'train' ? 32 : 0);
        expect(pair(next, b, a).xp - beforeBond).toBe(effect === 'bond' ? 3 : 0);
        expect(player(next, a).learnedSkills.length - beforeSkills).toBe(effect === 'skill' ? 1 : 0);
        expect(player(next, a).passives.length - beforePassives).toBe(effect === 'passive' ? 1 : 0);
        if (effect === 'gear') expect(player(next, a).gear).not.toBeUndefined();
        expect(next.members.every((m) => m.fatigue === (effect === 'rest' ? 5 : 40))).toBe(true);
      }),
    );
  });

  it('supports Post-Victory Gym (6-category moves incl. steal & block), Passive Awakening, and Free Gear Crate', () => {
    // 1. Gym skill, stat, and steal/block signature moves
    const atGym = reachLoot('gym');
    const skOffers = gymSkillOffers(atGym, a);
    expect(skOffers).toHaveLength(3);
    const afterSkill = claimLoot(atGym, { ...duo, skill: skOffers[0] });
    expect(player(afterSkill, a).learnedSkills).toContain(skOffers[0]);

    const stealOffers = gymMoveOffers(atGym, a, 'steal');
    const blockOffers = gymMoveOffers(atGym, a, 'block');
    expect(stealOffers).toHaveLength(3);
    expect(blockOffers).toHaveLength(3);
    const afterBlock = claimLoot(atGym, { ...duo, move: 'block', moveId: blockOffers[1].id });
    expect(player(afterBlock, a).data.signature).toEqual(blockOffers[1]);
    const equippedIdx0 = equipMove(afterBlock, a, 0);
    expect(player(equippedIdx0, a).data.signature).toEqual(player(afterBlock, a).moves[0]);

    // 2. Post-Victory Passive Awakening
    const atPassive = reachLoot('passive');
    const pOffers = passiveOffersFor(atPassive, a, 9);
    expect(pOffers).toHaveLength(3);
    const afterPassive = claimLoot(atPassive, { ...duo, passive: pOffers[0] });
    expect(player(afterPassive, a).passives).toContain(pOffers[0]);

    // 3. Free Mystery Gear Crate (3-pick, zero money!)
    expect(GEAR).toHaveLength(8);
    const atGear = reachLoot('gear');
    const dropIdx = atGear.route!.gearDrops[0];
    const afterGear = claimLoot(atGear, { ...duo, gear: dropIdx });
    expect(player(afterGear, a).gear).toBe(dropIdx);
    const eff = effective(player(afterGear, a));
    expect(eff.appearance.accent).toBe(GEAR[dropIdx].color);
  });

  it('scales Innate Talents 1★ -> Lv.3 2★ -> Lv.6 3★ and unlocks Lv.4/7 Personal Passives & Lv.3/6/8 Skills', () => {
    let c = season();
    expect(innateStars(player(c, a))).toBe(1);
    expect(skillSlots(player(c, a))).toBe(1);
    expect(pendingSkillPicks(player(c, a))).toBe(0);
    expect(pendingPassivePicks(player(c, a))).toBe(0);

    // Lv.3 -> Innate 2★ + Slot 2 + Skill Pick 1
    player(c, a).xp = LEVELS[2];
    expect(level(player(c, a))).toBe(3);
    expect(innateStars(player(c, a))).toBe(2);
    expect(effective(player(c, a)).innateStars).toBe(2);
    expect(skillSlots(player(c, a))).toBe(2);
    expect(pendingSkillPicks(player(c, a))).toBe(1);
    expect(levelUpPending(player(c, a))).toBe(true);
    c = claimSkillPick(c, a, availablePoolSkills(player(c, a))[0]);
    expect(getEquippedSkills(effective(player(c, a)))).toHaveLength(2);

    // Lv.4 -> Personal Passive Awakening 1
    player(c, a).xp = LEVELS[3];
    expect(pendingPassivePicks(player(c, a))).toBe(1);
    expect(levelUpPending(player(c, a))).toBe(true);
    const p1 = passiveOffersFor(c, a)[0];
    c = claimPassivePick(c, a, p1);
    expect(player(c, a).passives).toContain(p1);
    expect(pendingPassivePicks(player(c, a))).toBe(0);

    // Lv.6 -> Innate 3★ + Slot 3 + Skill Pick 2
    player(c, a).xp = LEVELS[5];
    expect(innateStars(player(c, a))).toBe(3);
    expect(effective(player(c, a)).innateStars).toBe(3);
    expect(skillSlots(player(c, a))).toBe(3);
    c = claimSkillPick(c, a, availablePoolSkills(player(c, a))[0]);
    expect(getEquippedSkills(effective(player(c, a)))).toHaveLength(3);

    // Lv.7 -> Personal Passive Awakening 2
    player(c, a).xp = LEVELS[6];
    expect(pendingPassivePicks(player(c, a))).toBe(1);
    const p2 = passiveOffersFor(c, a)[0];
    c = claimPassivePick(c, a, p2);
    expect(player(c, a).passives).toHaveLength(2);

    // Lv.8 -> Skill Pick 3 + toggle equip
    player(c, a).xp = LEVELS[7];
    const pick3 = availablePoolSkills(player(c, a))[0];
    c = claimSkillPick(c, a, pick3);
    expect(player(c, a).learnedSkills).toHaveLength(4);
    const firstSkill = getEquippedSkills(player(c, a).data)[0];
    c = toggleEquipSkill(c, a, firstSkill);
    c = toggleEquipSkill(c, a, pick3);
    expect(getEquippedSkills(player(c, a).data)).toContain(pick3);
  });

  it('recruits free agents from 3 up to 6 and replaces an existing player cleanly when full', () => {
    let c = reachLoot('scout');
    const offer = c.route!.recruits;
    const other = DRAFT_POOL.find((p) => !offer.includes(p.id))!;
    expect(claimLoot(c, { ...duo, recruit: other.id })).toBe(c);

    // 3 -> 4 via Free Scout Loot!
    c = claimLoot(c, { ...duo, recruit: offer[0] });
    expect(c.members).toHaveLength(4);

    // 4 -> 5 -> 6 via Post-Victory Opponent Ace Invite!
    for (let i = 0; i < 2; i++) {
      const prep = enterRoute(c, 0);
      const recap = completeGame(kickoff(prep), score(true));
      const atLoot = resolveReport(recap, { ...duo, kind: 'invite' });
      c = claimAnyLoot(atLoot);
    }
    expect(c.members).toHaveLength(6);

    // At 6 players, inviting without replaceMember is rejected; with replaceMember replaces cleanly!
    const prepFull = enterRoute(c, 0);
    const newAce = opponent(prepFull).starters[1];
    const recapFull = completeGame(kickoff(prepFull), score(true));
    expect(resolveReport(recapFull, { ...duo, kind: 'invite' })).toBe(recapFull);
    const replaced = resolveReport(recapFull, { ...duo, kind: 'invite', replaceMember: 5 });
    expect(replaced.members).toHaveLength(6);
    expect(replaced.members[5].data.id).toBe(newAce.id);
  });

  it('awards post-match victory bonus (+25 fame & +8 XP) without pre-match challenges and completes all 30 games', () => {
    let c = season();
    const winRecap = completeGame(kickoff(enterRoute(c, 0)), score(true, 4, 2));
    expect(winRecap.report?.winBonusFame).toBe(25);
    expect(winRecap.report?.winBonusXp).toBe(8);
    expect(winRecap.report?.fame).toBe(55); // 30 base + 25 win bonus
    expect(winRecap.log[0].counters).toBe(4);
    expect(winRecap.log[0].duos).toBe(2);
    // MVP gets 16 + 6(win) + 8(win bonus) + 6(mvp) = 36 XP
    expect(winRecap.report?.growth.find((g) => g.id === a)?.xp).toBe(36);

    const lossRecap = completeGame(kickoff(enterRoute(season(), 0)), score(false, 4, 2));
    expect(lossRecap.report?.winBonusFame).toBe(0);
    expect(lossRecap.report?.winBonusXp).toBe(0);
    expect(lossRecap.report?.fame).toBe(12);
    expect(lossRecap.report?.growth.find((g) => g.id === a)?.xp).toBe(16);

    c = season();
    for (let i = 0; i < 30; i++) {
      expect(c.chapter).toBe(Math.floor(i / 6));
      expect(c.beaten).toHaveLength(i % 6);
      const prep = enterRoute(c, i % 2);
      expect(prep.route!.opponent === 5).toBe(i % 6 === 5);
      const recap = completeGame(kickoff(prep), score(true));
      const next = resolveReport(recap, duoPerk);
      if (i === 29) {
        c = next;
        expect(c.phase).toBe('end');
      } else {
        expect(next.phase).toBe('loot');
        c = claimAnyLoot(next);
        expect(c.phase).toBe('map');
      }
    }
    expect(c.champion).toBe(true);
    expect(new Set(c.log.map((l) => getOpponent(l.chapter, l.opponent).name)).size).toBe(30);
    expect(seasonAwards(c).some((aw) => aw.title === '世界之巔霸主')).toBe(true);
    expect(seasonAwards(c).some((aw) => aw.title === '三星天生覺醒')).toBe(true);
    expect(seasonAwards(c).some((aw) => aw.title === '雙人合擊傳說')).toBe(true);
    expect(level(player(c, a))).toBe(10);
    expect(innateStars(player(c, a))).toBe(3);

    const legacy = newCareer(club, 7, 1);
    expect(rank(pair(legacy, a, b).xp)).toBe(1);
  });

  it('resumes v3 saves across map/prep/loot/watch and rejects legacy v1/v2 saves', () => {
    function reload(current: Career) {
      const json = JSON.stringify({ current, titles: 2 });
      vi.stubGlobal('localStorage', { getItem: (key: string) => (key === CAREER_KEY ? json : null) });
      const loaded = readSave()!;
      expect(loaded.titles).toBe(2);
      return loaded.current;
    }
    const c = season();
    expect(routes(reload(c))).toEqual(routes(c));
    const prep = enterRoute(c, 1);
    expect(reload(prep)).toEqual(prep);
    const live = kickoff(prep);
    expect(reload(live)).toEqual({ ...live, phase: 'prep' });
    const atLoot = reachLoot('passive');
    expect(reload(atLoot)).toEqual(atLoot);

    for (const bad of ['{', '', '{"current":{"version":2}}', JSON.stringify({ current: { ...season(), members: [] } })]) {
      vi.stubGlobal('localStorage', { getItem: () => bad });
      expect(readSave()).toBeUndefined();
    }
  });

  it('clears invalid rotation on swap and supports full 22-hair/13-headgear/10-eyewear customization', () => {
    expect(HAIR_OPTIONS).toHaveLength(22);
    expect(HEADGEAR_OPTIONS).toHaveLength(13);
    expect(EYEWEAR_OPTIONS).toHaveLength(10);
    expect(FACE_DETAIL_OPTIONS).toHaveLength(9);

    const recruited = claimLoot(reachLoot('scout'), { ...duo, recruit: reachLoot('scout').route!.recruits[0] });
    const subId = recruited.members[3].data.id;
    recruited.rotation = { outId: big, inId: subId };
    const swapped = swap(recruited, 2, 3);
    expect(swapped.rotation).toBeUndefined();

    const styled = customizeAppearance(swapped, a, {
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
  });
});
