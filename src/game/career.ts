import type { MatchConfig } from '../engine/matchEngine';
import { BLOCK_CATALOG } from '../engine/blockCatalog';
import { CROSSOVER_CATALOG } from '../engine/crossoverCatalog';
import { DUNK_CATALOG } from '../engine/dunkCatalog';
import { PASS_CATALOG } from '../engine/passCatalog';
import { STEAL_CATALOG } from '../engine/stealCatalog';
import { THREE_CATALOG } from '../engine/threeCatalog';
import { ALL_SKILL_IDS, SKILL_META, getEquippedSkills, getPlayerSkillPool } from './data/formations';
import { getPlayerInnate, innateStarsForLevel } from './data/innates';
import { ALL_PASSIVE_IDS, PASSIVE_SKILLS } from './data/passives';
import { DRAFT_POOL, STARTER_CLUBS } from './data/roster';
import { CHAPTERS, EVENT_CARDS } from './tour';
import type {
  AppearanceGene,
  ClubPreset,
  MatchResult,
  OpponentClub,
  PassiveSkillId,
  PlayerData,
  PlayerStats,
  SignatureMoveKind,
  SkillId,
} from './types';

export const CAREER_KEY = 'street_hoops_career_v3';
export const MAX_ROSTER = 6;
export const MAX_PASSIVES = 3;
export const GAMES_PER_CHAPTER = 6; // 5 regular challengers + 1 District Boss
export const STATS = { spd: '速度', sht: '投射', dnk: '扣籃', pas: '組織', def: '防守' };
export type Stat = keyof PlayerStats;
export const statKeys = Object.keys(STATS) as Stat[];

// Lv.1 .. Lv.10 progression for a 30-game (5 districts × 6 games) streetball career!
export const LEVELS = [0, 25, 58, 98, 145, 200, 265, 340, 425, 520];
export const BOND_RANKS = ['初識', '默契搭檔', '心有靈犀', '金牌拍檔'];
export const BOND_THRESHOLDS = [0, 3, 10, 21];
export const SIGNATURES = {
  dunk: DUNK_CATALOG,
  three: THREE_CATALOG,
  cross: CROSSOVER_CATALOG,
  pass: PASS_CATALOG,
  steal: STEAL_CATALOG,
  block: BLOCK_CATALOG,
};
type Signature = NonNullable<PlayerData['signature']>;
export const MOVE_NAMES: Record<SignatureMoveKind, string> = {
  dunk: '灌籃',
  three: '三分',
  cross: '過人',
  pass: '傳球',
  steal: '抄球',
  block: '火鍋',
};

export interface GearItem {
  name: string;
  stat: Stat;
  value: number;
  subStat?: Stat;
  subValue?: number;
  color: string;
  desc: string;
}

// Free Loot / Event Collectible Streetball Gear (No Money, No Shop!)
export const GEAR: readonly GearItem[] = [
  { name: '彈簧戰靴', stat: 'dnk', value: 6, color: '#ff764f', desc: '彈跳暴增，鞋身換成烈焰橘' },
  { name: '流光跑鞋', stat: 'spd', value: 5, color: '#5ce7ec', desc: '第一步更快，鞋身換成冰青色' },
  { name: '狙擊護腕', stat: 'sht', value: 5, color: '#c19cff', desc: '外線手感穩定，護具換成霓虹紫' },
  { name: '鐵壁護膝', stat: 'def', value: 6, color: '#47deae', desc: '禁區對抗強化，護具換成翡翠綠' },
  { name: '指揮官指套', stat: 'pas', value: 6, color: '#ffcd59', desc: '分球視野擴張，護具換成黃金色' },
  { name: '火焰飛人護肘', stat: 'dnk', value: 4, subStat: 'sht', subValue: 4, color: '#ff5238', desc: '全能進攻雙修，護具換成熾紅' },
  { name: '閃電碳板戰靴', stat: 'spd', value: 4, subStat: 'dnk', subValue: 4, color: '#facc15', desc: '快攻一條龍神鞋，鞋身換成雷電金' },
  { name: '皇冠核心髮帶', stat: 'pas', value: 4, subStat: 'def', subValue: 4, color: '#38bdf8', desc: '攻守節拍器，護具換成天藍色' },
];

export const GOALS = [
  { name: '特技壓制', text: '全場觸發 3 次特技互剋', target: 3, count: (r: MatchResult) => r.stats.homeCounters },
  { name: '雙人合擊', text: '單場發動 1 次雙人合體技', target: 1, count: (r: MatchResult) => r.stats.homeDuoCombos },
  { name: '暴扣之夜', text: '全隊完成 8 次灌籃', target: 8, count: (r: MatchResult) => r.stats.homeDunks },
  { name: '三分雨', text: '全隊投進 3 顆三分', target: 3, count: (r: MatchResult) => r.stats.home3Made },
  { name: '禁飛區', text: '送出 2 次火鍋', target: 2, count: (r: MatchResult) => r.stats.homeBlocks },
  { name: '板凳奇兵', text: '替補球員拿下 4 分', target: 4, count: (r: MatchResult, sub?: string) => r.box?.find((p) => p.id === sub)?.points ?? 0 },
];

