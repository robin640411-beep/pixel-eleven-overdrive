import React, { useRef, useState } from 'react';
import { loadUnlockedBlockIds } from '../engine/blockCatalog';
import { loadUnlockedCrossoverIds } from '../engine/crossoverCatalog';
import { loadUnlockedDuoIds } from '../engine/duoCatalog';
import { loadUnlockedDunkIds } from '../engine/matchEngine';
import { loadUnlockedPassIds } from '../engine/passCatalog';
import { loadUnlockedStealIds } from '../engine/stealCatalog';
import { loadUnlockedThreeIds } from '../engine/threeCatalog';
import { SKILL_META, STYLE_META } from '../game/data/formations';
import { CUP_OPPONENTS, STARTER_CLUBS } from '../game/data/roster';
import { CHAPTERS } from '../game/tour';
import type { ClubPreset, OpponentClub } from '../game/types';
import { DunkGalleryModal } from './DunkGalleryModal';
import { PortraitCanvas } from './PortraitCanvas';
import { StreetPoster } from './StreetPoster';
import '../styles/title.css';
import '../styles/cup.css';

interface TitleScreenProps {
  onSelectClub: (club: ClubPreset) => void;
  onQuickKickoff: (club: ClubPreset, opp: OpponentClub, court: OpponentClub) => void;
  championshipsWon: number;
  onStartCareer: (club: ClubPreset) => void;
  onContinue: () => void;
  saved?: { club: string; chapter: string; games: number; ended: boolean };
  careerTitles: number;
}

const modes = { career: '街頭生涯', cup: '街頭爭霸盃', quick: '快速比賽' };
type Mode = keyof typeof modes;

const opponentGroups = [
  { name: modes.cup, clubs: CUP_OPPONENTS },
  ...CHAPTERS.map(({ name, opponents, boss }) => ({
    name,
    clubs: [...opponents, boss].filter((o) => !CUP_OPPONENTS.some((c) => c.enName === o.enName)),
  })),
];
const exhibitionClubs = opponentGroups.flatMap((g) => g.clubs);
const exhibitionCourts = CHAPTERS.map((c) => c.boss);

const pixels = {
  ball: 'M6 0h4v1H6zM3 2h3v3L4 7 2 5V4h1zM1 6l2 2-2 2zM1 11l4-4 4 4-4 4H4v-1H3v-1H2v-2zM7 15l3-3 3 2-3 2H7zM15 6l-3 3-5-5V1h4v1h2v2h2zM14 13l-3-3 4-3v4h-1z',
  book: 'M0 2h6v1h1v1h2V3h1V2h6v12h-6v1H6v-1H0zm2 2v8h4v1h1V6H6V5H5V4zm12 0h-3v1h-1v1H9v7h1v-1h4z',
  cup: 'M3 1h10v2h3v5h-2v1h-2v1H9v3h3v2H4v-2h3v-3H4V9H2V8H0V3h3zm0 4H2v2h1zm10 2h1V5h-1zM5 3v4h1v1h1V3z',
  quick: 'M7 0h7L9 6h5L4 16l2-7H1Z',
  go: 'M2 1h4v1h1v1h1v1h1v1h1v1h1v4h-1v1H9v1H8v1H7v1H6v1H2v-2h1v-1h1v-1h1v-1h1V9h1V7H6V6H5V5H4V4H3V3H2z',
  selected: 'M1 7h3v2h2v2h1V9h2V7h2V5h2V3h3v4h-2v2h-2v2h-2v2H8v2H5v-2H3v-2H1z',
};

function Glyph({ name }: { name: keyof typeof pixels }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
      <path fillRule="evenodd" d={pixels[name]} />
    </svg>
  );
}

