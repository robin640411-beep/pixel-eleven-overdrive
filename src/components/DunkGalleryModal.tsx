import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  COURT_W,
  HOOP_Y,
  PAINT_BOTTOM,
  PAINT_DEPTH,
  PAINT_TOP,
  RIGHT_HOOP_X,
  RIM_Z,
} from '../engine/constants';
import {
  DUNK_CATALOG,
  evaluateDunkChoreography,
  type DunkMoveDef,
  type DunkTier,
} from '../engine/dunkCatalog';
import { loadUnlockedDunkIds } from '../engine/matchEngine';
import { STARTER_CLUBS } from '../game/data/roster';
import { sharedSpriteBank } from '../renderer/spriteBaker';
import { VfxSystem } from '../renderer/vfx';

interface DunkGalleryModalProps {
  onClose: () => void;
}

const TIER_COLORS: Record<DunkTier, { label: string; color: string }> = {
  street: { label: 'STREET 街頭', color: '#38bdf8' },
  pro: { label: 'PRO 進階', color: '#22c55e' },
  insane: { label: 'INSANE 瘋狂', color: '#f97316' },
  mythic: { label: 'MYTHIC 神話', color: '#facc15' },
};

export const DunkGalleryModal: React.FC<DunkGalleryModalProps> = ({ onClose }) => {
  const [filter, setFilter] = useState<'all' | DunkTier>('all');
  const [selected, setSelected] = useState<DunkMoveDef>(DUNK_CATALOG[99]); // Start on #100 Mythic!
  const [replayNonce, setReplayNonce] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const unlockedSet = useMemo(() => new Set(loadUnlockedDunkIds()), []);

  const visibleDunks = useMemo(
    () => (filter === 'all' ? DUNK_CATALOG : DUNK_CATALOG.filter((d) => d.tier === filter)),
    [filter],
  );

  // Live 60fps NBA Jam Horizontal Side-View preview loop using real world right-hoop coordinates!
  useEffect(() => {
    const club = STARTER_CLUBS[0];
    const dunker = club.starters[1]; // MAYA "SPARK"
    const sprites = sharedSpriteBank.getPlayerSprites(dunker, club.kit);
    const vfx = new VfxSystem('starlight_dome');

    const START_X = 760;
    const START_Y = 204;
    const VIEW_OFFSET_X = 420 - RIGHT_HOOP_X; // Maps RIGHT_HOOP_X (1042) -> 420px
    const VIEW_OFFSET_Y = 194 - HOOP_Y; // Maps HOOP_Y (190) -> 194px (both top & bottom sidelines visible!)

    let rafId = 0;
    let last = performance.now();
    let cycleT = 0;
    let impacted = false;
    let rimFlex = 0;
    let rimVel = 0;
    let netSwing = 0;
    let netVel = 0;
    let shake = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cycleT += dt;
      vfx.update(dt, 'starlight_dome');

      // Rim & net springs
      const rimAcc = -180 * rimFlex - 10 * rimVel;
      rimVel += rimAcc * dt;
      rimFlex += rimVel * dt;

      const netAcc = -150 * netSwing - 8 * netVel;
      netVel += netAcc * dt;
      netSwing += netVel * dt;

      if (shake > 0) shake = Math.max(0, shake - dt * 2.5);

      const flightDur = selected.duration;
      const totalCycle = flightDur + 1.15;
      if (cycleT > totalCycle) {
        cycleT = 0;
        impacted = false;
      }

      const t = Math.min(1, cycleT / flightDur);
      const ev = evaluateDunkChoreography(selected, t, START_X, START_Y, RIGHT_HOOP_X, HOOP_Y);

      if (t >= 1 && !impacted) {
        impacted = true;
        rimVel = 165;
        netVel = 120;
        shake = 0.85;
        vfx.spawnDunkExplosion(
          'right',
          selected.impact,
          selected.code,
          selected.name,
          selected.trailColor,
          selected.accentColor,
        );
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const dest = vfx.rightDestruct;

          ctx.save();
          ctx.imageSmoothingEnabled = false;

          // Deep arena backdrop
          ctx.fillStyle = '#070b18';
          ctx.fillRect(0, 0, W, H);

          // Upper arena LED banner + crowd dots
          ctx.fillStyle = '#111b36';
          ctx.fillRect(0, 0, W, 68);
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 62, W, 16);
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 9px monospace';
          ctx.fillText(
            `★ NBA JAM SIDE-VIEW LAB ★  ${selected.code} ${selected.enName}  ★  BOOMSHAKALAKA!! ★`,
            16,
            73,
          );

          const sx = (Math.random() - 0.5) * shake * shake * 12;
          const sy = (Math.random() - 0.5) * shake * shake * 10;
          ctx.translate(VIEW_OFFSET_X + sx, VIEW_OFFSET_Y + sy);

          // Right Attacking Half-Court Hardwood Planks (world coords, strictly below LED banner)
          const courtStart = 600;
          const courtTop = 80;
          const courtBot = 300;
          const courtSpanH = courtBot - courtTop;
          for (let py = courtTop; py < courtBot; py += 16) {
            ctx.fillStyle = Math.floor((py - courtTop) / 16) % 2 === 0 ? '#be8647' : '#b27a3d';
            ctx.fillRect(courtStart, py, COURT_W - courtStart, Math.min(16, courtBot - py));
          }

          // Right Painted Key
          ctx.fillStyle = 'rgba(30, 58, 138, 0.88)';
          ctx.fillRect(COURT_W - PAINT_DEPTH, PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);

          // Court Markings (clipped strictly to hardwood floor so 3pt arc NEVER crosses LED banner!)
          ctx.save();
          ctx.beginPath();
          ctx.rect(courtStart, courtTop, COURT_W - courtStart + 2, courtSpanH);
          ctx.clip();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(courtStart, courtTop, COURT_W - courtStart, courtSpanH);
          ctx.strokeRect(COURT_W - PAINT_DEPTH, PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);

          // Right 3-point arc with proper corner-3 straight lines connected to baseline
          const cornerYTop = courtTop + 14;
          const cornerYBot = courtBot - 14;
          const dyC = HOOP_Y - cornerYTop;
          const previewArcR = 176;
          const thetaC = Math.asin(Math.min(0.95, dyC / previewArcR));
          const dxC = Math.sqrt(Math.max(0, previewArcR * previewArcR - dyC * dyC));

          ctx.beginPath();
          ctx.moveTo(COURT_W, cornerYTop);
          ctx.lineTo(RIGHT_HOOP_X - dxC, cornerYTop);
          ctx.arc(RIGHT_HOOP_X, HOOP_Y, previewArcR, Math.PI + thetaC, Math.PI - thetaC, true);
          ctx.lineTo(COURT_W, cornerYBot);
          ctx.stroke();
          ctx.restore();

          // Crater on floor under right basket
          if (dest.craterTimer > 0) {
            ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
            ctx.beginPath();
            ctx.ellipse(RIGHT_HOOP_X - 8, HOOP_Y + 8, 42, 16, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Side-Profile Right Stanchion & Glass Backboard (matching MatchRenderer)
          const rimScreenY = HOOP_Y - RIM_Z * 0.72 + rimFlex * 0.5;
          const boardX = RIGHT_HOOP_X + 18;
          const poleX = COURT_W + 20;

          // Floor shadow of stanchion
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(COURT_W + 4, HOOP_Y - 12, 30, 26);

          // Heavy base & vertical steel stanchion
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(poleX - 10, HOOP_Y - 10, 24, 20);
          ctx.fillStyle = '#334155';
          ctx.fillRect(poleX - 5, rimScreenY - 38, 10, HOOP_Y - (rimScreenY - 38));
          // Angled boom arm to backboard
          ctx.fillStyle = '#475569';
          ctx.fillRect(boardX + 4, rimScreenY - 22, poleX - boardX - 4, 8);

          // Angled 2.5D Side-Perspective Glass Backboard
          ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
          ctx.beginPath();
          ctx.moveTo(boardX - 4, rimScreenY - 40);
          ctx.lineTo(boardX + 12, rimScreenY - 32);
          ctx.lineTo(boardX + 12, rimScreenY + 14);
          ctx.lineTo(boardX - 4, rimScreenY + 6);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Red shooter's square
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(boardX - 1, rimScreenY - 18);
          ctx.lineTo(boardX + 7, rimScreenY - 14);
          ctx.lineTo(boardX + 7, rimScreenY + 2);
          ctx.lineTo(boardX - 1, rimScreenY - 2);
          ctx.closePath();
          ctx.stroke();

          if (dest.shatteredGlassTimer > 0) {
            ctx.strokeStyle = '#bae6fd';
            ctx.lineWidth = 2;
            for (let i = 0; i < 8; i++) {
              const a = (i * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(boardX + 4, rimScreenY - 12);
              ctx.lineTo(boardX + 4 + Math.cos(a) * 20, rimScreenY - 12 + Math.sin(a) * 24);
              ctx.stroke();
            }
          }

          // Side-view Net & Orange Rim
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1.5;
          for (let i = -3; i <= 3; i++) {
            const topX = RIGHT_HOOP_X + i * 3.8;
            const botX = RIGHT_HOOP_X + i * 2.2 + netSwing * 0.14;
            ctx.beginPath();
            ctx.moveTo(topX, rimScreenY + 2);
            ctx.lineTo(botX, rimScreenY + 23);
            ctx.stroke();
          }
          // Rim bracket
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(RIGHT_HOOP_X + 11, rimScreenY - 2, 7, 4);
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(RIGHT_HOOP_X, rimScreenY, 13, 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Helper to draw Big-Head dunker at side-profile pose
          const drawDunker = (
            px: number,
            py: number,
            pz: number,
            rot: number,
            spinX: number,
            alpha = 1,
          ) => {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath();
            ctx.ellipse(px, py + 4, 14, 5.5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(Math.round(px), Math.round(py - pz * 0.72));
            if (rot !== 0) {
              ctx.translate(0, -24);
              ctx.rotate(rot);
              ctx.translate(0, 24);
            }
            ctx.scale(spinX, 1);

            const body = sprites.bodies.dunk;
            const head = sprites.heads.hype;
            const bScale = 1.32;
            const hScale = 1.72;
            const bw = body.canvas.width * bScale;
            const bh = body.canvas.height * bScale;
            ctx.shadowColor = selected.trailColor;
            ctx.shadowBlur = 12;
            ctx.drawImage(body.canvas, -bw / 2, -bh + 5, bw, bh);
            const hw = head.width * hScale;
            const hh = head.height * hScale;
            ctx.drawImage(
              head,
              -bw / 2 + body.neckX * bScale - hw * 0.5,
              -bh + 5 + body.neckY * bScale - hh * 0.84,
              hw,
              hh,
            );
            ctx.restore();
          };

          // Teleport clones
          for (const cl of ev.clonePositions) {
            drawDunker(cl.x, cl.y, cl.z, 0, 1, cl.alpha);
          }

          // Active Dunker (flying left-to-right into right hoop, then rim hang / land!)
          const inFlight = cycleT <= flightDur;
          if (inFlight) {
            if (ev.showCape) {
              ctx.fillStyle = selected.trailColor;
              ctx.beginPath();
              const cy = ev.y - ev.z * 0.72 - 18;
              ctx.moveTo(ev.x, cy);
              ctx.lineTo(ev.x - 44, cy + 12);
              ctx.lineTo(ev.x - 36, cy + 28);
              ctx.closePath();
              ctx.fill();
            }
            drawDunker(ev.x, ev.y, ev.z, ev.bodyRotation, ev.spinScaleX);
            if (ev.showDoubleJumpRing) {
              ctx.strokeStyle = selected.accentColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(ev.x, ev.y - ev.z * 0.72 + 8, 24, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (ev.showWindVortex) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              const cy = ev.y - ev.z * 0.72 - 18;
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(ev.x, cy - 10 + i * 12, 22 - i * 4, 5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
            if (ev.showHoverCharge) {
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(ev.x, ev.y - ev.z * 0.72 - 18, 28 + Math.sin(cycleT * 30) * 6, 0, Math.PI * 2);
              ctx.stroke();
            }
            // Animated Ball along trick orbit!
            const br = 7.5 * ev.ballScale;
            const by = ev.ballY - ev.ballZ * 0.72;
            ctx.fillStyle = selected.trailColor;
            ctx.shadowColor = selected.trailColor;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(ev.ballX, by, br + 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(ev.ballX, by, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
          } else {
            const hang = selected.impact === 'rim_hang_swing' && cycleT < flightDur + 0.65;
            drawDunker(RIGHT_HOOP_X - (hang ? 8 : 26), HOOP_Y + (hang ? 4 : 14), hang ? 56 : 0, 0, 1);
          }

          // Zeus Bolt / Inferno / Blackhole / Shockwaves / Particles (aligned in exact world coords!)
          if (dest.zeusBoltTimer > 0) {
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(RIGHT_HOOP_X, rimScreenY - 140);
            ctx.lineTo(RIGHT_HOOP_X - 10, rimScreenY - 50);
            ctx.lineTo(RIGHT_HOOP_X + 12, rimScreenY - 18);
            ctx.lineTo(RIGHT_HOOP_X, rimScreenY + 20);
            ctx.stroke();
          }
          if (dest.infernoPillarTimer > 0) {
            ctx.fillStyle = 'rgba(255, 77, 46, 0.72)';
            ctx.fillRect(RIGHT_HOOP_X - 18, rimScreenY - 140, 36, 185);
          }
          if (dest.blackholeTimer > 0) {
            ctx.fillStyle = '#09051a';
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(RIGHT_HOOP_X, rimScreenY, 30 * dest.blackholeTimer, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          for (const r of vfx.rings) {
            ctx.strokeStyle = r.color;
            ctx.globalAlpha = r.alpha;
            ctx.lineWidth = r.lineWidth;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (const pt of vfx.particles) {
            ctx.globalAlpha = pt.alpha;
            ctx.fillStyle = pt.color;
            ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z * 0.72), pt.size, pt.size);
          }
          ctx.globalAlpha = 1;
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [selected, replayNonce]);

  const pickRandomPreview = () => {
    const pick = DUNK_CATALOG[Math.floor(Math.random() * DUNK_CATALOG.length)];
    setSelected(pick);
    setReplayNonce((n) => n + 1);
  };

  return (
    <div className="gallery-backdrop" onClick={onClose}>
      <div className="px-panel gallery-modal" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-header">
          <div>
            <div className="panel-eyebrow">100 OUTRAGEOUS SIDE-VIEW DUNK CHOREOGRAPHIES</div>
            <h2 style={{ margin: '2px 0 0', fontSize: 20 }}>
              🔥 100 種狂暴灌籃動作圖鑑（已實戰解鎖 {unlockedSet.size} / 100）
            </h2>
          </div>
          <button className="px-btn px-btn-mini" onClick={onClose}>
            ✕ 關閉
          </button>
        </div>

        {/* Live 60fps NBA Jam Side-View Demo Preview Stage */}
        <div className="gallery-preview-row">
          <canvas ref={canvasRef} width={540} height={310} className="gallery-canvas" />
          <div className="gallery-selected-info">
            <span
              className="arch-badge"
              style={{ background: TIER_COLORS[selected.tier].color }}
            >
              {selected.code} ・ {TIER_COLORS[selected.tier].label}
            </span>
            <h3 style={{ margin: '8px 0 4px', fontSize: 20 }}>{selected.name}</h3>
            <div className="club-en" style={{ color: selected.accentColor, marginBottom: 10 }}>
              {selected.enName}
            </div>
            <div className="dunk-specs">
              <div>🚀 飛行軌跡：<strong>{selected.trajectory}</strong></div>
              <div>🌀 空中體操：<strong>{selected.acrobatics}</strong></div>
              <div>🏀 控球花招：<strong>{selected.ballTrick}</strong></div>
              <div>💥 砸框終結：<strong>{selected.impact}</strong></div>
              <div>📏 滯空高度：<strong>{selected.peakZ} px</strong></div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button
                className="px-btn px-btn-gold"
                style={{ flex: 1 }}
                onClick={() => setReplayNonce((n) => n + 1)}
              >
                ▶ 再扣一次
              </button>
              <button className="px-btn px-btn-fire" style={{ flex: 1 }} onClick={pickRandomPreview}>
                🎲 隨機試扣
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="gallery-filters">
          {(['all', 'mythic', 'insane', 'pro', 'street'] as const).map((f) => (
            <button
              key={f}
              className={`px-btn px-btn-mini ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? '全部 100 種' : TIER_COLORS[f].label}
            </button>
          ))}
        </div>

        {/* Scrollable 100-Dunk Picker Grid */}
        <div className="gallery-grid">
          {visibleDunks.map((d) => {
            const isSel = d.id === selected.id;
            const isUnlocked = unlockedSet.has(d.id);
            return (
              <button
                key={d.id}
                className={`dunk-tile ${isSel ? 'selected' : ''} ${isUnlocked ? 'unlocked' : ''}`}
                style={{ borderColor: isSel ? '#facc15' : TIER_COLORS[d.tier].color }}
                onClick={() => {
                  setSelected(d);
                  setReplayNonce((n) => n + 1);
                }}
              >
                <div className="dunk-tile-top">
                  <span>{d.code}</span>
                  <span>{isUnlocked ? '★' : ''}</span>
                </div>
                <strong>{d.name}</strong>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
