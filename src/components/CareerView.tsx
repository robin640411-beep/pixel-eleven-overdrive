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
  SquadPicker,
  type MovePreview,
  type TeamProps,
} from './CareerTeam';
import { SKILL_META, TACTIC_META, getPlayerOverall } from '../game/data/formations';
import { RELICS } from '../game/data/relics';
import { DRAFT_POOL } from '../game/data/roster';
import { EVENT_CARDS } from '../game/tour';
import type { RelicId, TacticStyle } from '../game/types';
import {
  BOND_RANKS,
  EFFECTS,
  GEAR,
  GOALS,
  MOVE_NAMES,
  SIGNATURES,
  STATS,
  STOPS,
  clubFor,
  completeGame,
  effective,
  enterRoute,
  fameDiscount,
  getOpponent,
  gymMoveOffers,
  isBoss,
  kickoff,
  level,
  levelUpPending,
  matchOptions,
  opponent,
  pair,
  pairs,
  player,
  price,
  rank,
  resolveReport,
  routes,
  seasonAwards,
  statKeys,
  visit,
  type Career,
  type Reward,
  type Visit,
} from '../game/career';
import '../styles/career.css';

interface Props {
  c: Career;
  onChange: (current: Career, checkpointOnly?: boolean) => void;
  onExit: () => void;
  failed: boolean;
}

const pages = ['旅程', '球隊', '羈絆', '戰績'] as const;

const STOP_META = {
  duo: { icon: '🤝', desc: '兩名球員合練，羈絆 +3・經驗 +10' },
  event: { icon: '🎲', desc: '街頭小故事，二選一拿特殊獎勵' },
  rest: { icon: '🛌', desc: '全員休整放鬆，疲勞直接 −45' },
  gym: { icon: '🏋️', desc: '專項能力 +3，或 3 選 1 學招牌招式' },
  scout: { icon: '🌟', desc: '3 選 1 簽約自由球員補強深度' },
  shop: { icon: '👟', desc: '8 件街球神裝，強化數值並換色' },
};

const TACTIC_DESC: Record<TacticStyle, string> = {
  pick_roll: '中鋒設牆・空接暴扣',
  iso_hero: '王牌單挑・腳踝終結',
  splash_three: '全員拉開・外線三分雨',
  lockdown_d: '高壓抄截・禁區大帽',
};

const GOAL_SHORT = [
  '全隊完成 8 扣',
  '投進 3 顆三分',
  '送出 2 次火鍋',
  '3 人各 ≥ 4 分',
  '搭檔互助 3 次',
  '替補拿 ≥ 4 分',
];