export interface Member {
  data: PlayerData;
  xp: number;
  fatigue: number;
  games: number;
  points: number;
  assists: number;
  mvp: number;
  joined: number;
  gear?: number;
  passives: PassiveSkillId[];
  passivePicksUsed: number;
  learnedSkills: SkillId[];
  skillPicksUsed: number;
  moves: Signature[];
}

export interface Bond {
  a: string;
  b: string;
  xp: number;
  games: number;
  links: number;
  first?: string;
}

// Post-Victory Reward Stations (Unlocked AFTER defeating your chosen opponent!)
export const LOOTS = {
  gym: '球場特訓',
  passive: '被動覺醒',
  scout: '自由球員',
  duo: '雙人合練',
  event: '街頭奇遇',
  gear: '神秘裝備箱',
  rest: '秘境休整',
};
export type LootKind = keyof typeof LOOTS;

export type Route = {
  opponent: number;
  elite: boolean;
  loot: LootKind;
  event: number;
  recruits: string[];
  gearDrops: number[];
};

export interface GameLog {
  chapter: number;
  opponent: number;
  elite: boolean;
  your: number;
  their: number;
  won: boolean;
  mvp: string;
  goal: string;
  achieved: boolean;
}

export interface Report {
  result: MatchResult;
  goalValue: number;
  achieved: boolean;
  fame: number;
  growth: { id: string; xp: number; before: number; starsBefore: 1 | 2 | 3 }[];
  pairs: { key: string; xp: number; before: number }[];
}

export interface Career {
  version: 3;
  seed: number;
  clubId: string;
  phase: 'map' | 'prep' | 'watch' | 'recap' | 'loot' | 'end';
  members: Member[];
  bonds: Record<string, Bond>;
  chapter: number;
  beaten: number[];
  lives: number;
  fame: number;
  goal: number;
  rotation?: MatchConfig['rotation'];
  route?: Route;
  log: GameLog[];
  report?: Report;
  champion?: boolean;
  news: string;
  legacy?: string;
}

export const clubFor = (c: Career) => STARTER_CLUBS.find((cl) => cl.id === c.clubId)!;
export const player = (c: Career, id: string) => c.members.find((p) => p.data.id === id)!;
export const level = (m: Member) => LEVELS.filter((n) => m.xp >= n).length;
export const innateStars = (m: Member): 1 | 2 | 3 => innateStarsForLevel(level(m));
export const skillSlots = (m: Member) => {
  const lv = level(m);
  return lv >= 6 ? 3 : lv >= 3 ? 2 : 1;
};
export const unlockedSkillPicks = (m: Member) => {
  const lv = level(m);
  return (lv >= 3 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0);
};
export const availablePoolSkills = (m: Member): SkillId[] => {
  const pool = getPlayerSkillPool(m.data);
  const unlearned = pool.filter((s) => !m.learnedSkills.includes(s));
  return unlearned.length > 0 ? unlearned : ALL_SKILL_IDS.filter((s) => !m.learnedSkills.includes(s));
};
export const pendingSkillPicks = (m: Member) =>
  availablePoolSkills(m).length > 0 ? Math.max(0, unlockedSkillPicks(m) - m.skillPicksUsed) : 0;

export const unlockedPassivePicks = (m: Member) => {
  const lv = level(m);
  return (lv >= 4 ? 1 : 0) + (lv >= 7 ? 1 : 0);
};
export const pendingPassivePicks = (m: Member) =>
  m.passives.length < MAX_PASSIVES ? Math.max(0, unlockedPassivePicks(m) - m.passivePicksUsed) : 0;

export const levelUpPending = (m: Member) => pendingSkillPicks(m) > 0 || pendingPassivePicks(m) > 0;

export const rank = (xp: number) => BOND_THRESHOLDS.filter((n) => xp >= n).length - 1;
export const bondKey = (a: string, b: string) => [a, b].sort().join(':');
export function pair(c: Career, a: string, b: string): Bond {
  return c.bonds[bondKey(a, b)] ?? { a, b, xp: 0, games: 0, links: 0 };
}
export function pairs(c: Career, members = c.members): Bond[] {
  return members
    .flatMap((a, i) => members.slice(i + 1).map((b) => pair(c, a.data.id, b.data.id)))
    .sort((a, b) => b.xp - a.xp || b.links - a.links);
}

export const getOpponent = (chapter: number, index: number): OpponentClub =>
  index === 5 ? CHAPTERS[chapter].boss : CHAPTERS[chapter].opponents[index];

export function opponent(c: Career, route = c.route!) {
  const o = getOpponent(c.chapter, route.opponent);
  // Enemy innate star tier scales with district (Ch1=1★, Ch2-3=2★, Ch4-5=3★)!
  const oppStars: 1 | 2 | 3 = c.chapter >= 3 ? 3 : c.chapter >= 1 ? 2 : 1;
  return {
    ...o,
    starters: o.starters.map((p) => ({
      ...p,
      stats: route.elite ? adjust(p.stats, 4) : { ...p.stats },
      innate: getPlayerInnate(p),
      innateStars: oppStars,
    })),
  };
}

export const moveName = (s: Signature) => SIGNATURES[s.kind][s.id - 1].name;
export const isBoss = (c: Career) => c.beaten.length === 5;
export const penalty = (p: Member) => Math.floor(p.fatigue / 25) * 3;

