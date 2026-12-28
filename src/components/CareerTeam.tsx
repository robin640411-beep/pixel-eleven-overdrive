import { useRef, useState } from 'react';
import {
  ACCENT_COLOR_SWATCHES,
  EYEWEAR_OPTIONS,
  FACE_DETAIL_OPTIONS,
  HAIR_COLOR_SWATCHES,
  HAIR_OPTIONS,
  HEADGEAR_OPTIONS,
} from '../game/data/cosmetics';
import {
  ARCHETYPE_LABEL,
  getEquippedSkills,
  getPlayerOverall,
  getPlayerSkillPool,
  SKILL_META,
  STYLE_META,
} from '../game/data/formations';
import { RELICS } from '../game/data/relics';
import { resolveEyewear, resolveFaceTrait, resolveHeadgear } from '../renderer/spriteBaker';
import {
  availablePoolSkills,
  BOND_RANKS,
  BOND_THRESHOLDS,
  claimSkillPick,
  clubFor,
  customizeAppearance,
  effective,
  GEAR,
  getOpponent,
  learn,
  level,
  LEVELS,
  levelUpPending,
  MAX_ROSTER,
  MOVE_NAMES,
  moveName,
  pairs,
  penalty,
  pendingSkillPicks,
  player,
  price,
  rank,
  seasonAwards,
  skillSlots,
  statKeys,
  STATS,
  swap,
  toggleEquipSkill,
  TRAITS,
  workout,
  type Bond,
  type Career,
  type Member,
} from '../game/career';
import { CHAPTERS } from '../game/tour';
import type { SkillId } from '../game/types';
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

