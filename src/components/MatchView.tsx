import { useEffect, useRef, useState } from 'react';
import { SoundEngine } from '../audio/soundEngine';
import { HOOP_Y, LEFT_HOOP_X, RIGHT_HOOP_X, SIM_DT } from '../engine/constants';
import { MatchEngine, type MatchConfig } from '../engine/matchEngine';
import { evaluateMatchupAdvantage, SKILL_META, STYLE_META } from '../game/data/formations';
import { starLabel } from '../game/data/innates';
import type { MatchHudState, MatchResult, SkillStyle, TeamSide } from '../game/types';
import { MatchRenderer } from '../renderer/matchRenderer';
import { PortraitCanvas } from './PortraitCanvas';
import '../styles/watch.css';

interface MatchViewProps {
  config: MatchConfig;
  onFinishMatch: (result: MatchResult) => void;
  onAbortToLocker: () => void;
  onFinalWhistle?: (result: MatchResult) => void;
  finishLabel?: string;
}

function compactCourt() {
  return window.innerWidth <= 720 && window.innerHeight > window.innerWidth;
}

function clock(t: number) {
  const s = Math.max(0, Math.ceil(t));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function getTeamStyles(starters: Array<{ skills: Array<keyof typeof SKILL_META> }>): SkillStyle[] {
  const seen = new Set<SkillStyle>();
  for (const p of starters) {
    for (const sk of p.skills) seen.add(SKILL_META[sk].style);
  }
  return [...seen];
}

function TeamScore({ hud, side }: { hud: MatchHudState; side: TeamSide }) {
  const home = side === 'home';
  const team = home ? hud.homeName : hud.awayName;
  const zone = home ? hud.overdriveTimer : hud.awayOverdriveTimer;
  const hype = home ? hud.homeHype : hud.awayHype;
  const color = home ? hud.homeColor : hud.awayColor;
  const attack = hud.offenseTeam === side && !hud.winner;
  const styles = getTeamStyles(home ? hud.homeStarters : hud.awayStarters);

  return (
    <div className={'watch-team ' + side + (attack ? ' attacking' : '')}>
      <div className="watch-team-info">
        <div className="watch-team-name">
          <i style={{ background: color }} />
          <strong>{team}</strong>
          {attack && <span>進攻</span>}
        </div>
        <div className="watch-team-detail">
          <span className="watch-styles">
            {styles.map((st) => (
              <em key={st} style={{ color: STYLE_META[st].color }}>
                {STYLE_META[st].icon}
                {STYLE_META[st].short}
              </em>
            ))}
          </span>
          <b className={zone ? 'in-zone' : ''}>ZONE {zone ? zone + 's' : hype + '%'}</b>
        </div>
        <div className="watch-meter">
          <i style={{ background: zone ? '#ffc453' : color, width: (zone ? 100 : hype) + '%' }} />
        </div>
      </div>
      <div className="watch-points">{home ? hud.homeScore : hud.awayScore}</div>
    </div>
  );
}

function BoxScore({ config, hud }: { config: MatchConfig; hud: MatchHudState }) {
  const squad = [...config.homeStarters, ...config.homeBench];
  const member = (id: string) => squad.find((p) => p.id === id)!;
  const playing = (id: string) => hud.homeStarters.find((p) => p.id === id);
  const pairs = hud.box
    .flatMap(({ id: a }, i) =>
      hud.box.slice(i + 1).map(({ id: b }) => {
        const level = config.bonds?.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))?.level ?? 0;
        const assists = hud.combos
          .filter((c) => (c.from === a && c.to === b) || (c.from === b && c.to === a))
          .reduce((n, c) => n + c.count, 0);
        return { a, b, level, assists };
      }),
    )
    .filter((p) => p.assists || (playing(p.a) && playing(p.b)))
    .sort((a, b) => b.assists - a.assists || b.level - a.level);
  const { rotation, goal } = config;
  const count = hud.goalCount ?? 0;

  return (
    <aside className="watch-box">
      <section className="watch-lineup">
        <div className="watch-caption">
          <h2>我方數據</h2>
          <span>BOX SCORE</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>球員</th>
              <th>分</th>
              <th>助</th>
              <th>板</th>
              <th>鍋</th>
              <th>抄</th>
            </tr>
          </thead>
          <tbody>
            {hud.box.map((p) => {
              const player = member(p.id);
              const onCourt = playing(p.id);
              return (
                <tr key={p.id} className={onCourt ? '' : 'watch-off'}>
                  <th scope="row">
                    <div className="watch-player">
                      <PortraitCanvas player={player} kit={config.homeKit} size={34} />
                      <div>
                        <b>{player.name}</b>
                        <small>
                          {!onCourt ? '已換下' : rotation?.inId === p.id ? '替補' : player.role}
                          {onCourt && !hud.winner && ' · ' + onCourt.stamina + '%'}
                        </small>
                      </div>
                    </div>
                  </th>
                  <td>{p.points}</td>
                  <td>{p.assists}</td>
                  <td>{p.rebounds}</td>
                  <td>{p.blocks}</td>
                  <td>{p.steals}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rotation && member(rotation.inId) && member(rotation.outId) && (
          <div className="watch-rotation">
            <b>{hud.subsUsed ? '完成輪替' : hud.winner ? '未輪替' : '11 分輪替'}</b>
            {member(rotation.outId).name} 下場 · {member(rotation.inId).name} 上場
          </div>
        )}
        <div className="watch-splits">
          <span>
            投籃 <b>{hud.stats.homeFgMade}/{hud.stats.homeFgAtt}</b>
          </span>
          <span>
            三分 <b>{hud.stats.home3Made}/{hud.stats.home3Att}</b>
          </span>
          <span>
            灌籃 <b>{hud.stats.homeDunks}</b>
          </span>
          <span>
            互剋 <b style={{ color: '#66efbf' }}>{hud.stats.homeCounters}</b>
          </span>
          <span>
            雙人 <b style={{ color: '#facc15' }}>{hud.stats.homeDuoCombos}</b>
          </span>
        </div>
      </section>

      <section className="watch-links">
        <div className="watch-caption">
          <h2>搭檔連線</h2>
          <span>雙向助攻</span>
        </div>
        {pairs.map(({ a, b, level, assists }) => (
          <div className="watch-pair" key={a + ':' + b}>
            <b>
              {member(a).name} <i>×</i> {member(b).name}
            </b>
            <span>{level > 0 ? '羈絆 Lv.' + level : '初識'}</span>
            <strong>{assists} 次</strong>
          </div>
        ))}
      </section>

      {goal && (
        <section className={'watch-goal' + (count >= goal.target ? ' achieved' : '')}>
          <div className="watch-caption">
            <h2>
              {count >= goal.target ? '✓ ' : ''}
              {goal.name}
            </h2>
            <b>
              {count} / {goal.target}
            </b>
          </div>
          <div className="watch-meter">
            <i style={{ width: Math.min(100, (100 * count) / goal.target) + '%' }} />
          </div>
          <small>{goal.text}</small>
        </section>
      )}
    </aside>
  );
}

export function MatchView({
  config: initial,
  onFinishMatch,
  onAbortToLocker,
  onFinalWhistle,
  finishLabel,
}: MatchViewProps) {
  const [config] = useState(initial);
  const [portrait, setPortrait] = useState(compactCourt);
  const [hud, setHud] = useState<MatchHudState | null>(null);
  const [muted, setMuted] = useState(false);
  const [mega, setMega] = useState(true);
  const [paused, setPaused] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const playback = useRef({ paused: false, skipping: false, muted: false });
  const engineRef = useRef<MatchEngine | null>(null);
  const rendererRef = useRef<MatchRenderer | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const result = useRef<MatchResult | null>(null);
  const notify = useRef(onFinalWhistle);
  notify.current = onFinalWhistle;

  useEffect(() => {
    window.scrollTo(0, 0);
    const resize = () => setPortrait(compactCourt());
    window.addEventListener('resize', resize);
    const engine = (engineRef.current = new MatchEngine(config));
    const renderer = (rendererRef.current = new MatchRenderer(config.court, config.homeKit, config.awayKit));
    const sound = (soundRef.current = new SoundEngine());
    renderer.megaHeadMode = true;
    setHud(engine.getHudState());

    let raf = 0;
    let last = performance.now();
    let sync = 0;
    let width = 0;
    let firstFrame = true;
    const frame = (now: number) => {
      if (firstFrame) {
        firstFrame = false;
        if (navigator.userActivation?.isActive) enableAudio();
      }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const { paused, skipping } = playback.current;
      const ctx = canvas.current?.getContext('2d');
      if (skipping) {
        const deadline = performance.now() + 18;
        while (!engine.getWinner() && performance.now() < deadline) {
          for (let i = 0; i < 120 && !engine.getWinner(); i++) engine.update(SIM_DT);
          engine.drainEvents();
        }
      } else if (!paused) {
        engine.update(dt);
        const events = engine.drainEvents();
        renderer.handleEvents(events, engine);
        sound.handleEvents(events);
        const dx = Math.min(Math.abs(engine.ball.x - LEFT_HOOP_X), Math.abs(engine.ball.x - RIGHT_HOOP_X));
        const danger = Math.max(0, 1 - Math.hypot(dx, engine.ball.y - HOOP_Y) / 250);
        sound.updateCrowdExcitement(danger + (engine.anyZone ? 0.35 : 0) + (engine.shotClock <= 3 ? 0.25 : 0));
        sync += dt;
        if (sync >= 0.09 || events.length > 0) {
          setHud(engine.getHudState());
          sync = 0;
        }
      }
      if (ctx && !skipping && (!paused || ctx.canvas.width !== width)) {
        renderer.render(ctx, engine, paused ? 0 : dt);
        width = ctx.canvas.width;
      }
      if (engine.getWinner()) {
        sound.setMuted(true);
        setHud(engine.getHudState());
        if (!result.current) {
          result.current = engine.getMatchResult();
          notify.current?.(result.current);
        }
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      sound.dispose();
    };
  }, [config]);

  const enableAudio = () => {
    if (playback.current.muted || playback.current.paused || playback.current.skipping || result.current) return;
    soundRef.current?.unlock();
  };
  const pause = () => {
    const next = !paused;
    playback.current.paused = next;
    setPaused(next);
    soundRef.current?.setMuted(next || muted);
    if (!next) enableAudio();
  };
  const mute = () => {
    playback.current.muted = !muted;
    setMuted(!muted);
    soundRef.current?.setMuted(!muted || paused);
    if (muted) enableAudio();
  };
  const speed = () => {
    const engine = engineRef.current!;
    engine.setSpeed(engine.speedMultiplier === 1 ? 1.5 : engine.speedMultiplier === 1.5 ? 2 : 1);
    setHud(engine.getHudState());
  };
  const skip = () => {
    playback.current.skipping = true;
    soundRef.current?.setMuted(true);
    setSkipping(true);
  };

  const end = hud?.phase === 'fulltime';
  const comment = hud?.commentary[0];
  const won = hud?.winner === 'home';
  const decided =
    hud &&
    (end ||
      (hud.phase === 'score_celebration' &&
        (Math.max(hud.homeScore, hud.awayScore) >= hud.targetScore ||
          ((hud.isOvertime || hud.clockSec <= 0) && hud.homeScore !== hud.awayScore))));

  return (
    <main className="watch" onPointerDown={enableAudio}>
      {hud && (
        <>
          <header className="watch-header">
            <span className={'watch-status' + (paused || end || skipping ? ' idle' : '')}>
              {end ? 'FINAL' : skipping ? '快轉中' : paused ? '已暫停' : 'LIVE'}
            </span>
            <strong>{config.courtName}</strong>
            <span className="watch-rules">全場 3 對 3 · 搶 {hud.targetScore} 分</span>
            {!end && !skipping && (
              <div className="watch-options">
                <button
                  aria-pressed={mega}
                  onClick={() => {
                    rendererRef.current!.megaHeadMode = !mega;
                    setMega(!mega);
                  }}
                >
                  {mega ? '🤪 巨頭' : '標準頭'}
                </button>
                <button aria-label={muted ? '開啟音效' : '關閉音效'} aria-pressed={!muted} onClick={mute}>
                  {muted ? '🔇 已靜音' : '🔊 音效開'}
                </button>
              </div>
            )}
          </header>
          <div className="watch-score">
            <TeamScore hud={hud} side="home" />
            <div className="watch-clock">
              <b>{hud.isOvertime ? '加時' : clock(hud.clockSec)}</b>
              <span className={hud.shotClock <= 3 ? 'urgent' : ''}>{end ? '終場' : '進攻 ' + hud.shotClock}</span>
            </div>
            <TeamScore hud={hud} side="away" />
          </div>
        </>
      )}
      <div className="watch-grid">
        <div className="watch-broadcast">
          <div className="watch-court">
            <canvas
              ref={canvas}
              width={portrait ? 560 : 960}
              height={portrait ? 400 : 540}
              aria-label="3 對 3 球賽直播"
            />
            {!end && (paused || skipping) && (
              <div className="watch-pause">
                {skipping ? (
                  '模擬剩餘賽程…'
                ) : (
                  <div className="watch-timeout-card">
                    <div className="watch-timeout-eyebrow">MATCHUP RADAR // 3v3 特技互剋總覽</div>
                    <h3>🔥暴扣 ➔ 🎯遠射 ➔ 🛡️封鎖 ➔ ⚡技巧 ➔ 🔥暴扣</h3>
                    {hud && (
                      <div className="watch-matchup-rows">
                        {hud.homeStarters.map((hp, lane) => {
                          const ap = hud.awayStarters[lane];
                          if (!ap) return null;
                          const adv = evaluateMatchupAdvantage(
                            { skill: hp.skills[0], skills: hp.skills },
                            { skill: ap.skills[0], skills: ap.skills },
                          );
                          return (
                            <div key={hp.id} className="watch-matchup-row">
                              <span className="watch-mu-player">
                                <b>
                                  {hp.name} <em style={{ color: '#facc15', fontStyle: 'normal', fontSize: 10 }}>{starLabel(hp.innateStars)}</em>
                                </b>
                                <small>
                                  {hp.skills.map((s) => `${STYLE_META[SKILL_META[s].style].icon}${SKILL_META[s].name.slice(0, 2)}`).join(' ')}
                                </small>
                              </span>
                              <span
                                className={`watch-mu-verdict ${adv.score > 0 ? 'win' : adv.score < 0 ? 'lose' : 'even'}`}
                              >
                                {adv.score > 0 ? '🟢 剋制' : adv.score < 0 ? '🔴 被剋' : '⚖️ 均勢'}
                              </span>
                              <span className="watch-mu-player away">
                                <b>
                                  {ap.name} <em style={{ color: '#facc15', fontStyle: 'normal', fontSize: 10 }}>{starLabel(ap.innateStars)}</em>
                                </b>
                                <small>
                                  {ap.skills.map((s) => `${STYLE_META[SKILL_META[s].style].icon}${SKILL_META[s].name.slice(0, 2)}`).join(' ')}
                                </small>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <div className="watch-timeout-actions">
                      <button className="watch-resume-btn" onClick={pause}>
                        ▶ 繼續比賽
                      </button>
                      {!decided && (
                        <button
                          className="watch-abort"
                          onClick={() => {
                            if (!result.current && !engineRef.current?.getWinner()) onAbortToLocker();
                          }}
                        >
                          ← 回賽前調陣
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {end && hud && (
              <div className="watch-final">
                <span>{hud.isOvertime ? '黃金加時' : '全場結束'}</span>
                <strong className={won ? 'won' : ''}>{won ? '取得勝利！' : '本場落敗'}</strong>
                <b>
                  {hud.homeScore} — {hud.awayScore}
                </b>
                <div>★ MVP　{hud.mvpName}</div>
              </div>
            )}
          </div>
          {hud &&
            (end ? (
              <button className="watch-next" onClick={() => result.current && onFinishMatch(result.current)}>
                {finishLabel ?? (won ? '查看成長與勝場戰利品 →' : '查看賽後成長 →')}
              </button>
            ) : (
              <>
                <div className="watch-actions">
                  <button onClick={pause} disabled={skipping || !!decided}>
                    {paused ? '▶ 繼續比賽' : 'Ⅱ 暫停・看對位'}
                  </button>
                  <button onClick={speed} disabled={skipping}>
                    ⏩ 倍速 {hud.speedMultiplier}×
                  </button>
                  <button className="watch-skip" onClick={skip} disabled={skipping}>
                    直接看結果 »
                  </button>
                </div>
                {comment && (
                  <div className={'watch-comment ' + comment.tone}>
                    <time>{comment.clockLabel}</time>
                    <span>{comment.text}</span>
                  </div>
                )}
              </>
            ))}
        </div>
        {hud && <BoxScore config={config} hud={hud} />}
      </div>
    </main>
  );
}