function syncEquippedSkills(m: Member) {
  const slots = skillSlots(m);
  const current = getEquippedSkills(m.data).filter((s) => m.learnedSkills.includes(s));
  const next = [...new Set(current)].slice(0, slots);
  if (next.length === 0) next.push(m.learnedSkills[0] ?? m.data.skill);
  m.data.skills = next;
  m.data.skill = next[0];
}

function addSkillToMember(m: Member, skillId: SkillId, autoEquip = true) {
  if (!m.learnedSkills.includes(skillId)) m.learnedSkills.push(skillId);
  const current = getEquippedSkills(m.data);
  if (autoEquip && !current.includes(skillId)) {
    const slots = skillSlots(m);
    if (current.length < slots) {
      m.data.skills = [...current, skillId];
      m.data.skill = m.data.skills[0];
    } else if (slots === 1) {
      m.data.skills = [skillId];
      m.data.skill = skillId;
    }
  }
  syncEquippedSkills(m);
}

function addPassiveToMember(m: Member, pid: PassiveSkillId): boolean {
  if (m.passives.includes(pid)) return false;
  if (m.passives.length >= MAX_PASSIVES) {
    m.passives = [...m.passives.slice(1), pid];
  } else {
    m.passives.push(pid);
  }
  m.data.passives = [...m.passives];
  return true;
}

function equipGearOnMember(m: Member, gearIndex: number) {
  const item = GEAR[gearIndex];
  if (!item) return;
  m.gear = gearIndex;
  if (item.stat === 'spd' || item.stat === 'dnk') m.data.appearance.shoes = item.color;
  else m.data.appearance.accent = item.color;
}

function newMember(p: PlayerData, joined = 0): Member {
  const copy = structuredClone(p);
  copy.innate = getPlayerInnate(copy);
  const initialLearned = [...new Set(getEquippedSkills(copy))];
  const startingEquipped = initialLearned.slice(0, 1);
  copy.skills = startingEquipped;
  copy.skill = startingEquipped[0];
  const initialPassives = copy.passives ? [...copy.passives].slice(0, MAX_PASSIVES) : [];
  copy.passives = initialPassives;
  return {
    data: copy,
    xp: 0,
    fatigue: 0,
    games: 0,
    points: 0,
    assists: 0,
    mvp: 0,
    joined,
    passives: initialPassives,
    passivePicksUsed: 0,
    learnedSkills: initialLearned,
    skillPicksUsed: 0,
    moves: [],
  };
}

function adjust(stats: PlayerStats, all: number, bonus: Partial<PlayerStats> = {}) {
  const copy = { ...stats };
  for (const stat of statKeys) copy[stat] = Math.max(1, Math.min(99, stats[stat] + all + (bonus[stat] ?? 0)));
  return copy;
}

export function effective(p: Member, bench = false): PlayerData {
  const gear = p.gear != null ? GEAR[p.gear] : undefined;
  const bonus: Partial<PlayerStats> = {};
  if (gear) {
    bonus[gear.stat] = (bonus[gear.stat] ?? 0) + gear.value;
    if (gear.subStat && gear.subValue) bonus[gear.subStat] = (bonus[gear.subStat] ?? 0) + gear.subValue;
  }
  const lv = level(p);
  const hasSixth = p.passives.includes('sixth_microwave');
  const hasCounter = p.passives.includes('counter_master');
  const boost =
    lv - 1 + (lv >= 6 ? 2 : 0) + (lv >= 10 ? 2 : 0) + (bench && hasSixth ? 5 : 0) + (hasCounter ? 2 : 0) - penalty(p);
  const equipped = getEquippedSkills(p.data).slice(0, skillSlots(p));
  return {
    ...p.data,
    skill: equipped[0] ?? p.data.skill,
    skills: equipped,
    passives: [...p.passives],
    innate: getPlayerInnate(p.data),
    innateStars: innateStars(p),
    stats: adjust(p.data.stats, boost, bonus),
    appearance: { ...p.data.appearance },
  };
}