export function SkillBadges({ skills, compact = false }: { skills: SkillId[]; compact?: boolean }) {
  return (
    <span className="cv-skill-badges">
      {skills.map((sid) => {
        const sk = SKILL_META[sid];
        const st = STYLE_META[sk.style];
        return (
          <span
            key={sid}
            className="cv-style-chip"
            style={{ borderColor: st.color, color: sk.accent }}
            title={`${sk.name}（${st.name}・剋${STYLE_META[st.beats].short}）`}
          >
            {st.icon}
            {compact ? st.short : sk.name}
          </span>
        );
      })}
    </span>
  );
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
      onPickA(selectedB);
      onPickB(selectedA);
    } else if (id === selectedB) {
      return;
    } else {
      onPickB(id);
    }
  };

  return (
    <div className="cv-picker-grid" role="group" aria-label={mode === 'duo' ? '點選兩名球員' : '點選一名球員'}>
      {c.members.map((m, idx) => {
        const id = m.data.id;
        const isA = id === selectedA;
        const isB = mode === 'duo' && id === selectedB;
        const eff = effective(m, idx >= 3 && idx < MAX_ROSTER);
        const gear = m.gear != null ? GEAR[m.gear] : undefined;
        const eq = getEquippedSkills(eff);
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
                <span>{eq.map((s) => STYLE_META[SKILL_META[s].style].icon).join('')}</span>
                <span className={penalty(m) ? 'c-warn' : ''}>疲勞 {m.fatigue}</span>
                {gear && (
                  <span className="cv-gear-dot" style={{ color: gear.color }}>
                    ●{gear.name.slice(0, 2)}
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
        <h3>
          先發陣容 <small style={{ display: 'inline', color: 'var(--mint)' }}>({c.members.length}/{MAX_ROSTER}人)</small>
        </h3>
        <button type="button" className="cv-link" onClick={edit}>
          管理球隊 →
        </button>
      </div>
      {starting.map((m, idx) => {
        const eff = effective(m);
        const eq = getEquippedSkills(eff);
        return (
          <button type="button" className="cv-person" key={m.data.id} onClick={edit}>
            <Photo c={c} m={m} size={44} />
            <span style={{ minWidth: 0 }}>
              <b>
                {idx + 1}號 {m.data.name} <small>Lv.{level(m)}</small>
              </b>
              <SkillBadges skills={eq} compact />
            </span>
            <span>
              <strong>{getPlayerOverall(eff)}</strong>
              <small className={penalty(m) ? 'c-warn' : ''}>疲勞 {m.fatigue}</small>
            </span>
          </button>
        );
      })}
      {c.members.length < MAX_ROSTER && (
        <div className="cv-recruit-hint">
          👥 還能招募 <b>{MAX_ROSTER - c.members.length}</b> 名球員（上限 {MAX_ROSTER} 人）
        </div>
      )}
      {!hideBond && best && <BondLine c={c} link={best} />}
      {c.rotation && (
        <div className="cv-rot-pill">
          🔄 11 分輪替：{player(c, c.rotation.inId).data.name} ⇄ {player(c, c.rotation.outId).data.name}
        </div>
      )}
      {c.members.some(levelUpPending) && (
        <button type="button" className="cv-solid cv-fill" onClick={edit}>
          ✨ 球員升級！前往領取新特技／特質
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
          兩人一起上場獲得 2 點羈絆，互相助攻得分再加 1 點（每場上限 +2）。輪休板凳也不會失去已累積的默契。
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
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [wardrobeTab, setWardrobeTab] = useState<'headgear' | 'eyewear' | 'hair' | 'detail'>('headgear');
  const profileRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const index = Math.max(
    0,
    c.members.findIndex((m) => m.data.id === selected),
  );
  const p = c.members[index];
  const lv = level(p);
  const slots = skillSlots(p);
  const data = effective(p, index >= 3 && index < MAX_ROSTER);
  const equipped = getEquippedSkills(data);
  const gear = p.gear != null ? GEAR[p.gear] : undefined;
  const canEdit = ['map', 'stop', 'prep'].includes(c.phase);
  const next = LEVELS[lv];
  const duo = pairs(c).find((b) => b.a === selected || b.b === selected);
  const swapFromIdx = swapFromId ? c.members.findIndex((m) => m.data.id === swapFromId) : -1;
  const picksPending = pendingSkillPicks(p);
  const unlearnedPool = availablePoolSkills(p);
  const personalPool = getPlayerSkillPool(p.data);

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
            <h2>
              球隊名單 ({c.members.length} / {MAX_ROSTER} 人)
            </h2>
            <small>點卡片管理該球員的特技欄與裝備；要調整對位順序請按「⇄ 調換位置」</small>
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

        <div className="cv-counter-rule" style={{ marginTop: 10 }}>
          <span>⚡ 特技互剋</span>
          <b>🔥暴扣 ➔ 🎯遠射 ➔ 🛡️封鎖 ➔ ⚡技巧 ➔ 🔥暴扣</b>
        </div>

        {swapFromId && swapFromIdx >= 0 && (
          <div className="cv-swap-guide" role="status">
            ⇄ 已鎖定 <b>{c.members[swapFromIdx].data.name}</b> — 請點選另一位球員完成位置互換
          </div>
        )}

        <div className="cv-group">
          <h4>先發三人（場上 1 / 2 / 3 號對位）</h4>
          <div className="cv-roster-list">
            {c.members.slice(0, 3).map((m, i) => {
              const isSelected = m.data.id === p.data.id;
              const isSwapSource = m.data.id === swapFromId;
              const isSwapTarget = Boolean(swapFromId && !isSwapSource);
              const eff = effective(m, false);
              const eq = getEquippedSkills(eff);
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
                      <span className="cv-lane-num">{i + 1}號</span>
                      <strong>{m.data.name}</strong>
                      <span className="cv-role-pill">{m.data.role}</span>
                      <span className="cv-lv-pill">Lv.{level(m)}</span>
                      {levelUpPending(m) && <span className="cv-up-pill">可學新技!</span>}
                    </div>
                    <div className="cv-rc-skills">
                      <SkillBadges skills={eq} compact />
                      {mGear && <small style={{ display: 'inline' }}>· 👟{mGear.name.slice(0, 2)}</small>}
                    </div>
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

        <div className="cv-group">
          <h4>
            板凳席（{Math.max(0, c.members.length - 3)} / 3・輪休恢復體力＆設 11 分輪替）
          </h4>
          {c.members.length <= 3 ? (
            <div className="cv-empty-bench">
              目前為 <b>3 人創隊陣容</b>！透過街區「🌟 自由球員」或勝場「邀請對手王牌」，最多可擴充至 <b>6 人</b> 打造多元特技剋制軍團。
            </div>
          ) : (
            <div className="cv-roster-list">
              {c.members.slice(3, MAX_ROSTER).map((m, offset) => {
                const i = 3 + offset;
                const isSelected = m.data.id === p.data.id;
                const isSwapSource = m.data.id === swapFromId;
                const isSwapTarget = Boolean(swapFromId && !isSwapSource);
                const eff = effective(m, true);
                const eq = getEquippedSkills(eff);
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
                        {levelUpPending(m) && <span className="cv-up-pill">可學新技!</span>}
                      </div>
                      <div className="cv-rc-skills">
                        <SkillBadges skills={eq} compact />
                        {mGear && <small style={{ display: 'inline' }}>· 👟{mGear.name.slice(0, 2)}</small>}
                      </div>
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
          )}
        </div>

        <p className="cv-footnote">
          3 人開局出賽疲勞 +10；4–6 人後全場 +15、11 分輪替 +8、板凳輪休 −28 且拿 +8 XP。每累積 25 疲勞全能力 −3。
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
          <Photo c={c} m={p} size={76} />
          <div style={{ minWidth: 0 }}>
            <h2>{data.name}</h2>
            <small>
              「{data.nickname}」 · {ARCHETYPE_LABEL[data.archetype].name}
            </small>
            {canEdit && (
              <button
                type="button"
                className={`cv-wardrobe-trigger ${wardrobeOpen ? 'active' : ''}`}
                onClick={() => setWardrobeOpen((open) => !open)}
              >
                🎨 {wardrobeOpen ? '收起造型衣櫃' : '自訂造型（帽飾・眼鏡・髮型）'}
              </button>
            )}
          </div>
          <strong>{getPlayerOverall(data)}</strong>
        </div>

        {/* Interactive Visual Styling Wardrobe (Zero <select>, Instant Live Pixel Preview!) */}
        {canEdit && wardrobeOpen && (() => {
          const curHeadgear = resolveHeadgear(data);
          const curEyewear = resolveEyewear(data);
          const curTrait = resolveFaceTrait(data);
          const curHair = data.appearance.hairStyle;
          const applyStyle = (patch: Parameters<typeof customizeAppearance>[2]) =>
            update(customizeAppearance(c, selected, patch));
          const randomizeLook = () => {
            const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
            applyStyle({
              hairStyle: pick(HAIR_OPTIONS).id,
              headgear: pick(HEADGEAR_OPTIONS).id,
              eyewear: pick(EYEWEAR_OPTIONS).id,
              faceTrait: pick(FACE_DETAIL_OPTIONS).id,
              hair: pick(HAIR_COLOR_SWATCHES).hex,
              accent: pick(ACCENT_COLOR_SWATCHES).hex,
            });
          };
          return (
            <div className="cv-wardrobe">
              <div className="cv-between">
                <span className="cv-label">STYLE WARDROBE // 即時換裝預覽</span>
                <button type="button" className="cv-random-look" onClick={randomizeLook}>
                  🎲 隨機潮搭
                </button>
              </div>
              <div className="cv-wardrobe-tabs" role="tablist" aria-label="造型分類">
                {(
                  [
                    ['headgear', '🧢 帽子頭帶'],
                    ['eyewear', '👓 眼鏡護目'],
                    ['hair', '✂️ 22款髮型'],
                    ['detail', '✨ 臉飾配色'],
                  ] as const
                ).map(([tid, label]) => (
                  <button
                    type="button"
                    role="tab"
                    key={tid}
                    aria-selected={wardrobeTab === tid}
                    className={wardrobeTab === tid ? 'active' : ''}
                    onClick={() => setWardrobeTab(tid)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {wardrobeTab === 'headgear' && (
                <div className="cv-cosmetic-grid">
                  {HEADGEAR_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      className={`cv-cosmetic-chip ${curHeadgear === opt.id ? 'active' : ''}`}
                      onClick={() => applyStyle({ headgear: opt.id })}
                    >
                      <span>{opt.icon}</span>
                      <b>{opt.name}</b>
                    </button>
                  ))}
                </div>
              )}

              {wardrobeTab === 'eyewear' && (
                <div className="cv-cosmetic-grid">
                  {EYEWEAR_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      className={`cv-cosmetic-chip ${curEyewear === opt.id ? 'active' : ''}`}
                      onClick={() => applyStyle({ eyewear: opt.id })}
                    >
                      <span>{opt.icon}</span>
                      <b>{opt.name}</b>
                    </button>
                  ))}
                </div>
              )}

              {wardrobeTab === 'hair' && (
                <div className="cv-cosmetic-grid">
                  {HAIR_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      className={`cv-cosmetic-chip ${curHair === opt.id ? 'active' : ''}`}
                      onClick={() => applyStyle({ hairStyle: opt.id })}
                    >
                      <span>{opt.icon}</span>
                      <b>{opt.name}</b>
                    </button>
                  ))}
                </div>
              )}

              {wardrobeTab === 'detail' && (
                <div className="cv-flow" style={{ gap: 9 }}>
                  <div className="cv-cosmetic-grid">
                    {FACE_DETAIL_OPTIONS.map((opt) => (
                      <button
                        type="button"
                        key={opt.id}
                        className={`cv-cosmetic-chip ${curTrait === opt.id ? 'active' : ''}`}
                        onClick={() => applyStyle({ faceTrait: opt.id })}
                      >
                        <span>{opt.icon}</span>
                        <b>{opt.name}</b>
                      </button>
                    ))}
                  </div>
                  <div className="cv-swatch-row">
                    <small>髮色：</small>
                    <div className="cv-swatches">
                      {HAIR_COLOR_SWATCHES.map((sw) => (
                        <button
                          type="button"
                          key={sw.hex}
                          title={sw.name}
                          aria-label={`髮色 ${sw.name}`}
                          className={`cv-swatch-btn ${data.appearance.hair.toLowerCase() === sw.hex.toLowerCase() ? 'active' : ''}`}
                          style={{ background: sw.hex }}
                          onClick={() => applyStyle({ hair: sw.hex })}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="cv-swatch-row">
                    <small>帽飾／頭帶配色：</small>
                    <div className="cv-swatches">
                      {ACCENT_COLOR_SWATCHES.map((sw) => (
                        <button
                          type="button"
                          key={sw.hex}
                          title={sw.name}
                          aria-label={`飾品配色 ${sw.name}`}
                          className={`cv-swatch-btn ${data.appearance.accent.toLowerCase() === sw.hex.toLowerCase() ? 'active' : ''}`}
                          style={{ background: sw.hex }}
                          onClick={() => applyStyle({ accent: sw.hex })}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        <p>{data.bio}</p>

        {/* Level & XP Bar (Lv.1 .. Lv.10) */}
        <div className="cv-between">
          <b>
            Lv.{lv} / 10 {p.trait != null ? '· ' + TRAITS[p.trait].name : ''}
          </b>
          <small>{next ? `${p.xp} / ${next} XP` : '滿級傳說 MAX'}</small>
        </div>
        <Meter value={p.xp} max={next ?? Math.max(1, p.xp)} />
        <div className="cv-mini-stats">
          <span>
            出場 <b>{p.games}</b>
          </span>
          <span>
            得分 <b>{p.points}</b>
          </span>
          <span>
            助攻 <b>{p.assists}</b>
          </span>
          <span>
            MVP <b>{p.mvp}</b>
          </span>
          <span className={penalty(p) ? 'c-warn' : ''}>
            疲勞 <b>{p.fatigue}</b>
            {penalty(p) > 0 ? ` (−${penalty(p)})` : ''}
          </span>
        </div>

        {/* Pending Lv.3 / Lv.6 / Lv.8 Personal Skill Pick! */}
        {canEdit && picksPending > 0 && unlearnedPool.length > 0 && (
          <div className="cv-upgrade-box">
            <h3>✨ 升級解鎖！從 {data.name} 專屬技能池領取 1 招新特技（剩 {picksPending} 次）</h3>
            <div className="cv-skill-lib">
              {unlearnedPool.map((sid) => {
                const sk = SKILL_META[sid];
                const st = STYLE_META[sk.style];
                return (
                  <button
                    type="button"
                    key={sid}
                    className="cv-skill-btn"
                    style={{ borderColor: st.color }}
                    onClick={() => update(claimSkillPick(c, selected, sid))}
                  >
                    <div className="cv-between">
                      <b>
                        {st.icon} {sk.name}
                      </b>
                      <span className="cv-style-tag" style={{ color: st.color }}>
                        {st.short} ➔ 剋{STYLE_META[st.beats].short}
                      </span>
                    </div>
                    <small>{sk.shortDesc}</small>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Pending Lv.5 Passive Trait Choice */}
        {canEdit && lv >= 5 && p.trait == null && (
          <div className="cv-upgrade-box">
            <h3>🔥 Lv.5 覺醒！選擇一個專屬被動特質</h3>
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

        {/* 3-Slot Active Skill Loadout Rack */}
        <div className="cv-skill-section">
          <div className="cv-between">
            <h4>
              ⚡ 實戰特技欄（已裝備 {equipped.length} / {slots} 格）
            </h4>
            <small>Lv.3 解鎖第 2 格・Lv.6 解鎖第 3 格</small>
          </div>
          <div className="cv-skill-slots">
            {[0, 1, 2].map((slotIdx) => {
              const unlocked = slotIdx < slots;
              const sid = equipped[slotIdx];
              const sk = sid ? SKILL_META[sid] : null;
              const st = sk ? STYLE_META[sk.style] : null;
              return (
                <div
                  key={slotIdx}
                  className={`cv-slot-card ${unlocked ? (sk ? 'filled' : 'empty') : 'locked'}`}
                  style={st ? { borderColor: st.color } : undefined}
                >
                  {!unlocked ? (
                    <>
                      <span className="cv-label">🔒 槽位 {slotIdx + 1}</span>
                      <small>{slotIdx === 1 ? 'Lv.3 解鎖' : 'Lv.6 解鎖'}</small>
                    </>
                  ) : sk && st ? (
                    <>
                      <div className="cv-between" style={{ gap: 4 }}>
                        <span style={{ color: st.color, fontSize: 11, fontWeight: 900, whiteSpace: 'nowrap' }}>
                          {st.icon} {st.short}
                        </span>
                        <span className="cv-slot-beat" style={{ whiteSpace: 'nowrap' }}>
                          剋{STYLE_META[st.beats].icon}
                        </span>
                      </div>
                      <b>{sk.name}</b>
                      <small>{sk.triggerHint}</small>
                    </>
                  ) : (
                    <>
                      <span className="cv-label">＋ 空特技槽</span>
                      <small>點下方已學特技裝備</small>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Learned Skills Library (1-click toggle equip!) */}
          <div className="cv-between" style={{ marginTop: 8 }}>
            <small className="cv-picker-label">
              已學會特技庫（共 {p.learnedSkills.length} 招・點擊即可自由裝備／卸下）：
            </small>
          </div>
          <div className="cv-skill-lib">
            {p.learnedSkills.map((sid) => {
              const sk = SKILL_META[sid];
              const st = STYLE_META[sk.style];
              const active = equipped.includes(sid);
              return (
                <button
                  type="button"
                  key={sid}
                  disabled={!canEdit || (active && equipped.length <= 1)}
                  className={`cv-skill-btn ${active ? 'active' : ''}`}
                  style={active ? { borderColor: st.color } : undefined}
                  onClick={() => update(toggleEquipSkill(c, selected, sid))}
                >
                  <div className="cv-between">
                    <b>
                      {st.icon} {sk.name}
                    </b>
                    <span className={active ? 'c-mint' : ''}>
                      {active ? '✓ 裝備中' : '點擊裝備'}
                    </span>
                  </div>
                  <small>
                    {st.name}（剋{STYLE_META[st.beats].short}）· {sk.shortDesc}
                  </small>
                </button>
              );
            })}
          </div>

          {/* Personal Skill Pool Preview */}
          <div className="cv-pool-preview">
            <small>
              🎯 {data.name} 專屬可學池（於升級或球場特訓習得）：
            </small>
            <div className="cv-pool-tags">
              {personalPool.map((sid) => {
                const learned = p.learnedSkills.includes(sid);
                const sk = SKILL_META[sid];
                const st = STYLE_META[sk.style];
                return (
                  <span key={sid} className={`cv-pool-tag ${learned ? 'learned' : ''}`}>
                    {st.icon} {sk.name}
                    {learned ? ' ✓' : ''}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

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

        {/* Gear box */}
        <div className="cv-note">
          <div className="cv-note-label">👟 穿戴裝備</div>
          {gear ? (
            <>
              <strong style={{ color: gear.color }}>● {gear.name}</strong>
              <p>
                {STATS[gear.stat]} +{gear.value}
                {gear.subStat && gear.subValue ? ` · ${STATS[gear.subStat]} +${gear.subValue}` : ''} — {gear.desc}
              </p>
            </>
          ) : (
            <>
              <strong className="cv-empty-gear">尚未穿戴裝備</strong>
              <p>於街區「球鞋商店」購置後可強化數值並變換球鞋／護具外觀</p>
            </>
          )}
        </div>

        {/* Learned 190-Catalog Signature Moves */}
        {p.moves.length > 0 && (
          <div className="cv-moves-block">
            <h4>🎬 已學會的專屬實戰演出（190 招庫優先施放）</h4>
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
                      <small>{active ? '✓ 演出中' : '點擊裝備'}</small>
                    </button>
                    {onPreviewMove && (
                      <button type="button" className="cv-preview-btn" onClick={() => onPreviewMove(s)}>
                        ▶ 試看
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Zero-Dropdown Pre-Game Workout */}
        {c.phase === 'prep' && !c.workedOut && (
          <div className="cv-workout-box">
            <div className="cv-between">
              <h4>💪 賽前加練（本戰限一次・+2 屬性・+10 XP）</h4>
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
          <summary>Lv.1–10 成長與特技里程碑</summary>
          <p>
            每升 1 級全能力 +1（Lv.6 與 Lv.10 額外 +2）。Lv.3 開啟第 2 特技欄並學新技、Lv.5 選被動特質、Lv.6 開啟第 3 特技欄並學新技、Lv.8 再學 1 招專屬特技；Lv.4 / 7 / 10 自動悟出專屬演出動作！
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
        <span className="cv-label">SEASON RECORD / {c.log.length} / 30 戰</span>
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
                {CHAPTERS[l.chapter].name} · {l.elite ? '菁英' : l.opponent === 5 ? '霸主' : '街頭賽'}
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
