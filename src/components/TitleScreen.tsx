import React, { useState } from 'react';
import { loadUnlockedCrossoverIds } from '../engine/crossoverCatalog';
import { loadUnlockedDunkIds } from '../engine/matchEngine';
import { loadUnlockedPassIds } from '../engine/passCatalog';
import { loadUnlockedThreeIds } from '../engine/threeCatalog';
import { SKILL_META, TACTIC_META } from '../game/data/formations';
import { STARTER_CLUBS } from '../game/data/roster';
import type { ClubPreset } from '../game/types';
import { DunkGalleryModal } from './DunkGalleryModal';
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
  const [showGallery, setShowGallery] = useState(false);
  const unlockedCount =
    loadUnlockedDunkIds().length +
    loadUnlockedCrossoverIds().length +
    loadUnlockedThreeIds().length +
    loadUnlockedPassIds().length;

  return (
    <div className="screen-shell title-screen">
      <div className="title-hero">
        <div className="title-badge-row">
          <span className="px-tag tag-gold">3v3 街頭淘汰盃・全 4 場制霸（每場搶 21 分）</span>
          <button
            className="px-btn px-btn-fire px-btn-mini"
            onClick={() => setShowGallery(true)}
          >
            🔥 190 種狂暴動作圖鑑＆試演（100扣・40過人・30三分・20傳球｜{unlockedCount}/190）
          </button>
          {championshipsWon > 0 && (
            <span className="px-tag tag-emerald">🏆 制霸冠軍：{championshipsWon} 次</span>
          )}
        </div>
        <h1 className="hero-title">
          <span className="hero-title-cn">熱血街球監督：絕殺 3v3</span>
          <span className="hero-title-en">STREET HOOPS 3v3: OVERDRIVE</span>
        </h1>
        <p className="hero-subtitle">
          經典 NBA JAM 橫向全場 3v3（左右雙籃框快攻對決）！內建 100 種灌籃＋40 種過人＋30 種三分＋20 種神仙傳球，男女混編誇張大頭球星激戰 4 場街頭爭霸盃。
        </p>
      </div>

      <div className="club-grid">
        {STARTER_CLUBS.map((club) => {
          const ace = club.starters[1] ?? club.starters[0];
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
                  <div className="ace-label">當家王牌 #{ace.appearance.number}</div>
                  <div className="ace-name">
                    {ace.name} &ldquo;{ace.nickname}&rdquo;
                  </div>
                  <span
                    className="skill-pill"
                    style={{ borderColor: aceSkill.color, color: aceSkill.accent }}
                  >
                    ⚡ {aceSkill.name}
                  </span>
                </div>
              </div>

              <div className="club-tags">
                <span className="mini-chip">NBA JAM 全場雙框 3v3</span>
                <span className="mini-chip" style={{ color: tac.color }}>
                  招牌 {tac.name}
                </span>
                <span className="mini-chip">3 先發 + 2 奇兵</span>
              </div>

              <div className="club-actions">
                <button className="px-btn px-btn-primary" onClick={() => onSelectClub(club)}>
                  進入更衣室排陣 →
                </button>
                <button className="px-btn px-btn-ghost" onClick={() => onQuickKickoff(club)}>
                  🏀 直接開打！
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="title-footer-hints">
        <span>🕹️ 經典 <strong>NBA JAM 橫向捲動視角</strong>（我方攻右框・對手攻左框・全場狂飆快攻！）</span>
        <span>💥 內建 <strong>190 種真實動作</strong>（100 灌籃＋40 過人＋30 三分＋20 神傳，全可 60fps 試演！）</span>
        <span>📱 電腦寬螢幕＋手機直／橫式雙介面支援，單手也能一鍵指揮 <strong>CLUTCH TIME</strong></span>
      </div>

      {showGallery && <DunkGalleryModal onClose={() => setShowGallery(false)} />}
    </div>
  );
};
