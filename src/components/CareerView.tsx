import { useEffect, useMemo, useState } from 'react';
import { MatchView } from './MatchView';
import { PortraitCanvas } from './PortraitCanvas';
import { Rotation } from './Rotation';
import { District } from './District';
import { DunkGalleryModal } from './DunkGalleryModal';
import {
  BondLine,
  Bonds,
  History,
  Lineup,
  Meter,
  Photo,
  Roster,
  SkillBadges,
  SquadPicker,
  type MovePreview,
  type TeamProps,
} from './CareerTeam';
import {
  evaluateMatchupAdvantage,
  getEquippedSkills,
  getPlayerOverall,
  getPlayerSkillPool,
  SKILL_META,
  STYLE_META,
} from '../game/data/formations';
import { getPlayerInnate, starLabel } from '../game/data/innates';
import { PASSIVE_SKILLS } from '../game/data/passives';
import { DRAFT_POOL } from '../game/data/roster';
import { EVENT_CARDS } from '../game/tour';
import type { SignatureMoveKind } from '../game/types';
import {
  BOND_RANKS,
  claimLoot,
  clubFor,
  completeGame,
  effective,
  EFFECTS,
  enterRoute,
  GAMES_PER_CHAPTER,
  GEAR,
  getOpponent,
  GOALS,
  gymMoveOffers,
  gymSkillOffers,
  innateStars,
  isBoss,
  kickoff,
  level,
  levelUpPending,
  LOOTS,
  matchOptions,
  MAX_PASSIVES,
  MAX_ROSTER,
  MOVE_NAMES,
  opponent,
  pair,
  pairs,
  passiveOffersFor,
  player,
  rank,
  resolveReport,
  routes,
  seasonAwards,
  SIGNATURES,
  statKeys,
  STATS,
  swap,
  type Career,
  type LootClaim,
  type LootKind,
  type Reward,
} from '../game/career';
import '../styles/career.css';

interface Props {
  c: Career;
  onChange: (current: Career, checkpointOnly?: boolean) => void;
  onExit: () => void;
  failed: boolean;
}

const pages = ['旅程', '球隊', '羈絆', '戰績'] as const;

const LOOT_META: Record<LootKind, { icon: string; desc: string }> = {
  gym: { icon: '⚡', desc: '專屬池學新特技、屬性 +3，或領悟 220 招專屬演出（含抄球與火鍋）' },
  passive: { icon: '🧬', desc: '從 18 種個人被動技中 3 選 1 覺醒（單人最多裝備 3 項）' },
  scout: { icon: '🌟', desc: '免費 3 選 1 簽下自由球星，擴充陣容上限至 6 人' },
  duo: { icon: '🤝', desc: '兩名球員合練，羈絆 +3（大幅提升雙人合體技發動率！）・各 +15 XP' },
  event: { icon: '🎲', desc: '32 種街頭奇遇二選一，免費獲取被動技、神裝、特技或羈絆' },
  gear: { icon: '🎁', desc: '開啟免費神秘裝備箱（3 選 1），強化屬性並即時換色' },
  rest: { icon: '🛌', desc: '全隊休整恢復 −45 疲勞，每人再拿 +10 經驗' },
};

const MOVE_ICONS: Record<SignatureMoveKind, string> = {
  dunk: '💥',
  three: '🎯',
  cross: '⚡',
  pass: '🤝',
  steal: '💨',
  block: '🖐️',
};

const GOAL_SHORT = [
  '觸發 3 次特技互剋',
  '發動 1 次雙人合體技',
  '全隊完成 8 扣',
  '投進 3 顆三分',
  '送出 2 次火鍋',
  '替補拿 ≥ 4 分',
];

