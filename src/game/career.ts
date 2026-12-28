import type { MatchConfig } from '../engine/matchEngine';
import { CROSSOVER_CATALOG } from '../engine/crossoverCatalog';
import { DUNK_CATALOG } from '../engine/dunkCatalog';
import { PASS_CATALOG } from '../engine/passCatalog';
import { THREE_CATALOG } from '../engine/threeCatalog';
import { ALL_RELIC_IDS } from './data/relics';
import { DRAFT_POOL, STARTER_CLUBS } from './data/roster';
import { CHAPTERS, EVENT_CARDS } from './tour';
import type { ClubPreset, MatchResult, OpponentClub, PlayerData, PlayerStats, RelicId, SkillId, TacticStyle } from './types';

export const CAREER_KEY = 'street_hoops_career_v1';
export const STATS = { spd: '速度', sht: '投射', dnk: '扣籃', pas: '組織', def: '防守' };
export type Stat = keyof PlayerStats;
export const statKeys = Object.keys(STATS) as Stat[];
export const LEVELS = [0, 30, 72, 125, 188, 260];
export const BOND_RANKS = ['初識', '默契搭檔', '心有靈犀', '金牌拍檔'];
export const BOND_THRESHOLDS = [0, 3, 10, 21];
export const SIGNATURES = { dunk: DUNK_CATALOG, three: THREE_CATALOG, cross: CROSSOVER_CATALOG, pass: PASS_CATALOG };
type Signature = NonNullable<PlayerData['signature']>;
export const MOVE_NAMES = { dunk: '灌籃', three: '三分', cross: '過人', pass: '傳球' };
export interface GearItem {
  name: string;
  stat: Stat;
  value: number;
  subStat?: Stat;
  subValue?: number;
  color: string;
  price: number;
  desc: string;
}