function TitleLogo() {
  return (
    <h1 className="arcade-logo" aria-label="熱血街球監督：絕殺 3v3">
      <span>熱血街球監督</span>
      <strong>
        絕殺
        <svg aria-hidden="true" viewBox="0 0 142 74">
          <defs>
            <linearGradient id="slam-fill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#ffe87b" />
              <stop offset=".5" stopColor="#ffb538" />
              <stop offset="1" stopColor="#ff7326" />
            </linearGradient>
          </defs>
          <path
            fill="url(#slam-fill)"
            d="M0 3H44L50 9V30L43 37L50 44V65L44 71H0V56H33V44H10V30H33V18H0Z
            M92 3H136L142 9V30L135 37L142 44V65L136 71H92V56H125V44H102V30H125V18H92Z
            M50 25H65L71 50L77 25H92L79 71H63Z"
          />
        </svg>
      </strong>
      <small>OVERDRIVE</small>
    </h1>
  );
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onSelectClub,
  onQuickKickoff,
  championshipsWon,
  onStartCareer,
  onContinue,
  saved,
  careerTitles,
}) => {
  const [showGallery, setShowGallery] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [club, setClub] = useState(STARTER_CLUBS[0]);
  const [opp, setOpp] = useState(CUP_OPPONENTS[0]);
  const [court, setCourt] = useState(CUP_OPPONENTS[0]);
  const replaceSave = useRef<HTMLDialogElement>(null);
  const unlockedCount =
    loadUnlockedDunkIds().length +
    loadUnlockedCrossoverIds().length +
    loadUnlockedThreeIds().length +
    loadUnlockedPassIds().length +
    loadUnlockedStealIds().length +
    loadUnlockedBlockIds().length +
    loadUnlockedDuoIds().length;

  const chooseMode = (next: Mode | null) => {
    setMode(next);
    window.scrollTo(0, 0);
  };

  const start = () => {
    if (mode === 'cup') onSelectClub(club);
    if (mode === 'quick') onQuickKickoff(club, opp, court);
    if (mode === 'career') {
      if (saved) replaceSave.current?.showModal();
      else onStartCareer(club);
    }
  };

  return (
    <>
      <div className={`arcade-home${mode ? ' is-selecting' : ''}`}>
        <div className="arcade-scene">
          <StreetPoster />
        </div>
        <header className="arcade-nav">
          {mode ? (
            <button className="arcade-back" onClick={() => chooseMode(null)}>
              <Glyph name="go" /> 返回首頁
            </button>
          ) : (
            <div className="arcade-brand">
              <Glyph name="ball" /> STREET HOOPS
            </div>
          )}
          <button className="arcade-book" onClick={() => setShowGallery(true)}>
            <Glyph name="book" /> 動作圖鑑{' '}
            <b>
              {unlockedCount}
              <span> / 228</span>
            </b>
          </button>
        </header>

        {!mode ? (
          <main className="arcade-main">
            <TitleLogo />
            <div className="arcade-play">
              <button
                className="arcade-primary"
                onClick={saved ? onContinue : () => chooseMode('career')}
              >
                <span>
                  <strong>
                    {saved ? (saved.ended ? '回顧街頭生涯' : '繼續街頭生涯') : modes.career}
                  </strong>
                  <small>
                    {saved
                      ? `${saved.club}・${saved.chapter}・第 ${saved.games} / 30 戰`
                      : '1-3★專屬天生技、18種被動技、羈絆雙人技與勝場領獎稱霸 30 戰'}
                  </small>
                </span>
                <Glyph name="go" />
              </button>
              <div className="arcade-other">
                {(['cup', 'quick'] as const).map((key) => (
                  <button key={key} onClick={() => chooseMode(key)}>
                    <Glyph name={key} /> {modes[key]}
                  </button>
                ))}
              </div>
              {saved && (
                <button className="arcade-new" onClick={() => chooseMode('career')}>
                  ＋ 展開新生涯
                </button>
              )}
            </div>
          </main>
        ) : (
          <main className="arcade-choose">
            <header>
              <div>
                <small>{modes[mode]}</small>
                <h1>選擇你的創隊三人組</h1>
              </div>
              <p>
                {mode === 'career'
                  ? '無金錢無商店！先打贏對手再領戰利品！每位球員都有獨一無二的 1-3★ 天生技、18 種個人被動技、羈絆雙人合體技與 32 種街頭奇遇！'
                  : mode === 'cup'
                    ? '四場單淘汰快打！調整對位特技互剋、招募傳奇球星與覺醒被動技奪冠。'
                    : '自由挑選 30 支街頭勁旅與五大球場，直接開打搶 21 分！'}
              </p>
            </header>
            <div className="arcade-teams" role="group" aria-label="你的球隊">
              {STARTER_CLUBS.map((team) => {
                const styles = team.starters.map((p) => {
                  const st = STYLE_META[SKILL_META[p.skill].style];
                  return `${st.icon}${st.short}`;
                });
                return (
                  <button
                    key={team.id}
                    aria-pressed={team === club}
                    style={{ '--team': team.badgeColor } as React.CSSProperties}
                    onClick={() => setClub(team)}
                  >
                    <span className="arcade-tick">
                      <Glyph name="selected" />
                    </span>
                    <span className="arcade-faces">
                      {team.starters.map((p) => (
                        <PortraitCanvas key={p.id} player={p} kit={team.kit} />
                      ))}
                    </span>
                    <span className="arcade-team-info">
                      <small>{team.enName}</small>
                      <strong>{team.name}</strong>
                      <span>{styles.join(' ・ ')}</span>
                    </span>
                    <span className="arcade-lineup">
                      {team.starters.map((p) => `${p.name}「${p.nickname}」`).join(' / ')}
                    </span>
                  </button>
                );
              })}
            </div>
            {mode === 'quick' && (
              <div className="arcade-versus">
                <label>
                  對手
                  <select
                    value={opp.enName}
                    onChange={(e) => setOpp(exhibitionClubs[e.target.selectedIndex])}
                  >
                    {opponentGroups.map((g) => (
                      <optgroup key={g.name} label={g.name}>
                        {g.clubs.map((o) => (
                          <option key={o.enName} value={o.enName}>
                            {o.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label>
                  球場
                  <select
                    value={court.court}
                    onChange={(e) => setCourt(exhibitionCourts[e.target.selectedIndex])}
                  >
                    {exhibitionCourts.map((o) => (
                      <option key={o.court} value={o.court}>
                        {o.courtName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <button className="arcade-primary" onClick={start}>
              {mode === 'career' ? '3 人創隊・展開街頭生涯' : mode === 'cup' ? '進入更衣室' : '開始比賽'}
              <Glyph name="go" />
            </button>
          </main>
        )}
        {!mode && (
          <footer className="arcade-record">
            <Glyph name="cup" /> 生涯冠軍 <b>{careerTitles}</b> <i /> 盃賽冠軍 <b>{championshipsWon}</b>
          </footer>
        )}
        <dialog className="arcade-confirm" ref={replaceSave} aria-labelledby="replace-heading">
          <h2 id="replace-heading">要展開新生涯嗎？</h2>
          <p>
            選擇「{club.name}」會覆蓋「{saved?.club}」的 {saved?.games} 場生涯存檔。原有的球員特技培養和羈絆將無法復原。
          </p>
          <div>
            <button onClick={() => replaceSave.current?.close()}>保留存檔</button>
            <button onClick={() => onStartCareer(club)}>確認覆蓋</button>
          </div>
        </dialog>
      </div>
      {showGallery && <DunkGalleryModal onClose={() => setShowGallery(false)} />}
    </>
  );
};
