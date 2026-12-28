import { ALL_RELIC_IDS } from './data/relics';
import { CUP_OPPONENTS, DRAFT_POOL, STARTER_CLUBS } from './data/roster';
import type {
  ClubPreset,
  MatchResult,
  OpponentClub,
  PlayerData,
  RelicId,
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
  relics: RelicId[];
  currentRound: number; // 1..4
  history: RunHistoryEntry[];
  draftCandidates: PlayerData[];
  relicCandidates: RelicId[];
  lastResult: MatchResult | null;
}

function clonePlayer(p: PlayerData): PlayerData {
  return {
    ...p,
    stats: { ...p.stats },
    skills: p.skills ? [...p.skills] : undefined,
    learnableSkills: p.learnableSkills ? [...p.learnableSkills] : undefined,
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
    starters: clubPreset.starters.map(clonePlayer),
    bench: clubPreset.bench.map(clonePlayer),
    relics: [],
    currentRound: 1,
    history: [],
    draftCandidates: [],
    relicCandidates: [],
    lastResult: null,
  };
}

export function getClubById(clubId: string): ClubPreset {
  return STARTER_CLUBS.find((c) => c.id === clubId) ?? STARTER_CLUBS[0];
}

export function getCurrentOpponent(round: number): OpponentClub {
  return CUP_OPPONENTS[Math.max(0, Math.min(CUP_OPPONENTS.length - 1, round - 1))];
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
  relics: RelicId[];
} {
  const ownedIds = new Set([
    ...run.starters.map((p) => p.id),
    ...run.bench.map((p) => p.id),
  ]);
  const availablePlayers = DRAFT_POOL.filter((p) => !ownedIds.has(p.id));
  const weighted = shuffle(availablePlayers).sort((a, b) => {
    if (run.currentRound >= 2) {
      return (b.rarity === 'legend' ? 1 : 0) - (a.rarity === 'legend' ? 1 : 0) + (Math.random() - 0.5) * 1.4;
    }
    return Math.random() - 0.5;
  });

  const ownedRelics = new Set(run.relics);
  const availableRelics = shuffle(ALL_RELIC_IDS.filter((r) => !ownedRelics.has(r)));

  return {
    players: weighted.slice(0, 3).map(clonePlayer),
    relics: availableRelics.slice(0, 3),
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
    return {
      ...run,
      screen: 'eliminated',
      lastResult: result,
      history: [...run.history, entry],
    };
  }

  if (run.currentRound >= CUP_OPPONENTS.length) {
    return {
      ...run,
      screen: 'champion',
      lastResult: result,
      history: [...run.history, entry],
    };
  }

  const offers = rollDraftOffers(run);
  return {
    ...run,
    screen: 'draft',
    lastResult: result,
    history: [...run.history, entry],
    draftCandidates: offers.players,
    relicCandidates: offers.relics,
  };
}

export function swapSquadSlots(
  run: CupRunState,
  from: { zone: 'starter' | 'bench'; index: number },
  to: { zone: 'starter' | 'bench'; index: number },
): CupRunState {
  const starters = run.starters.map(clonePlayer);
  const bench = run.bench.map(clonePlayer);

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
  pickedRelic: RelicId,
): CupRunState {
  const starters = run.starters.map(clonePlayer);
  const bench = run.bench.map(clonePlayer);

  if (pickedPlayer && replaceTarget) {
    if (replaceTarget.zone === 'starter') {
      starters[replaceTarget.index] = clonePlayer(pickedPlayer);
    } else {
      bench[replaceTarget.index] = clonePlayer(pickedPlayer);
    }
  } else {
    // Street Hell Training: boost all 3 starters +5 all stats!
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

  return {
    ...run,
    screen: 'locker',
    starters,
    bench,
    relics: [...run.relics, pickedRelic],
    currentRound: run.currentRound + 1,
    draftCandidates: [],
    relicCandidates: [],
  };
}