export function CareerView({ c, onChange, onExit, failed }: Props) {
  const [tab, setTab] = useState(0);
  const [previewMove, setPreviewMove] = useState<MovePreview | null>(null);
  const config = useMemo(() => (c.phase === 'watch' ? matchOptions(c) : null), [c]);
  const editable = ['prep', 'map', 'loot'].includes(c.phase);
  const update = (next: Career) => {
    onChange(next);
    if (c.phase !== next.phase) setTab(0);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [c.phase, tab]);

  if (config) {
    return (
      <MatchView
        config={config}
        onAbortToLocker={() => update({ ...c, phase: 'prep' })}
        onFinalWhistle={(result) => onChange(completeGame(c, result), true)}
        onFinishMatch={(result) => update(completeGame(c, result))}
      />
    );
  }

  const team = clubFor(c);
  const hideSidebarBond = c.phase === 'loot' && c.route?.loot === 'duo';

  return (
    <main className="cv">
      <header className="cv-top">
        <div className="cv-brand">
          <button type="button" className="cv-back" onClick={onExit} aria-label="儲存並回首頁">
            ‹ 首頁
          </button>
          <div>
            <span className="cv-label">STREET CAREER · {c.members.length}/{MAX_ROSTER}人</span>
            <b>{team.name}</b>
          </div>
        </div>
        <nav>
          {pages.map((page, n) => (
            <button
              type="button"
              key={n}
              className={n === tab ? 'active' : ''}
              aria-pressed={n === tab}
              onClick={() => setTab(n)}
            >
              {n === 0 && c.phase === 'recap'
                ? '賽後'
                : n === 0 && c.phase === 'loot'
                  ? '戰利品'
                  : page}
              {n === 1 && editable && c.members.some(levelUpPending) && <i />}
            </button>
          ))}
        </nav>
        <div className="cv-budget">
          <span>
            ★ {c.fame} <small>聲望</small>
          </span>
          <span>
            👥 {c.members.length}/{MAX_ROSTER}
          </span>
        </div>
      </header>

      {failed && (
        <div role="alert" className="cv-error">
          這個瀏覽器無法儲存進度，重新整理會失去本次變更。
        </div>
      )}

      {!!tab && (
        <button type="button" className="cv-link" onClick={() => setTab(0)}>
          ← 返回
          {c.phase === 'recap'
            ? '賽後結算'
            : c.phase === 'loot'
              ? '勝場戰利品'
              : c.phase === 'prep'
                ? '賽前整備'
                : '旅程'}
        </button>
      )}

      {tab === 1 ? (
        <Roster c={c} update={update} onPreviewMove={setPreviewMove} />
      ) : tab === 2 ? (
        <Bonds c={c} />
      ) : tab === 3 ? (
        <History c={c} />
      ) : c.phase === 'recap' ? (
        <Recap c={c} update={update} />
      ) : c.phase === 'end' ? (
        <SeasonEnd c={c} exit={onExit} />
      ) : (
        <>
          {c.phase === 'map' && <District c={c} />}
          {c.news && (
            <div role="status" className="cv-news">
              {c.news}
            </div>
          )}
          <div className="cv-split">
            <div className="cv-flow">
              {c.phase === 'map' ? (
                <MapScreen c={c} update={update} />
              ) : c.phase === 'loot' ? (
                <LootScreen c={c} update={update} onPreviewMove={setPreviewMove} />
              ) : (
                <Prep c={c} update={update} onOpenRoster={() => setTab(1)} />
              )}
            </div>
            <Lineup c={c} edit={() => setTab(1)} hideBond={hideSidebarBond} />
          </div>
        </>
      )}

      <footer>
        <span>
          街頭生涯 / 第 {c.log.length + (c.phase === 'end' || c.phase === 'recap' || c.phase === 'loot' ? 0 : 1)} / 30 戰
        </span>
        <span>{failed ? '儲存失敗' : '✓ 已自動儲存於本機'}</span>
      </footer>

      {previewMove && (
        <DunkGalleryModal initialMove={previewMove} onClose={() => setPreviewMove(null)} />
      )}
    </main>
  );
}

function MapScreen({ c, update }: TeamProps) {
  const boss = isBoss(c);
  return (
    <>
      <div className="cv-between">
        <h2>{boss ? '👑 街區霸主決戰' : '選擇要挑戰的對手（打贏即領戰利品！）'}</h2>
        <span className="cv-label">
          {boss
            ? `剩餘 ${c.lives} 次挑戰機會`
            : `本區第 ${c.beaten.length + 1} / ${GAMES_PER_CHAPTER} 戰`}
        </span>
      </div>
      <div className="cv-counter-rule">
        <span>⚡ 四向互剋</span>
        <b>🔥暴扣 ➔ 🎯遠射 ➔ 🛡️封鎖 ➔ ⚡技巧 ➔ 🔥暴扣</b>
      </div>
      <div className="cv-two">
        {routes(c).map((r, i) => {
          const opp = opponent(c, r);
          const ace = opp.starters[1];
          const aceInnate = getPlayerInnate(ace);
          const aceStars = ace.innateStars ?? 1;
          const meta = LOOT_META[r.loot];
          return (
            <article className={'cv-route ' + (r.elite ? 'elite' : '')} key={i}>
              <div className="cv-between">
                <span className="cv-label">MATCH 0{i + 1}</span>
                <span className="cv-diff-tag">
                  {boss ? '👑 霸主戰' : r.elite ? '🔥 菁英・全能力 +4' : '一般街頭賽'}
                </span>
              </div>

              <div className="cv-route-step">
                <span className="cv-step-num">① 先迎戰對手</span>
                <div className="cv-vs">
                  <PortraitCanvas player={ace} kit={opp.kit} size={46} />
                  <span style={{ minWidth: 0 }}>
                    <b>{opp.name}</b>
                    <small>
                      王牌 {ace.name} ({getPlayerOverall(ace)}) · {opp.subtitle}
                    </small>
                    <small style={{ color: aceInnate.color }}>
                      {aceInnate.icon} 天生技：{aceInnate.name} {starLabel(aceStars)}
                    </small>
                    <SkillBadges skills={getEquippedSkills(ace)} compact />
                  </span>
                </div>
              </div>

              <div className="cv-route-step">
                <span className="cv-step-num">② 勝場解鎖戰利品（全免費）</span>
                <div>
                  <h3>
                    {meta.icon} {LOOTS[r.loot]}
                  </h3>
                  <small>{meta.desc}</small>
                </div>
              </div>

              <div className="cv-prize">
                {boss && c.chapter === 4
                  ? '🏆 勝場獎勵：世界冠軍 ＋ 冠軍傳承'
                  : '🎁 贏球再選：邀請王牌 / 拜師學特技 / 搭檔合練 ＋ 上方戰利品'}
              </div>
              <button
                type="button"
                className="cv-solid cv-fill"
                onClick={() => update(enterRoute(c, i))}
              >
                ⚔️ 前往備戰 {opp.name} →
              </button>
            </article>
          );
        })}
      </div>
      <details>
        <summary>無金錢戰後領獎制、1–3★ 天生技與 18 種被動技說明</summary>
        <p>
          完全取消金錢、商店與徽章！每一戰先挑選對手開打，獲勝後先領散場 3 選 1（邀請王牌／拜師學特技／搭檔特訓），再進入對應的【勝場戰利品】免費強化！
        </p>
        <p>
          每位球員皆有獨一無二的【🌟天生技】，於 Lv.3 升至 ★★☆、Lv.6 升至滿星 ★★★；Lv.4 / Lv.7 與戰利品還可覺醒多達 3 項個人被動技能。搭檔羈絆越高，場上越常發動雙人合體必殺技！
        </p>
      </details>
    </>
  );
}

