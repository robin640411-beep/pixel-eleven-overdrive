import { Rotation } from "./Rotation";
import React, { useMemo, useState } from 'react';
import {
  ARCHETYPE_LABEL,
  computeChemistryLinks,
  getPlayerOverall,
  ROLE_SLOTS,
  SKILL_META,
  TACTIC_META,
} from '../game/data/formations';
import { RELICS } from '../game/data/relics';
import { CUP_OPPONENTS } from '../game/data/roster';
import { getCurrentOpponent, type CupRunState } from '../game/runState';
import type { PlayerData, TacticStyle } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

interface LockerRoomProps {
  onRotation: (plan:CupRunState["rotation"])=>void;
  run: CupRunState;
  onChangeTactic: (t: TacticStyle) => void;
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
  onChangeTactic,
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

  const inspectedSkill = SKILL_META[inspected.skill];
  const inspectedArch = ARCHETYPE_LABEL[inspected.archetype];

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
                  {oppAce.name} <small>&ldquo;{oppAce.nickname}&rdquo;</small>
                </div>
                <span
                  className="skill-pill"
                  style={{
                    borderColor: SKILL_META[oppAce.skill].color,
                    color: SKILL_META[oppAce.skill].accent,
                  }}
                >
                  ⚡ {SKILL_META[oppAce.skill].name}
                </span>
              </div>
            </div>
            <p className="opp-quote">{opp.aceQuote}</p>
            <div className="scout-tip">💡 街球情報：{opp.styleNote}</div>
          </section>

          <section className="px-panel relics-panel">
            <div className="panel-eyebrow">戰術徽章 RELICS ({run.relics.length})</div>
            {run.relics.length === 0 ? (
              <p className="muted-note">首戰獲勝後，解鎖 3 選 1 街球傳奇球星與超強戰術徽章！</p>
            ) : (
              <div className="relic-list">
                {run.relics.map((rid) => {
                  const r = RELICS[rid];
                  return (
                    <div key={rid} className="relic-chip" style={{ borderColor: r.color }}>
                      <span className="relic-icon">{r.icon}</span>
                      <div>
                        <strong style={{ color: r.color }}>{r.name}</strong>
                        <p>{r.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>

        {/* Center: Visual Half-Court 3v3 Triangle Board */}
        <section className="px-panel pitch-board-panel">
          <div className="pitch-board-toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">🏀 3v3 鐵三角先發排陣</span>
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
              】— 再點任一先發或板凳即可互換
            </div>
          )}

          <div className="halfcourt-board">
            {/* Half-court hardwood key, hoop & 3pt arc */}
            <div className="hc-paint" />
            <div className="hc-hoop" />
            <div className="hc-arc" />

            {/* SVG Triangle Chemistry Links */}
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

            {/* 3 Giant Starter Nodes */}
            {ROLE_SLOTS.map((slot) => {
              const p = run.starters[slot.index];
              if (!p) return null;
              const isSelected = selected?.zone === 'starter' && selected.index === slot.index;
              const isInspected = inspected.id === p.id;
              return (
                <button
                  key={slot.index}
                  className={`pitch-node bball-node ${isSelected ? 'selected' : ''} ${isInspected ? 'inspected' : ''}`}
                  style={{ left: `${slot.boardX}%`, top: `${slot.boardY}%` }}
                  onClick={() => handleSlotClick({ zone: 'starter', index: slot.index }, p)}
                >
                  <div className="node-ovr">{getPlayerOverall(p)}</div>
                  <PortraitCanvas player={p} kit={run.kit} size={52} />
                  <div className="node-name">{p.name}</div>
                  <div className="node-role">{slot.role}・{SKILL_META[p.skill].name.slice(0, 4)}</div>
                </button>
              );
            })}
          </div>

          {/* Starting 3v3 Tactic */}
          <div className="tactic-row">
            <span className="toolbar-label">開局進攻戰術</span>
            {(Object.keys(TACTIC_META) as TacticStyle[]).map((tid) => {
              const t = TACTIC_META[tid];
              return (
                <button
                  key={tid}
                  className={`tactic-pill ${run.tactic === tid ? 'active' : ''}`}
                  style={{ '--tac-color': t.color } as React.CSSProperties}
                  onClick={() => onChangeTactic(tid)}
                >
                  <strong>{t.name}</strong>
                  <small>{t.enName}</small>
                </button>
              );
            })}
          </div>

          {/* 2 Bench Super-Subs */}
          <div className="bench-strip">
            <div className="bench-label">第六人板凳席（點擊兩名球員可互換先發）</div>
            <div className="bench-cards bball-bench-2">
              {run.bench.map((bp, idx) => {
                const isSelected = selected?.zone === 'bench' && selected.index === idx;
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
                        {bp.role}・OVR {getPlayerOverall(bp)}・{SKILL_META[bp.skill].name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <Rotation starters={run.starters} bench={run.bench} kit={run.kit} plan={run.rotation} onChange={onRotation}/>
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
                {inspected.name} &ldquo;{inspected.nickname}&rdquo;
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
                  <div
                    className="stat-fill"
                    style={{ width: `${inspected.stats[row.key]}%`, background: row.color }}
                  />
                </div>
                <strong>{inspected.stats[row.key]}</strong>
              </div>
            ))}
          </div>

          <div className="inspector-skill-box" style={{ borderColor: inspectedSkill.color }}>
            <div className="skill-en" style={{ color: inspectedSkill.color }}>
              SIGNATURE MOVE // {inspectedSkill.enName}
            </div>
            <div className="skill-title">⚡ {inspectedSkill.name}</div>
            <p>{inspectedSkill.shortDesc}</p>
            <small>觸發條件：{inspectedSkill.triggerHint}</small>
          </div>
        </aside>
      </div>
    </div>
  );
};
