import { useRef, useState } from 'react';
import { ARCHETYPE_LABEL, getPlayerOverall, SKILL_META } from '../game/data/formations';
import { RELICS } from '../game/data/relics';
import {
  BOND_RANKS,
  BOND_THRESHOLDS,
  GEAR,
  LEVELS,
  MOVE_NAMES,
  PATHS,
  STATS,
  TRAITS,
  clubFor,
  effective,
  getOpponent,
  learn,
  level,
  levelUpPending,
  moveName,
  pairs,
  penalty,
  player,
  price,
  rank,
  seasonAwards,
  statKeys,
  swap,
  workout,
  type Bond,
  type Career,
  type Member,
} from '../game/career';
import { CHAPTERS } from '../game/tour';
import { PortraitCanvas } from './PortraitCanvas';

export type MovePreview = { kind: 'dunk' | 'three' | 'cross' | 'pass'; id: number };
export type TeamProps = {
  c: Career;
  update: (c: Career) => void;
  onPreviewMove?: (move: MovePreview) => void;
};

export function Meter({ value, max = 100, color }: { value: number; max?: number; color?: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <span className="cv-meter">
      <i style={{ width: `${pct}%`, background: color }} />
    </span>
  );
}

export function Photo({ c, m, size = 48 }: { c: Career; m: Member; size?: number }) {
  return <PortraitCanvas player={effective(m)} kit={clubFor(c).kit} size={size} />;
}