export function CareerView({ c, onChange, onExit, failed }: Props) {
  const [tab, setTab] = useState(0);
  const [previewMove, setPreviewMove] = useState<MovePreview | null>(null);
  const config = useMemo(() => (c.phase === 'watch' ? matchOptions(c) : null), [c]);
  const editable = ['prep', 'map', 'stop'].includes(c.phase);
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
        finishLabel="查看成長與羈絆 →"
        onAbortToLocker={() => update({ ...c, phase: 'prep' })}
        onFinalWhistle={(result) => onChange(completeGame(c, result), true)}
        onFinishMatch={(result) => update(completeGame(c, result))}
      />
    );
  }

  const team = clubFor(c);
  const hideSidebarBond = c.phase === 'stop' && c.route?.stop === 'duo';

  return (
    <main className="cv">
      <header className="cv-top">
        <div className="cv-brand">
          <button type="button" className="cv-back" onClick={onExit} aria-label="儲存並回首頁">
            ‹ 首頁
          </button>
          <div>
            <span className="cv-label">STREET CAREER</span>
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
              {n === 0 && c.phase === 'recap' ? '賽後' : page}
              {n === 1 && editable && c.members.some(levelUpPending) && <i />}
            </button>
          ))}
        </nav>
        <div className="cv-budget">
          <span>＄ {c.money}</span>
          <span>
            ★ {c.fame} <small>聲望</small>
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
          ← 返回{c.phase === 'recap' ? '賽後結算' : c.phase === 'prep' ? '賽前整備' : '旅程'}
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
              ) : c.phase === 'stop' ? (
                <StopScreen c={c} update={update} onPreviewMove={setPreviewMove} />
              ) : (
                <Prep c={c} update={update} />
              )}
            </div>
            <Lineup c={c} edit={() => setTab(1)} hideBond={hideSidebarBond} />
          </div>
        </>
      )}

      <footer>
        <span>
          街頭生涯 / 第 {c.log.length + (c.phase === 'end' || c.phase === 'recap' ? 0 : 1)} 戰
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
        <h2>{boss ? '👑 街區霸主決戰' : '選擇下一站路線'}</h2>
        <span className="cv-label">
          {boss ? `剩餘 ${c.lives} 次挑戰機會` : `本區第 ${c.beaten.length + 1} / 4 戰`}
        </span>
      </div>
      <div className="cv-two">
        {routes(c).map((r, i) => {
          const opp = opponent(c, r);
          const ace = opp.starters[1];
          const meta = STOP_META[r.stop];
          return (
            <article className={'cv-route ' + (r.elite ? 'elite' : '')} key={i}>
              <div className="cv-between">
                <span className="cv-label">ROUTE 0{i + 1}</span>
                <span className="cv-diff-tag">
                  {boss ? '👑 霸主戰' : r.elite ? '🔥 菁英・全能力 +5' : '一般街頭賽'}
                </span>
              </div>

              <div className="cv-route-step">
                <span className="cv-step-num">① 先整備</span>
                <div>
                  <h3>
                    {meta.icon} {STOPS[r.stop]}
                  </h3>
                  <small>{meta.desc}</small>
                </div>
              </div>

              <div className="cv-route-step">
                <span className="cv-step-num">② 再迎戰</span>
                <div className="cv-vs">
                  <PortraitCanvas player={ace} kit={opp.kit} size={44} />
                  <span>
                    <b>{opp.name}</b>
                    <small>
                      王牌 {ace.name} ({getPlayerOverall(ace)}) · {opp.subtitle}
                    </small>
                  </span>
                </div>
              </div>

              <div className="cv-prize">
                {boss && c.chapter === 4
                  ? '🏆 勝場獎勵：世界冠軍 ＋ 冠軍傳承'
                  : boss || r.elite
                    ? '🎁 勝場獎勵：＄110 ＋ 戰術徽章 3 選 1'
                    : '🎁 勝場獎勵：＄65 ＋ 25 聲望'}
              </div>
              <button
                type="button"
                className="cv-solid cv-fill"
                onClick={() => update(enterRoute(c, i))}
              >
                前往 {meta.icon} {STOPS[r.stop]} →
              </button>
            </article>
          );
        })}
      </div>
      <details>
        <summary>街區賽制與聲望折扣說明</summary>
        <p>
          每區先打 3 場街頭賽（輸球也能拿經驗推進），第 4 戰須擊敗街區霸主（每區 3 次挑戰機會）。打通 5 區即稱霸世界之巔！
        </p>
        <p>聲望每累積 100 點，商店、招募與賽前加練享 5% 折扣（上限 30%）。</p>
      </details>
    </>
  );
}

