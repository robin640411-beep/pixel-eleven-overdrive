import React, { useMemo, useState } from 'react';
import {
  ARCHETYPE_LABEL,
  computeChemistryLinks,
  FORMATIONS,
  getPlayerOverall,
  SKILL_META,
  TACTIC_META,
} from '../game/data/formations';
import { RELICS } from '../game/data/relics';
import { CUP_OPPONENTS } from '../game/data/roster';
import { getCurrentOpponent, type CupRunState } from '../game/runState';
import type { FormationId, PlayerData, TacticStyle } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

interface LockerRoomProps {
  run: CupRunState;
  onChangeFormation: (f: FormationId) => void;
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
  onChangeFormation,
  onChangeTactic,
  onSwapSlot,
  onKickoff,
  onBackTitle,
}) => {
  const [selected, setSelected] = useState<SlotRef | null>(null);
  const [inspected, setInspected] = useState<PlayerData>(run.starters[6] ?? run.starters[0]);

  const formation = FORMATIONS[run.formation];
  const opp = getCurrentOpponent(run.currentRound);
  const oppAce = opp.starters[5] ?? opp.starters[6];

  const chemistryLinks = useMemo(
    () => computeChemistryLinks(run.formation, run.starters),
    [run.formation, run.starters],
  );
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
    // Prevent swapping GK out of slot 0 with non-GK accidentally unless intended
    onSwapSlot(selected, ref);
    setSelected(null);
  };

  const statRows: Array<{ label: string; key: keyof PlayerData['stats']; color: string }> = [
    { label: '速度 SPD', key: 'spd', color: '#22d3ee' },
    { label: '射術 SHO', key: 'sho', color: '#ff5a36' },
    { label: '傳控 PAS', key: 'pas', color: '#a855f7' },
    { label: '防守 DEF', key: 'def', color: '#34d399' },
    { label: '體能 STA', key: 'sta', color: '#facc15' },
  ];

  const inspectedSkill = SKILL_META[inspected.skill];
  const inspectedArch = ARCHETYPE_LABEL[inspected.archetype];

  return (
    <div className="screen-shell locker-screen">
      {/* Top Cup Bracket Header */}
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
          ⚽ 開球！KICK OFF
        </button>
      </header>

      <div className="locker-main-grid">
        {/* Left: Opponent Scout & Active Relics */}
        <aside className="locker-col-left">
          <section className="px-panel scout-panel">
            <div className="panel-eyebrow">NEXT MATCH・{opp.stageName}</div>
            <h2 className="opp-title" style={{ color: opp.kit.secondary }}>
              VS {opp.name}
            </h2>
            <div className="opp-stadium-meta">
              <span>🏟️ {opp.stadiumName}</span>
              <span>{opp.weatherLabel}</span>
            </div>

            <div className="opp-ace-row">
              <PortraitCanvas player={oppAce} kit={opp.kit} size={56} />
              <div>
                <div className="ace-label">對手警戒王牌</div>
                <div className="ace-name">
                  {oppAce.name} <small>({oppAce.nickname})</small>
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
            <div className="scout-tip">💡 球探提示：{opp.styleNote}</div>
          </section>

          <section className="px-panel relics-panel">
            <div className="panel-eyebrow">戰術徽章 RELICS ({run.relics.length})</div>
            {run.relics.length === 0 ? (
              <p className="muted-note">首戰獲勝後，可解鎖 3 選 1 強力戰術徽章與傳奇球星！</p>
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

        {/* Center: Visual 7v7 Pitch Board with Live Golden Chemistry Links */}
        <section className="px-panel pitch-board-panel">
          <div className="pitch-board-toolbar">
            <div className="toolbar-group">
              <span className="toolbar-label">陣型</span>
              {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                <button
                  key={fid}
                  className={`px-btn px-btn-mini ${run.formation === fid ? 'active' : ''}`}
                  onClick={() => onChangeFormation(fid)}
                >
                  {fid}
                </button>
              ))}
            </div>
            <div className="chem-counter">
              ✨ 黃金默契：<strong>{goldenCount}</strong> 條
            </div>
          </div>

          {selected && (
            <div className="swap-banner">
              🔄 已選取【
              {(selected.zone === 'starter'
                ? run.starters[selected.index]
                : run.bench[selected.index]
              )?.name}
              】— 再點擊任一球員即可互換位置
            </div>
          )}

          <div className="tactical-pitch">
            {/* Pitch decorative lines */}
            <div className="tp-halfline" />
            <div className="tp-circle" />
            <div className="tp-box-left" />
            <div className="tp-box-right" />

            {/* SVG Chemistry Links */}
            <svg className="tp-chem-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
              {chemistryLinks.map((link, i) => {
                const a = formation.slots[link.fromIndex];
                const b = formation.slots[link.toIndex];
                return (
                  <line
                    key={i}
                    x1={a.x * 100}
                    y1={a.y * 100}
                    x2={b.x * 100}
                    y2={b.y * 100}
                    stroke={link.strength === 2 ? '#facc15' : '#38bdf8'}
                    strokeWidth={link.strength === 2 ? 1.15 : 0.7}
                    strokeDasharray={link.strength === 2 ? '2.5 1.5' : '1.5 1.5'}
                    className={link.strength === 2 ? 'chem-line-gold' : ''}
                  />
                );
              })}
            </svg>

            {/* 7 Starter Nodes */}
            {formation.slots.map((slot) => {
              const p = run.starters[slot.index];
              if (!p) return null;
              const isSelected = selected?.zone === 'starter' && selected.index === slot.index;
              const isInspected = inspected.id === p.id;
              return (
                <button
                  key={slot.index}
                  className={`pitch-node ${isSelected ? 'selected' : ''} ${isInspected ? 'inspected' : ''}`}
                  style={{ left: `${slot.x * 100}%`, top: `${slot.y * 100}%` }}
                  onClick={() => handleSlotClick({ zone: 'starter', index: slot.index }, p)}
                >
                  <div className="node-ovr">{getPlayerOverall(p)}</div>
                  <PortraitCanvas player={p} kit={run.kit} size={42} />
                  <div className="node-name">{p.name}</div>
                  <div className="node-role">{slot.label}</div>
                </button>
              );
            })}
          </div>

          {/* Starting Tactic Selector + Bench */}
          <div className="tactic-row">
            <span className="toolbar-label">開局戰術</span>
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

          <div className="bench-strip">
            <div className="bench-label">超級替補席（點擊任意兩名球員可互換位置）</div>
            <div className="bench-cards">
              {run.bench.map((bp, idx) => {
                const isSelected = selected?.zone === 'bench' && selected.index === idx;
                return (
                  <button
                    key={bp.id}
                    className={`bench-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSlotClick({ zone: 'bench', index: idx }, bp)}
                  >
                    <PortraitCanvas player={bp} kit={run.kit} size={38} />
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
        </section>

        {/* Right: Crisp 5-Stat Player Inspector */}
        <aside className="px-panel inspector-panel">
          <div className="panel-eyebrow">球員檔案 PLAYER CARD</div>
          <div className="inspector-head">
            <PortraitCanvas player={inspected} kit={run.kit} size={74} />
            <div>
              <span className="arch-badge" style={{ background: inspectedArch.color }}>
                {inspectedArch.name}
              </span>
              <h3 className="inspector-name">{inspected.name}</h3>
              <div className="inspector-nick">
                #{inspected.appearance.number}・{inspected.nickname}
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

          <div
            className="inspector-skill-box"
            style={{ borderColor: inspectedSkill.color }}
          >
            <div className="skill-en" style={{ color: inspectedSkill.color }}>
              SIGNATURE SKILL // {inspectedSkill.enName}
            </div>
            <div className="skill-title">⚡ {inspectedSkill.name}</div>
            <p>{inspectedSkill.shortDesc}</p>
            <small>發動條件：{inspectedSkill.triggerHint}</small>
          </div>
        </aside>
      </div>
    </div>
  );
};