export const GEAR: readonly GearItem[] = [
  { name: '彈簧戰靴', stat: 'dnk', value: 6, color: '#ff764f', price: 90, desc: '彈跳暴增，鞋身換成烈焰橘' },
  { name: '流光跑鞋', stat: 'spd', value: 5, color: '#5ce7ec', price: 85, desc: '第一步更快，鞋身換成冰青色' },
  { name: '狙擊護腕', stat: 'sht', value: 5, color: '#c19cff', price: 110, desc: '外線手感穩定，護具換成霓虹紫' },
  { name: '鐵壁護膝', stat: 'def', value: 6, color: '#47deae', price: 95, desc: '禁區對抗強化，護具換成翡翠綠' },
  { name: '指揮官指套', stat: 'pas', value: 6, color: '#ffcd59', price: 80, desc: '分球視野擴張，護具換成黃金色' },
  { name: '火焰飛人護肘', stat: 'dnk', value: 4, subStat: 'sht', subValue: 4, color: '#ff5238', price: 125, desc: '全能進攻雙修，護具換成熾紅' },
  { name: '閃電碳板戰靴', stat: 'spd', value: 4, subStat: 'dnk', subValue: 4, color: '#facc15', price: 120, desc: '快攻一條龍神鞋，鞋身換成雷電金' },
  { name: '皇冠核心髮帶', stat: 'pas', value: 4, subStat: 'def', subValue: 4, color: '#38bdf8', price: 115, desc: '攻守節拍器，護具換成天藍色' },
];
export const TRAITS = [
  { name: '鐵人', desc: '出賽的疲勞減半' },
  { name: '好搭檔', desc: '同場的每對羈絆多 1 點' },
  { name: '第六人', desc: '從板凳上場，五項能力各提高 5' },
];
export const PATHS: {name:string; stat:Stat; sub:Stat; skill:SkillId}[] = [
  {name:'禁區飛人', stat:'dnk',sub:'spd',skill:'meteor_dunk'},
  {name:'遠投王牌', stat:'sht',sub:'spd',skill:'stepback_three'},
  {name:'防守支柱',stat:'def',sub:'dnk',skill:'chasedown_block'},
  {name:'球場大腦', stat:'pas',sub:'sht',skill:'sky_alley_oop'},
  {name:'單打高手', stat:'spd',sub:'dnk',skill:'ankle_breaker'},
];
export const GOALS = [
  { name:'暴扣之夜', text:'全隊完成 8 次灌籃', target:8, count:(r:MatchResult)=>r.stats.homeDunks },
  { name:'三分雨', text:'全隊投進 3 顆三分', target:3, count:(r:MatchResult)=>r.stats.home3Made },
  { name:'禁飛區', text:'送出 2 次火鍋', target:2, count:(r:MatchResult)=>r.stats.homeBlocks },
  { name:'人人得分', text:'3 人各得 4 分以上', target:3, count:(r:MatchResult)=>r.box?.filter(p=>p.points>=4).length ?? 0 },
  { name:'雙人秀', text:'同一對搭檔互相助攻合計 3 次', target:3, count:(r:MatchResult)=>Math.max(0,...Object.values(comboTotals(r))) },
  { name:'板凳奇兵', text:'替補球員拿下 4 分', target:4, count:(r:MatchResult, sub?:string)=>r.box?.find(p=>p.id===sub)?.points ?? 0 },
];
export interface Member {
  data: PlayerData;
  xp:number; fatigue:number; games:number; points:number; assists:number; mvp:number;
  joined:number; gear?:number; trait?:number; path?:number; moves:Signature[];
}
export interface Bond {
  a:string; b:string; xp:number; games:number; links:number; first?:string;
}
export const STOPS = { gym:'球場特訓', rest:'休息站', shop:'球鞋商店', event:'街頭奇遇', scout:'自由球員', duo:'雙人合練' };
type Stop = keyof typeof STOPS;
export type Route = { opponent:number; elite:boolean; stop:Stop; event:number; recruits:string[] };
export interface GameLog {
  chapter:number; opponent:number; elite:boolean; your:number; their:number; won:boolean; mvp:string; goal:string; achieved:boolean;
}
export interface Report {
  result:MatchResult; goalValue:number; achieved:boolean; money:number; fame:number;
  growth:{id:string;xp:number;before:number}[]; pairs:{key:string;xp:number;before:number}[];
  badges:RelicId[];
}
export interface Career {
  version:1; seed:number; clubId:string; phase:'map'|'stop'|'prep'|'watch'|'recap'|'end';
  members:Member[]; bonds:Record<string,Bond>; chapter:number; beaten:number[]; lives:number;
  money:number; fame:number; tactic:TacticStyle; goal:number; rotation?:MatchConfig['rotation'];
  relics:RelicId[]; route?:Route; log:GameLog[]; report?:Report; champion?:boolean;
  news:string; legacy?:string; workedOut?:boolean;
}
export const clubFor = (c:Career) => STARTER_CLUBS.find(cl=>cl.id===c.clubId)!;
export const player = (c:Career,id:string) => c.members.find(p=>p.data.id===id)!;
export const level = (m:Member) => LEVELS.filter(n=>m.xp>=n).length;
export const rank = (xp:number) => BOND_THRESHOLDS.filter(n=>xp>=n).length-1;
export const bondKey = (a:string,b:string)=>[a,b].sort().join(':');
export function pair(c:Career,a:string,b:string):Bond {
  return c.bonds[bondKey(a,b)] ?? {a,b,xp:0,games:0,links:0};
}
export function pairs(c:Career, members=c.members):Bond[] {
  return members.flatMap((a,i)=>members.slice(i+1).map(b=>pair(c,a.data.id,b.data.id)))
    .sort((a,b)=>b.xp-a.xp||b.links-a.links);
}
export const getOpponent = (chapter:number,index:number):OpponentClub=> index===3 ? CHAPTERS[chapter].boss : CHAPTERS[chapter].opponents[index];
export function opponent(c:Career, route=c.route!) {
  const o=getOpponent(c.chapter,route.opponent);
  if(!route.elite) return o;
  return {...o, starters:o.starters.map(p=>({...p,stats:adjust(p.stats,5)}))};
}
export const moveName = (s:Signature) => SIGNATURES[s.kind][s.id-1].name;
export const isBoss = (c:Career)=>c.beaten.length===3;
export const fameDiscount = (c:Career)=>Math.min(30,Math.floor(c.fame/100)*5);
export const price = (c:Career,cost:number)=>Math.ceil(cost*(100-fameDiscount(c))/100);
export const penalty = (p:Member)=>Math.floor(p.fatigue/25)*3;
export const levelUpPending = (p:Member)=>level(p)>=3&&p.trait==null||level(p)>=5&&p.path==null;
const newMember = (p:PlayerData,joined=0):Member=>({data:structuredClone(p),xp:0,fatigue:0,games:0,points:0,assists:0,mvp:0,joined,moves:[]});

