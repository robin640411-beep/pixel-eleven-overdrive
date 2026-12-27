import React from 'react';
import { SKILL_META, TACTIC_META } from '../game/data/formations';
import { STARTER_CLUBS } from '../game/data/roster';
import type { ClubPreset } from '../game/types';
import { PortraitCanvas } from './PortraitCanvas';

interface TitleScreenProps {
  onSelectClub: (club: ClubPreset) => void;
  onQuickKickoff: (club: ClubPreset) => void;
  championshipsWon: number;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onSelectClub,
  onQuickKickoff,
  championshipsWon,
}) => {
  return (
    <div className="screen-shell title-screen">
      <div className="title-hero">
        <div className="title-badge-row">
          <span className="px-tag tag-gold">HD-2D NEO-PIXEL SOCCER MANAGER</span>
          {championshipsWon > 0 && (
            <span className="px-tag tag-emerald">🏆 累計奪冠：{championshipsWon} 次</span>
          )}
        </div>
        <h1 className="hero-title">
          <span className="hero-title-cn">熱血像素監督：絕殺盃</span>
          <span className="hero-title-en">PIXEL ELEVEN: OVERDRIVE</span>
        </h1>
        <p className="hero-subtitle">
          告別繁瑣報表！用華麗像素必殺、動態運鏡重播、關鍵子彈時間與 Roguelike 球星選秀，四戰直闖星夜總決賽。
        </p>
      </div>

      <div className="club-grid">
        {STARTER_CLUBS.map((club) => {
          const ace = club.starters[6] ?? club.starters[4];
          const aceSkill = SKILL_META[ace.skill];
          const tac = TACTIC_META[club.tactic];

          return (
            <div
              key={club.id}
              className="px-panel club-card"
              style={{ '--accent': club.badgeColor } as React.CSSProperties}
            >
              <div className="club-card-head">
                <div
                  className="club-crest"
                  style={{
                    background: `linear-gradient(135deg, ${club.badgeColor}, ${club.badgeAccent})`,
                  }}
                >
                  {club.name.slice(0, 2)}
                </div>
                <div>
                  <div className="club-en">{club.enName}</div>
                  <h2 className="club-name">{club.name}</h2>
                </div>
              </div>

              <p className="club-motto">{club.motto}</p>

              <div className="club-ace-box">
                <PortraitCanvas player={ace} kit={club.kit} size={60} />
                <div className="club-ace-meta">
                  <div className="ace-label">隊內王牌・{ace.nickname}</div>
                  <div className="ace-name">{ace.name}</div>
                  <span
                    className="skill-pill"
                    style={{ borderColor: aceSkill.color, color: aceSkill.accent }}
                  >
                    ⚡ {aceSkill.name}
                  </span>
                </div>
              </div>

              <div className="club-tags">
                <span className="mini-chip">陣型 {club.formation}</span>
                <span className="mini-chip" style={{ color: tac.color }}>
                  風格 {tac.name}
                </span>
                <span className="mini-chip">7 先發 + 3 奇兵</span>
              </div>

              <div className="club-actions">
                <button className="px-btn px-btn-primary" onClick={() => onSelectClub(club)}>
                  進入更衣室備戰 →
                </button>
                <button className="px-btn px-btn-ghost" onClick={() => onQuickKickoff(club)}>
                  ⚡ 直接開踢！
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="title-footer-hints">
        <span>📱 完整支援手機直式單手＆橫式全螢幕觸控遊玩</span>
        <span>⏱️ 關鍵時刻觸發慢動作 <strong>CLUTCH TIME</strong> 神指揮</span>
        <span>🔥 集滿氣勢一鍵引爆 <strong>OVERDRIVE</strong> 全隊覺醒</span>
      </div>
    </div>
  );
};
