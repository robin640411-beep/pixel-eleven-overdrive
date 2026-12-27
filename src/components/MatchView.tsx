import React, { useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/soundEngine';
import { HOOP_Y, LEFT_HOOP_X, RIGHT_HOOP_X } from '../engine/constants';
import { MatchEngine, type MatchConfig } from '../engine/matchEngine';
import { SKILL_META, TACTIC_META } from '../game/data/formations';
import type {
  ClutchOptionId,
  MatchHudState,
  MatchResult,
  TacticStyle,
} from '../game/types';
import { MatchRenderer } from '../renderer/matchRenderer';

interface MatchViewProps {
  config: MatchConfig;
  onFinishMatch: (result: MatchResult) => void;
  onAbortToLocker: () => void;
}

function detectMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 768 && window.innerHeight > window.innerWidth;
}

function formatClock(sec: number, isOT: boolean): string {
  if (isOT) return '黃金加時';
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const MatchView: React.FC<MatchViewProps> = ({
  config,
  onFinishMatch,
  onAbortToLocker,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const rendererRef = useRef<MatchRenderer | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [hud, setHud] = useState<MatchHudState | null>(null);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(true);
  const [megaHead, setMegaHead] = useState(true); // Default ON: Classic NBA Jam Big-Head Glory!
  const [selectedBenchIdx, setSelectedBenchIdx] = useState<number | null>(null);
  const [isMobilePortrait, setIsMobilePortrait] = useState<boolean>(() => detectMobilePortrait());

  useEffect(() => {
    const onResize = () => setIsMobilePortrait(detectMobilePortrait());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    const engine = new MatchEngine(config);
    const renderer = new MatchRenderer(config.court, config.homeKit, config.awayKit);
    renderer.megaHeadMode = true;
    const sound = new SoundEngine();

    engineRef.current = engine;
    rendererRef.current = renderer;
    soundRef.current = sound;
    setHud(engine.getHudState());

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      engine.update(dt);
      const events = engine.drainEvents();
      renderer.handleEvents(events, engine);
      sound.handleEvents(events);
      sound.setOverdriveMode(engine.overdriveTimer > 0);

      const distHoop = Math.min(
        Math.hypot(engine.ball.x - LEFT_HOOP_X, engine.ball.y - HOOP_Y),
        Math.hypot(engine.ball.x - RIGHT_HOOP_X, engine.ball.y - HOOP_Y),
      );
      const danger =
        Math.max(0, 1 - distHoop / 250) +
        (engine.overdriveTimer > 0 ? 0.35 : 0) +
        (engine.shotClock <= 3 ? 0.25 : 0);
      sound.updateCrowdExcitement(danger);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderer.render(ctx, engine, dt);
      }

      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.08 || events.length > 0) {
        hudSyncAcc = 0;
        setHud(engine.getHudState());
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    const onKeyDown = (e: KeyboardEvent) => {
      sound.unlock();
      sound.startBgm();
      const key = e.key.toLowerCase();
      if (key === '1') engine.setTactic('pick_roll');
      else if (key === '2') engine.setTactic('iso_hero');
      else if (key === '3') engine.setTactic('splash_three');
      else if (key === '4') engine.setTactic('lockdown_d');
      else if (key === ' ') {
        e.preventDefault();
        engine.triggerOverdrive();
      } else if (engine.clutchPrompt) {
        if (key === 'q' && engine.clutchPrompt.options[0]) {
          engine.resolveClutchOption(engine.clutchPrompt.options[0].id);
        } else if (key === 'w' && engine.clutchPrompt.options[1]) {
          engine.resolveClutchOption(engine.clutchPrompt.options[1].id);
        } else if (key === 'e' && engine.clutchPrompt.options[2]) {
          engine.resolveClutchOption(engine.clutchPrompt.options[2].id);
        }
      }
      setHud(engine.getHudState());
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      sound.stopBgm();
      sound.setMuted(true);
    };
  }, [config]);

  const unlockAudio = () => {
    soundRef.current?.unlock();
    soundRef.current?.startBgm();
  };

  const handleTactic = (t: TacticStyle) => {
    unlockAudio();
    engineRef.current?.setTactic(t);
    if (engineRef.current) setHud(engineRef.current.getHudState());
  };

  const handleOverdrive = () => {
    unlockAudio();
    engineRef.current?.triggerOverdrive();
    if (engineRef.current) setHud(engineRef.current.getHudState());
  };

  const handleClutch = (id: ClutchOptionId) => {
    unlockAudio();
    engineRef.current?.resolveClutchOption(id);
    if (engineRef.current) setHud(engineRef.current.getHudState());
  };

  const handleSubOut = (outPlayerId: string) => {
    if (selectedBenchIdx === null || !engineRef.current) return;
    unlockAudio();
    const ok = engineRef.current.substitutePlayer(outPlayerId, selectedBenchIdx);
    if (ok) {
      setSelectedBenchIdx(null);
      setHud(engineRef.current.getHudState());
    }
  };

  const handleCycleSpeed = () => {
    unlockAudio();
    const eng = engineRef.current;
    if (!eng) return;
    const next = eng.speedMultiplier === 1 ? 1.5 : eng.speedMultiplier === 1.5 ? 2 : 1;
    eng.setSpeed(next);
    setHud(eng.getHudState());
  };

  const handleToggleAutoClutch = () => {
    unlockAudio();
    engineRef.current?.toggleAutoClutch();
    if (engineRef.current) setHud(engineRef.current.getHudState());
  };

  const handleToggleMegaHead = () => {
    unlockAudio();
    const next = !megaHead;
    setMegaHead(next);
    if (rendererRef.current) rendererRef.current.megaHeadMode = next;
  };

  const handleToggleMute = () => {
    unlockAudio();
    if (!soundRef.current) return;
    setMuted(soundRef.current.toggleMute());
  };

  const handleToggleBgm = () => {
    unlockAudio();
    if (!soundRef.current) return;
    setBgmOn(soundRef.current.toggleBgm());
  };

  const handleCanvasClick = () => {
    unlockAudio();
  };

  const latestComment = hud?.commentary[0];

  const renderClutchPanel = (embedded: boolean) =>
    hud?.clutchPrompt ? (
      <div className={embedded ? 'clutch-mobile-sheet' : 'clutch-overlay'}>
        <div className="clutch-head">
          <span>⚡ {hud.clutchPrompt.headline}</span>
          <span>
            {hud.clutchPrompt.playerName} ({hud.clutchPrompt.timeRemaining.toFixed(1)}s)
          </span>
        </div>
        <div className="clutch-timer-track">
          <div
            className="clutch-timer-fill"
            style={{
              width: `${Math.max(
                0,
                (hud.clutchPrompt.timeRemaining / hud.clutchPrompt.duration) * 100,
              )}%`,
            }}
          />
        </div>
        <div className="clutch-options">
          {hud.clutchPrompt.options.map((opt) => (
            <button
              key={opt.id}
              className="clutch-card"
              style={{ borderColor: opt.color }}
              onClick={() => handleClutch(opt.id)}
            >
              <span className="clutch-hotkey" style={{ color: opt.color }}>
                [{opt.hotkey}]
              </span>
              <div className="clutch-card-text">
                <strong>{opt.title}</strong>
                <small>{opt.subtitle}</small>
              </div>
            </button>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <div
      className={`match-shell ${isMobilePortrait ? 'is-mobile-portrait' : ''}`}
      onPointerDown={unlockAudio}
      onTouchStart={unlockAudio}
    >
      {/* Mobile Portrait Dedicated Top Scoreboard (100% unobstructed court!) */}
      {isMobilePortrait && hud && (
        <div className="mobile-match-topbar px-panel">
          <div className="mobile-score-row">
            <div className="mobile-team-pill">
              <span className="sb-swatch" style={{ background: hud.homeColor }} />
              <span className="mobile-team-name">
                {hud.offenseTeam === 'home' ? '🏀' : ''}
                {hud.homeName}
              </span>
            </div>
            <div className="mobile-score-center">
              <span className="mobile-score-num">
                {hud.homeScore}-{hud.awayScore}
              </span>
              <span className="mobile-clock">
                {formatClock(hud.clockSec, hud.isOvertime)} ・{' '}
                <em style={{ fontStyle: 'normal', color: hud.shotClock <= 3 ? '#ff4d2e' : '#facc15' }}>
                  {hud.shotClock}s
                </em>{' '}
                ・ 搶{hud.targetScore}
              </span>
            </div>
            <div className="mobile-team-pill away">
              <span className="mobile-team-name">
                {hud.awayName}
                {hud.offenseTeam === 'away' ? '🏀' : ''}
              </span>
              <span className="sb-swatch" style={{ background: hud.awayColor }} />
            </div>
          </div>
          <div className="mobile-tool-btns">
            <button
              className={`px-btn px-btn-mini ${megaHead ? 'active' : ''}`}
              onClick={handleToggleMegaHead}
              title="切換 NBA JAM 超誇張大頭模式"
            >
              {megaHead ? '🤪巨頭' : '大頭'}
            </button>
            <button className="px-btn px-btn-mini" onClick={handleCycleSpeed}>
              ⏩{hud.speedMultiplier}x
            </button>
            <button
              className={`px-btn px-btn-mini ${hud.autoClutch ? 'active' : ''}`}
              onClick={handleToggleAutoClutch}
            >
              {hud.autoClutch ? '⚡自動' : '⚡手動'}
            </button>
            <button
              className={`px-btn px-btn-mini ${bgmOn ? 'active' : ''}`}
              onClick={handleToggleBgm}
            >
              {bgmOn ? '♫開' : '♫關'}
            </button>
            <button className="px-btn px-btn-mini" onClick={handleToggleMute}>
              {muted ? '🔇靜音' : '🔊音效'}
            </button>
          </div>
        </div>
      )}

      {/* Desktop / Landscape Dedicated Top Scoreboard Bar (Zero overlap, 100% unobstructed court & crowd!) */}
      {!isMobilePortrait && hud && (
        <div className="desktop-match-topbar px-panel">
          <div className="desktop-topbar-meta">
            <span>🏀 {hud.courtName}</span>
            <span className="desktop-topbar-sub">全場雙框・搶 {hud.targetScore} 分</span>
          </div>

          <div className="scorebug desktop-scorebug-inline">
            <div className="sb-team">
              <span className="sb-swatch" style={{ background: hud.homeColor }} />
              <span>
                {hud.offenseTeam === 'home' ? '🏀 ' : ''}
                {hud.homeName}
              </span>
            </div>
            <div className="sb-score">
              {hud.homeScore} - {hud.awayScore}
            </div>
            <div className="sb-team">
              <span>
                {hud.awayName}
                {hud.offenseTeam === 'away' ? ' 🏀' : ''}
              </span>
              <span className="sb-swatch" style={{ background: hud.awayColor }} />
            </div>
            <div className="sb-clock">
              {formatClock(hud.clockSec, hud.isOvertime)}
              <span style={{ color: hud.shotClock <= 3 ? '#ff4d2e' : '#facc15', marginLeft: 6 }}>
                {hud.shotClock}s
              </span>
            </div>
          </div>

          <div className="desktop-topbar-controls">
            <button
              className={`px-btn px-btn-mini ${megaHead ? 'active' : ''}`}
              onClick={handleToggleMegaHead}
              title="切換 NBA JAM 超誇張巨頭模式"
            >
              {megaHead ? '🤪 巨頭 MAX' : '大頭標準'}
            </button>
            <button className="px-btn px-btn-mini" onClick={handleCycleSpeed}>
              ⏩ {hud.speedMultiplier}x
            </button>
            <button
              className={`px-btn px-btn-mini ${hud.autoClutch ? 'active' : ''}`}
              onClick={handleToggleAutoClutch}
            >
              {hud.autoClutch ? '自動指揮' : '手動子彈時間'}
            </button>
            <button
              className={`px-btn px-btn-mini ${bgmOn ? 'active' : ''}`}
              onClick={handleToggleBgm}
            >
              {bgmOn ? '♫ BGM' : '♫ 關'}
            </button>
            <button className="px-btn px-btn-mini" onClick={handleToggleMute}>
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>
      )}

      {/* Main Broadcast NBA Jam Full-Court Side-Scrolling Stage */}
      <div className={`broadcast-stage ${isMobilePortrait ? 'portrait-stage bball-portrait-stage' : 'bball-desktop-stage'}`}>
        <canvas
          ref={canvasRef}
          width={isMobilePortrait ? 560 : 960}
          height={isMobilePortrait ? 400 : 540}
          className="match-canvas"
          onClick={handleCanvasClick}
        />

        {/* Desktop Clutch Overlay (bottom of stage) */}
        {!isMobilePortrait && renderClutchPanel(false)}

        {/* Fulltime Summary Overlay */}
        {hud?.phase === 'fulltime' && (
          <div className="stage-modal">
            <div className="px-panel stage-modal-card">
              <div className="panel-eyebrow">
                {hud.winner === 'home' ? 'GAME OVER!! 制霸全場！' : 'GAME OVER・惜敗止步'}
              </div>
              <h2
                className="modal-score-heading"
                style={{ color: hud.winner === 'home' ? '#facc15' : '#fb7185' }}
              >
                {hud.homeScore} : {hud.awayScore}
                {hud.isOvertime && (
                  <span style={{ fontSize: 14, marginLeft: 8, color: '#38bdf8' }}>(黃金加時)</span>
                )}
              </h2>
              <div style={{ fontSize: 13, color: '#fde68a', marginBottom: 8 }}>
                ⭐ 本場 MVP：{hud.mvpName}
              </div>

              <div className="stats-summary-grid">
                <div className="stat-box">
                  <small>投籃命中</small>
                  <strong>
                    {hud.stats.homeFgMade}/{hud.stats.homeFgAtt} vs {hud.stats.awayFgMade}/
                    {hud.stats.awayFgAtt}
                  </strong>
                </div>
                <div className="stat-box">
                  <small>三分 / 暴扣</small>
                  <strong>
                    {hud.stats.home3Made}顆 / {hud.stats.homeDunks}扣
                  </strong>
                </div>
                <div className="stat-box">
                  <small>火鍋 / 必殺</small>
                  <strong>
                    {hud.stats.homeBlocks}帽 / {hud.stats.homeSkillsUsed}技
                  </strong>
                </div>
              </div>

              <button
                className="px-btn px-btn-gold"
                style={{ width: '100%', fontSize: 15, padding: 12 }}
                onClick={() => {
                  if (engineRef.current) onFinishMatch(engineRef.current.getMatchResult());
                }}
              >
                {hud.winner === 'home' ? '🎁 前往賽後傳奇球星＆徽章選秀 →' : '查看本屆街球戰績 →'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Commentary Strip (Cleanly Outside Canvas on Both Desktop & Mobile!) */}
      {latestComment && hud?.phase !== 'fulltime' && (
        <div
          className={`${isMobilePortrait ? 'mobile-commentary-bar' : 'desktop-commentary-bar'} tone-${latestComment.tone}`}
        >
          [{latestComment.clockLabel}] {latestComment.text}
        </div>
      )}

      {/* Mobile Portrait Thumb Zone: Clutch replaces Coach Dock seamlessly */}
      {isMobilePortrait && hud?.clutchPrompt ? (
        renderClutchPanel(true)
      ) : (
        hud && (
          <div className="px-panel coach-dock">
            {/* 4 Instant 3v3 Basketball Tactics */}
            <div className="dock-tactics">
              {(Object.keys(TACTIC_META) as TacticStyle[]).map((tid) => {
                const t = TACTIC_META[tid];
                return (
                  <button
                    key={tid}
                    className={`dock-tac-btn ${hud.homeTactic === tid ? 'active' : ''}`}
                    style={{ '--tac-color': t.color } as React.CSSProperties}
                    onClick={() => handleTactic(tid)}
                  >
                    <span className="dock-tac-en">
                      <em className="desktop-only">[{t.hotkey}] </em>
                      {t.enName}
                    </span>
                    <strong>{t.name}</strong>
                  </button>
                );
              })}
            </div>

            {/* Hype Gauge & ZONE OVERDRIVE */}
            <div className="dock-overdrive">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                <span>🔥 熱血氣勢 ZONE</span>
                <span style={{ color: '#facc15' }}>
                  {hud.overdriveTimer > 0 ? `覺醒中 ${hud.overdriveTimer}s` : `${hud.homeHype}%`}
                </span>
              </div>
              <div className="hype-track">
                <div
                  className="hype-fill"
                  style={{ width: `${hud.overdriveTimer > 0 ? 100 : hud.homeHype}%` }}
                />
              </div>
              <button
                className={`px-btn overdrive-btn ${
                  hud.homeHype >= 100 && hud.overdriveTimer <= 0 ? 'px-btn-fire ready' : ''
                }`}
                disabled={hud.homeHype < 100 || hud.overdriveTimer > 0}
                onClick={handleOverdrive}
              >
                {hud.overdriveTimer > 0
                  ? '🔥 全隊 ZONE 燃燒中！'
                  : hud.homeHype >= 100
                    ? '🔥 引爆 ZONE OVERDRIVE！'
                    : '暴扣・三分・火鍋蓄能中…'}
              </button>
            </div>

            {/* Sixth-Man Quick Sub Strip */}
            <div className="dock-subs">
              <div className="dock-sub-title">
                🔄 第六人換人 ({hud.subsUsed}/{hud.maxSubs})
                {selectedBenchIdx !== null ? '：點選要換下的球員' : ''}
              </div>
              <div className="dock-sub-row">
                {hud.homeBench.map((bp, idx) => (
                  <button
                    key={bp.id}
                    className={`sub-chip ${selectedBenchIdx === idx ? 'selected' : ''}`}
                    disabled={hud.subsUsed >= hud.maxSubs}
                    onClick={() => setSelectedBenchIdx(selectedBenchIdx === idx ? null : idx)}
                  >
                    +{bp.name} ({SKILL_META[bp.skill].name.slice(0, 2)})
                  </button>
                ))}
                {selectedBenchIdx === null && (
                  <button
                    className="sub-chip"
                    style={{ marginLeft: 'auto', borderColor: '#475569', color: '#94a3b8' }}
                    onClick={onAbortToLocker}
                  >
                    更衣室
                  </button>
                )}
              </div>
              {selectedBenchIdx !== null && (
                <div className="dock-sub-row">
                  {hud.homeStarters.map((st) => (
                    <button
                      key={st.id}
                      className="sub-chip"
                      style={{ borderColor: st.streak >= 2 ? '#ff4d2e' : '#38bdf8' }}
                      onClick={() => handleSubOut(st.id)}
                    >
                      換下 {st.name} ({st.points}分{st.streak >= 2 ? '🔥' : ''})
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
};