function adjust(stats:PlayerStats,all:number,bonus:Partial<PlayerStats>={}) {
  const copy={...stats};
  for(const stat of statKeys) copy[stat]=Math.max(1,Math.min(99,stats[stat]+all+(bonus[stat]??0)));
  return copy;
}
function comboTotals(result:MatchResult) {
  const totals:Record<string,number>={};
  for(const p of result.combos??[]) {
    const k=bondKey(p.from,p.to);
    totals[k]=(totals[k]??0)+p.count;
  }
  return totals;
}
export function effective(p:Member,bench=false):PlayerData {
  const gear=p.gear!=null?GEAR[p.gear]:undefined;
  const bonus:Partial<PlayerStats>={};
  if(gear){
    bonus[gear.stat]=(bonus[gear.stat]??0)+gear.value;
    if(gear.subStat&&gear.subValue) bonus[gear.subStat]=(bonus[gear.subStat]??0)+gear.subValue;
  }
  const path=p.path!=null?PATHS[p.path]:undefined;
  if(path) {
    bonus[path.stat]=(bonus[path.stat]??0)+5;
    bonus[path.sub]=(bonus[path.sub]??0)+3;
  }
  const lv=level(p);
  const boost=lv-1+(lv===6?2:0)+(bench&&p.trait===2?5:0)-penalty(p);
  return {...p.data, stats:adjust(p.data.stats,boost,bonus),
    appearance:{...p.data.appearance,...(gear?{[gear.stat==='spd'||gear.stat==='dnk'?'shoes':'accent']:gear.color}:{})}};
}
function random(seed:number) {
  let s=seed;
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
}
function shuffled<T>(list:readonly T[],rnd:()=>number) {
  const a=[...list];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
export function newCareer(club:ClubPreset,seed=Math.floor(Math.random()*2**32),titles=0):Career {
  const c:Career={version:1,seed,clubId:club.id,phase:'map',members:[...club.starters,...club.bench].map(p=>newMember(p)),
    bonds:{},chapter:0,beaten:[],lives:3,money:100,fame:0,tactic:club.tactic,goal:club.tactic==='splash_three'?1:0,relics:[],log:[],
    news:'挑選一條路線，先到街區整備，再回球場迎戰。'};
  if(titles>0){
    const [a,b]=c.members;
    const link=pair(c,a.data.id,b.data.id);
    link.xp=3;
    c.bonds[bondKey(link.a,link.b)]=link;
    c.legacy='冠軍傳承';
    c.news='冠軍傳承已解鎖，兩名開隊搭檔帶著一階羈絆開季。';
  }
  return c;
}

// Generate from the saved season and stop number. Opening a screen or
// reloading the app must never reroll an encounter.
export function routes(c:Career):Route[]{
  const rnd=random(c.seed+239*c.log.length);
  const teams=shuffled([0,1,2].filter(i=>!c.beaten.includes(i)),rnd);
  const stops=shuffled(Object.keys(STOPS) as Stop[],rnd);
  const pool=shuffled(DRAFT_POOL.filter(p=>!c.members.some(m=>m.data.id===p.id)),rnd);
  const events=shuffled(EVENT_CARDS.map((_,i)=>i),random(c.seed));
  if(!pool.length) stops.splice(stops.indexOf('scout'),1);
  const first=c.log.length===0;
  const boss=isBoss(c);
  return [0,1].map(i=>({opponent:boss?3:teams[i%teams.length], elite:!boss&&i===1,
    stop:boss?(i===0?'rest':'duo'):first?(i===0?'duo':'event'):stops[i],
    event:events[c.log.length%events.length],recruits:pool.slice(0,3).map(p=>p.id)}));
}
export function enterRoute(c:Career,index:number):Career {
  const route=routes(c)[index];
  if(c.phase!=='map'||!route)return c;
  return {...c,phase:'stop',route,news:''};
}
export function swap(c:Career,a:number,b:number):Career {
  if(!['map','prep','stop'].includes(c.phase)||!c.members[a]||!c.members[b]||a===b)return c;
  const members=[...c.members];
  [members[a],members[b]]=[members[b],members[a]];
  const r=c.rotation;
  const valid=r&&members.slice(0,3).some(m=>m.data.id===r.outId)&&members.slice(3,6).some(m=>m.data.id===r.inId);
  return {...c,members,rotation:valid?r:undefined,goal:!valid&&c.goal===5?3:c.goal};
}
export function learn(c:Career,id:string,kind:'trait'|'path'|'move',index:number):Career{
  if(!['prep','map','stop'].includes(c.phase))return c;
  const next=structuredClone(c), p=player(next,id);
  if(!p)return c;
  if(kind==='trait'&&level(p)>=3&&p.trait==null&&TRAITS[index])p.trait=index;
  else if(kind==='path'&&level(p)>=5&&p.path==null&&PATHS[index]){p.path=index;p.data.skill=PATHS[index].skill;}
  else if(kind==='move'&&p.moves[index])p.data.signature=p.moves[index];
  else return c;
  return next;
}
export function learnMove(p:Member,seed:number,kind?:Signature['kind'],chosenId?:number){
  const kinds=Object.keys(SIGNATURES) as Signature['kind'][];
  const rnd=random(seed);
  const category=kind??kinds[Math.floor(rnd()*kinds.length)];
  const available=SIGNATURES[category].filter(m=>!p.moves.some(s=>s.id===m.id&&s.kind===category));
  if(!available.length)return;
  const picked=chosenId!=null?available.find(m=>m.id===chosenId):undefined;
  const move={kind:category,id:picked?picked.id:available[Math.floor(rnd()*available.length)].id};
  p.moves.push(move);
  p.data.signature=move;
}

// Deterministic 3-move training menu per player & category so players can preview & hand-pick!
export function gymMoveOffers(c:Career,playerId:string,kind:Signature['kind']):Signature[]{
  const p=player(c,playerId);
  if(!p)return [];
  const available=SIGNATURES[kind].filter(m=>!p.moves.some(s=>s.id===m.id&&s.kind===kind));
  const kindIdx=(Object.keys(SIGNATURES) as Signature['kind'][]).indexOf(kind);
  const playerIdx=c.members.findIndex(m=>m.data.id===playerId);
  const rnd=random(c.seed+c.log.length*677+kindIdx*97+playerIdx*31);
  return shuffled(available,rnd).slice(0,3).map(m=>({kind,id:m.id}));
}

export interface SeasonAward {
  icon: string;
  title: string;
  desc: string;
}

export function seasonAwards(c:Career):SeasonAward[]{
  const awards:SeasonAward[]=[];
  const wins=c.log.filter(l=>l.won).length;
  const goalsHit=c.log.filter(l=>l.achieved).length;
  const topBond=pairs(c)[0];
  const totalMoves=c.members.reduce((n,m)=>n+m.moves.length,0);
  const equipped=c.members.filter(m=>m.gear!=null).length;
  if(c.champion)awards.push({icon:'🏆',title:'世界之巔霸主',desc:'制霸五大街區捧起總冠軍金盃'});
  if(c.log.length>=4&&wins===c.log.length)awards.push({icon:'🔥',title:'不敗神話',desc:`目前 ${wins} 戰全勝零敗績`});
  if(topBond&&rank(topBond.xp)>=3)awards.push({icon:'💛',title:'黃金拍檔',desc:`${player(c,topBond.a).data.name} × ${player(c,topBond.b).data.name} 達成滿階羈絆`});
  if(goalsHit>=3)awards.push({icon:'🎯',title:'挑戰收割機',desc:`累積完成 ${goalsHit} 次單場額外挑戰`});
  if(totalMoves>=3)awards.push({icon:'⚡',title:'絕招兵工廠',desc:`全隊共習得 ${totalMoves} 招個人招牌動作`});
  if(equipped>=3)awards.push({icon:'👟',title:'街頭潮牌部隊',desc:`已有 ${equipped} 名球員穿戴實戰裝備`});
  if(c.fame>=300)awards.push({icon:'🌟',title:'全城焦點',desc:`聲望達 ${c.fame}，商店享 ${fameDiscount(c)}% 折扣`});
  return awards;
}
function gain(p:Member,xp:number,seed:number) {
  const before=level(p);
  p.xp=Math.min(LEVELS[LEVELS.length-1],p.xp+xp);
  if(before<4&&level(p)>=4)learnMove(p,seed,p.data.archetype==='sharpshooter'?'three':p.data.archetype==='playmaker'?'pass':p.data.archetype==='slasher'?'cross':'dunk');
  if(before<6&&level(p)===6)learnMove(p,seed+203);
}
function connect(c:Career,a:string,b:string,xp:number) {
  const bond=pair(c,a,b);
  bond.xp+=xp;
  c.bonds[bondKey(a,b)]=bond;
  return bond;
}
function rest(c:Career,value:number){for(const m of c.members)m.fatigue=Math.max(0,m.fatigue-value);}
function addMember(c:Career,p:PlayerData){
  if(c.members.some(m=>m.data.id===p.id))return;
  c.members.push(newMember(p,c.log.length+1));
  c.news=p.name+' 加入'+(c.members.length>6?'陪練隊，可在球隊頁調回。':'板凳席。');
}
export const EFFECTS = {rest:'全隊疲勞 −35', train:'個人經驗 +28',bond:'兩人羈絆 +3',cash:'球隊資金 +75',fans:'聲望 +55',skill:'學會一招並設為招牌'};
export type Visit = {a:string;b:string;choice?:number;stat?:Stat;gear?:number;recruit?:string;skip?:boolean;move?:Signature['kind'];moveId?:number};
export function visit(c:Career,v:Visit):Career{
  if(c.phase!=='stop'||!c.route)return c;
  const next=structuredClone(c),p=player(next,v.a),q=player(next,v.b);
  if(!p||!q||p===q)return c;
  const r=c.route;
  const seed=c.seed+c.log.length*677;
  next.phase='prep';
  next.news='';
  if(v.skip && (r.stop==='shop'||r.stop==='scout'))return next;
  switch(r.stop){
    case 'rest':
      rest(next,45);next.news='全隊休整，疲勞降低 45。';break;
    case 'duo':
      connect(next,v.a,v.b,3);gain(p,10,seed);gain(q,10,seed+7);
      next.news=p.data.name+' 和 '+q.data.name+' 合練，羈絆 +3，兩人各獲得 10 經驗。';break;
    case 'gym':
      if(v.move&&SIGNATURES[v.move]){
        learnMove(p,seed,v.move,v.moveId);
        next.news=p.data.name+' 學會「'+moveName(p.data.signature!)+'」。';
      }else{
        if(!v.stat||!STATS[v.stat])return c;
        p.data.stats=adjust(p.data.stats,0,{[v.stat]:3});gain(p,18,seed);
        next.news=p.data.name+' 完成'+STATS[v.stat]+'特訓，經驗 +18。';
      }
      break;
    case 'shop': {
      const item=v.gear!=null?GEAR[v.gear]:undefined;
      if(!item||p.gear===v.gear||price(c,item.price)>c.money)return c;
      next.money-=price(c,item.price);p.gear=v.gear;
      next.news=p.data.name+' 裝上'+item.name+'。';break;
    }
    case 'scout': {
      const choice=DRAFT_POOL.find(m=>m.id===v.recruit);
      if(!choice||!r.recruits.includes(choice.id)||price(c,100)>c.money)return c;
      next.money-=price(c,100);addMember(next,choice);break;
    }
    case 'event': {
      const choice=EVENT_CARDS[r.event]?.choices[v.choice??-1];
      if(!choice)return c;
      switch(choice.effect){
        case 'rest': rest(next,35);break;
        case 'train':gain(p,28,seed);break;
        case 'cash':next.money+=75;break;
        case 'fans':next.fame+=55;break;
        case 'bond':connect(next,v.a,v.b,3);break;
        case 'skill':learnMove(p,seed);break;
      }
      next.news=choice.label+' · '+EFFECTS[choice.effect];break;
    }
  }
  return next;
}

export function matchOptions(c:Career):MatchConfig {
  const opp=opponent(c),club=clubFor(c);
  const six=c.members.slice(0,6);
  return { homeName:club.name,homeKit:club.kit,homeTactic:c.tactic,
    homeStarters:six.slice(0,3).map(p=>effective(p)),homeBench:six.slice(3).map(p=>effective(p,true)),
    homeRelics:c.relics,awayName:opp.name,awayKit:opp.kit,awayStarters:opp.starters,awayTactic:opp.tactic,
    court:opp.court,courtName:opp.courtName,weatherLabel:opp.weatherLabel,rotation:c.rotation,goal:GOALS[c.goal],
    bonds:pairs(c,six).filter(p=>rank(p.xp)>0).map(p=>({a:p.a,b:p.b,level:rank(p.xp)})) };
}
export function kickoff(c:Career):Career{
  return c.phase==='prep'&&c.route?{...c,phase:'watch',news:''}:c;
}

export function completeGame(c:Career,result:MatchResult):Career {
  if(c.phase!=='watch'||!c.route)return c;
  const next=structuredClone(c);
  const won=result.winner==='home',boss=isBoss(c),elite=c.route.elite;
  const box=result.box??[];
  const sub=c.rotation&&box.some(line=>line.id===c.rotation!.inId)?c.rotation:undefined;
  const goal=GOALS[c.goal],goalValue=goal.count(result,sub?.inId);
  const achieved=goalValue>=goal.target;
  const money=(won?(elite||boss?110:65):30)+(achieved?45:0);
  const fame=(won?(boss?65:elite?45:25):10)+(achieved?15:0);
  next.money+=money;
  next.fame+=fame;
  next.log.push({chapter:c.chapter,opponent:c.route.opponent,elite,won,your:result.homeScore,their:result.awayScore,mvp:result.mvpName,goal:goal.name,achieved});
  const starters=next.members.slice(0,3).map(p=>p.data.id);
  const growth:Report['growth']=[];
  for(const [i,m] of next.members.entries()){
    const id=m.data.id,line=box.find(p=>p.id===id),played=starters.includes(id)||sub?.inId===id;
    if(!played){
      m.fatigue=Math.max(0,m.fatigue-28);
      if(i<6)gain(m,4,c.seed+i+71*next.log.length);
      continue;
    }
    m.games++;
    m.points+=line?.points??0;
    m.assists+=line?.assists??0;
    if(result.mvpPlayerId===id)m.mvp++;
    const partial=sub&&(id===sub.inId||id===sub.outId);
    m.fatigue=Math.min(100,m.fatigue+(partial?8:16)*(m.trait===0?.5:1));
    const before=level(m),old=m.xp;
    gain(m,15+(won?5:0)+(achieved?4:0)+(result.mvpPlayerId===id?6:0),c.seed+i+71*next.log.length);
    growth.push({id,xp:m.xp-old,before});
  }
  // Credit a pair just once per game. A player and their direct
  // substitute never shared the floor.
  const combos=comboTotals(result);
  const changes:Report['pairs']=[];
  for(const link of pairs(next,next.members.filter(m=>growth.some(g=>g.id===m.data.id)))){
    const {a,b}=link, key=bondKey(a,b);
    if(sub&&key===bondKey(sub.inId,sub.outId))continue;
    const count=combos[key]??0;
    const before=rank(link.xp);
    const xp=2+Math.min(2,count)+Number(player(c,a).trait===1||player(c,b).trait===1);
    const bond=connect(next,a,b,xp);
    bond.games++;bond.links+=count;
    if(!bond.first&&count>0)bond.first='第 '+next.log.length+' 戰對上'+opponent(c).name+'，第一次連線得分。';
    changes.push({key,xp,before});
  }
  const badges=(won&&(boss||elite))?
    shuffled(ALL_RELIC_IDS.filter(id=>!c.relics.includes(id)),random(c.seed+next.log.length*317)).slice(0,3):[];
  next.report={result,goalValue,achieved,money,fame,growth,pairs:changes,badges};
  next.phase='recap';
  return next;
}
export type Reward = {kind:'invite'|'duo'|'cash'|'mentor';a:string;b:string;badge?:RelicId;replace?:number};
export function resolveReport(c:Career,v:Reward):Career{
  if(c.phase!=='recap'||!c.route||!c.report)return c;
  const next=structuredClone(c);
  const log=c.log.at(-1)!;
  next.news='';
  if(log.won && !(isBoss(c)&&c.chapter===CHAPTERS.length-1)){
    const raw=getOpponent(c.chapter,c.route.opponent);
    const p=player(next,v.a),q=player(next,v.b);
    if(!p||!q||p===q)return c;
    switch(v.kind){
      case 'invite':addMember(next,raw.starters[1]);break;
      case 'duo':
        connect(next,v.a,v.b,3);gain(p,14,c.seed+43*next.log.length);gain(q,14,c.seed+43*next.log.length+1);
        next.news=p.data.name+' 和 '+q.data.name+' 留下來練球，羈絆 +3，兩人各獲得 14 經驗。';break;
      case 'cash':next.money+=80;next.news='領取額外獎金 80。';break;
      case 'mentor': {
        p.data.skill=raw.starters[1].skill;
        next.news=raw.starters[1].name+' 把拿手絕活傳給了 '+p.data.name+'。';break;
      }
    }
    if(v.badge){
      if(!c.report.badges.includes(v.badge))return c;
      if(next.relics.length<4)next.relics.push(v.badge);
      else if(v.replace!=null&&next.relics[v.replace])next.relics[v.replace]=v.badge;
      else return c;
    }
  }
  next.report=undefined;next.route=undefined;next.workedOut=false;
  next.phase='map';
  if(!isBoss(c)){
    next.beaten.push(log.opponent);
    if(!log.won)next.news='這場失利仍能繼續前進。調整陣容，讓疲勞的球員休息。';
  }else if(!log.won){
    next.lives--;
    if(!next.lives){next.phase='end';next.champion=false;}
    else next.news='挑戰霸主失利。還有 '+next.lives+' 次機會，休整後再戰。';
  }else if(c.chapter===CHAPTERS.length-1){
    next.phase='end';next.champion=true;
  }else{
    next.chapter++;next.beaten=[];next.lives=3;rest(next,50);
    next.news+=' 晉級'+CHAPTERS[next.chapter].name+'，全隊疲勞 −50。';
  }
  return next;
}

// One work-out per match prevents spending a whole season's funds on one player at once.
export function workout(c:Career,id:string,stat:Stat):Career{
  if(c.phase!=='prep'||c.workedOut||!STATS[stat])return c;
  const next=structuredClone(c),p=player(next,id);
  if(!p||p.data.stats[stat]>=99||c.money<price(c,60))return c;
  next.money-=price(c,60);
  p.data.stats=adjust(p.data.stats,0,{[stat]:2});gain(p,8,c.seed+c.log.length*233);
  next.workedOut=true;next.news=p.data.name+' 完成'+STATS[stat]+'加練，經驗 +8。';
  return next;
}

export interface CareerSave {current:Career; titles:number}
export function readSave():CareerSave|undefined{
  try{
    const raw=localStorage.getItem(CAREER_KEY);
    if(!raw)return;
    const save=JSON.parse(raw) as CareerSave;
    const c=save.current;
    if(c.version!==1||!CHAPTERS[c.chapter]||!clubFor(c)||c.members.length<5||!Array.isArray(c.log))return;
    // A live match is checkpointed at tipoff. A completed match opens on its report.
    if(c.phase==='watch')c.phase='prep';
    return save;
  }catch{return;}
}