function StopScreen({ c, update, onPreviewMove }: TeamProps) {
  const [a, setA] = useState(c.members[0].data.id);
  const [b, setB] = useState(c.members[1].data.id);
  const [gymTab, setGymTab] = useState<'stat' | 'move'>('stat');
  const [moveKind, setMoveKind] = useState<keyof typeof MOVE_NAMES>('dunk');

  const r = c.route!;
  const stop = r.stop;
  const p = player(c, a);
  const pIdx = c.members.findIndex((m) => m.data.id === a);
  const pEff = effective(p, pIdx >= 3 && pIdx < 6);
  const card = EVENT_CARDS[r.event];
  const go = (choice: Partial<Visit> = {}) => update(visit(c, { a, b, ...choice }));
  const stopChoice = stop === 'shop' || stop === 'scout';
  const moveOffers = stop === 'gym' ? gymMoveOffers(c, a, moveKind) : [];

  return (
    <section className="cv-panel cv-flow">
      <div className="cv-between">
        <span className="cv-label">
          PIT STOP / {STOP_META[stop].icon} {STOPS[stop]}
        </span>
        <small>下一戰：{opponent(c).name}</small>
      </div>
      <h2>{stop === 'event' ? card.title : STOPS[stop]}</h2>

      {stop === 'duo' && (
        <>
          <p>點擊下方兩位球員一起加練（兩人各 +10 經驗，搭檔羈絆 +3）：</p>
          <SquadPicker c={c} mode="duo" selectedA={a} selectedB={b} onPickA={setA} onPickB={setB} />
          <BondLine c={c} link={pair(c, a, b)} details bonusPreview={3} />
          <button type="button" className="cv-solid" onClick={() => go()}>
            🤝 開始雙人合練 →
          </button>
        </>
      )}

      {stop === 'event' && (
        <>
          <p className="cv-story-text">{card.text}</p>
          {card.choices.some((v) => ['train', 'bond', 'skill'].includes(v.effect)) && (
            <>
              <small className="cv-picker-label">
                {card.choices.some((v) => v.effect === 'bond')
                  ? '點選參與本次事件的兩位球員：'
                  : '點選獲得個人訓練／招式的球員：'}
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
                    {['train', 'skill'].includes(v.effect) ? `${p.data.name} · ` : ''}
                    {EFFECTS[v.effect]}
                  </strong>
                </div>
                <small>{v.desc}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {stop === 'rest' && (
        <>
          <p>球鞋晾在鐵網上，今晚全隊好好伸展休息！全員疲勞直接下降 45 點：</p>
          <div className="cv-rest-grid">
            {c.members.slice(0, 6).map((m) => (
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
            🛌 全隊休整完畢 →
          </button>
        </>
      )}

      {stop === 'gym' && (
        <>
          <small className="cv-picker-label">① 點選要特訓的球員：</small>
          <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />

          <div className="cv-subtabs">
            <button
              type="button"
              className={gymTab === 'stat' ? 'active' : ''}
              onClick={() => setGymTab('stat')}
            >
              💪 屬性特訓 (+3 屬性・+18 XP)
            </button>
            <button
              type="button"
              className={gymTab === 'move' ? 'active' : ''}
              onClick={() => setGymTab('move')}
            >
              ⚡ 學招牌招式（3 選 1・可試看）
            </button>
          </div>

          {gymTab === 'stat' ? (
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
                {(Object.keys(MOVE_NAMES) as (keyof typeof MOVE_NAMES)[]).map((k) => (
                  <button
                    type="button"
                    key={k}
                    className={moveKind === k ? 'active' : ''}
                    onClick={() => setMoveKind(k)}
                  >
                    {k === 'dunk' ? '💥 ' : k === 'three' ? '🎯 ' : k === 'cross' ? '⚡ ' : '🤝 '}
                    {MOVE_NAMES[k]}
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

      {stop === 'shop' && (
        <>
          <div className="cv-between">
            <small>① 點選要穿戴裝備的球員（會直接變換球鞋／護具顏色！）</small>
            <span className="c-mint">
              {fameDiscount(c) > 0 ? `聲望折扣 −${fameDiscount(c)}%` : `資金 ＄${c.money}`}
            </span>
          </div>
          <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />
          <div className="cv-gear-grid">
            {GEAR.map((item, i) => {
              const cost = price(c, item.price);
              const equipped = p.gear === i;
              const disabled = cost > c.money || equipped;
              const baseMain = pEff.stats[item.stat];
              return (
                <button
                  type="button"
                  key={item.name}
                  className={`cv-gear-card ${equipped ? 'equipped' : ''}`}
                  disabled={disabled}
                  onClick={() => go({ gear: i })}
                >
                  <div className="cv-between">
                    <b style={{ color: item.color }}>● {item.name}</b>
                    <span className="c-gold">{equipped ? '已裝備' : `＄${cost}`}</span>
                  </div>
                  <div className="cv-gear-bonus">
                    {STATS[item.stat]} +{item.value} ({baseMain}→{Math.min(99, baseMain + item.value)})
                    {item.subStat && item.subValue
                      ? ` · ${STATS[item.subStat]} +${item.subValue}`
                      : ''}
                  </div>
                  <small>{item.desc}</small>
                </button>
              );
            })}
          </div>
        </>
      )}

      {stop === 'scout' && (
        <>
          <p>
            簽約費 <b>＄{price(c, 100)}</b>
            {fameDiscount(c) > 0 ? `（已套用聲望 −${fameDiscount(c)}% 折扣）` : ''}。超過 6 人會進入陪練隊，隨時可調回先發。
          </p>
          <div className="cv-flow">
            {r.recruits
              .map((id) => DRAFT_POOL.find((m) => m.id === id)!)
              .map((m) => (
                <button
                  type="button"
                  className="cv-option"
                  key={m.id}
                  disabled={price(c, 100) > c.money}
                  onClick={() => go({ recruit: m.id })}
                >
                  <span className="cv-vs">
                    <PortraitCanvas player={m} kit={clubFor(c).kit} size={48} />
                    <span>
                      <b>
                        {m.name} · {m.role} · OVR {getPlayerOverall(m)}
                      </b>
                      <small>
                        ⚡ {SKILL_META[m.skill].name} — {m.bio}
                      </small>
                    </span>
                  </span>
                </button>
              ))}
          </div>
        </>
      )}

      {stopChoice && (
        <button type="button" className="cv-link" onClick={() => go({ skip: true })}>
          略過本站，直接前往球場 →
        </button>
      )}
    </section>
  );
}

function Prep({ c, update }: { c: Career; update: (c: Career) => void }) {
  const opp = opponent(c);
  const club = clubFor(c);
  const starters = c.members.slice(0, 3).map((m) => effective(m));
  const bench = c.members.slice(3, 6).map((m) => effective(m, true));
  const myAvg = Math.round(
    starters.reduce((sum, m) => sum + getPlayerOverall(m), 0) / starters.length,
  );
  const oppAvg = Math.round(
    opp.starters.reduce((sum, m) => sum + getPlayerOverall(m), 0) / opp.starters.length,
  );

  return (
    <section className="cv-panel cv-flow">
      <div className="cv-between">
        <span className="cv-label">
          GAME {String(c.log.length + 1).padStart(2, '0')} / 賽前整備
        </span>
        <small>🏀 {opp.courtName}</small>
      </div>

      {/* Visual 3v3 Starting Matchup Banner! */}
      <div className="cv-matchup">
        <div className="cv-matchup-side">
          <div className="cv-between">
            <b>{club.name}</b>
            <span className="c-mint">均戰力 {myAvg}</span>
          </div>
          <div className="cv-matchup-trio">
            {starters.map((m) => (
              <div key={m.id} className="cv-mini-baller">
                <PortraitCanvas player={m} kit={club.kit} size={40} />
                <b>{m.name}</b>
                <small>{getPlayerOverall(m)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="cv-matchup-vs">VS</div>
        <div className="cv-matchup-side away">
          <div className="cv-between">
            <b>
              {opp.name}
              {c.route!.elite ? '·菁英' : ''}
            </b>
            <span className="c-gold">均戰力 {oppAvg}</span>
          </div>
          <div className="cv-matchup-trio">
            {opp.starters.map((m) => (
              <div key={m.id} className="cv-mini-baller">
                <PortraitCanvas player={m} kit={opp.kit} size={40} />
                <b>{m.name}</b>
                <small>{getPlayerOverall(m)}</small>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="cv-scout-note">💡 球探情報：{opp.styleNote}</div>

      {/* 4 Tactic Cards (Clean 4-col desktop / 2x2 mobile, with plain descriptions!) */}
      <div>
        <h3 style={{ marginBottom: 8 }}>① 選擇開局打法</h3>
        <div className="cv-tactic-grid">
          {(Object.keys(TACTIC_META) as TacticStyle[]).map((t) => (
            <button
              type="button"
              className={`cv-tactic-card ${c.tactic === t ? 'active' : ''}`}
              key={t}
              onClick={() => update({ ...c, tactic: t })}
            >
              <b>{TACTIC_META[t].name}</b>
              <small>{TACTIC_DESC[t]}</small>
            </button>
          ))}
        </div>
      </div>

      {/* Zero-Dropdown Visual 11-Point Auto-Rotation! */}
      <Rotation
        starters={starters}
        bench={bench}
        kit={club.kit}
        plan={c.rotation}
        heading="② 11 分自動輪替（任一隊達 11 分死球換人）"
        onChange={(rotation) =>
          update({ ...c, rotation, goal: !rotation && c.goal === 5 ? 3 : c.goal })
        }
      />

      {/* 6 Clear Challenge Goal Cards with inline requirement text! */}
      <div>
        <div className="cv-between" style={{ marginBottom: 8 }}>
          <h3>③ 本場加碼挑戰</h3>
          <small className="c-gold">達成額外 +＄45・+15 聲望</small>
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
          ▶ 開球觀賽（比賽中可按暫停隨時變陣）
        </button>
      </div>
    </section>
  );
}

function Recap({ c, update }: { c: Career; update: (c: Career) => void }) {
  const [a, setA] = useState(c.members[0].data.id);
  const [b, setB] = useState(c.members[1].data.id);
  const log = c.log.at(-1)!;
  const r = c.report!;
  const opp = getOpponent(c.chapter, log.opponent);
  const ace = opp.starters[1];
  const final = log.won && isBoss(c) && c.chapter === 4;
  const offer = log.won && !final;
  const [reward, setReward] = useState<Reward['kind']>('duo');
  const [badge, setBadge] = useState<RelicId | undefined>(
    c.relics.length < 4 ? r.badges[0] : undefined,
  );
  const [replace, setReplace] = useState(0);

  return (
    <>
      <div className="cv-panel cv-score">
        <div>
          <div className="cv-label">
            {log.won ? 'VICTORY' : 'FULL TIME'} / 第 {c.log.length} 戰
          </div>
          <h2>
            {clubFor(c).name} <em>{log.your} – {log.their}</em> {opp.name}
          </h2>
          <p>
            本場 MVP：{r.result.mvpName} · {log.goal} ({r.goalValue}/{GOALS[c.goal].target}){' '}
            {r.achieved ? '✓ 挑戰成功' : '未達標'}
          </p>
        </div>
        <strong>
          ＋＄{r.money} ・ ＋{r.fame} 聲望
        </strong>
      </div>

      <div className="cv-split">
        <div className="cv-flow">
          <section className="cv-panel">
            <h2>球員成長</h2>
            {r.growth.map((g) => {
              const p = player(c, g.id);
              const line = r.result.box?.find((l) => l.id === g.id);
              return (
                <div key={g.id} className="cv-person">
                  <Photo c={c} m={p} size={42} />
                  <span>
                    <b>
                      {p.data.name} {level(p) > g.before && <em>★ 升級</em>}
                    </b>
                    <small>
                      {line?.points ?? 0} 分 · {line?.assists ?? 0} 助 · {line?.rebounds ?? 0} 板 ·{' '}
                      {line?.blocks ?? 0} 鍋
                    </small>
                  </span>
                  <span>
                    <b className="c-gold">Lv.{level(p)}</b>
                    <small>{g.xp ? '+' + g.xp + ' XP' : 'MAX'}</small>
                  </span>
                </div>
              );
            })}
            <p className="cv-footnote">未上場替補獲得 4 經驗，輪休球員恢復 28 疲勞。</p>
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
              <h2>散場獎勵（4 選 1）</h2>
              <div className="cv-tactic-grid">
                {(
                  [
                    ['duo', '🤝 搭檔特訓', '羈絆 +3・各 +14 XP'],
                    ['invite', '🌟 邀請王牌', `簽下 ${ace.name}`],
                    ['mentor', '⚡ 請教絕活', `學 ${SKILL_META[ace.skill].name}`],
                    ['cash', '💰 領取獎金', '額外 +＄80'],
                  ] as const
                ).map(([k, title, sub]) => (
                  <button
                    type="button"
                    key={k}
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
                  <span>
                    <b>
                      {ace.name} · {ace.role} · OVR {getPlayerOverall(ace)}
                    </b>
                    <small>⚡ {SKILL_META[ace.skill].name}</small>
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
                <p>
                  {ace.bio} 簽約後加入{c.members.length >= 6 ? '陪練隊（可隨時調回先發）。' : '板凳席。'}
                </p>
              )}

              {reward === 'mentor' && (
                <>
                  <small>點選要向 {ace.name} 拜師的球員：</small>
                  <SquadPicker c={c} mode="single" selectedA={a} onPickA={setA} />
                  <p>
                    將 <b>{player(c, a).data.name}</b> 的「{SKILL_META[player(c, a).data.skill].name}
                    」升級替換為「<b>{SKILL_META[ace.skill].name}</b>」。
                  </p>
                </>
              )}

              {reward === 'cash' && <p>額外領取 ＄80 旅費，留到球鞋商店或招募球星使用。</p>}

              {r.badges.length > 0 && (
                <div className="cv-flow">
                  <h3>🎁 挑選戰術徽章</h3>
                  {r.badges.map((id) => (
                    <button
                      type="button"
                      key={id}
                      className={'cv-option ' + (badge === id ? 'active' : '')}
                      onClick={() => setBadge(id)}
                    >
                      <b>
                        {RELICS[id].icon} {RELICS[id].name}
                      </b>
                      <small>{RELICS[id].description}</small>
                    </button>
                  ))}
                  {c.relics.length >= 4 && (
                    <>
                      <button
                        type="button"
                        className={'cv-option ' + (!badge ? 'active' : '')}
                        onClick={() => setBadge(undefined)}
                      >
                        保留現有四枚徽章
                      </button>
                      {badge && (
                        <div>
                          <small style={{ marginBottom: 6 }}>點選要被替換掉的舊徽章：</small>
                          <div className="cv-pills">
                            {c.relics.map((id, i) => (
                              <button
                                type="button"
                                key={id}
                                className={replace === i ? 'active' : ''}
                                onClick={() => setReplace(i)}
                              >
                                {RELICS[id].icon} {RELICS[id].name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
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
                  ? '球隊贏下世界之巔總決賽！下次開啟新生涯時，前兩位先發將帶著「冠軍傳承」羈絆開局。'
                  : isBoss(c)
                    ? '這一區的霸主守住了王座。調整陣容與打法再來挑戰！'
                    : '這場累積的經驗和搭檔默契都會完整保留。'}
              </p>
            </>
          )}
          <button
            type="button"
            className="cv-solid cv-fill"
            disabled={offer && reward === 'mentor' && player(c, a).data.skill === ace.skill}
            onClick={() => update(resolveReport(c, { kind: reward, a, b, badge, replace }))}
          >
            {final || (!log.won && isBoss(c) && c.lives === 1) ? '查看賽季總結' : '確認並前往下一站 →'}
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
