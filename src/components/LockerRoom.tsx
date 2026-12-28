import { Rotation } from './Rotation';
import React, { useMemo, useState } from 'react';
import {
  ARCHETYPE_LABEL,
  computeChemistryLinks,
  evaluateMatchupAdvantage,
  getEquippedSkills,
  getPlayerOverall,
  ROLE_SLOTS,
  SKILL_META,
  STYLE_META,
} from '../game/data/formations';
import { getPlayerInnate, innateDescForStars, starLabel } from '../game/data/innates';
import { PASSIVE_SKILLS } from '../game/data/passives';
import { CUP_OPPONENTS } from '../game/data/roster';
import { getCurrentOpponent, type CupRunState } from '../game/runState';
import type { PlayerData } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

interface LockerRoomProps {
  onRotation: (plan: CupRunState['rotation']) => void;
  run: CupRunState;
  onSwapSlot: (
    from: { zone: 'starter' | 'bench'; index: number },
    to: { zone: 'starter' | 'bench'; index: number },
  ) => void;
  onKickoff: () => void;
  onBackTitle: () => void;
}

type SlotRef = { zone: 'starter' | 'bench'; index: number };

export const LockerRoom: React.FC<LockerRoomProps> = ({
  run,
  onRotation,
  onSwapSlot,
  onKickoff,
  onBackTitle,
}) => {
  const [selected, setSelected] = useState<SlotRef | null>(null);
  const [inspected, setInspected] = useState<PlayerData>(run.starters[1] ?? run.starters[0]);

  const opp = getCurrentOpponent(run.currentRound);
  const oppAce = opp.starters[1] ?? opp.starters[2];

  const chemistryLinks = useMemo(() => computeChemistryLinks(run.starters), [run.starters]);
  const goldenCount = chemistryLinks.filter((l) => l.strength === 2).length;

  const handleSlotClick = (ref: SlotRef, player: PlayerData) => {
    setInspected(player);
    if (!selected) {
      setSelected(ref);
      return;
    }
    if (selected.zone === ref.zone && selected.index === ref.index) {
      setSelected(null);
      return;
    }
    onSwapSlot(selected, ref);
    setSelected(null);
  };

  const statRows: Array<{ label: string; key: keyof PlayerData['stats']; color: string }> = [
    { label: '速度 SPD', key: 'spd', color: '#22d3ee' },
    { label: '投射 SHT', key: 'sht', color: '#a855f7' },
    { label: '扣籃 DNK', key: 'dnk', color: '#ff5a36' },
    { label: '組織 PAS', key: 'pas', color: '#38bdf8' },
    { label: '防守 DEF', key: 'def', color: '#10b981' },
  ];

  const inspectedSkills = getEquippedSkills(inspected);
  const inspectedArch = ARCHETYPE_LABEL[inspected.archetype];
  const inspectedInnate = getPlayerInnate(inspected);
  const inspectedStars = inspected.innateStars ?? 1;
  const inspectedPassives = inspected.passives ?? [];

  return (
    <div className="screen-shell locker-screen">
      {/* Sticky Top Bracket Bar */}
      <header className="locker-topbar px-panel">
        <div className="locker-club-id">
          <button className="px-btn px-btn-mini" onClick={onBackTitle}>
            ← 換隊
          </button>
          <div>
            <div className="club-en">{run.clubEnName}</div>
            <strong className="locker-club-name">{run.clubName}</strong>
          </div>
        </div>

        <div className="cup-bracket-strip">
          {CUP_OPPONENTS.map((stage) => {
            const done = stage.round < run.currentRound;
            const current = stage.round === run.currentRound;
            return (
              <div
                key={stage.round}
                className={`bracket-node ${done ? 'done' : ''} ${current ? 'current' : ''}`}
              >
                <span className="bracket-round">R{stage.round}</span>
                <span className="bracket-name">{stage.name}</span>
                {done && <span className="bracket-check">✓</span>}
              </div>
            );
          })}
        </div>

        <button className="px-btn px-btn-gold kickoff-btn" onClick={onKickoff}>
          🏀 開打！TIP OFF
        </button>
      </header>

      <div className="locker-main-grid">
        {/* Left: Opponent Scout & Active Relics */}
        <aside className="locker-col-left">
          <section className="px-panel scout-panel">
            <div className="panel-eyebrow">NEXT GAME・{opp.stageName}</div>
            <h2 className="opp-title" style={{ color: opp.kit.secondary }}>
              VS {opp.name}
            </h2>
            <div className="opp-stadium-meta">
              <span>🏀 {opp.courtName}</span>
              <span>{opp.weatherLabel}</span>
            </div>

            <div className="opp-ace-row">
              <PortraitCanvas player={oppAce} kit={opp.kit} size={56} />
              <div>
                <div className="ace-label">對手警戒王牌 #{oppAce.appearance.number}</div>
                <div className="ace-name">
                  {oppAce.name} <small>「{oppAce.nickname}」</small>
                </div>
                {getEquippedSkills(oppAce).map((sid) => {
                  const sk = SKILL_META[sid];
                  const st = STYLE_META[sk.style];
                  return (
                    <span
                      key={sid}
                      className="skill-pill"
                      style={{ borderColor: sk.color, color: sk.accent, marginRight: 4 }}
                    >
                      {st.icon} {sk.name}
                    </span>
                  );
                })}
              </div>
            </div>
            <p className="opp-quote">{opp.aceQuote}</p>
            <div className="scout-tip">💡 剋制情報：{opp.styleNote}</div>
          </section>

          <section className="px-panel relics-panel">
            <div className="panel-eyebrow">🌟 先發天生技 & 個人被動技</div>
            <div className="relic-list">
              {run.starters.map((p) => {
                const inn = getPlayerInnate(p);
                const stars = p.innateStars ?? 1;
                return (
                  <div key={p.id} className="relic-chip" style={{ borderColor: inn.color }}>
                    <span className="relic-icon">{inn.icon}</span>
                    <div>
                      <strong style={{ color: inn.color }}>
                        {p.name}・{inn.name} {starLabel(stars)}
                      </strong>
                      <p>{innateDescForStars(inn, stars)}</p>
                      {(p.passives ?? []).length > 0 && (
                        <p style={{ color: '#64efc4', marginTop: 2 }}>
                          🧬 {(p.passives ?? []).map((pid) => `${PASSIVE_SKILLS[pid].icon}${PASSIVE_SKILLS[pid].name}`).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Center: Visual Half-Court 3v3 Triangle Board + Skill Counter Radar */}
        <section className="px-panel pitch-board-panel">
          <div className="pitch-board-toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">🏀 3v3 先發對位調陣</span>
            </div>
            <div className="chem-counter">
              ✨ 黃金默契：<strong>{goldenCount} / 3</strong> 條
            </div>
          </div>

          {selected && (
            <div className="swap-banner">
              🔄 已選取【
              {(selected.zone === 'starter'
                ? run.starters[selected.index]
                : run.bench[selected.index]
              )?.name}
              】— 再點任一先發或板凳即可互換對位
            </div>
          )}

          <div className="halfcourt-board">
            <div className="hc-paint" />
            <div className="hc-hoop" />
            <div className="hc-arc" />

            <svg className="tp-chem-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
              {chemistryLinks.map((link, i) => {
                const a = ROLE_SLOTS[link.fromIndex];
                const b = ROLE_SLOTS[link.toIndex];
                return (
                  <line
                    key={i}
                    x1={a.boardX}
                    y1={a.boardY}
                    x2={b.boardX}
                    y2={b.boardY}
                    stroke={link.strength === 2 ? '#facc15' : '#38bdf8'}
                    strokeWidth={link.strength === 2 ? 1.5 : 0.9}
                    strokeDasharray="3 1.8"
                    className={link.strength === 2 ? 'chem-line-gold' : ''}
                  />
                );
              })}
            </svg>

            {ROLE_SLOTS.map((slot) => {
              const p = run.starters[slot.index];
              if (!p) return null;
              const oppP = opp.starters[slot.index];
              const adv = oppP ? evaluateMatchupAdvantage(p, oppP).score : 0;
              const isSelected = selected?.zone === 'starter' && selected.index === slot.index;
              const isInspected = inspected.id === p.id;
              const st = STYLE_META[SKILL_META[p.skill].style];
              return (
                <button
                  key={slot.index}
                  className={`pitch-node bball-node ${isSelected ? 'selected' : ''} ${isInspected ? 'inspected' : ''}`}
                  style={{ left: `${slot.boardX}%`, top: `${slot.boardY}%` }}
                  onClick={() => handleSlotClick({ zone: 'starter', index: slot.index }, p)}
                >
                  <div className="node-ovr">
                    {getPlayerOverall(p)} {adv > 0 ? '🟢' : adv < 0 ? '🔴' : ''}
                  </div>
                  <PortraitCanvas player={p} kit={run.kit} size={52} />
                  <div className="node-name">{p.name}</div>
                  <div className="node-role">
                    {st.icon}
                    {st.short}・{SKILL_META[p.skill].name.slice(0, 4)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4-Way Skill Counter Matchup Bar (Replaces Tactics!) */}
          <div className="tactic-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 12 }}>
              <strong style={{ color: '#facc15' }}>⚡ 四向特技互剋</strong>
              <span style={{ color: '#cbd5e1' }}>🔥暴扣 ➔ 🎯遠射 ➔ 🛡️封鎖 ➔ ⚡技巧 ➔ 🔥暴扣</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
              {ROLE_SLOTS.map((slot) => {
                const mp = run.starters[slot.index];
                const op = opp.starters[slot.index];
                if (!mp || !op) return null;
                const adv = evaluateMatchupAdvantage(mp, op);
                const mStyle = STYLE_META[SKILL_META[mp.skill].style];
                const oStyle = STYLE_META[SKILL_META[op.skill].style];
                return (
                  <div
                    key={slot.index}
                    style={{
                      background: adv.score > 0 ? '#11302c' : adv.score < 0 ? '#381924' : '#161d36',
                      border: `1px solid ${adv.score > 0 ? '#10b981' : adv.score < 0 ? '#f43f5e' : '#3a4265'}`,
                      padding: '6px 8px',
                      fontSize: 11.5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <span>{slot.index + 1} 號位</span>
                      <strong style={{ color: adv.score > 0 ? '#6ee7b7' : adv.score < 0 ? '#fda4af' : '#cbd5e1' }}>
                        {adv.score > 0 ? '🟢 剋制' : adv.score < 0 ? '🔴 被剋' : '⚖️ 均勢'}
                      </strong>
                    </div>
                    <div style={{ color: '#e2e8f0' }}>
                      {mStyle.icon}
                      {mp.name} vs {oStyle.icon}
                      {op.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2 Bench Super-Subs */}
          <div className="bench-strip">
            <div className="bench-label">第六人板凳席（點擊兩名球員可互換先發對位）</div>
            <div className="bench-cards bball-bench-2">
              {run.bench.map((bp, idx) => {
                const isSelected = selected?.zone === 'bench' && selected.index === idx;
                const st = STYLE_META[SKILL_META[bp.skill].style];
                return (
                  <button
                    key={bp.id}
                    className={`bench-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSlotClick({ zone: 'bench', index: idx }, bp)}
                  >
                    <PortraitCanvas player={bp} kit={run.kit} size={42} />
                    <div className="bench-card-info">
                      <strong>{bp.name}</strong>
                      <span>
                        {st.icon}
                        {st.short}・OVR {getPlayerOverall(bp)}・{SKILL_META[bp.skill].name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <Rotation starters={run.starters} bench={run.bench} kit={run.kit} plan={run.rotation} onChange={onRotation} />
        </section>

        {/* Right: 5-Stat Player Inspector */}
        <aside className="px-panel inspector-panel">
          <div className="panel-eyebrow">球星檔案 BALLER CARD</div>
          <div className="inspector-head">
            <PortraitCanvas player={inspected} kit={run.kit} size={74} />
            <div>
              <span className="arch-badge" style={{ background: inspectedArch.color }}>
                {inspected.role}・{inspectedArch.name}
              </span>
              <h3 className="inspector-name">
                {inspected.name}「{inspected.nickname}」
              </h3>
              <div className="inspector-nick">
                #{inspected.appearance.number}・{inspected.appearance.gender === 'female' ? '♀ 女將' : '♂ 男將'}
              </div>
              <div className="inspector-ovr">OVR {getPlayerOverall(inspected)}</div>
            </div>
          </div>

          <p className="inspector-bio">{inspected.bio}</p>

          <div className="stat-bars">
            {statRows.map((row) => (
              <div key={row.key} className="stat-row">
                <span>{row.label}</span>
                <div className="stat-track">
                  <div className="stat-fill" style={{ width: `${inspected.stats[row.key]}%`, background: row.color }} />
                </div>
                <strong>{inspected.stats[row.key]}</strong>
              </div>
            ))}
          </div>

          <div className="inspector-skill-box" style={{ borderColor: inspectedInnate.color, marginBottom: 8 }}>
            <div className="skill-en" style={{ color: inspectedInnate.color }}>
              {inspectedInnate.icon} 專屬天生技・{inspectedInnate.kind === 'active' ? '主動技' : '被動技'}・{starLabel(inspectedStars)}
            </div>
            <div className="skill-title">🌟 {inspectedInnate.name}</div>
            <p>{innateDescForStars(inspectedInnate, inspectedStars)}</p>
          </div>

          {inspectedPassives.length > 0 && (
            <div className="inspector-skill-box" style={{ borderColor: '#64efc4', marginBottom: 8 }}>
              <div className="skill-en" style={{ color: '#64efc4' }}>
                🧬 個人被動技能 ({inspectedPassives.length}/3)
              </div>
              {inspectedPassives.map((pid) => (
                <p key={pid} style={{ margin: '3px 0' }}>
                  <strong>
                    {PASSIVE_SKILLS[pid].icon} {PASSIVE_SKILLS[pid].name}
                  </strong>
                  ：{PASSIVE_SKILLS[pid].description}
                </p>
              ))}
            </div>
          )}

          {inspectedSkills.map((sid) => {
            const sk = SKILL_META[sid];
            const st = STYLE_META[sk.style];
            return (
              <div key={sid} className="inspector-skill-box" style={{ borderColor: sk.color, marginBottom: 8 }}>
                <div className="skill-en" style={{ color: sk.color }}>
                  {st.icon} {st.name} // 剋制 {STYLE_META[st.beats].icon}
                  {STYLE_META[st.beats].name}
                </div>
                <div className="skill-title">⚡ {sk.name}</div>
                <p>{sk.shortDesc}</p>
                <small>觸發條件：{sk.triggerHint}</small>
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
};