function LootScreen({ c, update, onPreviewMove }: TeamProps) {
  const [a, setA] = useState(c.members[0].data.id);
  const [b, setB] = useState(c.members[1].data.id);
  const [gymTab, setGymTab] = useState<'skill' | 'stat' | 'move'>('skill');
  const [moveKind, setMoveKind] = useState<SignatureMoveKind>('dunk');
  const [pendingRecruit, setPendingRecruit] = useState<string | null>(null);
  const [replaceIdx, setReplaceIdx] = useState(c.members.length - 1);

  const r = c.route!;
  const loot = r.loot;
  const p = player(c, a);
  const pIdx = c.members.findIndex((m) => m.data.id === a);
  const pEff = effective(p, pIdx >= 3 && pIdx < MAX_ROSTER);
  const card = EVENT_CARDS[r.event];
  const go = (choice: Partial<LootClaim> = {}) => update(claimLoot(c, { a, b, ...choice }));
  const skippable = loot === 'gear' || loot === 'scout';
  const skillOffers = loot === 'gym' ? gymSkillOffers(c, a) : [];
  const moveOffers = loot === 'gym' ? gymMoveOffers(c, a, moveKind) : [];
  const passiveOffers = loot === 'passive' ? passiveOffersFor(c, a, 9) : [];
  const rosterFull = c.members.length >= MAX_ROSTER;

  return (
    <section className="cv-panel cv-flow">
      <div className="cv-loot-banner">
        <span className="cv-label">
          🏆 VICTORY LOOT / 勝場戰利品・{LOOT_META[loot].icon} {LOOTS[loot]}
        </span>
        <small>擊敗 {opponent(c).name} 解鎖的免費獎勵！領取後自動進入下一戰選單</small>
      </div>
      <h2>{loot === 'event' ? card.title : `${LOOT_META[loot].icon} ${LOOTS[loot]}`}</h2>

      {loot === 'duo' && (
        <>
          <p>點擊下方兩位球員一起合練（兩人各 +15 經驗，搭檔羈絆 +3，雙人合體技更容易發動！）：</p>
          <SquadPicker c={c} mode="duo" selectedA={a} selectedB={b} onPickA={setA} onPickB={setB} />
          <BondLine c={c} link={pair(c, a, b)} details bonusPreview={3} />
          <button type="button" className="cv-solid" onClick={() => go()}>
            🤝 完成雙人合練，出發下一站 →
          </button>
        </>
      )}

      {loot === 'event' && (
        <>
          <p className="cv-story-text">{card.text}</p>
          {card.choices.some((v) => ['train', 'bond', 'skill', 'passive', 'gear'].includes(v.effect)) && (
            <>
              <small className="cv-picker-label">
                {card.choices.some((v) => v.effect === 'bond')
                  ? '點選參與本次奇遇的兩位球員：'
                  : '點選獲得本次奇遇獎勵的球員：'}
              </small>
              <SquadPicker
                c={c}
                mode={card.choices.some((v) => v.effect === 'bond') ? 'duo' : 'single'}
                selectedA={a}
                selectedB={b}
                onPickA={setA}
                onPickB={setB}
              />
            </>
          )}
          <div className="cv-event-choices">
            {card.choices.map((v, i) => (
              <button
                type="button"
                key={v.label}
                className="cv-option"
                onClick={() => go({ choice: i })}
              >
                <div className="cv-between">
                  <b>{v.label}</b>
                  <strong>
                    {['train', 'skill', 'passive', 'gear'].includes(v.effect) ? `${p.data.name} · ` : ''}
                    {EFFECTS[v.effect]}
                  </strong>
                </div>
                <small>{v.desc}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {loot === 'rest' && (
        <>
          <p>贏球後的秘境溫泉休整！全隊疲勞直接 −45，且每人額外 +10 經驗：</p>
          <div className="cv-rest-grid">
            {c.members.map((m) => (
              <div className="cv-rest-row" key={m.data.id}>
                <Photo c={c} m={m} size={36} />
                <div className="cv-rest-info">
                  <div className="cv-between">
                    <b>{m.data.name}</b>
                    <span className="c-mint">
                      疲勞 {m.fatigue} → {Math.max(0, m.fatigue - 45)}
                    </span>
                  </div>
                  <Meter value={Math.max(0, m.fatigue - 45)} max={100} color="var(--mint)" />
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="cv-solid" onClick={() => go()}>
            🛌 收下休整與經驗，出發下一站 →
          </button>
        </>
      )}

      {loot === 'passive' && (
        <>
          <small className="cv-picker-label">
            ① 點選要覺醒被動技能的球員（單人最多裝備 {MAX_PASSIVES} 項，滿額會覆蓋最早的一項）：
          </small>
          <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />
          <div className="cv-skill-offers">
            {passiveOffers.map((pid) => {
              const pDef = PASSIVE_SKILLS[pid];
              return (
                <div key={pid} className="cv-offer-card" style={{ borderColor: pDef.color }}>
                  <div className="cv-offer-head">
                    <span style={{ color: pDef.color, fontSize: 12, fontWeight: 900 }}>
                      {pDef.icon} {pDef.enName}
                    </span>
                  </div>
                  <b>{pDef.name}</b>
                  <small>{pDef.description}</small>
                  <div className="cv-offer-actions">
                    <button
                      type="button"
                      className="cv-learn-btn"
                      onClick={() => go({ passive: pid })}
                    >
                      讓 {p.data.name} 覺醒 →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {loot === 'gym' && (
        <>
          <small className="cv-picker-label">① 點選要特訓的球員：</small>
          <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />

          <div className="cv-subtabs cv-subtabs-3">
            <button
              type="button"
              className={gymTab === 'skill' ? 'active' : ''}
              onClick={() => setGymTab('skill')}
            >
              ⚡ 學新特技 (+12 XP)
            </button>
            <button
              type="button"
              className={gymTab === 'stat' ? 'active' : ''}
              onClick={() => setGymTab('stat')}
            >
              💪 屬性 +3 (+22 XP)
            </button>
            <button
              type="button"
              className={gymTab === 'move' ? 'active' : ''}
              onClick={() => setGymTab('move')}
            >
              🎬 220招演出 (試看)
            </button>
          </div>

          {gymTab === 'skill' ? (
            skillOffers.length > 0 ? (
              <div className="cv-flow">
                <small>
                  從 <b>{p.data.name}</b> 的專屬特技池挑選 1 招習得（目前共會 {p.learnedSkills.length} 招）：
                </small>
                <div className="cv-skill-offers">
                  {skillOffers.map((sid) => {
                    const sk = SKILL_META[sid];
                    const st = STYLE_META[sk.style];
                    return (
                      <div key={sid} className="cv-offer-card" style={{ borderColor: st.color }}>
                        <div className="cv-offer-head">
                          <span style={{ color: st.color, fontSize: 11, fontWeight: 900 }}>
                            {st.icon} {st.name}
                          </span>
                          <span className="cv-slot-beat">
                            剋 {STYLE_META[st.beats].icon}
                            {STYLE_META[st.beats].short}
                          </span>
                        </div>
                        <b>{sk.name}</b>
                        <small>{sk.shortDesc}</small>
                        <div className="cv-offer-actions">
                          <button
                            type="button"
                            className="cv-learn-btn"
                            onClick={() => go({ skill: sid })}
                          >
                            讓 {p.data.name} 學會 →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p>這名球員已學會全部 16 種特技！可切換分頁強化屬性或學習專屬演出。</p>
            )
          ) : gymTab === 'stat' ? (
            <div className="cv-stat-grid">
              {statKeys.map((k) => {
                const cur = p.data.stats[k];
                const after = Math.min(99, cur + 3);
                return (
                  <button
                    type="button"
                    key={k}
                    disabled={cur >= 99}
                    className="cv-stat-card"
                    onClick={() => go({ stat: k })}
                  >
                    <div className="cv-between">
                      <b>{STATS[k]}</b>
                      <span className="c-mint">
                        {cur} → {after}
                      </span>
                    </div>
                    <Meter value={after} color="var(--mint)" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="cv-flow">
              <div className="cv-pills">
                {(Object.keys(MOVE_NAMES) as SignatureMoveKind[]).map((k) => (
                  <button
                    type="button"
                    key={k}
                    className={moveKind === k ? 'active' : ''}
                    onClick={() => setMoveKind(k)}
                  >
                    {MOVE_ICONS[k]} {MOVE_NAMES[k]}
                  </button>
                ))}
              </div>
              <div className="cv-move-offers">
                {moveOffers.map((offer) => {
                  const def = SIGNATURES[offer.kind][offer.id - 1];
                  return (
                    <div key={offer.id} className="cv-offer-card">
                      <div className="cv-offer-head">
                        <span className="cv-label">{def.code}</span>
                        <span className={`cv-tier tier-${def.tier}`}>{def.tier.toUpperCase()}</span>
                      </div>
                      <b>{def.name}</b>
                      <small>{def.enName}</small>
                      <div className="cv-offer-actions">
                        {onPreviewMove && (
                          <button
                            type="button"
                            className="cv-preview-btn"
                            onClick={() => onPreviewMove(offer)}
                          >
                            ▶ 試看動畫
                          </button>
                        )}
                        <button
                          type="button"
                          className="cv-learn-btn"
                          onClick={() => go({ move: offer.kind, moveId: offer.id })}
                        >
                          讓 {p.data.name} 學會 →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {loot === 'gear' && (
        <>
          <div className="cv-between">
            <small>① 點選要穿戴神裝的球員（全免費戰利品，穿戴後立即變換球鞋／護具顏色！）：</small>
            <span className="c-mint">🎁 3 選 1 免費開箱</span>
          </div>
          <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />
          <div className="cv-skill-offers">
            {r.gearDrops.map((gearIdx) => {
              const item = GEAR[gearIdx];
              if (!item) return null;
              const equipped = p.gear === gearIdx;
              const baseMain = pEff.stats[item.stat];
              return (
                <button
                  type="button"
                  key={gearIdx}
                  className={`cv-gear-card ${equipped ? 'equipped' : ''}`}
                  disabled={equipped}
                  onClick={() => go({ gear: gearIdx })}
                >
                  <div className="cv-between">
                    <b style={{ color: item.color }}>● {item.name}</b>
                    <span className="c-mint">{equipped ? '已裝備' : '免費領取'}</span>
                  </div>
                  <div className="cv-gear-bonus">
                    {STATS[item.stat]} +{item.value} ({baseMain}→{Math.min(99, baseMain + item.value)})
                    {item.subStat && item.subValue ? ` · ${STATS[item.subStat]} +${item.subValue}` : ''}
                  </div>
                  <small>{item.desc}</small>
                </button>
              );
            })}
          </div>
        </>
      )}

      {loot === 'scout' && (
        <>
          <div className="cv-between">
            <p>勝場免費招募！從下方 3 位自由球星任選 1 位免費簽約加盟：</p>
            <span className="c-mint">
              目前陣容 {c.members.length} / {MAX_ROSTER} 人
            </span>
          </div>
          {pendingRecruit && rosterFull ? (
            <div className="cv-flow">
              <div className="cv-upgrade-box">
                <h3>
                  陣容已達 6 人上限：請選擇要由「{DRAFT_POOL.find((m) => m.id === pendingRecruit)?.name}」頂替的球員
                </h3>
                <SquadPicker
                  c={c}
                  mode="single"
                  selectedA={c.members[replaceIdx]?.data.id ?? c.members[0].data.id}
                  onPickA={(id) => {
                    const idx = c.members.findIndex((m) => m.data.id === id);
                    if (idx >= 0) setReplaceIdx(idx);
                  }}
                />
                <div className="cv-two">
                  <button type="button" className="cv-option" onClick={() => setPendingRecruit(null)}>
                    ← 重選自由球員
                  </button>
                  <button
                    type="button"
                    className="cv-solid"
                    onClick={() => go({ recruit: pendingRecruit, replaceMember: replaceIdx })}
                  >
                    確認頂替 {c.members[replaceIdx]?.data.name} →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="cv-flow">
              {r.recruits
                .map((id) => DRAFT_POOL.find((m) => m.id === id)!)
                .filter(Boolean)
                .map((m) => {
                  const inn = getPlayerInnate(m);
                  const poolIcons = getPlayerSkillPool(m)
                    .slice(0, 5)
                    .map((sid) => `${STYLE_META[SKILL_META[sid].style].icon}${SKILL_META[sid].name.slice(0, 2)}`)
                    .join(' · ');
                  return (
                    <button
                      type="button"
                      className="cv-option"
                      key={m.id}
                      onClick={() => {
                        if (rosterFull) setPendingRecruit(m.id);
                        else go({ recruit: m.id });
                      }}
                    >
                      <span className="cv-vs">
                        <PortraitCanvas player={m} kit={clubFor(c).kit} size={48} />
                        <span style={{ minWidth: 0 }}>
                          <b>
                            {m.name}「{m.nickname}」 · {m.role} · OVR {getPlayerOverall(m)}
                          </b>
                          <small style={{ color: inn.color }}>
                            {inn.icon} 天生技：{inn.name}（{inn.desc1}）
                          </small>
                          <SkillBadges skills={getEquippedSkills(m)} />
                          <small>專屬可學池：{poolIcons}</small>
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>
          )}
        </>
      )}

      {skippable && (
        <button type="button" className="cv-link" onClick={() => go({ skip: true })}>
          略過此戰利品，直接前往下一站 →
        </button>
      )}
    </section>
  );
}

function Prep({
  c,
  update,
  onOpenRoster,
}: {
  c: Career;
  update: (c: Career) => void;
  onOpenRoster: () => void;
}) {
  const [selectedLane, setSelectedLane] = useState<number | null>(null);
  const opp = opponent(c);
  const club = clubFor(c);
  const starters = c.members.slice(0, 3).map((m) => effective(m));
  const bench = c.members.slice(3, MAX_ROSTER).map((m) => effective(m, true));
  const myAvg = Math.round(starters.reduce((sum, m) => sum + getPlayerOverall(m), 0) / starters.length);
  const oppAvg = Math.round(opp.starters.reduce((sum, m) => sum + getPlayerOverall(m), 0) / opp.starters.length);
  const lootMeta = LOOT_META[c.route!.loot];

  const handleQuickSwap = (idx: number) => {
    if (selectedLane === null) {
      setSelectedLane(idx);
      return;
    }
    if (selectedLane === idx) {
      setSelectedLane(null);
      return;
    }
    update(swap(c, selectedLane, idx));
    setSelectedLane(null);
  };

  return (
    <section className="cv-panel cv-flow">
      <div className="cv-between">
        <span className="cv-label">
          GAME {String(c.log.length + 1).padStart(2, '0')} / 30 · 賽前整備
        </span>
        <small>🏀 {opp.courtName}</small>
      </div>

      <div className="cv-loot-preview-bar">
        <span>
          🏆 本戰勝場解鎖：<b>{lootMeta.icon} {LOOTS[c.route!.loot]}</b>
        </span>
        <small>{lootMeta.desc}</small>
      </div>

      {/* ① Interactive 3v3 Skill-Counter Matchup Radar */}
      <div className="cv-flow">
        <div className="cv-between">
          <h3>① 3v3 特技互剋對位（點擊我方球員直接換位！）</h3>
          <button type="button" className="cv-link" onClick={onOpenRoster}>
            ⚡ 換裝特技 →
          </button>
        </div>

        <div className="cv-counter-rule">
          <span>
            {club.name} <b className="c-mint">均 {myAvg}</b> vs {opp.name}
            {c.route!.elite ? '·菁英' : ''} <b className="c-gold">均 {oppAvg}</b>
          </span>
          <b>🔥暴扣 ➔ 🎯遠射 ➔ 🛡️封鎖 ➔ ⚡技巧 ➔ 🔥暴扣</b>
        </div>

        {selectedLane !== null && (
          <div className="cv-swap-guide" role="status">
            ⇄ 已選取 <b>{c.members[selectedLane]?.data.name}</b> — 再點任一先發對位或下方板凳即可秒換！
          </div>
        )}

        <div className="cv-lane-grid">
          {[0, 1, 2].map((lane) => {
            const myM = c.members[lane];
            const myEff = starters[lane];
            const oppP = opp.starters[lane];
            const adv = evaluateMatchupAdvantage(myEff, oppP);
            const verdict =
              adv.score > 0
                ? { cls: 'win', text: '🟢 技壓剋制' }
                : adv.score < 0
                  ? { cls: 'lose', text: '🔴 遭到剋制' }
                  : { cls: 'even', text: '⚖️ 勢均力敵' };
            return (
              <div key={lane} className={`cv-lane-row ${verdict.cls}`}>
                <button
                  type="button"
                  className={`cv-lane-card mine ${selectedLane === lane ? 'selected' : ''}`}
                  onClick={() => handleQuickSwap(lane)}
                >
                  <PortraitCanvas player={myEff} kit={club.kit} size={40} />
                  <div className="cv-lane-info">
                    <div className="cv-lane-top">
                      <span className="cv-lane-num">{lane + 1}號</span>
                      <b>{myM.data.name}</b>
                      <em style={{ fontSize: 10 }}>{starLabel(innateStars(myM))}</em>
                      <small style={{ display: 'inline', color: 'var(--gold)' }}>
                        {getPlayerOverall(myEff)}
                      </small>
                    </div>
                    <SkillBadges skills={getEquippedSkills(myEff)} compact />
                  </div>
                </button>

                <div className={`cv-lane-verdict ${verdict.cls}`}>{verdict.text}</div>

                <div className="cv-lane-card away">
                  <div className="cv-lane-info away">
                    <div className="cv-lane-top away">
                      <small style={{ display: 'inline', color: 'var(--gold)' }}>
                        {getPlayerOverall(oppP)}
                      </small>
                      <em style={{ fontSize: 10 }}>{starLabel(oppP.innateStars ?? 1)}</em>
                      <b>{oppP.name}</b>
                    </div>
                    <SkillBadges skills={getEquippedSkills(oppP)} compact />
                  </div>
                  <PortraitCanvas player={oppP} kit={opp.kit} size={40} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bench quick-swap strip */}
        {bench.length > 0 && (
          <div className="cv-prep-bench">
            <small className="cv-picker-label">
              板凳替補（點任一位可與上方先發互換搶佔剋制優勢）：
            </small>
            <div className="cv-prep-bench-row">
              {c.members.slice(3, MAX_ROSTER).map((bm, offset) => {
                const idx = 3 + offset;
                const eff = bench[offset];
                return (
                  <button
                    type="button"
                    key={bm.data.id}
                    className={`cv-prep-bench-chip ${selectedLane === idx ? 'selected' : ''}`}
                    onClick={() => handleQuickSwap(idx)}
                  >
                    <PortraitCanvas player={eff} kit={club.kit} size={32} />
                    <span>
                      <b>
                        {bm.data.name} <small style={{ display: 'inline' }}>Lv.{level(bm)}</small>
                      </b>
                      <SkillBadges skills={getEquippedSkills(eff)} compact />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="cv-scout-note">💡 剋制情報：{opp.styleNote}</div>

      {/* ② 11-Point Auto-Rotation */}
      {bench.length > 0 ? (
        <Rotation
          starters={starters}
          bench={bench}
          kit={club.kit}
          plan={c.rotation}
          heading="② 11 分自動輪替（任一隊達 11 分死球換人）"
          onChange={(rotation) =>
            update({ ...c, rotation, goal: !rotation && c.goal === 5 ? 0 : c.goal })
          }
        />
      ) : (
        <div className="cv-empty-bench">
          ② 11 分自動輪替：目前為 <b>3 人草創陣容</b>，贏球簽下第 4 位隊員後自動解鎖！
        </div>
      )}

      {/* ③ 6 Challenge Goal Cards */}
      <div>
        <div className="cv-between" style={{ marginBottom: 8 }}>
          <h3>③ 本場加碼挑戰</h3>
          <small className="c-gold">達成額外 +25 聲望・+8 經驗</small>
        </div>
        <div className="cv-goal-grid">
          {GOALS.map((g, i) => {
            const locked = i === 5 && !c.rotation;
            return (
              <button
                type="button"
                key={g.name}
                disabled={locked}
                className={`cv-goal-card ${c.goal === i ? 'active' : ''}`}
                onClick={() => update({ ...c, goal: i })}
              >
                <b>{g.name}</b>
                <small>{locked ? '需先排 11 分輪替' : GOAL_SHORT[i]}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="cv-action">
        <button type="button" className="cv-solid cv-fill" onClick={() => update(kickoff(c))}>
          🏀 開球觀賽！TIP OFF
        </button>
      </div>
    </section>
  );
}

function Recap({ c, update }: { c: Career; update: (c: Career) => void }) {
  const [a, setA] = useState(c.members[0].data.id);
  const [b, setB] = useState(c.members[1].data.id);
  const [replaceMember, setReplaceMember] = useState(c.members.length - 1);
  const log = c.log.at(-1)!;
  const r = c.report!;
  const opp = getOpponent(c.chapter, log.opponent);
  const ace = opp.starters[1];
  const aceInnate = getPlayerInnate(ace);
  const aceSkills = getEquippedSkills(ace);
  const final = log.won && isBoss(c) && c.chapter === 4;
  const offer = log.won && !final;
  const aceAlreadyOwned = c.members.some((m) => m.data.id === ace.id);
  const [reward, setReward] = useState<Reward['kind']>(
    !aceAlreadyOwned && c.members.length < MAX_ROSTER ? 'invite' : 'duo',
  );

  const rosterFull = c.members.length >= MAX_ROSTER;
  const targetMember = player(c, a);
  const mentorSkill = aceSkills.find((s) => !targetMember.learnedSkills.includes(s)) ?? ace.skill;
  const mentorAlreadyKnowsAll = aceSkills.every((s) => targetMember.learnedSkills.includes(s));
  const nextLoot = c.route ? LOOT_META[c.route.loot] : null;

  return (
    <>
      <div className="cv-panel cv-score">
        <div>
          <div className="cv-label">
            {log.won ? 'VICTORY' : 'FULL TIME'} / 第 {c.log.length} / 30 戰
          </div>
          <h2>
            {clubFor(c).name} <em>{log.your} – {log.their}</em> {opp.name}
          </h2>
          <p>
            本場 MVP：{r.result.mvpName} · ⚡ 特技互剋 {r.result.stats.homeCounters} 次 · 🔥 雙人技{' '}
            {r.result.stats.homeDuoCombos} 次 · {log.goal} ({r.goalValue}/{GOALS[c.goal].target}){' '}
            {r.achieved ? '✓ 挑戰成功' : '未達標'}
          </p>
        </div>
        <strong>＋{r.fame} 聲望</strong>
      </div>

      <div className="cv-split">
        <div className="cv-flow">
          <section className="cv-panel">
            <h2>球員成長與天生技升星</h2>
            {r.growth.map((g) => {
              const p = player(c, g.id);
              const line = r.result.box?.find((l) => l.id === g.id);
              const starsNow = innateStars(p);
              const starUp = starsNow > g.starsBefore;
              return (
                <div key={g.id} className="cv-person">
                  <Photo c={c} m={p} size={42} />
                  <span>
                    <b>
                      {p.data.name} {level(p) > g.before && <em>★ 升級!</em>}{' '}
                      {starUp && <em style={{ color: '#64efc4' }}>🌟 天生技 {starLabel(starsNow)}!</em>}
                    </b>
                    <small>
                      {line?.points ?? 0} 分 · {line?.assists ?? 0} 助 · {line?.rebounds ?? 0} 板 · {line?.blocks ?? 0}{' '}
                      鍋 · {line?.steals ?? 0} 抄
                    </small>
                  </span>
                  <span>
                    <b className="c-gold">Lv.{level(p)}</b>
                    <small>{g.xp ? '+' + g.xp + ' XP' : 'MAX'}</small>
                  </span>
                </div>
              );
            })}
            <p className="cv-footnote">未上場替補獲得 9 經驗，輪休球員恢復 28 疲勞。</p>
          </section>

          <section className="cv-panel cv-flow">
            <h2>搭檔默契</h2>
            {r.pairs.map((g) => {
              const l = c.bonds[g.key];
              const lv = rank(l.xp);
              return (
                <div key={g.key} className="cv-between">
                  <span>
                    <b>
                      {player(c, l.a).data.name} × {player(c, l.b).data.name}
                    </b>
                    <small>
                      {lv > g.before ? '★ 羈絆提升 · ' : ''}
                      {BOND_RANKS[lv]}（共戰 {l.games} 場）
                    </small>
                  </span>
                  <strong className="c-mint">♥ +{g.xp}</strong>
                </div>
              );
            })}
            {r.result.highlights.length > 0 && (
              <details>
                <summary>回看本場關鍵球</summary>
                {r.result.highlights.map((h, i) => (
                  <p key={i}>{h.text}</p>
                ))}
              </details>
            )}
          </section>
        </div>

        <section className="cv-panel cv-flow">
          {offer ? (
            <>
              <h2>① 散場首獎（3 選 1）</h2>
              <div className="cv-tactic-grid cols-3">
                {(
                  [
                    ['invite', '🌟 免費邀王牌', aceAlreadyOwned ? '已在陣中' : `簽下 ${ace.name}`],
                    ['mentor', '⚡ 拜師學特技', `學 ${SKILL_META[mentorSkill].name}`],
                    ['duo', '🤝 搭檔特訓', '羈絆 +3・各 +16 XP'],
                  ] as const
                ).map(([k, title, sub]) => (
                  <button
                    type="button"
                    key={k}
                    disabled={k === 'invite' && aceAlreadyOwned}
                    className={`cv-tactic-card ${reward === k ? 'active' : ''}`}
                    onClick={() => setReward(k)}
                  >
                    <b>{title}</b>
                    <small>{sub}</small>
                  </button>
                ))}
              </div>

              {(reward === 'invite' || reward === 'mentor') && (
                <div className="cv-vs cv-ace-card">
                  <PortraitCanvas player={ace} kit={opp.kit} size={50} />
                  <span style={{ minWidth: 0 }}>
                    <b>
                      {ace.name}「{ace.nickname}」 · {ace.role} · OVR {getPlayerOverall(ace)}
                    </b>
                    <small style={{ color: aceInnate.color }}>
                      {aceInnate.icon} 天生技：{aceInnate.name}（{aceInnate.desc1}）
                    </small>
                    <SkillBadges skills={aceSkills} />
                  </span>
                </div>
              )}

              {reward === 'duo' && (
                <>
                  <SquadPicker c={c} mode="duo" selectedA={a} selectedB={b} onPickA={setA} onPickB={setB} />
                  <BondLine c={c} link={pair(c, a, b)} bonusPreview={3} />
                </>
              )}

              {reward === 'invite' && (
                <>
                  <p>{ace.bio}</p>
                  {rosterFull ? (
                    <div className="cv-flow">
                      <small className="cv-picker-label">
                        陣容已滿 {MAX_ROSTER} 人，請點選要被 {ace.name} 頂替的隊員：
                      </small>
                      <SquadPicker
                        c={c}
                        mode="single"
                        selectedA={c.members[replaceMember]?.data.id ?? c.members[0].data.id}
                        onPickA={(id) => {
                          const idx = c.members.findIndex((m) => m.data.id === id);
                          if (idx >= 0) setReplaceMember(idx);
                        }}
                      />
                    </div>
                  ) : (
                    <p className="c-mint">
                      免費加盟！將成為第 {c.members.length + 1} / {MAX_ROSTER} 位正式球員！
                    </p>
                  )}
                </>
              )}

              {reward === 'mentor' && (
                <>
                  <small className="cv-picker-label">點選要向 {ace.name} 拜師學習特技的球員：</small>
                  <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />
                  <p>
                    {mentorAlreadyKnowsAll ? (
                      <span className="c-warn">
                        {targetMember.data.name} 已學會 {ace.name} 的全部特技，請改選其他隊員。
                      </span>
                    ) : (
                      <>
                        讓 <b>{targetMember.data.name}</b> 額外習得並收錄【
                        <b>{SKILL_META[mentorSkill].name}</b>】（可在球隊頁隨時切換裝備！）。
                      </>
                    )}
                  </p>
                </>
              )}

              {nextLoot && c.route && (
                <div className="cv-loot-preview-bar">
                  <span>
                    ② 接著領取勝場戰利品：<b>{nextLoot.icon} {LOOTS[c.route.loot]}</b>
                  </span>
                  <small>{nextLoot.desc}</small>
                </div>
              )}
            </>
          ) : (
            <>
              <h2>
                {final
                  ? '🏆 捧起世界冠軍盃！'
                  : isBoss(c)
                    ? c.lives > 1
                      ? '準備再戰霸主'
                      : '本季征程落幕'
                    : '休整後繼續出發'}
              </h2>
              <p>
                {final
                  ? '球隊征服 5 大街區 30 戰奪下總冠軍！下次開啟新生涯將解鎖「冠軍傳承」。'
                  : isBoss(c)
                    ? '這一區的霸主守住了王座。調整特技對位與被動搭配後再戰！'
                    : '本場失利無法開啟勝場戰利品，但全隊自動恢復 15 疲勞，經驗與羈絆完整保留！'}
              </p>
            </>
          )}
          <button
            type="button"
            className="cv-solid cv-fill"
            disabled={
              offer &&
              ((reward === 'mentor' && mentorAlreadyKnowsAll) || (reward === 'invite' && aceAlreadyOwned))
            }
            onClick={() =>
              update(
                resolveReport(c, {
                  kind: reward,
                  a,
                  b,
                  replaceMember: rosterFull ? replaceMember : undefined,
                }),
              )
            }
          >
            {final || (!log.won && isBoss(c) && c.lives === 1)
              ? '查看賽季總結'
              : offer && c.route && nextLoot
                ? `🎁 領取勝場戰利品：${nextLoot.icon} ${LOOTS[c.route.loot]} →`
                : '返回街區繼續出發 →'}
          </button>
        </section>
      </div>
    </>
  );
}

function SeasonEnd({ c, exit }: { c: Career; exit: () => void }) {
  const top = pairs(c)[0];
  const leader = [...c.members].sort((a, b) => b.points - a.points)[0];
  const awards = seasonAwards(c);
  return (
    <>
      <District c={c} />
      <section className="cv-panel cv-flow">
        <div className="cv-label">SEASON FINALE</div>
        <h1>
          {clubFor(c).name} · {c.champion ? '🏆 世界冠軍' : `止步第 ${c.chapter + 1} 區`}
        </h1>
        <p>
          {c.champion
            ? '開啟新生涯時，開隊前兩位先發直接擁有一階羈絆「冠軍傳承」。'
            : '球隊已用完三次霸主挑戰機會，期待下季捲土重來！'}
        </p>
        {awards.length > 0 && (
          <div className="cv-awards-grid">
            {awards.map((a) => (
              <div key={a.title} className="cv-award-chip">
                <span>{a.icon}</span>
                <div>
                  <b>{a.title}</b>
                  <small>{a.desc}</small>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="cv-two">
          <div className="cv-note">
            <h3>得分王</h3>
            <div className="cv-id">
              <Photo c={c} m={leader} size={58} />
              <b>{leader.data.name}</b>
              <strong>{leader.points} 分</strong>
            </div>
          </div>
          {top && (
            <div>
              <h3>最佳搭檔</h3>
              <BondLine c={c} link={top} details />
            </div>
          )}
        </div>
        <button type="button" className="cv-solid" onClick={exit}>
          回到首頁
        </button>
      </section>
      <History c={c} />
    </>
  );
}
