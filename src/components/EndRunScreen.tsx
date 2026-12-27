import React from 'react';
import { RELICS } from '../game/data/relics';
import type { CupRunState } from '../game/runState';
import { PortraitCanvas } from './PortraitCanvas';

interface EndRunScreenProps {
  run: CupRunState;
  champion: boolean;
  onRestart: () => void;
}

export const EndRunScreen: React.FC<EndRunScreenProps> = ({ run, champion, onRestart }) => {
  return (
    <div className="screen-shell end-screen">
      <div
        className="px-panel"
        style={{
          padding: 28,
          maxWidth: 820,
          margin: '0 auto',
          width: '100%',
          textAlign: 'center',
          borderColor: champion ? '#facc15' : '#fb7185',
        }}
      >
        <div className="px-tag tag-gold" style={{ marginBottom: 14 }}>
          {champion ? '🏆 OVERDRIVE CUP CHAMPIONS!!' : 'KNOCKOUT RUN SUMMARY'}
        </div>
        <h1
          style={{
            margin: '0 0 8px',
            fontSize: champion ? 40 : 32,
            color: champion ? '#fde047' : '#fda4af',
          }}
        >
          {champion ? `🏆 ${run.clubName} 制霸星夜決賽！` : `止步第 ${run.currentRound} 輪淘汰賽`}
        </h1>
        <p style={{ color: '#cbd5e1', margin: '0 0 20px', fontSize: 15 }}>
          {champion
            ? '全場五萬名像素觀眾起立致敬！你用最華麗的戰術與必殺技捧起了絕殺盃金盃！'
            : '差一步就能再創奇蹟！整理戰術思路，再帶隊殺回星光冠軍巨蛋吧！'}
        </p>

        {/* Starting 7 Hall of Fame Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 20,
          }}
        >
          {run.starters.map((p) => (
            <div
              key={p.id}
              style={{
                background: 'rgba(7,11,22,0.75)',
                border: '1px solid #2c3e6b',
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <PortraitCanvas player={p} kit={run.kit} size={48} />
              <strong style={{ fontSize: 12 }}>{p.name}</strong>
              <small style={{ fontSize: 10, color: '#94a3b8' }}>{p.role}</small>
            </div>
          ))}
        </div>

        {/* Tournament Match Log */}
        <div style={{ textAlign: 'left', marginBottom: 18 }}>
          <div className="panel-eyebrow">本屆絕殺盃征程紀錄</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {run.history.map((h) => (
              <div
                key={h.round}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  background: 'rgba(7,11,22,0.75)',
                  borderLeft: `4px solid ${h.won ? '#10b981' : '#ef4444'}`,
                  fontSize: 13,
                }}
              >
                <span>
                  <strong>R{h.round}</strong> vs {h.opponentName}
                </span>
                <span>
                  <strong>
                    {h.homeScore} : {h.awayScore}
                  </strong>
                  {h.decidedByPk ? ` (PK ${h.pkHomeScore}:${h.pkAwayScore})` : ''} — MVP: {h.mvpName}
                </span>
              </div>
            ))}
          </div>
        </div>

        {run.relics.length > 0 && (
          <div style={{ marginBottom: 20, fontSize: 13, color: '#fde68a' }}>
            裝備徽章：
            {run.relics.map((rid) => `${RELICS[rid].icon}${RELICS[rid].name}`).join(' ・ ')}
          </div>
        )}

        <button className="px-btn px-btn-gold" style={{ fontSize: 16, padding: '12px 28px' }} onClick={onRestart}>
          🔥 開啟全新一趟絕殺盃征程
        </button>
      </div>
    </div>
  );
};
