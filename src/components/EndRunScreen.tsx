import React from 'react';
import { getPlayerInnate, starLabel } from '../game/data/innates';
import { PASSIVE_SKILLS } from '../game/data/passives';
import type { CupRunState } from '../game/runState';
import { PortraitCanvas } from './PortraitCanvas';

interface EndRunScreenProps {
  run: CupRunState;
  champion: boolean;
  onRestart: () => void;
}

export const EndRunScreen: React.FC<EndRunScreenProps> = ({ run, champion, onRestart }) => {
  const uniquePassives = Array.from(new Set(run.starters.flatMap((p) => p.passives ?? [])));

  return (
    <div className="screen-shell end-screen">
      <div
        className="px-panel"
        style={{
          padding: 24,
          maxWidth: 780,
          margin: '0 auto',
          width: '100%',
          textAlign: 'center',
          borderColor: champion ? '#facc15' : '#fb7185',
        }}
      >
        <div className="px-tag tag-gold" style={{ marginBottom: 14 }}>
          {champion ? '🏆 STREET HOOPS 3v3 CHAMPIONS!!' : 'KNOCKOUT RUN SUMMARY'}
        </div>
        <h1
          style={{
            margin: '0 0 8px',
            fontSize: champion ? 34 : 28,
            color: champion ? '#fde047' : '#fda4af',
          }}
        >
          {champion ? `🏆 ${run.clubName} 稱霸星光全明星巨蛋！` : `止步第 ${run.currentRound} 輪街頭賽`}
        </h1>
        <p style={{ color: '#cbd5e1', margin: '0 0 18px', fontSize: 14 }}>
          {champion
            ? '全場沸騰起立致敬！你的黃金三巨頭用專屬天生技與雙人合體絕殺捧起了 3v3 冠軍金盃！'
            : '籃球永遠有下一場絕殺！調整你的鐵三角陣容、特技互剋與被動搭配，再戰街頭之巔！'}
        </p>

        {/* Starting 3 Hall of Fame */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 18,
          }}
        >
          {run.starters.map((p) => {
            const inn = getPlayerInnate(p);
            const stars = p.innateStars ?? 1;
            return (
              <div
                key={p.id}
                style={{
                  background: 'rgba(7,11,22,0.8)',
                  border: `2px solid ${inn.color}`,
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  minWidth: 118,
                }}
              >
                <PortraitCanvas player={p} kit={run.kit} size={58} />
                <strong style={{ fontSize: 13 }}>{p.name}</strong>
                <small style={{ fontSize: 11, color: '#facc15' }}>
                  {inn.icon} {inn.name} {starLabel(stars)}
                </small>
              </div>
            );
          })}
        </div>

        {/* Cup History */}
        <div style={{ textAlign: 'left', marginBottom: 16 }}>
          <div className="panel-eyebrow">本屆 3v3 爭霸戰績紀錄</div>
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
                  {h.wentOvertime ? ' (OT)' : ''} — MVP: {h.mvpName}
                </span>
              </div>
            ))}
          </div>
        </div>

        {uniquePassives.length > 0 && (
          <div style={{ marginBottom: 18, fontSize: 13, color: '#64efc4' }}>
            覺醒被動技：
            {uniquePassives.map((pid) => `${PASSIVE_SKILLS[pid].icon}${PASSIVE_SKILLS[pid].name}`).join(' ・ ')}
          </div>
        )}

        <button
          className="px-btn px-btn-gold"
          style={{ fontSize: 16, padding: '12px 26px' }}
          onClick={onRestart}
        >
          🏀 再開一趟 3v3 絕殺征程
        </button>
      </div>
    </div>
  );
};