function random(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffled<T>(list: readonly T[], rnd: () => number) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newCareer(club: ClubPreset, seed = Math.floor(Math.random() * 2 ** 32), titles = 0): Career {
  const c: Career = {
    version: 3,
    seed,
    clubId: club.id,
    phase: 'map',
    members: club.starters.map((p) => newMember(p)),
    bonds: {},
    chapter: 0,
    beaten: [],
    lives: 3,
    fame: 0,
    goal: 0,
    log: [],
    news: '挑選對手開打！擊敗對手即可領取戰利品（學特技、覺醒被動、招募至 6 人、32 街頭奇遇）！',
  };
  if (titles > 0) {
    const [a, b] = c.members;
    const link = pair(c, a.data.id, b.data.id);
    link.xp = 3;
    c.bonds[bondKey(link.a, link.b)] = link;
    c.legacy = '冠軍傳承';
    c.news = '冠軍傳承已解鎖，開隊雙核帶著 Lv.1 羈絆踏上 30 戰衛冕之路（更容易觸發雙人合體技）！';
  }
  return c;
}

// Deterministic Fight-First route draw: previews BOTH opponent and the Post-Victory Loot!
export function routes(c: Career): Route[] {
  const rnd = random(c.seed + 239 * c.log.length);
  const teams = shuffled([0, 1, 2, 3, 4].filter((i) => !c.beaten.includes(i)), rnd);
  const lootPool = shuffled(Object.keys(LOOTS) as LootKind[], rnd);
  const pool = shuffled(
    DRAFT_POOL.filter((p) => !c.members.some((m) => m.data.id === p.id)),
    rnd,
  );
  const events = shuffled(
    EVENT_CARDS.map((_, i) => i),
    random(c.seed),
  );
  const gearAll = shuffled(
    GEAR.map((_, i) => i),
    rnd,
  );

  if (!pool.length) {
    const idx = lootPool.indexOf('scout');
    if (idx !== -1) lootPool.splice(idx, 1);
  }
  const first = c.log.length === 0;
  const second = c.log.length === 1;
  const boss = isBoss(c);
  const needRecruit = c.members.length < 5 && pool.length > 0;

  return [0, 1].map((i) => {
    let loot: LootKind;
    if (boss) {
      loot = i === 0 ? 'passive' : 'gym';
    } else if (first) {
      loot = i === 0 ? 'gym' : 'event';
    } else if (second && needRecruit) {
      loot = i === 0 ? 'scout' : 'passive';
    } else if (needRecruit && i === 1 && c.log.length % 2 === 1 && lootPool.includes('scout')) {
      loot = 'scout';
    } else {
      loot = lootPool[i % lootPool.length];
    }
    return {
      opponent: boss ? 5 : teams[i % teams.length],
      elite: !boss && i === 1,
      loot,
      event: events[(c.log.length * 2 + i) % events.length],
      recruits: pool.slice(0, 3).map((p) => p.id),
      gearDrops: gearAll.slice(0, 3),
    };
  });
}

// Fight-First: picking a route goes straight to Pre-Match 3v3 Matchup Prep!
export function enterRoute(c: Career, index: number): Career {
  const route = routes(c)[index];
  if (c.phase !== 'map' || !route) return c;
  return { ...c, phase: 'prep', route, news: '' };
}

export function swap(c: Career, a: number, b: number): Career {
  if (!['map', 'prep', 'loot'].includes(c.phase) || !c.members[a] || !c.members[b] || a === b) return c;
  const members = [...c.members];
  [members[a], members[b]] = [members[b], members[a]];
  const r = c.rotation;
  const valid =
    r &&
    members.slice(0, 3).some((m) => m.data.id === r.outId) &&
    members.slice(3, MAX_ROSTER).some((m) => m.data.id === r.inId);
  return { ...c, members, rotation: valid ? r : undefined, goal: !valid && c.goal === 5 ? 0 : c.goal };
}

export function toggleEquipSkill(c: Career, id: string, skillId: SkillId): Career {
  if (!['prep', 'map', 'loot'].includes(c.phase)) return c;
  const next = structuredClone(c);
  const p = player(next, id);
  if (!p || !p.learnedSkills.includes(skillId)) return c;
  const current = getEquippedSkills(p.data);
  const slots = skillSlots(p);
  if (current.includes(skillId)) {
    if (current.length <= 1) return c;
    p.data.skills = current.filter((s) => s !== skillId);
    p.data.skill = p.data.skills[0];
    return next;
  }
  if (current.length < slots) p.data.skills = [...current, skillId];
  else p.data.skills = [...current.slice(0, slots - 1), skillId];
  p.data.skill = p.data.skills[0];
  return next;
}

export function claimSkillPick(c: Career, id: string, skillId: SkillId): Career {
  if (!['prep', 'map', 'loot'].includes(c.phase)) return c;
  const next = structuredClone(c);
  const p = player(next, id);
  if (!p || pendingSkillPicks(p) <= 0) return c;
  const allowed = availablePoolSkills(p);
  if (!allowed.includes(skillId)) return c;
  p.skillPicksUsed += 1;
  addSkillToMember(p, skillId, true);
  next.news = `${p.data.name} 領悟專屬特技【${SKILL_META[skillId].name}】！`;
  return next;
}

export function passiveOffersFor(c: Career, playerId: string, salt = 0): PassiveSkillId[] {
  const p = player(c, playerId);
  if (!p) return [];
  const unlearned = ALL_PASSIVE_IDS.filter((pid) => !p.passives.includes(pid));
  const playerIdx = c.members.findIndex((m) => m.data.id === playerId);
  const rnd = random(c.seed + c.log.length * 419 + playerIdx * 53 + salt * 131 + p.passivePicksUsed * 29);
  return shuffled(unlearned, rnd).slice(0, 3);
}

export function claimPassivePick(c: Career, id: string, passiveId: PassiveSkillId): Career {
  if (!['prep', 'map', 'loot'].includes(c.phase)) return c;
  const next = structuredClone(c);
  const p = player(next, id);
  if (!p || pendingPassivePicks(p) <= 0) return c;
  const offers = passiveOffersFor(c, id);
  if (!offers.includes(passiveId)) return c;
  p.passivePicksUsed += 1;
  addPassiveToMember(p, passiveId);
  next.news = `${p.data.name} 覺醒個人被動技【${PASSIVE_SKILLS[passiveId].name}】！`;
  return next;
}

export type AppearancePatch = Partial<
  Pick<AppearanceGene, 'hairStyle' | 'hair' | 'headgear' | 'eyewear' | 'faceTrait' | 'accent'>
>;

export function customizeAppearance(c: Career, id: string, patch: AppearancePatch): Career {
  if (!['prep', 'map', 'loot'].includes(c.phase)) return c;
  const next = structuredClone(c);
  const p = player(next, id);
  if (!p) return c;
  p.data.appearance = { ...p.data.appearance, ...patch };
  return next;
}

export function equipMove(c: Career, id: string, index: number): Career {
  if (!['prep', 'map', 'loot'].includes(c.phase)) return c;
  const next = structuredClone(c);
  const p = player(next, id);
  if (!p || !p.moves[index]) return c;
  p.data.signature = p.moves[index];
  return next;
}

export function learnMove(p: Member, seed: number, kind?: SignatureMoveKind, chosenId?: number) {
  const kinds = Object.keys(SIGNATURES) as SignatureMoveKind[];
  const rnd = random(seed);
  const category = kind ?? kinds[Math.floor(rnd() * kinds.length)];
  const available = SIGNATURES[category].filter((m) => !p.moves.some((s) => s.id === m.id && s.kind === category));
  if (!available.length) return;
  const picked = chosenId != null ? available.find((m) => m.id === chosenId) : undefined;
  const move = { kind: category, id: picked ? picked.id : available[Math.floor(rnd() * available.length)].id };
  p.moves.push(move);
  p.data.signature = move;
}

export function gymSkillOffers(c: Career, playerId: string): SkillId[] {
  const p = player(c, playerId);
  if (!p) return [];
  const available = availablePoolSkills(p);
  const playerIdx = c.members.findIndex((m) => m.data.id === playerId);
  const rnd = random(c.seed + c.log.length * 521 + playerIdx * 43);
  return shuffled(available, rnd).slice(0, 3);
}

export function gymMoveOffers(c: Career, playerId: string, kind: SignatureMoveKind): Signature[] {
  const p = player(c, playerId);
  if (!p) return [];
  const available = SIGNATURES[kind].filter((m) => !p.moves.some((s) => s.id === m.id && s.kind === kind));
  const kindIdx = (Object.keys(SIGNATURES) as SignatureMoveKind[]).indexOf(kind);
  const playerIdx = c.members.findIndex((m) => m.data.id === playerId);
  const rnd = random(c.seed + c.log.length * 677 + kindIdx * 97 + playerIdx * 31);
  return shuffled(available, rnd)
    .slice(0, 3)
    .map((m) => ({ kind, id: m.id }));
}

export interface SeasonAward {
  icon: string;
  title: string;
  desc: string;
}

export function seasonAwards(c: Career): SeasonAward[] {
  const awards: SeasonAward[] = [];
  const wins = c.log.filter((l) => l.won).length;
  const goalsHit = c.log.filter((l) => l.achieved).length;
  const topBond = pairs(c)[0];
  const totalSkills = c.members.reduce((n, m) => n + m.learnedSkills.length, 0);
  const totalPassives = c.members.reduce((n, m) => n + m.passives.length, 0);
  const threeStarInnates = c.members.filter((m) => innateStars(m) === 3).length;
  const equipped = c.members.filter((m) => m.gear != null).length;
  if (c.champion) awards.push({ icon: '🏆', title: '世界之巔霸主', desc: '制霸五大街區 30 戰捧起總冠軍金盃' });
  if (c.log.length >= 6 && wins === c.log.length) awards.push({ icon: '🔥', title: '不敗神話', desc: `目前 ${wins} 戰全勝零敗績` });
  if (c.members.length === MAX_ROSTER) awards.push({ icon: '👥', title: '滿編六人豪門', desc: '從 3 人草創一路擴編至 6 人完全體' });
  if (threeStarInnates >= 2) awards.push({ icon: '🌟', title: '三星天生覺醒', desc: `已有 ${threeStarInnates} 位球星天生技滿星 ★★★` });
  if (totalPassives >= 6) awards.push({ icon: '🧬', title: '被動神隊', desc: `全隊累積覺醒 ${totalPassives} 項個人被動技能` });
  if (totalSkills >= 10) awards.push({ icon: '⚡', title: '特技兵工廠', desc: `全隊累積習得 ${totalSkills} 招實戰特技` });
  if (topBond && rank(topBond.xp) >= 3)
    awards.push({ icon: '💛', title: '黃金拍檔', desc: `${player(c, topBond.a).data.name} × ${player(c, topBond.b).data.name} 達成滿階羈絆` });
  if (goalsHit >= 5) awards.push({ icon: '🎯', title: '挑戰收割機', desc: `累積完成 ${goalsHit} 次單場加碼挑戰` });
  if (equipped >= 3) awards.push({ icon: '👟', title: '街頭潮牌部隊', desc: `已有 ${equipped} 名球員穿戴免費戰利神裝` });
  return awards;
}

function gain(p: Member, xp: number, seed: number) {
  const before = level(p);
  p.xp = Math.min(LEVELS[LEVELS.length - 1], p.xp + xp);
  const after = level(p);
  if (skillSlots(p) > getEquippedSkills(p.data).length) {
    const equipped = getEquippedSkills(p.data);
    for (const sk of p.learnedSkills) {
      if (equipped.length >= skillSlots(p)) break;
      if (!equipped.includes(sk)) equipped.push(sk);
    }
    p.data.skills = equipped;
    p.data.skill = equipped[0];
  }
  if (before < 4 && after >= 4) {
    learnMove(
      p,
      seed,
      p.data.archetype === 'sharpshooter'
        ? 'three'
        : p.data.archetype === 'playmaker'
          ? 'pass'
          : p.data.archetype === 'slasher'
            ? 'cross'
            : p.data.archetype === 'rim_protector'
              ? 'block'
              : 'dunk',
    );
  }
  if (before < 7 && after >= 7) learnMove(p, seed + 203);
  if (before < 10 && after >= 10) learnMove(p, seed + 409);
}

function connect(c: Career, a: string, b: string, xp: number) {
  const bond = pair(c, a, b);
  bond.xp += xp;
  c.bonds[bondKey(a, b)] = bond;
  return bond;
}

function rest(c: Career, value: number) {
  for (const m of c.members) m.fatigue = Math.max(0, m.fatigue - value);
}

function addMember(c: Career, p: PlayerData, replaceMember?: number): boolean {
  if (c.members.some((m) => m.data.id === p.id)) return false;
  if (c.members.length < MAX_ROSTER) {
    c.members.push(newMember(p, c.log.length));
    c.news = `${p.name}「${p.nickname}」正式加盟（天生技：${getPlayerInnate(p).name}）！目前 ${c.members.length} / ${MAX_ROSTER} 人`;
    return true;
  }
  if (replaceMember == null || !c.members[replaceMember]) return false;
  const old = c.members[replaceMember];
  c.members[replaceMember] = newMember(p, c.log.length);
  if (c.rotation && (c.rotation.inId === old.data.id || c.rotation.outId === old.data.id)) {
    c.rotation = undefined;
    if (c.goal === 5) c.goal = 0;
  }
  c.news = `${p.name}「${p.nickname}」頂替 ${old.data.name} 加入 6 人名單！`;
  return true;
}

function advanceAfterRound(next: Career, wasBoss: boolean, won: boolean) {
  const log = next.log.at(-1)!;
  next.report = undefined;
  next.route = undefined;
  next.phase = 'map';

  if (!wasBoss) {
    next.beaten.push(log.opponent);
  } else if (!won) {
    next.lives--;
    if (!next.lives) {
      next.phase = 'end';
      next.champion = false;
    } else {
      next.news = `挑戰霸主失利。還有 ${next.lives} 次機會，調整對位與特技後再戰！`;
    }
  } else if (next.chapter === CHAPTERS.length - 1) {
    next.phase = 'end';
    next.champion = true;
  } else {
    next.chapter++;
    next.beaten = [];
    next.lives = 3;
    rest(next, 50);
    next.news = (next.news ? next.news + ' ' : '') + `晉級${CHAPTERS[next.chapter].name}，全隊疲勞 −50！`;
  }
}

export const EFFECTS = {
  rest: '全隊疲勞 −35',
  train: '個人經驗 +32',
  bond: '兩人羈絆 +3',
  fans: '聲望 +60',
  skill: '領悟一招新特技（專屬技能池）',
  passive: '覺醒一項全新個人被動技能',
  gear: '免費獲贈一件街球神裝並換色',
};

export function matchOptions(c: Career): MatchConfig {
  const opp = opponent(c);
  const club = clubFor(c);
  const six = c.members.slice(0, MAX_ROSTER);
  return {
    homeName: club.name,
    homeKit: club.kit,
    homeStarters: six.slice(0, 3).map((p) => effective(p)),
    homeBench: six.slice(3).map((p) => effective(p, true)),
    awayName: opp.name,
    awayKit: opp.kit,
    awayStarters: opp.starters,
    court: opp.court,
    courtName: opp.courtName,
    weatherLabel: opp.weatherLabel,
    rotation: six.length >= 4 ? c.rotation : undefined,
    goal: GOALS[c.goal],
    bonds: pairs(c, six)
      .filter((p) => rank(p.xp) > 0)
      .map((p) => ({ a: p.a, b: p.b, level: rank(p.xp) })),
  };
}

export function kickoff(c: Career): Career {
  return c.phase === 'prep' && c.route ? { ...c, phase: 'watch', news: '' } : c;
}

function comboTotals(result: MatchResult) {
  const totals: Record<string, number> = {};
  for (const p of result.combos ?? []) {
    const k = bondKey(p.from, p.to);
    totals[k] = (totals[k] ?? 0) + p.count;
  }
  return totals;
}

export function completeGame(c: Career, result: MatchResult): Career {
  if (c.phase !== 'watch' || !c.route) return c;
  const next = structuredClone(c);
  const won = result.winner === 'home';
  const boss = isBoss(c);
  const elite = c.route.elite;
  const box = result.box ?? [];
  const sub = c.rotation && box.some((line) => line.id === c.rotation!.inId) ? c.rotation : undefined;
  const goal = GOALS[c.goal];
  const goalValue = goal.count(result, sub?.inId);
  const achieved = goalValue >= goal.target;
  const fame = (won ? (boss ? 70 : elite ? 50 : 30) : 12) + (achieved ? 25 : 0);
  next.fame += fame;
  next.log.push({
    chapter: c.chapter,
    opponent: c.route.opponent,
    elite,
    won,
    your: result.homeScore,
    their: result.awayScore,
    mvp: result.mvpName,
    goal: goal.name,
    achieved,
  });

  const starters = next.members.slice(0, 3).map((p) => p.data.id);
  const growth: Report['growth'] = [];
  const isSmallCrew = next.members.length <= 3;

  for (const [i, m] of next.members.entries()) {
    const id = m.data.id;
    const line = box.find((p) => p.id === id);
    const played = starters.includes(id) || sub?.inId === id;
    if (!played) {
      m.fatigue = Math.max(0, m.fatigue - 28);
      if (i < MAX_ROSTER) gain(m, 9, c.seed + i + 71 * next.log.length);
      continue;
    }
    m.games++;
    m.points += line?.points ?? 0;
    m.assists += line?.assists ?? 0;
    if (result.mvpPlayerId === id) m.mvp++;
    const partial = sub && (id === sub.inId || id === sub.outId);
    const baseFatigue = isSmallCrew ? 10 : partial ? 8 : 15;
    const hasIron = m.passives.includes('iron_lungs');
    m.fatigue = Math.min(100, m.fatigue + baseFatigue * (hasIron ? 0.5 : 1));
    const before = level(m);
    const starsBefore = innateStars(m);
    const old = m.xp;
    gain(
      m,
      16 + (won ? 6 : 0) + (achieved ? 8 : 0) + (result.mvpPlayerId === id ? 6 : 0),
      c.seed + i + 71 * next.log.length,
    );
    growth.push({ id, xp: m.xp - old, before, starsBefore });
  }

  const combos = comboTotals(result);
  const changes: Report['pairs'] = [];
  for (const link of pairs(next, next.members.filter((m) => growth.some((g) => g.id === m.data.id)))) {
    const { a, b } = link;
    const key = bondKey(a, b);
    if (sub && key === bondKey(sub.inId, sub.outId)) continue;
    const count = combos[key] ?? 0;
    const before = rank(link.xp);
    const hasSoul =
      player(c, a).passives.includes('soul_partner') || player(c, b).passives.includes('soul_partner');
    const xp = 2 + Math.min(2, count) + Number(hasSoul);
    const bond = connect(next, a, b, xp);
    bond.games++;
    bond.links += count;
    if (!bond.first && count > 0) bond.first = `第 ${next.log.length} 戰對上${opponent(c).name}，第一次連線得分。`;
    changes.push({ key, xp, before });
  }

  next.report = { result, goalValue, achieved, fame, growth, pairs: changes };
  next.phase = 'recap';
  return next;
}

export type Reward = {
  kind: 'invite' | 'duo' | 'mentor';
  a: string;
  b: string;
  replaceMember?: number;
};

// After Victory: applies victory perk (Invite Ace / Mentor / Duo) and opens the Post-Victory Loot Station!
// After Loss: gives consolation recovery & advances directly back to Map (no victory loot!).
export function resolveReport(c: Career, v: Reward): Career {
  if (c.phase !== 'recap' || !c.route || !c.report) return c;
  const next = structuredClone(c);
  const log = c.log.at(-1)!;
  const wasBoss = isBoss(c);
  const finalWin = log.won && wasBoss && c.chapter === CHAPTERS.length - 1;
  next.news = '';

  if (log.won && !finalWin) {
    const raw = getOpponent(c.chapter, c.route.opponent);
    const p = player(next, v.a);
    const q = player(next, v.b);
    if (!p || !q || p === q) return c;
    switch (v.kind) {
      case 'invite':
        if (!addMember(next, raw.starters[1], v.replaceMember)) return c;
        break;
      case 'duo':
        connect(next, v.a, v.b, 3);
        gain(p, 16, c.seed + 43 * next.log.length);
        gain(q, 16, c.seed + 43 * next.log.length + 1);
        next.news = `${p.data.name} 和 ${q.data.name} 賽後合練，羈絆 +3，各得 16 經驗！`;
        break;
      case 'mentor': {
        const ace = raw.starters[1];
        const aceSkills = getEquippedSkills(ace);
        const taught = aceSkills.find((s) => !p.learnedSkills.includes(s)) ?? ace.skill;
        addSkillToMember(p, taught, true);
        next.news = `${ace.name} 傳授絕活【${SKILL_META[taught].name}】給 ${p.data.name}！`;
        break;
      }
    }
    next.report = undefined;
    next.phase = 'loot';
    return next;
  }

  if (!log.won && !wasBoss) {
    rest(next, 15);
    next.news = '這場失利仍可繼續推進，全隊小休恢復 15 疲勞！調整特技對位再出發！';
  }
  advanceAfterRound(next, wasBoss, log.won);
  return next;
}

export type LootClaim = {
  a: string;
  b: string;
  choice?: number;
  stat?: Stat;
  gear?: number;
  passive?: PassiveSkillId;
  recruit?: string;
  replaceMember?: number;
  skip?: boolean;
  skill?: SkillId;
  move?: SignatureMoveKind;
  moveId?: number;
};

// Claims the Post-Victory Loot Station unlocked by defeating the opponent!
export function claimLoot(c: Career, v: LootClaim): Career {
  if (c.phase !== 'loot' || !c.route) return c;
  const next = structuredClone(c);
  const p = player(next, v.a);
  const q = player(next, v.b);
  if (!p || !q || p === q) return c;
  const r = c.route;
  const seed = c.seed + c.log.length * 677;
  const wasBoss = isBoss(c);

  if (v.skip && (r.loot === 'scout' || r.loot === 'gear')) {
    next.news = '已收下勝場經驗，準備迎接下一場對決！';
    advanceAfterRound(next, wasBoss, true);
    return next;
  }

  switch (r.loot) {
    case 'rest':
      rest(next, 45);
      for (const m of next.members) gain(m, 10, seed + m.games);
      next.news = '秘境休整完畢！全隊疲勞 −45，每人 +10 經驗！';
      break;
    case 'duo':
      connect(next, v.a, v.b, 3);
      gain(p, 15, seed);
      gain(q, 15, seed + 7);
      next.news = `${p.data.name} 與 ${q.data.name} 雙人特訓完成，羈絆 +3、各 +15 經驗！`;
      break;
    case 'gym':
      if (v.skill) {
        const offers = gymSkillOffers(c, p.data.id);
        if (!offers.includes(v.skill)) return c;
        addSkillToMember(p, v.skill, true);
        gain(p, 12, seed);
        next.news = `${p.data.name} 練成新特技【${SKILL_META[v.skill].name}】，經驗 +12！`;
      } else if (v.move && SIGNATURES[v.move]) {
        learnMove(p, seed, v.move, v.moveId);
        next.news = `${p.data.name} 學會專屬演出「${moveName(p.data.signature!)}」！`;
      } else {
        if (!v.stat || !STATS[v.stat]) return c;
        p.data.stats = adjust(p.data.stats, 0, { [v.stat]: 3 });
        gain(p, 22, seed);
        next.news = `${p.data.name} 完成${STATS[v.stat]}特訓（+3），經驗 +22！`;
      }
      break;
    case 'passive': {
      const offers = passiveOffersFor(c, p.data.id, 9);
      if (!v.passive || !offers.includes(v.passive)) return c;
      addPassiveToMember(p, v.passive);
      gain(p, 10, seed);
      next.news = `${p.data.name} 覺醒個人被動技【${PASSIVE_SKILLS[v.passive].name}】！`;
      break;
    }
    case 'gear': {
      if (v.gear == null || !r.gearDrops.includes(v.gear) || !GEAR[v.gear]) return c;
      equipGearOnMember(p, v.gear);
      next.news = `${p.data.name} 免費獲贈【${GEAR[v.gear].name}】並即時換色！`;
      break;
    }
    case 'scout': {
      const choice = DRAFT_POOL.find((m) => m.id === v.recruit);
      if (!choice || !r.recruits.includes(choice.id)) return c;
      if (!addMember(next, choice, v.replaceMember)) return c;
      break;
    }
    case 'event': {
      const card = EVENT_CARDS[r.event];
      const choice = card?.choices[v.choice ?? -1];
      if (!choice) return c;
      switch (choice.effect) {
        case 'rest':
          rest(next, 35);
          break;
        case 'train':
          gain(p, 32, seed);
          break;
        case 'fans':
          next.fame += 60;
          break;
        case 'bond':
          connect(next, v.a, v.b, 3);
          break;
        case 'skill': {
          const pool = availablePoolSkills(p);
          if (pool.length > 0) {
            const pick = pool[Math.floor(random(seed)() * pool.length)];
            addSkillToMember(p, pick, true);
            next.news = `${choice.label} · ${p.data.name} 領悟【${SKILL_META[pick].name}】！`;
            advanceAfterRound(next, wasBoss, true);
            return next;
          }
          learnMove(p, seed);
          break;
        }
        case 'passive': {
          const offers = passiveOffersFor(c, p.data.id, 17);
          const pick = offers[0] ?? ALL_PASSIVE_IDS[Math.floor(random(seed)() * ALL_PASSIVE_IDS.length)];
          addPassiveToMember(p, pick);
          next.news = `${choice.label} · ${p.data.name} 覺醒被動【${PASSIVE_SKILLS[pick].name}】！`;
          advanceAfterRound(next, wasBoss, true);
          return next;
        }
        case 'gear': {
          const unequipped = GEAR.map((_, idx) => idx).filter((idx) => idx !== p.gear);
          const pickIdx = unequipped[Math.floor(random(seed)() * unequipped.length)] ?? 0;
          equipGearOnMember(p, pickIdx);
          next.news = `${choice.label} · ${p.data.name} 獲贈神裝【${GEAR[pickIdx].name}】！`;
          advanceAfterRound(next, wasBoss, true);
          return next;
        }
      }
      next.news = `${choice.label} · ${EFFECTS[choice.effect]}`;
      break;
    }
  }

  advanceAfterRound(next, wasBoss, true);
  return next;
}

export interface CareerSave {
  current: Career;
  titles: number;
}

export function readSave(): CareerSave | undefined {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return;
    const save = JSON.parse(raw) as CareerSave;
    const c = save.current;
    if (
      c.version !== 3 ||
      !CHAPTERS[c.chapter] ||
      !clubFor(c) ||
      c.members.length < 3 ||
      c.members.length > MAX_ROSTER ||
      !Array.isArray(c.log)
    ) {
      return;
    }
    if (c.phase === 'watch') c.phase = 'prep';
    return save;
  } catch {
    return;
  }
}
