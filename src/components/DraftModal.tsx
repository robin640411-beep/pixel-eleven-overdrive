import React, { useState } from 'react';
import { ARCHETYPE_LABEL, getPlayerOverall, SKILL_META } from '../game/data/formations';
import { getPlayerInnate, innateDescForStars, starLabel } from '../game/data/innates';
import { PASSIVE_SKILLS } from '../game/data/passives';
import type { CupRunState } from '../game/runState';
import type { PassiveSkillId, PlayerData } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

interface DraftModalProps {
  run: CupRunState;
  onCompleteDraft: (
    pickedPlayer: PlayerData | null,
    replaceTarget: { zone: 'starter' | 'bench'; index: number } | null,
    pickedPassive: PassiveSkillId,
  ) => void;
}

export const DraftModal: React.FC<DraftModalProps> = ({ run, onCompleteDraft }) => {
  const [step, setStep] = useState<'player' | 'replace' | 'passive'>('player');
  const [pickedPlayer, setPickedPlayer] = useState<PlayerData | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<{ zone: 'starter' | 'bench'; index: number } | null>(
    null,
  );

  const handleChoosePlayer = (p: PlayerData) => {
    setPickedPlayer(p);
    setStep('replace');
  };

  const handleChooseTrainAll = () => {
    setPickedPlayer(null);
    setReplaceTarget(null);
    setStep('passive');
  };

  const handleChooseReplace = (zone: 'starter' | 'bench', index: number) => {
    setReplaceTarget({ zone, index });
    setStep('passive');
  };

  const handleChoosePassive = (pid: PassiveSkillId) => {
    onCompleteDraft(pickedPlayer, replaceTarget, pid);
  };

  return (
    <div className="screen-shell draft-screen">
      <div className="draft-header">
        <span className="px-tag tag-gold">
          ROUND {run.currentRound} VICTORY // 街頭選秀強化
        </span>
        <h1 style={{ margin: '12px 0 6px', fontSize: 28 }}>
          {step === 'player' && '步驟 1 / 2：招募傳奇街球星（3 選 1）'}
          {step === 'replace' && `讓【${pickedPlayer?.name}】取代哪個位置？`}
          {step === 'passive' && '步驟 2 / 2：全先發覺醒個人被動技（3 選 1）'}
        </h1>
        <p style={{ margin: 0, color: '#cbd5e1', fontSize: 14 }}>
          {step === 'player' && '在 3v3 賽場，補進一位擁有專屬天生技的王牌立刻顛覆全場！'}
          {step === 'replace' && '點選 3 名先發或 2 名板凳中的任一席位完成替換'}
          {step === 'passive' && '每位先發同時覺醒此個人被動技能（且天生技星級同步晉升）！'}
        </p>
      </div>

      {step === 'player' && (
        <>
          <div className="draft-grid">
            {run.draftCandidates.map((p) => {
              const sk = SKILL_META[p.skill];
              const arch = ARCHETYPE_LABEL[p.archetype];
              const inn = getPlayerInnate(p);
              const stars = p.innateStars ?? 2;
              return (
                <button
                  key={p.id}
                  className={`px-panel draft-card ${p.rarity === 'legend' ? 'legend' : ''}`}
                  onClick={() => handleChoosePlayer(p)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="arch-badge" style={{ background: arch.color }}>
                      {p.role}・{arch.name}
                    </span>
                    <span style={{ fontFamily: '"Press Start 2P", monospace', fontSize: 11, color: '#facc15' }}>
                      {p.rarity === 'legend' ? '★ LEGEND' : '★ STAR'} {getPlayerOverall(p)}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <PortraitCanvas player={p} kit={run.kit} size={66} />
                    <div>
                      <div style={{ fontSize: 19, fontWeight: 900 }}>
                        {p.name}「{p.nickname}」
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>
                        #{p.appearance.number}・{p.appearance.gender === 'female' ? '♀ 女子傳奇' : '♂ 男子傳奇'}
                      </div>
                      <span
                        className="skill-pill"
                        style={{ borderColor: sk.color, color: sk.accent, marginTop: 4 }}
                      >
                        ⚡ {sk.name}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: 11.5,
                      color: '#fef3c7',
                      background: 'rgba(15,23,42,0.75)',
                      padding: '6px 8px',
                      borderLeft: `3px solid ${inn.color}`,
                    }}
                  >
                    <strong style={{ color: inn.color }}>
                      {inn.icon} 天生技：{inn.name} {starLabel(stars)}
                    </strong>
                    <div style={{ marginTop: 2 }}>{innateDescForStars(inn, stars)}</div>
                  </div>

                  <div className="stat-bars" style={{ marginBottom: 4 }}>
                    {(
                      [
                        ['SPD', p.stats.spd, '#22d3ee'],
                        ['SHT', p.stats.sht, '#a855f7'],
                        ['DNK', p.stats.dnk, '#ff5a36'],
                        ['DEF', p.stats.def, '#10b981'],
                      ] as const
                    ).map(([lbl, val, col]) => (
                      <div key={lbl} className="stat-row" style={{ gridTemplateColumns: '38px 1fr 24px' }}>
                        <span>{lbl}</span>
                        <div className="stat-track">
                          <div className="stat-fill" style={{ width: `${val}%`, background: col }} />
                        </div>
                        <strong>{val}</strong>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ textAlign: 'center' }}>
            <button className="px-btn px-btn-ghost" onClick={handleChooseTrainAll}>
              💪 放棄招募，改為【街頭魔鬼特訓】：全先發三人 5 維屬性 +5！
            </button>
          </div>
        </>
      )}

      {step === 'replace' && pickedPlayer && (
        <div className="px-panel replace-picker">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>點擊現有陣容中的任一席位完成替換：</strong>
            <button className="px-btn px-btn-mini" onClick={() => setStep('player')}>
              ← 重選球星
            </button>
          </div>
          <div className="replace-grid">
            {run.starters.map((p, idx) => (
              <button
                key={p.id}
                className="bench-card"
                onClick={() => handleChooseReplace('starter', idx)}
              >
                <PortraitCanvas player={p} kit={run.kit} size={42} />
                <div className="bench-card-info">
                  <strong>{p.name}</strong>
                  <span>先發 {p.role}・OVR {getPlayerOverall(p)}</span>
                </div>
              </button>
            ))}
            {run.bench.map((p, idx) => (
              <button
                key={p.id}
                className="bench-card"
                onClick={() => handleChooseReplace('bench', idx)}
              >
                <PortraitCanvas player={p} kit={run.kit} size={42} />
                <div className="bench-card-info">
                  <strong>{p.name}</strong>
                  <span>替補 {p.role}・OVR {getPlayerOverall(p)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'passive' && (
        <div className="draft-grid">
          {run.passiveCandidates.map((pid) => {
            const pDef = PASSIVE_SKILLS[pid];
            return (
              <button
                key={pid}
                className="px-panel draft-card legend"
                style={{ borderColor: pDef.color }}
                onClick={() => handleChoosePassive(pid)}
              >
                <div style={{ fontSize: 38 }}>{pDef.icon}</div>
                <div className="skill-en" style={{ color: pDef.color }}>
                  PERSONAL PASSIVE // {pDef.enName}
                </div>
                <h2 style={{ margin: '2px 0 6px', fontSize: 22 }}>{pDef.name}</h2>
                <p style={{ margin: 0, fontSize: 14, color: '#e2e8f0', lineHeight: 1.55 }}>
                  {pDef.description}
                </p>
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 12,
                    fontWeight: 900,
                    color: '#facc15',
                    fontSize: 13,
                  }}
                >
                  點擊讓全先發覺醒此被動技能 →
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