export function SquadPicker({
  c,
  mode,
  selectedA,
  selectedB,
  onPickA,
  onPickB,
}: {
  c: Career;
  mode: 'single' | 'duo';
  selectedA: string;
  selectedB?: string;
  onPickA: (id: string) => void;
  onPickB?: (id: string) => void;
}) {
  const handlePick = (id: string) => {
    if (mode === 'single') {
      onPickA(id);
      return;
    }
    if (!onPickB || !selectedB) return;
    if (id === selectedA) {
      // Swap roles so clicking 1P promotes 2P -> 1P
      onPickA(selectedB);
      onPickB(selectedA);
    } else if (id === selectedB) {
      return;
    } else {
      // Replace 2P smoothly with the newly tapped player
      onPickB(id);
    }
  };

  return (
    <div className="cv-picker-grid" role="group" aria-label={mode === 'duo' ? '點選兩名球員' : '點選一名球員'}>
      {c.members.map((m, idx) => {
        const id = m.data.id;
        const isA = id === selectedA;
        const isB = mode === 'duo' && id === selectedB;
        const eff = effective(m, idx >= 3 && idx < 6);
        const gear = m.gear != null ? GEAR[m.gear] : undefined;
        return (
          <button
            type="button"
            key={id}
            className={`cv-pick-card ${isA ? 'pick-a' : isB ? 'pick-b' : ''}`}
            aria-pressed={isA || isB}
            onClick={() => handlePick(id)}
          >
            {isA && <span className="cv-pick-tag tag-a">{mode === 'duo' ? '1P' : '✓'}</span>}
            {isB && <span className="cv-pick-tag tag-b">2P</span>}
            <Photo c={c} m={m} size={42} />
            <div className="cv-pick-info">
              <strong>{m.data.name}</strong>
              <small>
                {m.data.role} · Lv.{level(m)} · {getPlayerOverall(eff)}
              </small>
              <div className="cv-pick-sub">
                <span className={penalty(m) ? 'c-warn' : ''}>疲勞 {m.fatigue}</span>
                {gear && (
                  <span className="cv-gear-dot" style={{ color: gear.color }}>
                    ● {gear.name.slice(0, 2)}
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function Lineup({
  c,
  edit,
  hideBond = false,
}: {
  c: Career;
  edit: () => void;
  hideBond?: boolean;
}) {
  const starting = c.members.slice(0, 3);
  const best = pairs(c, starting)[0];
  return (
    <aside className="cv-panel cv-lineup">
      <div className="cv-between">
        <h3>先發陣容</h3>
        <button type="button" className="cv-link" onClick={edit}>
          管理球隊 →
        </button>
      </div>
      {starting.map((m) => (
        <button type="button" className="cv-person" key={m.data.id} onClick={edit}>
          <Photo c={c} m={m} size={44} />
          <span>
            <b>
              {m.data.name} <small>Lv.{level(m)}</small>
            </b>
            <small>
              {m.data.role} · {SKILL_META[effective(m).skill].name}
            </small>
          </span>
          <span>
            <strong>{getPlayerOverall(effective(m))}</strong>
            <small className={penalty(m) ? 'c-warn' : ''}>疲勞 {m.fatigue}</small>
          </span>
        </button>
      ))}
      {!hideBond && best && <BondLine c={c} link={best} />}
      {c.rotation && (
        <div className="cv-rot-pill">
          🔄 11 分輪替：{player(c, c.rotation.inId).data.name} ⇄ {player(c, c.rotation.outId).data.name}
        </div>
      )}
      {c.members.some(levelUpPending) && (
        <button type="button" className="cv-solid cv-fill" onClick={edit}>
          ✨ 球員升級！前往挑選特質／進化
        </button>
      )}
      {c.relics.length > 0 && (
        <details>
          <summary>戰術徽章 {c.relics.length} / 4</summary>
          {c.relics.map((k) => (
            <p key={k}>
              {RELICS[k].icon} <b>{RELICS[k].name}</b>
              <br />
              {RELICS[k].description}
            </p>
          ))}
        </details>
      )}
    </aside>
  );
}

export function BondLine({
  c,
  link,
  details = false,
  bonusPreview = 0,
}: {
  c: Career;
  link: Bond;
  details?: boolean;
  bonusPreview?: number;
}) {
  const lv = rank(link.xp);
  const next = BOND_THRESHOLDS[lv + 1];
  const afterXp = link.xp + bonusPreview;
  const afterLv = rank(afterXp);
  const a = player(c, link.a);
  const b = player(c, link.b);
  return (
    <div className={'cv-bond lv' + lv}>
      <div className="cv-between">
        <span className="c-mint">
          {BOND_RANKS[lv]}
          {bonusPreview > 0 && afterLv > lv ? ` → ★ ${BOND_RANKS[afterLv]}!!` : ''}
        </span>
        <small>
          {next ? `${link.xp}${bonusPreview ? ` (+${bonusPreview})` : ''} / ${next}` : 'MAX'} ♥
        </small>
      </div>
      <div className="cv-duo">
        {details && <Photo c={c} m={a} size={38} />}
        <b>{a.data.name}</b>
        <span>×</span>
        <b>{b.data.name}</b>
        {details && <Photo c={c} m={b} size={38} />}
      </div>
      <Meter value={afterXp} max={next ?? Math.max(1, afterXp)} color="var(--mint)" />
      <small>
        同場 {link.games} 次 · 連線得分 {link.links} 次
        {bonusPreview > 0 && afterLv > 0
          ? ` · 搭檔傳球命中 +${4 * afterLv}% / 扣籃 +${4 * afterLv}`
          : ''}
      </small>
      {details && link.first && <p>{link.first}</p>}
    </div>
  );
}

export function Bonds({ c }: { c: Career }) {
  const links = pairs(c).filter(
    (b) =>
      b.xp ||
      c.members.slice(0, 3).filter((m) => [b.a, b.b].includes(m.data.id)).length === 2,
  );
  return (
    <>
      <div className="cv-panel">
        <div className="cv-label">TEAM CHEMISTRY</div>
        <h2>一起打過的球</h2>
        <p>
          兩人一起上場獲得 2 點羈絆，互相助攻得分再加 1 點（每場上限 +2）。輪休或移到陪練隊都不會失去已累積的默契。
        </p>
        <div className="cv-three">
          {[1, 2, 3].map((n) => (
            <div className="cv-note" key={n}>
              <b className="c-mint">
                Lv.{n} {BOND_RANKS[n]}（{BOND_THRESHOLDS[n]} 點）
              </b>
              <p>
                接到搭檔傳球時：投籃命中率 +{4 * n}%、扣籃能力 +{4 * n}、連線得分額外 +{3 * n} 氣勢。
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className="cv-three">
        {links.map((b) => (
          <BondLine key={b.a + b.b} link={b} c={c} details />
        ))}
      </div>
    </>
  );
}

export function Roster({ c, update, onPreviewMove }: TeamProps) {
  const [selected, select] = useState(
    () => c.members.find(levelUpPending)?.data.id ?? c.members[0].data.id,
  );
  const [swapFromId, setSwapFromId] = useState<string | null>(null);
  const profileRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const index = Math.max(
    0,
    c.members.findIndex((m) => m.data.id === selected),
  );
  const p = c.members[index];
  const lv = level(p);
  const data = effective(p, index >= 3 && index < 6);
  const sk = SKILL_META[data.skill];
  const gear = p.gear != null ? GEAR[p.gear] : undefined;
  const canEdit = ['map', 'stop', 'prep'].includes(c.phase);
  const next = LEVELS[lv];
  const duo = pairs(c).find((b) => b.a === selected || b.b === selected);
  const swapFromIdx = swapFromId ? c.members.findIndex((m) => m.data.id === swapFromId) : -1;

  const handleCardClick = (clickedId: string, clickedIdx: number) => {
    if (swapFromId && swapFromIdx >= 0) {
      if (clickedId === swapFromId) {
        setSwapFromId(null);
        return;
      }
      update(swap(c, swapFromIdx, clickedIdx));
      setSwapFromId(null);
      select(clickedId);
      return;
    }
    select(clickedId);
    if (typeof window !== 'undefined' && window.innerWidth <= 800) {
      setTimeout(() => profileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    }
  };

  return (
    <div className="cv-split">
      <div className="cv-panel" ref={listRef}>
        <div className="cv-between">
          <div>
            <h2>球隊陣容 ({c.members.length} 人)</h2>
            <small>點卡片查看球員檔案；要調整先發與板凳，請按「⇄ 調換位置」</small>
          </div>
          {canEdit && (
            <button
              type="button"
              className={`cv-swap-toggle ${swapFromId ? 'active' : ''}`}
              onClick={() => setSwapFromId(swapFromId ? null : p.data.id)}
            >
              {swapFromId ? '✕ 取消調換' : '⇄ 調換位置'}
            </button>
          )}
        </div>

        {swapFromId && swapFromIdx >= 0 && (
          <div className="cv-swap-guide" role="status">
            ⇄ 已鎖定 <b>{c.members[swapFromIdx].data.name}</b> — 請直接點選另一位球員完成位置互換
          </div>
        )}

        {[
          { title: '先發三人（場上出戰）', start: 0, end: 3 },
          { title: `板凳席（${Math.min(Math.max(0, c.members.length - 3), 3)} / 3・可設 11 分輪替）`, start: 3, end: 6 },
          ...(c.members.length > 6
            ? [{ title: '陪練隊（輪休恢復體力・隨時調回）', start: 6, end: c.members.length }]
            : []),
        ].map((group) => (
          <div key={group.title} className="cv-group">
            <h4>{group.title}</h4>
            <div className="cv-roster-list">
              {c.members.slice(group.start, group.end).map((m, offset) => {
                const i = group.start + offset;
                const isSelected = m.data.id === p.data.id;
                const isSwapSource = m.data.id === swapFromId;
                const isSwapTarget = Boolean(swapFromId && !isSwapSource);
                const eff = effective(m, i >= 3 && i < 6);
                const mGear = m.gear != null ? GEAR[m.gear] : undefined;
                return (
                  <button
                    type="button"
                    key={m.data.id}
                    className={`cv-roster-card ${isSelected ? 'selected' : ''} ${isSwapSource ? 'swap-source' : ''} ${isSwapTarget ? 'swap-target' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => handleCardClick(m.data.id, i)}
                  >
                    <Photo m={m} c={c} size={44} />
                    <div className="cv-rc-main">
                      <div className="cv-rc-top">
                        <strong>{m.data.name}</strong>
                        <span className="cv-role-pill">{m.data.role}</span>
                        <span className="cv-lv-pill">Lv.{level(m)}</span>
                        {levelUpPending(m) && <span className="cv-up-pill">可升級!</span>}
                      </div>
                      <small>
                        {SKILL_META[eff.skill].name}
                        {mGear ? ` · 👟${mGear.name}` : ''}
                      </small>
                    </div>
                    <div className="cv-rc-right">
                      {isSwapTarget ? (
                        <span className="cv-swap-here">⇄ 換到這</span>
                      ) : isSwapSource ? (
                        <span className="cv-swap-here source">已鎖定</span>
                      ) : (
                        <>
                          <strong>{getPlayerOverall(eff)}</strong>
                          <small className={penalty(m) ? 'c-warn' : ''}>疲勞 {m.fatigue}</small>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <p className="cv-footnote">
          整場出賽疲勞 +16、輪替 +8、休息 −28；每累積 25 疲勞全能力 −3。輪休不會流失任何羈絆。
        </p>
      </div>

      <section className="cv-panel cv-profile" ref={profileRef}>
        <div className="cv-between">
          <span className="cv-label">PLAYER FILE / #{data.appearance.number}</span>
          <div className="cv-profile-tools">
            <span className="c-mint">{p.joined ? `第 ${p.joined} 戰入隊` : '創隊核心'}</span>
            <button
              type="button"
              className="cv-link cv-mobile-top-btn"
              onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              ↑ 回名單
            </button>
          </div>
        </div>

        <div className="cv-id">
          <Photo c={c} m={p} size={68} />
          <div>
            <h2>{data.name}</h2>
            <small>
              “{data.nickname}” · {ARCHETYPE_LABEL[data.archetype].name}
            </small>
          </div>
          <strong>{getPlayerOverall(data)}</strong>
        </div>

        <p>{data.bio}</p>

        {/* Level & XP Bar */}
        <div className="cv-between">
          <b>
            Lv.{lv} {p.path != null ? PATHS[p.path].name : ''}{' '}
            {p.trait != null ? '· ' + TRAITS[p.trait].name : ''}
          </b>
          <small>{next ? `${p.xp} / ${next} XP` : '覺醒 MAX'}</small>
        </div>
        <Meter value={p.xp} max={next ?? Math.max(1, p.xp)} />
        <div className="cv-mini-stats">
          <span>出場 <b>{p.games}</b></span>
          <span>得分 <b>{p.points}</b></span>
          <span>助攻 <b>{p.assists}</b></span>
          <span>MVP <b>{p.mvp}</b></span>
          <span className={penalty(p) ? 'c-warn' : ''}>
            疲勞 <b>{p.fatigue}</b>
            {penalty(p) > 0 ? ` (−${penalty(p)})` : ''}
          </span>
        </div>

        {/* Pending Level-Up Choices prominently highlighted */}
        {canEdit && lv >= 3 && p.trait == null && (
          <div className="cv-upgrade-box">
            <h3>✨ Lv.3 升級！選擇一個被動特質</h3>
            {TRAITS.map((t, i) => (
              <button
                type="button"
                key={t.name}
                className="cv-option"
                onClick={() => update(learn(c, selected, 'trait', i))}
              >
                <b>{t.name}</b>
                <small>{t.desc}</small>
              </button>
            ))}
          </div>
        )}
        {canEdit && lv >= 5 && p.path == null && (
          <div className="cv-upgrade-box">
            <h3>🔥 Lv.5 覺醒！選擇進化方向</h3>
            <small>固定專精路線並替換必殺技</small>
            {PATHS.map((t, i) => (
              <button
                type="button"
                className="cv-option"
                key={t.name}
                onClick={() => update(learn(c, selected, 'path', i))}
              >
                <b>
                  {t.name} · {SKILL_META[t.skill].name}
                </b>
                <small>
                  {STATS[t.stat]} +5 ・ {STATS[t.sub]} +3
                </small>
              </button>
            ))}
          </div>
        )}

        {/* 5 Stat Bars */}
        <div className="cv-stats-wrap">
          {statKeys.map((k) => (
            <div key={k} className="cv-stat">
              <small>{STATS[k]}</small>
              <Meter value={data.stats[k]} color="var(--mint)" />
              <b>{data.stats[k]}</b>
            </div>
          ))}
        </div>

        {/* Clearly separated Signature Skill & Gear boxes */}
        <div className="cv-two-info">
          <div className="cv-note">
            <div className="cv-note-label">⚡ 必殺技</div>
            <strong style={{ color: sk.accent }}>{sk.name}</strong>
            <p>{sk.shortDesc}</p>
          </div>
          <div className="cv-note">
            <div className="cv-note-label">👟 穿戴裝備</div>
            {gear ? (
              <>
                <strong style={{ color: gear.color }}>● {gear.name}</strong>
                <p>
                  {STATS[gear.stat]} +{gear.value}
                  {gear.subStat && gear.subValue ? ` · ${STATS[gear.subStat]} +${gear.subValue}` : ''}
                </p>
              </>
            ) : (
              <>
                <strong className="cv-empty-gear">尚未穿戴裝備</strong>
                <p>於街區「球鞋商店」購置後可強化數值並變換球鞋／護具外觀</p>
              </>
            )}
          </div>
        </div>

        {/* Learned 190-Catalog Signature Moves with 1-Click Live Preview! */}
        {p.moves.length > 0 && (
          <div className="cv-moves-block">
            <h4>🔥 已學會的專屬招式（實戰優先施放）</h4>
            <div className="cv-move-list">
              {p.moves.map((s, i) => {
                const active = data.signature?.kind === s.kind && data.signature.id === s.id;
                return (
                  <div key={s.kind + s.id} className={`cv-move-row ${active ? 'active' : ''}`}>
                    <button
                      type="button"
                      disabled={!canEdit}
                      className="cv-move-pick"
                      onClick={() => update(learn(c, selected, 'move', i))}
                    >
                      <span className="cv-move-kind">{MOVE_NAMES[s.kind]}</span>
                      <b>{moveName(s)}</b>
                      <small>{active ? '✓ 裝備中' : '點擊裝備'}</small>
                    </button>
                    {onPreviewMove && (
                      <button
                        type="button"
                        className="cv-preview-btn"
                        onClick={() => onPreviewMove(s)}
                      >
                        ▶ 試看
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Zero-Dropdown Pre-Game Workout! */}
        {c.phase === 'prep' && !c.workedOut && (
          <div className="cv-workout-box">
            <div className="cv-between">
              <h4>💪 賽前加練（本戰限一次・+2 屬性・+8 XP）</h4>
              <span className="c-gold">＄{price(c, 60)}</span>
            </div>
            <div className="cv-workout-pills">
              {statKeys.map((k) => {
                const disabled = c.money < price(c, 60) || p.data.stats[k] >= 99;
                return (
                  <button
                    type="button"
                    key={k}
                    disabled={disabled}
                    className="cv-workout-btn"
                    onClick={() => update(workout(c, selected, k))}
                  >
                    <strong>{STATS[k]} +2</strong>
                    <small>
                      {p.data.stats[k]} → {Math.min(99, p.data.stats[k] + 2)}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <details>
          <summary>成長里程碑說明</summary>
          <p>
            每升 1 級全能力 +1。Lv.3 選特質、Lv.4 自動悟出招牌動作、Lv.5 選進化路線、Lv.6 覺醒再加 2 點全能力並學會第二招。
          </p>
        </details>
        {duo && duo.xp > 0 && <BondLine c={c} link={duo} />}
      </section>
    </div>
  );
}

export function History({ c }: { c: Career }) {
  const wins = c.log.filter((l) => l.won).length;
  const awards = seasonAwards(c);
  return (
    <div className="cv-flow">
      {awards.length > 0 && (
        <section className="cv-panel">
          <div className="cv-label">CAREER HONORS</div>
          <h2>賽季稱號勳章</h2>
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
        </section>
      )}
      <section className="cv-panel">
        <span className="cv-label">SEASON RECORD</span>
        <h2>
          {wins} 勝 {c.log.length - wins} 敗
        </h2>
        {!c.log.length && <p>打完首戰後會在這裡記下球隊的每場故事。</p>}
        {c.log.map((l, i) => (
          <div className="cv-history" key={i}>
            <strong className={l.won ? 'c-mint' : 'c-warn'}>
              {l.won ? 'W' : 'L'} {l.your} – {l.their}
            </strong>
            <span>
              <b>{getOpponent(l.chapter, l.opponent).name}</b>
              <small>
                {CHAPTERS[l.chapter].name} · {l.elite ? '菁英' : l.opponent === 3 ? '霸主' : '街頭賽'}
              </small>
            </span>
            <span>
              {l.mvp}
              <small>MVP</small>
            </span>
            <small>
              {l.achieved ? '✓ ' : '— '}
              {l.goal}
            </small>
          </div>
        ))}
      </section>
    </div>
  );
}
