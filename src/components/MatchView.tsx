import React, { useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/soundEngine';
import { PITCH_W } from '../engine/constants';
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

export const MatchView: React.FC<MatchViewProps> = ({
  config,
  onFinishMatch,
  onAbortToLocker,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [hud, setHud] = useState<MatchHudState | null>(null);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(true);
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
    const renderer = new MatchRenderer(config.stadium, config.homeKit, config.awayKit);
    const sound = new SoundEngine();

    engineRef.current = engine;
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

      const goalDist = Math.min(engine.ball.x, PITCH_W - engine.ball.x);
      const danger = Math.max(0, 1 - goalDist / 260) + (engine.overdriveTimer > 0 ? 0.35 : 0);
      sound.updateCrowdExcitement(danger);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderer.render(ctx, engine, dt);
        }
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
      if (key === '1') engine.setTactic('tiki_taka');
      else if (key === '2') engine.setTactic('gegenpress');
      else if (key === '3') engine.setTactic('counter');
      else if (key === '4') engine.setTactic('all_out');
      else if (key === ' ') {
        e.preventDefault();
        if (engine.phase === 'replay') engine.skipReplay();
        else if (engine.phase === 'halftime') engine.continueSecondHalf();
        else engine.triggerOverdrive();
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
    if (engineRef.current?.phase === 'replay') {
      engineRef.current.skipReplay();
      setHud(engineRef.current.getHudState());
    }
  };

  const latestComment = hud?.commentary[0];
  const possTotal = (hud?.stats.homePossessionTicks ?? 1) + (hud?.stats.awayPossessionTicks ?? 1);
  const homePossPct = Math.round(((hud?.stats.homePossessionTicks ?? 1) / possTotal) * 100);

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

  const renderPkPanel = (embedded: boolean) =>
    hud?.phase === 'pk_shootout' && hud.pk ? (
      <div className={`px-panel ${embedded ? 'pk-mobile-sheet' : 'pk-dock'}`}>
        <div className="panel-eyebrow">
          PIXEL PENALTY SHOOTOUT・第 {hud.pk.round} 輪
        </div>
        <div style={{ fontSize: 17, fontWeight: 900 }}>
          {hud.homeName} {hud.pk.homeScore} : {hud.pk.awayScore} {hud.awayName}
        </div>
        <div className="pk-dots">
          <span>
            主：
            {hud.pk.history
              .filter((h) => h.team === 'home')
              .map((h, i) => (
                <span key={i}>{h.scored ? '🟢' : '🔴'}</span>
              ))}
          </span>
          <span>
            客：
            {hud.pk.history
              .filter((h) => h.team === 'away')
              .map((h, i) => (
                <span key={i}>{h.scored ? '🟢' : '🔴'}</span>
              ))}
          </span>
        </div>

        {hud.pk.phase === 'choose' ? (
          <>
            <div style={{ marginBottom: 8, fontSize: 13, color: '#fde047', fontWeight: 800 }}>
              {hud.pk.turn === 'home'
                ? `⚽ 主罰（${hud.pk.currentShooterName}）— 選擇射門方向！`
                : `🧤 守門（${hud.pk.currentKeeperName}）— 預判撲救方向！`}
            </div>
            <div className="pk-buttons">
              <button
                className="px-btn px-btn-primary"
                onClick={() => engineRef.current?.choosePkDirection('left')}
              >
                ↖ 左角
              </button>
              <button
                className="px-btn px-btn-gold"
                onClick={() => engineRef.current?.choosePkDirection('center')}
              >
                ↑ 中路
              </button>
              <button
                className="px-btn px-btn-primary"
                onClick={() => engineRef.current?.choosePkDirection('right')}
              >
                ↗ 右角
              </button>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 15, fontWeight: 900, color: '#facc15', padding: 8 }}>
            {hud.pk.resultText || '助跑起腳！！'}
          </div>
        )}
      </div>
    ) : null;

  return (
    <div
      className={`match-shell ${isMobilePortrait ? 'is-mobile-portrait' : ''}`}
      onPointerDown={unlockAudio}
      onTouchStart={unlockAudio}
    >
      {/* Mobile Portrait Dedicated Top Bar (keeps 100% of pitch canvas unobstructed!) */}
      {isMobilePortrait && hud && (
        <div className="mobile-match-topbar px-panel">
          <div className="mobile-score-row">
            <div className="mobile-team-pill">
              <span className="sb-swatch" style={{ background: hud.homeColor }} />
              <span className="mobile-team-name">{hud.homeName}</span>
            </div>
            <div className="mobile-score-center">
              <span className="mobile-score-num">
                {hud.homeScore}-{hud.awayScore}
              </span>
              <span className="mobile-clock">
                {hud.phase === 'pk_shootout'
                  ? 'PK'
                  : `${hud.half === 1 ? '上' : '下'} ${hud.minute}'`}
              </span>
            </div>
            <div className="mobile-team-pill away">
              <span className="mobile-team-name">{hud.awayName}</span>
              <span className="sb-swatch" style={{ background: hud.awayColor }} />
            </div>
          </div>
          <div className="mobile-tools-row">
            <span className="mobile-stadium-tag">{hud.weatherLabel}</span>
            <div className="mobile-tool-btns">
              <button className="px-btn px-btn-mini" onClick={handleCycleSpeed}>
                ⏩{hud.speedMultiplier}x
              </button>
              <button
                className={`px-btn px-btn-mini ${hud.autoClutch ? 'active' : ''}`}
                onClick={handleToggleAutoClutch}
              >
                {hud.autoClutch ? '自動' : '手動'}
              </button>
              <button className="px-btn px-btn-mini" onClick={handleToggleBgm}>
                {bgmOn ? '🎵' : '✖🎵'}
              </button>
              <button className="px-btn px-btn-mini" onClick={handleToggleMute}>
                {muted ? '🔇' : '🔊'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Broadcast Pitch Stage */}
      <div className={`broadcast-stage ${isMobilePortrait ? 'portrait-stage' : ''}`}>
        <canvas
          ref={canvasRef}
          width={isMobilePortrait ? 640 : 960}
          height={isMobilePortrait ? 480 : 540}
          className="match-canvas"
          onClick={handleCanvasClick}
        />

        {/* Desktop / Landscape Floating HUD */}
        {!isMobilePortrait && hud && (
          <>
            <div className="stage-top-left-meta">
              🏟️ {hud.stadiumName} ・ {hud.weatherLabel}
            </div>

            <div className="scorebug">
              <div className="sb-team">
                <span className="sb-swatch" style={{ background: hud.homeColor }} />
                <span>{hud.homeName}</span>
              </div>
              <div className="sb-score">
                {hud.homeScore} - {hud.awayScore}
              </div>
              <div className="sb-team">
                <span>{hud.awayName}</span>
                <span className="sb-swatch" style={{ background: hud.awayColor }} />
              </div>
              <div className="sb-clock">
                {hud.phase === 'pk_shootout'
                  ? 'PK大戰'
                  : `${hud.half === 1 ? '1H' : '2H'} ${hud.minute}'`}
              </div>
            </div>

            <div className="stage-top-controls">
              <button className="px-btn px-btn-mini" onClick={handleCycleSpeed}>
                ⏩ {hud.speedMultiplier}x
              </button>
              <button
                className={`px-btn px-btn-mini ${hud.autoClutch ? 'active' : ''}`}
                onClick={handleToggleAutoClutch}
                title="切換是否自動執行子彈時間指令"
              >
                {hud.autoClutch ? '自動指揮' : '手動子彈時間'}
              </button>
              <button className="px-btn px-btn-mini" onClick={handleToggleBgm}>
                {bgmOn ? '🎵 BGM' : '🎵 關'}
              </button>
              <button className="px-btn px-btn-mini" onClick={handleToggleMute}>
                {muted ? '🔇' : '🔊'}
              </button>
            </div>

            {latestComment && hud.phase !== 'fulltime' && (
              <div className={`commentary-ticker tone-${latestComment.tone}`}>
                {latestComment.minute}&apos; {latestComment.text}
              </div>
            )}

            {renderClutchPanel(false)}
            {renderPkPanel(false)}
          </>
        )}

        {/* Halftime Modal */}
        {hud?.phase === 'halftime' && (
          <div className="stage-modal">
            <div className="px-panel stage-modal-card">
              <div className="panel-eyebrow">HALF TIME・中場休息</div>
              <h2 className="modal-score-heading">
                {hud.homeName} {hud.homeScore} : {hud.awayScore} {hud.awayName}
              </h2>
              <div className="stats-summary-grid">
                <div className="stat-box">
                  <small>控球率</small>
                  <strong>
                    {homePossPct}% / {100 - homePossPct}%
                  </strong>
                </div>
                <div className="stat-box">
                  <small>射門次數</small>
                  <strong>
                    {hud.stats.homeShots} / {hud.stats.awayShots}
                  </strong>
                </div>
                <div className="stat-box">
                  <small>必殺施放</small>
                  <strong>
                    {hud.stats.homeSkillsUsed} / {hud.stats.awaySkillsUsed}
                  </strong>
                </div>
              </div>
              <p className="modal-subtext">
                全隊體力已略微恢復！可在下方替補席換上奇兵，或直接開踢下半場。
              </p>
              <button
                className="px-btn px-btn-gold"
                style={{ width: '100%' }}
                onClick={() => {
                  engineRef.current?.continueSecondHalf();
                  if (engineRef.current) setHud(engineRef.current.getHudState());
                }}
              >
                ⚽ 下半場開球！
              </button>
            </div>
          </div>
        )}

        {/* Fulltime Summary Overlay */}
        {hud?.phase === 'fulltime' && (
          <div className="stage-modal">
            <div className="px-panel stage-modal-card">
              <div className="panel-eyebrow">
                {hud.winner === 'home' ? 'VICTORY!! 全場勝利！' : 'FULL TIME・惜敗止步'}
              </div>
              <h2
                className="modal-score-heading"
                style={{ color: hud.winner === 'home' ? '#facc15' : '#fb7185' }}
              >
                {hud.homeScore} : {hud.awayScore}
                {hud.pk && (
                  <span style={{ fontSize: 15, marginLeft: 8, color: '#38bdf8' }}>
                    (PK {hud.pk.homeScore}:{hud.pk.awayScore})
                  </span>
                )}
              </h2>
              <div style={{ fontSize: 13, color: '#fde68a', marginBottom: 8 }}>
                ⭐ 本場 MVP：{hud.mvpName}
              </div>

              <div className="stats-summary-grid">
                <div className="stat-box">
                  <small>射門(射正)</small>
                  <strong>
                    {hud.stats.homeShots}({hud.stats.homeShotsOnTarget}) - {hud.stats.awayShots}(
                    {hud.stats.awayShotsOnTarget})
                  </strong>
                </div>
                <div className="stat-box">
                  <small>控球率</small>
                  <strong>
                    {homePossPct}% - {100 - homePossPct}%
                  </strong>
                </div>
                <div className="stat-box">
                  <small>必殺/神指揮</small>
                  <strong>
                    {hud.stats.homeSkillsUsed} / {hud.stats.clutchSuccesses}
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
                {hud.winner === 'home' ? '🎁 前往賽後球星＆徽章選秀 →' : '查看本屆戰績回顧 →'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Portrait Live Commentary Bar below pitch */}
      {isMobilePortrait && latestComment && hud?.phase !== 'fulltime' && (
        <div className={`mobile-commentary-bar tone-${latestComment.tone}`}>
          {latestComment.minute}&apos; {latestComment.text}
        </div>
      )}

      {/* Mobile Portrait Thumb Zone: Clutch / PK replaces Coach Dock seamlessly! */}
      {isMobilePortrait && hud?.clutchPrompt ? (
        renderClutchPanel(true)
      ) : isMobilePortrait && hud?.phase === 'pk_shootout' ? (
        renderPkPanel(true)
      ) : (
        /* Touchline Coach Control Dock */
        hud && (
          <div className="px-panel coach-dock">
            {/* 4 Instant Tactics */}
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

            {/* Hype Gauge & OVERDRIVE */}
            <div className="dock-overdrive">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                <span>🔥 熱血氣勢 HYPE</span>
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
                  ? '⚡ 全隊覺醒暴走中！'
                  : hud.homeHype >= 100
                    ? '⚡ 點擊引爆 OVERDRIVE！'
                    : '進攻與神指揮蓄能中…'}
              </button>
            </div>

            {/* Super-Sub Quick Strip */}
            <div className="dock-subs">
              <div className="dock-sub-title">
                🔄 奇兵換人 ({hud.subsUsed}/{hud.maxSubs})
                {selectedBenchIdx !== null ? '：點選要換下的先發' : ''}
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
                  {hud.homeStarters
                    .filter((s) => s.role !== 'GK')
                    .map((st) => (
                      <button
                        key={st.id}
                        className="sub-chip"
                        style={{ borderColor: st.stamina < 55 ? '#ef4444' : '#38bdf8' }}
                        onClick={() => handleSubOut(st.id)}
                      >
                        換下 {st.name} ({st.stamina}%)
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
