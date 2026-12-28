import { getPlayerInnate } from './data/innates';
import { ALL_PASSIVE_IDS } from './data/passives';
import { CUP_OPPONENTS, DRAFT_POOL, STARTER_CLUBS } from './data/roster';
import type {
  ClubPreset,
  MatchResult,
  OpponentClub,
  PassiveSkillId,
  PlayerData,
  TeamKit,
} from './types';

export type ScreenMode =
  | 'title'
  | 'locker'
  | 'match'
  | 'draft'
  | 'champion'
  | 'eliminated';

export interface RunHistoryEntry {
  round: number;
  opponentName: string;
  homeScore: number;
  awayScore: number;
  wentOvertime: boolean;
  won: boolean;
  mvpName: string;
}

export interface CupRunState {
  rotation?: { inId: string; outId: string };
  screen: ScreenMode;
  clubId: string;
  clubName: string;
  clubEnName: string;
  kit: TeamKit;
  starters: PlayerData[]; // 3 players [PG, WING, BIG]
  bench: PlayerData[]; // 2 players
  currentRound: number; // 1..4
  history: RunHistoryEntry[];
  draftCandidates: PlayerData[];
  passiveCandidates: PassiveSkillId[];
  lastResult: MatchResult | null;
}

function clonePlayer(p: PlayerData, stars?: 1 | 2 | 3): PlayerData {
  return {
    ...p,
    stats: { ...p.stats },
    skills: p.skills ? [...p.skills] : undefined,
    learnableSkills: p.learnableSkills ? [...p.learnableSkills] : undefined,
    passives: p.passives ? [...p.passives] : [],
    innate: getPlayerInnate(p),
    innateStars: stars ?? p.innateStars ?? 1,
    appearance: { ...p.appearance },
  };
}

export function createNewCupRun(clubPreset: ClubPreset): CupRunState {
  return {
    screen: 'locker',
    clubId: clubPreset.id,
    clubName: clubPreset.name,
    clubEnName: clubPreset.enName,
    kit: { ...clubPreset.kit },
    starters: clubPreset.starters.map((p) => clonePlayer(p, 1)),
    bench: clubPreset.bench.map((p) => clonePlayer(p, 1)),
    currentRound: 1,
    history: [],
    draftCandidates: [],
    passiveCandidates: [],
    lastResult: null,
  };
}

export function getClubById(clubId: string): ClubPreset {
  return STARTER_CLUBS.find((c) => c.id === clubId) ?? STARTER_CLUBS[0];
}

export function getCurrentOpponent(round: number): OpponentClub {
  const opp = CUP_OPPONENTS[Math.max(0, Math.min(CUP_OPPONENTS.length - 1, round - 1))];
  const stars: 1 | 2 | 3 = round >= 4 ? 3 : round >= 2 ? 2 : 1;
  return {
    ...opp,
    starters: opp.starters.map((p) => clonePlayer(p, stars)),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function rollDraftOffers(run: CupRunState): {
  players: PlayerData[];
  passives: PassiveSkillId[];
} {
  const ownedIds = new Set([...run.starters.map((p) => p.id), ...run.bench.map((p) => p.id)]);
  const availablePlayers = DRAFT_POOL.filter((p) => !ownedIds.has(p.id));
  const weighted = shuffle(availablePlayers).sort((a, b) => {
    if (run.currentRound >= 2) {
      return (b.rarity === 'legend' ? 1 : 0) - (a.rarity === 'legend' ? 1 : 0) + (Math.random() - 0.5) * 1.4;
    }
    return Math.random() - 0.5;
  });

  const nextStars: 1 | 2 | 3 = run.currentRound >= 3 ? 3 : 2;
  return {
    players: weighted.slice(0, 3).map((p) => clonePlayer(p, nextStars)),
    passives: shuffle([...ALL_PASSIVE_IDS]).slice(0, 3),
  };
}

export function applyMatchFinished(run: CupRunState, result: MatchResult): CupRunState {
  const opp = getCurrentOpponent(run.currentRound);
  const won = result.winner === 'home';
  const entry: RunHistoryEntry = {
    round: run.currentRound,
    opponentName: opp.name,
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    wentOvertime: result.wentOvertime,
    won,
    mvpName: result.mvpName,
  };

  if (!won) {
    return { ...run, screen: 'eliminated', lastResult: result, history: [...run.history, entry] };
  }

  if (run.currentRound >= CUP_OPPONENTS.length) {
    return { ...run, screen: 'champion', lastResult: result, history: [...run.history, entry] };
  }

  const offers = rollDraftOffers(run);
  return {
    ...run,
    screen: 'draft',
    lastResult: result,
    history: [...run.history, entry],
    draftCandidates: offers.players,
    passiveCandidates: offers.passives,
  };
}

export function swapSquadSlots(
  run: CupRunState,
  from: { zone: 'starter' | 'bench'; index: number },
  to: { zone: 'starter' | 'bench'; index: number },
): CupRunState {
  const starters = run.starters.map((p) => clonePlayer(p));
  const bench = run.bench.map((p) => clonePlayer(p));

  const get = (loc: { zone: 'starter' | 'bench'; index: number }) =>
    loc.zone === 'starter' ? starters[loc.index] : bench[loc.index];
  const set = (loc: { zone: 'starter' | 'bench'; index: number }, val: PlayerData) => {
    if (loc.zone === 'starter') starters[loc.index] = val;
    else bench[loc.index] = val;
  };

  const a = get(from);
  const b = get(to);
  if (!a || !b) return run;

  set(from, b);
  set(to, a);
  return { ...run, starters, bench };
}

export function completeDraftSelection(
  run: CupRunState,
  pickedPlayer: PlayerData | null,
  replaceTarget: { zone: 'starter' | 'bench'; index: number } | null,
  pickedPassive: PassiveSkillId,
): CupRunState {
  const nextRound = run.currentRound + 1;
  const nextStars: 1 | 2 | 3 = nextRound >= 4 ? 3 : nextRound >= 2 ? 2 : 1;
  const starters = run.starters.map((p) => clonePlayer(p, nextStars));
  const bench = run.bench.map((p) => clonePlayer(p, nextStars));

  if (pickedPlayer && replaceTarget) {
    if (replaceTarget.zone === 'starter') starters[replaceTarget.index] = clonePlayer(pickedPlayer, nextStars);
    else bench[replaceTarget.index] = clonePlayer(pickedPlayer, nextStars);
  } else {
    for (let i = 0; i < starters.length; i++) {
      const s = starters[i].stats;
      starters[i] = {
        ...starters[i],
        stats: {
          spd: Math.min(99, s.spd + 5),
          sht: Math.min(99, s.sht + 5),
          dnk: Math.min(99, s.dnk + 5),
          pas: Math.min(99, s.pas + 5),
          def: Math.min(99, s.def + 5),
        },
      };
    }
  }

  // Grant the chosen Personal Passive to all 3 starters in quick Cup mode (up to 3 passives each)!
  for (const p of starters) {
    const cur = p.passives ?? [];
    if (!cur.includes(pickedPassive)) p.passives = [...cur, pickedPassive].slice(-3);
  }

  return {
    ...run,
    screen: 'locker',
    starters,
    bench,
    currentRound: nextRound,
    draftCandidates: [],
    passiveCandidates: [],
  };
}
