import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BLOCK_CATALOG,
  evaluateBlockChoreography,
  loadUnlockedBlockIds,
  type BlockMoveDef,
} from '../engine/blockCatalog';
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
  CROSSOVER_CATALOG,
  evaluateCrossoverChoreography,
  loadUnlockedCrossoverIds,
  type CrossoverMoveDef,
} from '../engine/crossoverCatalog';
import {
  DUNK_CATALOG,
  evaluateDunkChoreography,
  type DunkMoveDef,
  type DunkTier,
} from '../engine/dunkCatalog';
import {
  DUO_CATALOG,
  evaluateDuoChoreography,
  loadUnlockedDuoIds,
  type DuoComboCategory,
  type DuoComboDef,
} from '../engine/duoCatalog';
import { loadUnlockedDunkIds } from '../engine/matchEngine';
import {
  evaluatePasserPose,
  evaluatePassFlight,
  loadUnlockedPassIds,
  PASS_CATALOG,
  type PassMoveDef,
} from '../engine/passCatalog';
import {
  evaluateStealChoreography,
  loadUnlockedStealIds,
  STEAL_CATALOG,
  type StealMoveDef,
} from '../engine/stealCatalog';
import {
  evaluateThreeFlight,
  evaluateThreeShooterPose,
  loadUnlockedThreeIds,
  THREE_CATALOG,
  type ThreeMoveDef,
} from '../engine/threeCatalog';
import { CUP_OPPONENTS, STARTER_CLUBS } from '../game/data/roster';
import type { SignatureMoveKind } from '../game/types';
import { sharedSpriteBank, type FaceMood, type SpritePoseKey } from '../renderer/spriteBaker';
import { VfxSystem } from '../renderer/vfx';

interface DunkGalleryModalProps {
  onClose: () => void;
  initialMove?: { kind: SignatureMoveKind | 'duo'; id: number };
}

type MoveCategory = 'dunk' | 'crossover' | 'three' | 'pass' | 'steal' | 'block' | 'duo';

const TIER_COLORS: Record<DunkTier, { label: string; color: string }> = {
  street: { label: 'STREET 街頭', color: '#38bdf8' },
  pro: { label: 'PRO 進階', color: '#22c55e' },
  insane: { label: 'INSANE 瘋狂', color: '#f97316' },
  mythic: { label: 'MYTHIC 神話', color: '#facc15' },
};

const DUO_CAT_META: Record<DuoComboCategory, { label: string; color: string }> = {
  duo_dunk: { label: '💥 雙人灌籃', color: '#ff5a36' },
  duo_cross: { label: '⚡ 雙人過人', color: '#22d3ee' },
  duo_three: { label: '🎯 雙人三分', color: '#c084fc' },
};

export const DunkGalleryModal: React.FC<DunkGalleryModalProps> = ({ onClose, initialMove }) => {
  const [category, setCategory] = useState<MoveCategory>(() => {
    if (!initialMove) return 'dunk';
    return initialMove.kind === 'cross' ? 'crossover' : initialMove.kind;
  });
  const [filter, setFilter] = useState<'all' | DunkTier>('all');
  const [duoFilter, setDuoFilter] = useState<'all' | DuoComboCategory>('all');
  const [selectedDunk, setSelectedDunk] = useState<DunkMoveDef>(() =>
    initialMove?.kind === 'dunk'
      ? (DUNK_CATALOG[initialMove.id - 1] ?? DUNK_CATALOG[99])
      : DUNK_CATALOG[99],
  );
  const [selectedCross, setSelectedCross] = useState<CrossoverMoveDef>(() =>
    initialMove?.kind === 'cross'
      ? (CROSSOVER_CATALOG[initialMove.id - 1] ?? CROSSOVER_CATALOG[39])
      : CROSSOVER_CATALOG[39],
  );
  const [selectedThree, setSelectedThree] = useState<ThreeMoveDef>(() =>
    initialMove?.kind === 'three'
      ? (THREE_CATALOG[initialMove.id - 1] ?? THREE_CATALOG[29])
      : THREE_CATALOG[29],
  );
  const [selectedPass, setSelectedPass] = useState<PassMoveDef>(() =>
    initialMove?.kind === 'pass'
      ? (PASS_CATALOG[initialMove.id - 1] ?? PASS_CATALOG[29])
      : PASS_CATALOG[29],
  );
  const [selectedSteal, setSelectedSteal] = useState<StealMoveDef>(() =>
    initialMove?.kind === 'steal'
      ? (STEAL_CATALOG[initialMove.id - 1] ?? STEAL_CATALOG[9])
      : STEAL_CATALOG[9],
  );
  const [selectedBlock, setSelectedBlock] = useState<BlockMoveDef>(() =>
    initialMove?.kind === 'block'
      ? (BLOCK_CATALOG[initialMove.id - 1] ?? BLOCK_CATALOG[9])
      : BLOCK_CATALOG[9],
  );
  const [selectedDuo, setSelectedDuo] = useState<DuoComboDef>(() =>
    initialMove?.kind === 'duo'
      ? (DUO_CATALOG[initialMove.id - 1] ?? DUO_CATALOG[0])
      : DUO_CATALOG[0],
  );
  const [replayNonce, setReplayNonce] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const unlockedDunks = useMemo(() => new Set(loadUnlockedDunkIds()), []);
  const unlockedCrosses = useMemo(() => new Set(loadUnlockedCrossoverIds()), []);
  const unlockedThrees = useMemo(() => new Set(loadUnlockedThreeIds()), []);
  const unlockedPasses = useMemo(() => new Set(loadUnlockedPassIds()), []);
  const unlockedSteals = useMemo(() => new Set(loadUnlockedStealIds()), []);
  const unlockedBlocks = useMemo(() => new Set(loadUnlockedBlockIds()), []);
  const unlockedDuos = useMemo(() => new Set(loadUnlockedDuoIds()), []);
  const totalUnlocked =
    unlockedDunks.size +
    unlockedCrosses.size +
    unlockedThrees.size +
    unlockedPasses.size +
    unlockedSteals.size +
    unlockedBlocks.size +
    unlockedDuos.size;

  const visibleItems = useMemo(() => {
    if (category === 'dunk') {
      return filter === 'all' ? DUNK_CATALOG : DUNK_CATALOG.filter((d) => d.tier === filter);
    }
    if (category === 'crossover') {
      return filter === 'all'
        ? CROSSOVER_CATALOG
        : CROSSOVER_CATALOG.filter((m) => m.tier === filter);
    }
    if (category === 'three') {
      return filter === 'all' ? THREE_CATALOG : THREE_CATALOG.filter((m) => m.tier === filter);
    }
    if (category === 'pass') {
      return filter === 'all' ? PASS_CATALOG : PASS_CATALOG.filter((m) => m.tier === filter);
    }
    if (category === 'steal') {
      return filter === 'all' ? STEAL_CATALOG : STEAL_CATALOG.filter((m) => m.tier === filter);
    }
    if (category === 'block') {
      return filter === 'all' ? BLOCK_CATALOG : BLOCK_CATALOG.filter((m) => m.tier === filter);
    }
    return duoFilter === 'all' ? DUO_CATALOG : DUO_CATALOG.filter((m) => m.category === duoFilter);
  }, [category, filter, duoFilter]);

  // Unified 60fps NBA Jam Horizontal Side-View Lab for ALL 228 moves!
  useEffect(() => {
    const club = STARTER_CLUBS[0];
    const opp = CUP_OPPONENTS[0];
    const dunkerSprites = sharedSpriteBank.getPlayerSprites(club.starters[1], club.kit);
    const shooterSprites = sharedSpriteBank.getPlayerSprites(club.starters[0], club.kit);
    const defenderSprites = sharedSpriteBank.getPlayerSprites(opp.starters[0], opp.kit);
    const vfx = new VfxSystem('starlight_dome');

    const VIEW_OFFSET_X = 420 - RIGHT_HOOP_X;
    const VIEW_OFFSET_Y = 194 - HOOP_Y;

    let rafId = 0;
    let last = performance.now();
    let cycleT = 0;
    let impacted = false;
    let bounceSparked = false;
    let rimFlex = 0;
    let rimVel = 0;
    let netSwing = 0;
    let netVel = 0;
    let shake = 0;
    let trail: Array<{ x: number; y: number; z: number; color: string; size: number; alpha: number }> = [];

    const drawChar = (
      ctx: CanvasRenderingContext2D,
      sprites: ReturnType<typeof sharedSpriteBank.getPlayerSprites>,
      pose: SpritePoseKey,
      mood: FaceMood,
      px: number,
      py: number,
      pz: number,
      rot: number,
      spinX: number,
      facingX: number,
      glow: string | null,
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
      ctx.scale((facingX < 0 ? -1 : 1) * spinX, 1);

      const body = sprites.bodies[pose];
      const head = sprites.heads[mood];
      const bScale = 1.32;
      const hScale = 1.72;
      const bw = body.canvas.width * bScale;
      const bh = body.canvas.height * bScale;
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12;
      }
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

    const drawBallOrb = (
      ctx: CanvasRenderingContext2D,
      bx: number,
      by: number,
      bz: number,
      scale: number,
      glowColor: string,
    ) => {
      const br = 7.5 * scale;
      const sy = by - bz * 0.72;
      ctx.save();
      ctx.fillStyle = glowColor;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(bx, sy, br + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(bx, sy, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cycleT += dt;
      vfx.update(dt, 'starlight_dome');

      const rimAcc = -180 * rimFlex - 10 * rimVel;
      rimVel += rimAcc * dt;
      rimFlex += rimVel * dt;

      const netAcc = -150 * netSwing - 8 * netVel;
      netVel += netAcc * dt;
      netSwing += netVel * dt;

      if (shake > 0) shake = Math.max(0, shake - dt * 2.5);
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].alpha -= dt * 2.5;
        if (trail[i].alpha <= 0.03) trail.splice(i, 1);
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

          ctx.fillStyle = '#070b18';
          ctx.fillRect(0, 0, W, H);

          ctx.fillStyle = '#111b36';
          ctx.fillRect(0, 0, W, 68);
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 62, W, 16);
          ctx.fillStyle =
            category === 'dunk'
              ? '#facc15'
              : category === 'crossover'
                ? '#22d3ee'
                : category === 'three'
                  ? '#e879f9'
                  : category === 'pass'
                    ? '#34d399'
                    : category === 'steal'
                      ? '#2dd4bf'
                      : category === 'block'
                        ? '#4ade80'
                        : '#fb923c';
          ctx.font = 'bold 9px monospace';
          const activeLabel =
            category === 'dunk'
              ? `${selectedDunk.code} ${selectedDunk.enName}`
              : category === 'crossover'
                ? `${selectedCross.code} ${selectedCross.enName}`
                : category === 'three'
                  ? `${selectedThree.code} ${selectedThree.enName}`
                  : category === 'pass'
                    ? `${selectedPass.code} ${selectedPass.enName}`
                    : category === 'steal'
                      ? `${selectedSteal.code} ${selectedSteal.enName}`
                      : category === 'block'
                        ? `${selectedBlock.code} ${selectedBlock.enName}`
                        : `${selectedDuo.code} ${selectedDuo.enName}`;
          ctx.fillText(`★ NBA JAM 228-MOVES LAB ★  ${activeLabel}  ★  OVERDRIVE!! ★`, 14, 73);

          const sx = (Math.random() - 0.5) * shake * shake * 12;
          const sy = (Math.random() - 0.5) * shake * shake * 10;
          ctx.translate(VIEW_OFFSET_X + sx, VIEW_OFFSET_Y + sy);

          const courtStart = 600;
          const courtTop = 80;
          const courtBot = 300;
          const courtSpanH = courtBot - courtTop;
          for (let py = courtTop; py < courtBot; py += 16) {
            ctx.fillStyle = Math.floor((py - courtTop) / 16) % 2 === 0 ? '#be8647' : '#b27a3d';
            ctx.fillRect(courtStart, py, COURT_W - courtStart, Math.min(16, courtBot - py));
          }

          ctx.fillStyle = 'rgba(30, 58, 138, 0.88)';
          ctx.fillRect(COURT_W - PAINT_DEPTH, PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);

          ctx.save();
          ctx.beginPath();
          ctx.rect(courtStart, courtTop, COURT_W - courtStart + 2, courtSpanH);
          ctx.clip();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(courtStart, courtTop, COURT_W - courtStart, courtSpanH);
          ctx.strokeRect(COURT_W - PAINT_DEPTH, PAINT_TOP, PAINT_DEPTH, PAINT_BOTTOM - PAINT_TOP);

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

          if (dest.craterTimer > 0) {
            ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
            ctx.beginPath();
            ctx.ellipse(RIGHT_HOOP_X - 8, HOOP_Y + 8, 42, 16, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          const rimScreenY = HOOP_Y - RIM_Z * 0.72 + rimFlex * 0.5;
          const boardX = RIGHT_HOOP_X + 18;
          const poleX = COURT_W + 20;

          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(COURT_W + 4, HOOP_Y - 12, 30, 26);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(poleX - 10, HOOP_Y - 10, 24, 20);
          ctx.fillStyle = '#334155';
          ctx.fillRect(poleX - 5, rimScreenY - 38, 10, HOOP_Y - (rimScreenY - 38));
          ctx.fillStyle = '#475569';
          ctx.fillRect(boardX + 4, rimScreenY - 22, poleX - boardX - 4, 8);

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
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(RIGHT_HOOP_X + 11, rimScreenY - 2, 7, 4);
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(RIGHT_HOOP_X, rimScreenY, 13, 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = 0; i < trail.length; i++) {
            const pt = trail[i];
            ctx.save();
            ctx.globalAlpha = pt.alpha * 0.85;
            ctx.fillStyle = pt.color;
            const s = Math.max(2, Math.round(pt.size));
            ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - pt.z * 0.72 - s / 2), s, s);
            ctx.restore();
          }

          // MODE 1: 100 DUNKS
          if (category === 'dunk') {
            const START_X = 760;
            const START_Y = 204;
            const flightDur = selectedDunk.duration;
            const totalCycle = flightDur + 1.15;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }
            const t = Math.min(1, cycleT / flightDur);
            const ev = evaluateDunkChoreography(selectedDunk, t, START_X, START_Y, RIGHT_HOOP_X, HOOP_Y);

            if (t >= 1 && !impacted) {
              impacted = true;
              rimVel = 165;
              netVel = 120;
              shake = 0.85;
              vfx.spawnDunkExplosion(
                'right',
                selectedDunk.impact,
                selectedDunk.code,
                selectedDunk.name,
                selectedDunk.trailColor,
                selectedDunk.accentColor,
              );
            }

            for (const cl of ev.clonePositions) {
              drawChar(ctx, dunkerSprites, 'dunk', 'hype', cl.x, cl.y, cl.z, 0, 1, 1, selectedDunk.trailColor, cl.alpha);
            }

            if (cycleT <= flightDur) {
              if (ev.showCape) {
                ctx.fillStyle = selectedDunk.trailColor;
                ctx.beginPath();
                const cy = ev.y - ev.z * 0.72 - 18;
                ctx.moveTo(ev.x, cy);
                ctx.lineTo(ev.x - 44, cy + 12);
                ctx.lineTo(ev.x - 36, cy + 28);
                ctx.closePath();
                ctx.fill();
              }
              drawChar(
                ctx,
                dunkerSprites,
                'dunk',
                'hype',
                ev.x,
                ev.y,
                ev.z,
                ev.bodyRotation,
                ev.spinScaleX,
                1,
                selectedDunk.trailColor,
              );
              if (ev.showDoubleJumpRing) {
                ctx.strokeStyle = selectedDunk.accentColor;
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
              trail.push({
                x: ev.ballX,
                y: ev.ballY,
                z: ev.ballZ,
                color: selectedDunk.trailColor,
                size: 5.5 * ev.ballScale,
                alpha: 0.9,
              });
              drawBallOrb(ctx, ev.ballX, ev.ballY, ev.ballZ, ev.ballScale, selectedDunk.trailColor);
            } else {
              const hang = selectedDunk.impact === 'rim_hang_swing' && cycleT < flightDur + 0.65;
              drawChar(
                ctx,
                dunkerSprites,
                hang ? 'dunk' : 'idle',
                'hype',
                RIGHT_HOOP_X - (hang ? 8 : 26),
                HOOP_Y + (hang ? 4 : 14),
                hang ? 56 : 0,
                0,
                1,
                1,
                selectedDunk.trailColor,
              );
            }
          }

          // MODE 2: 40 CROSSOVERS
          else if (category === 'crossover') {
            const START_X = 720;
            const START_Y = 200;
            const VICTIM_X = 824;
            const VICTIM_Y = 196;
            const moveDur = selectedCross.duration * 1.45;
            const totalCycle = moveDur + 1.05;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }
            const t = Math.min(1, cycleT / moveDur);
            const ev = evaluateCrossoverChoreography(selectedCross, t, START_X, START_Y, VICTIM_X, VICTIM_Y, 1);

            if (t >= 0.52 && !impacted) {
              impacted = true;
              shake = 0.62;
              vfx.spawnAnkleBreak(
                VICTIM_X,
                VICTIM_Y,
                selectedCross.code,
                selectedCross.name,
                selectedCross.ballTrick,
                selectedCross.trailColor,
                selectedCross.accentColor,
              );
            }

            for (const cl of ev.clonePositions) {
              drawChar(ctx, dunkerSprites, 'crossover', 'hype', cl.x, cl.y, cl.z, 0, 1, 1, selectedCross.accentColor, cl.alpha);
            }

            const vx = VICTIM_X + ev.victimOffsetX;
            const vy = VICTIM_Y + ev.victimOffsetY;
            const broken = t >= 0.44;
            drawChar(
              ctx,
              defenderSprites,
              broken ? 'broken' : 'idle',
              broken ? 'shocked' : 'normal',
              vx,
              vy,
              0,
              ev.victimRotation,
              ev.victimSpinX,
              -1,
              null,
            );

            if (ev.showFlyingShoes) {
              const shoeU = Math.min(1, Math.max(0, (t - 0.5) / 0.5));
              for (const s of [-1, 1]) {
                const shX = vx + s * (16 + shoeU * 48);
                const shY = vy - Math.sin(shoeU * Math.PI) * 58 - 6;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(shX - 5), Math.round(shY - 3), 10, 5);
                ctx.fillStyle = '#ff4d2e';
                ctx.fillRect(Math.round(shX - 5), Math.round(shY + 1), 10, 2);
              }
            }

            if (ev.showBoostRing) {
              ctx.strokeStyle = selectedCross.accentColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(ev.x, ev.y + 4, 24, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            drawChar(
              ctx,
              dunkerSprites,
              'crossover',
              'hype',
              ev.x,
              ev.y,
              ev.z,
              ev.bodyRotation,
              ev.spinScaleX,
              1,
              selectedCross.trailColor,
            );
            if (ev.showVortex) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              const cy = ev.y - ev.z * 0.72 - 18;
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(ev.x, cy - 10 + i * 12, 24 - i * 4, 5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
            if (ev.tetherFrom && ev.ballVisible) {
              ctx.save();
              ctx.strokeStyle = '#e879f9';
              ctx.shadowColor = '#c084fc';
              ctx.shadowBlur = 10;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(ev.tetherFrom.x, ev.tetherFrom.y - ev.tetherFrom.z * 0.72);
              ctx.lineTo(ev.ballX, ev.ballY - ev.ballZ * 0.72);
              ctx.stroke();
              ctx.restore();
            }
            if (ev.showVanishSparks) {
              ctx.fillStyle = selectedCross.accentColor;
              for (let i = 0; i < 6; i++) {
                const a = cycleT * 18 + (i * Math.PI) / 3;
                ctx.fillRect(
                  Math.round(ev.x + 16 + Math.cos(a) * 14),
                  Math.round(ev.y - ev.z * 0.72 - 14 + Math.sin(a) * 12),
                  4,
                  4,
                );
              }
            }
            if (ev.ballVisible) {
              trail.push({
                x: ev.ballX,
                y: ev.ballY,
                z: ev.ballZ,
                color: selectedCross.trailColor,
                size: 5 * ev.ballScale,
                alpha: 0.85,
              });
              drawBallOrb(ctx, ev.ballX, ev.ballY, ev.ballZ, ev.ballScale, selectedCross.trailColor);
            }
          }

          // MODE 3: 30 THREES
          else if (category === 'three') {
            const SHOOT_X = 710;
            const SHOOT_Y = 200;
            const relDur = selectedThree.releaseDuration;
            const flDur = selectedThree.flightDuration;
            const releaseAt = relDur * 0.45;
            const totalCycle = releaseAt + flDur + 1.05;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }

            const relT = Math.min(1, cycleT / relDur);
            const pose = evaluateThreeShooterPose(selectedThree, relT, 1);

            if (pose.showStepbackDust) {
              ctx.strokeStyle = selectedThree.accentColor;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(SHOOT_X + pose.offsetX + 12, SHOOT_Y + 4, 22, 8, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (pose.showChargeAura) {
              ctx.strokeStyle = selectedThree.trailColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(
                SHOOT_X + pose.offsetX,
                SHOOT_Y - pose.z * 0.72 - 18,
                26 + Math.sin(cycleT * 28) * 6,
                0,
                Math.PI * 2,
              );
              ctx.stroke();
            }

            drawChar(
              ctx,
              shooterSprites,
              cycleT < relDur ? 'shoot' : 'idle',
              'hype',
              SHOOT_X + pose.offsetX,
              SHOOT_Y + pose.offsetY,
              cycleT < relDur ? pose.z : 0,
              cycleT < relDur ? pose.bodyRotation : 0,
              cycleT < relDur ? pose.spinScaleX : 1,
              pose.facingFlip ? -1 : 1,
              selectedThree.trailColor,
            );

            if (cycleT < releaseAt) {
              drawBallOrb(ctx, SHOOT_X + pose.offsetX + 10, SHOOT_Y, pose.z + 32, 1, selectedThree.trailColor);
            } else {
              const flU = Math.min(1, (cycleT - releaseAt) / flDur);
              const ev = evaluateThreeFlight(
                selectedThree,
                flU,
                SHOOT_X,
                SHOOT_Y,
                56,
                RIGHT_HOOP_X,
                HOOP_Y,
                RIM_Z,
              );

              for (const portal of [ev.entryPortal, ev.exitPortal]) {
                if (!portal) continue;
                const py = portal.y - portal.z * 0.72;
                ctx.save();
                ctx.globalAlpha = portal.alpha;
                ctx.fillStyle = '#09051a';
                ctx.strokeStyle = '#a855f7';
                ctx.shadowColor = '#e879f9';
                ctx.shadowBlur = 14;
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.ellipse(portal.x, py, 16, 22, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }

              if (flU < 1 && ev.ballVisible) {
                trail.push({
                  x: ev.x,
                  y: ev.y,
                  z: ev.z,
                  color: selectedThree.trailColor,
                  size: 6.5 * ev.ballScale,
                  alpha: 0.94,
                });
                drawBallOrb(ctx, ev.x, ev.y, ev.z, ev.ballScale, selectedThree.trailColor);
              }

              if (flU >= 1 && !impacted) {
                impacted = true;
                rimVel = 85;
                netVel = 145;
                shake = 0.65;
                vfx.spawnSwishSparkles(
                  'right',
                  3,
                  true,
                  selectedThree.code,
                  selectedThree.name,
                  selectedThree.swishFinish,
                  selectedThree.trailColor,
                  selectedThree.accentColor,
                );
              }
            }
          }

          // MODE 4: 30 PASSES
          else if (category === 'pass') {
            const PASSER_X = 682;
            const PASSER_Y = 214;
            const DEF_X = 816;
            const DEF_Y = 200;
            const RECV_X = 948;
            const RECV_Y = 186;
            const relDur = selectedPass.releaseDuration;
            const flDur = selectedPass.flightDuration * 1.45;
            const releaseAt = relDur * 0.4;
            const totalCycle = releaseAt + flDur + 0.95;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              bounceSparked = false;
              trail = [];
            }

            const relT = Math.min(1, cycleT / relDur);
            const pPose = evaluatePasserPose(selectedPass, relT, 1);

            const fooled = cycleT > releaseAt + flDur * 0.45;
            drawChar(
              ctx,
              defenderSprites,
              fooled ? 'broken' : 'idle',
              fooled ? 'shocked' : 'normal',
              DEF_X,
              DEF_Y,
              0,
              fooled ? -0.25 : 0,
              1,
              -1,
              null,
            );

            drawChar(
              ctx,
              shooterSprites,
              cycleT < relDur ? 'crossover' : 'idle',
              'hype',
              PASSER_X,
              PASSER_Y,
              cycleT < relDur ? pPose.z : 0,
              cycleT < relDur ? pPose.bodyRotation : 0,
              cycleT < relDur ? pPose.spinScaleX : 1,
              pPose.facingFlip ? -1 : 1,
              selectedPass.trailColor,
            );
            if (cycleT < relDur && pPose.showElbowRing) {
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(PASSER_X + 12, PASSER_Y - pPose.z * 0.72 - 18, 18, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (cycleT < relDur && pPose.showSpinVortex) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              const cy = PASSER_Y - pPose.z * 0.72 - 18;
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(PASSER_X, cy - 10 + i * 12, 22 - i * 4, 5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }

            const caught = cycleT >= releaseAt + flDur;
            const catchHop = caught
              ? Math.sin(Math.min(1, (cycleT - (releaseAt + flDur)) / 0.45) * Math.PI) * 24
              : 0;
            drawChar(
              ctx,
              dunkerSprites,
              caught ? 'celebrate' : 'idle',
              'hype',
              RECV_X,
              RECV_Y,
              catchHop,
              0,
              1,
              -1,
              caught ? selectedPass.accentColor : null,
            );

            if (cycleT < releaseAt) {
              drawBallOrb(ctx, PASSER_X + 14, PASSER_Y, pPose.z + 28, 1, selectedPass.trailColor);
            } else if (!caught) {
              const flU = Math.min(1, (cycleT - releaseAt) / flDur);
              const ev = evaluatePassFlight(
                selectedPass,
                flU,
                PASSER_X + 14,
                PASSER_Y,
                32,
                RECV_X - 10,
                RECV_Y,
                32,
              );

              for (const portal of [ev.entryPortal, ev.exitPortal]) {
                if (!portal) continue;
                const py = portal.y - portal.z * 0.72;
                ctx.save();
                ctx.globalAlpha = portal.alpha;
                ctx.fillStyle = '#09051a';
                ctx.strokeStyle = '#a855f7';
                ctx.shadowColor = '#e879f9';
                ctx.shadowBlur = 14;
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.ellipse(portal.x, py, 16, 22, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }

              if (ev.bouncePoint && !bounceSparked) {
                bounceSparked = true;
                vfx.rings.push({
                  x: ev.bouncePoint.x,
                  y: ev.bouncePoint.y,
                  radius: 5,
                  maxRadius: 48,
                  color: '#38bdf8',
                  alpha: 1,
                  lineWidth: 3,
                });
              }

              if (ev.ballVisible) {
                trail.push({
                  x: ev.x,
                  y: ev.y,
                  z: ev.z,
                  color: selectedPass.trailColor,
                  size: 6 * ev.ballScale,
                  alpha: 0.92,
                });
                drawBallOrb(ctx, ev.x, ev.y, ev.z, ev.ballScale, selectedPass.trailColor);
              }
            } else {
              drawBallOrb(ctx, RECV_X - 10, RECV_Y, catchHop + 28, 1.05, selectedPass.trailColor);
              if (!impacted) {
                impacted = true;
                shake = 0.42;
                vfx.rings.push({
                  x: RECV_X,
                  y: RECV_Y - 22,
                  radius: 8,
                  maxRadius: 68,
                  color: selectedPass.trailColor,
                  alpha: 1,
                  lineWidth: 3.5,
                });
                vfx.spawnCallout(
                  (PASSER_X + RECV_X) * 0.5,
                  RECV_Y - 56,
                  `🤝 ${selectedPass.code} ${selectedPass.name}`,
                  selectedPass.accentColor,
                );
              }
            }
          }

          // MODE 5: 10 STEALS!
          else if (category === 'steal') {
            const STEALER_X = 760;
            const STEALER_Y = 204;
            const CARRIER_X = 856;
            const CARRIER_Y = 198;
            const moveDur = selectedSteal.duration * 1.9;
            const totalCycle = moveDur + 1.0;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }
            const t = Math.min(1, cycleT / moveDur);
            const ev = evaluateStealChoreography(selectedSteal, t, 1);
            const stolen = t >= 0.48;

            if (stolen && !impacted) {
              impacted = true;
              shake = 0.55;
              vfx.spawnStealBurst(
                CARRIER_X,
                CARRIER_Y,
                selectedSteal.code,
                selectedSteal.name,
                selectedSteal.trailColor,
                selectedSteal.accentColor,
              );
            }

            // Carrier loses ball & stumbles
            drawChar(
              ctx,
              defenderSprites,
              stolen ? 'broken' : 'dribble',
              stolen ? 'shocked' : 'normal',
              CARRIER_X + (stolen ? (t - 0.48) * 34 : 0),
              CARRIER_Y,
              0,
              stolen ? 0.35 : 0,
              1,
              -1,
              null,
            );

            const sxPos = STEALER_X + ev.offsetX + (stolen ? (t - 0.48) * 90 : 0);
            const syPos = STEALER_Y + ev.offsetY;
            if (ev.showClone) {
              drawChar(ctx, shooterSprites, 'crossover', 'hype', sxPos - 26, syPos - 6, ev.z, 0, 1, 1, selectedSteal.accentColor, 0.45);
            }
            drawChar(
              ctx,
              shooterSprites,
              t < 1 ? 'crossover' : 'run1',
              'hype',
              sxPos,
              syPos,
              ev.z,
              ev.bodyRotation,
              ev.spinScaleX,
              1,
              selectedSteal.trailColor,
            );

            if (ev.showVortex) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              const cy = syPos - ev.z * 0.72 - 18;
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(sxPos, cy - 10 + i * 12, 22 - i * 4, 5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }

            const bx = stolen ? sxPos + 18 : CARRIER_X - 16;
            const by = stolen ? syPos + 4 : CARRIER_Y + 4;
            const bz = stolen ? ev.z + 18 : 10 + Math.abs(Math.sin(cycleT * 12)) * 16;

            if (ev.showMagnetBeam) {
              ctx.save();
              ctx.strokeStyle = selectedSteal.trailColor;
              ctx.shadowColor = selectedSteal.accentColor;
              ctx.shadowBlur = 12;
              ctx.lineWidth = 3;
              ctx.setLineDash([6, 4]);
              ctx.beginPath();
              ctx.moveTo(sxPos, syPos - ev.z * 0.72 - 16);
              ctx.lineTo(bx, by - bz * 0.72);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }

            trail.push({ x: bx, y: by, z: bz, color: selectedSteal.trailColor, size: 5, alpha: 0.85 });
            drawBallOrb(ctx, bx, by, bz, 1, selectedSteal.trailColor);
          }

          // MODE 6: 10 BLOCKS!
          else if (category === 'block') {
            const SHOOTER_X = 834;
            const SHOOTER_Y = 200;
            const BLOCKER_X = 918;
            const BLOCKER_Y = 196;
            const moveDur = selectedBlock.duration * 1.85;
            const totalCycle = moveDur + 1.05;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }
            const t = Math.min(1, cycleT / moveDur);
            const ev = evaluateBlockChoreography(selectedBlock, t, -1);
            const swatted = t >= 0.48;

            if (swatted && !impacted) {
              impacted = true;
              shake = 0.78;
              vfx.spawnBlockSwat(
                BLOCKER_X - 18,
                BLOCKER_Y,
                true,
                selectedBlock.code,
                selectedBlock.name,
                selectedBlock.trailColor,
                selectedBlock.accentColor,
              );
            }

            // Shooter rising & rejected
            const shZ = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 52;
            drawChar(
              ctx,
              defenderSprites,
              swatted ? 'broken' : 'shoot',
              swatted ? 'shocked' : 'normal',
              SHOOTER_X - (swatted ? (t - 0.48) * 38 : 0),
              SHOOTER_Y,
              swatted ? Math.max(0, shZ - 14) : shZ,
              swatted ? -0.4 : 0,
              1,
              1,
              null,
            );

            const bxPos = BLOCKER_X + ev.offsetX;
            if (ev.showClone) {
              drawChar(ctx, dunkerSprites, 'block', 'hype', bxPos + 20, BLOCKER_Y, ev.z * 0.85, 0, 1, -1, selectedBlock.accentColor, 0.45);
            }
            drawChar(
              ctx,
              dunkerSprites,
              t < 1 ? 'block' : 'idle',
              'hype',
              bxPos,
              BLOCKER_Y,
              ev.z,
              ev.bodyRotation,
              ev.spinScaleX,
              -1,
              selectedBlock.trailColor,
            );
            if (ev.showVortex) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              const cy = BLOCKER_Y - ev.z * 0.72 - 18;
              for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.ellipse(bxPos, cy - 10 + i * 12, 24 - i * 4, 5, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
            if (ev.showShockRing) {
              ctx.strokeStyle = selectedBlock.accentColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(bxPos - 12, BLOCKER_Y - ev.z * 0.72 - 22, 26, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (ev.showLightning) {
              ctx.save();
              ctx.strokeStyle = '#fef08a';
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 12;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(bxPos - 12, BLOCKER_Y - ev.z * 0.72 - 78);
              ctx.lineTo(bxPos - 4, BLOCKER_Y - ev.z * 0.72 - 44);
              ctx.lineTo(bxPos - 18, BLOCKER_Y - ev.z * 0.72 - 16);
              ctx.stroke();
              ctx.restore();
            }

            const swatU = Math.max(0, (t - 0.48) / 0.52);
            const ballX = swatted ? SHOOTER_X + 22 - swatU * 195 : SHOOTER_X + 14 + t * 34;
            const ballY = SHOOTER_Y + (swatted ? swatU * 26 : 0);
            const ballZ = swatted ? Math.max(6, 78 + Math.sin(swatU * Math.PI) * 32 - swatU * 76) : shZ + 32;
            trail.push({ x: ballX, y: ballY, z: ballZ, color: selectedBlock.trailColor, size: 6, alpha: 0.9 });
            drawBallOrb(ctx, ballX, ballY, ballZ, 1.05, selectedBlock.trailColor);
          }

          // MODE 7: 8 BOND-SCALED DUO COMBOS (2-PLAYER ANIMATED SHOWCASE!)
          else {
            const START_X = selectedDuo.category === 'duo_three' ? 715 : 735;
            const START_Y = 200;
            const moveDur = selectedDuo.duration * 1.35;
            const extraFlight = selectedDuo.category === 'duo_three' ? 0.65 : 0;
            const totalCycle = moveDur + extraFlight + 1.1;
            if (cycleT > totalCycle) {
              cycleT = 0;
              impacted = false;
              trail = [];
            }

            const t = Math.min(1, cycleT / moveDur);
            const ev = evaluateDuoChoreography(selectedDuo, t, START_X, START_Y, RIGHT_HOOP_X, HOOP_Y, 1);

            // Defender getting cooked on Duo Crossover / Screen!
            if (selectedDuo.category !== 'duo_dunk') {
              const broken = t >= 0.48;
              drawChar(
                ctx,
                defenderSprites,
                broken ? 'broken' : 'idle',
                broken ? 'shocked' : 'normal',
                selectedDuo.category === 'duo_cross' ? 818 : 795,
                202,
                0,
                broken ? -0.35 : 0,
                1,
                -1,
                null,
              );
            }

            // Golden Bond Tether Beam connecting BOTH teammates!
            if (ev.showBondBeam) {
              ctx.save();
              ctx.strokeStyle = selectedDuo.accentColor;
              ctx.shadowColor = selectedDuo.trailColor;
              ctx.shadowBlur = 14;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(ev.leadX, ev.leadY - ev.leadZ * 0.72 - 20);
              ctx.lineTo(ev.partnerX, ev.partnerY - ev.partnerZ * 0.72 - 20);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.6;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              ctx.moveTo(ev.leadX, ev.leadY - ev.leadZ * 0.72 - 20);
              ctx.lineTo(ev.partnerX, ev.partnerY - ev.partnerZ * 0.72 - 20);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }

            if (ev.showLaunchRing) {
              ctx.strokeStyle = selectedDuo.accentColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(ev.partnerX, ev.partnerY - ev.partnerZ * 0.72 + 4, 26, 10, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            const leadPose: SpritePoseKey =
              selectedDuo.category === 'duo_dunk'
                ? 'dunk'
                : selectedDuo.category === 'duo_cross'
                  ? 'crossover'
                  : 'shoot';
            const partnerPose: SpritePoseKey =
              selectedDuo.category === 'duo_three' && selectedDuo.id === 7
                ? 'screen'
                : selectedDuo.category === 'duo_dunk'
                  ? 'dunk'
                  : 'crossover';

            drawChar(
              ctx,
              shooterSprites,
              t < 1 ? partnerPose : 'celebrate',
              'hype',
              ev.partnerX,
              ev.partnerY,
              ev.partnerZ,
              ev.partnerRot,
              ev.partnerSpinX,
              1,
              selectedDuo.accentColor,
            );
            drawChar(
              ctx,
              dunkerSprites,
              t < 1 ? leadPose : 'celebrate',
              'hype',
              ev.leadX,
              ev.leadY,
              ev.leadZ,
              ev.leadRot,
              ev.leadSpinX,
              1,
              selectedDuo.trailColor,
            );

            // Ball trajectory & finish
            if (selectedDuo.category === 'duo_three' && cycleT >= moveDur) {
              const flU = Math.min(1, (cycleT - moveDur) / extraFlight);
              const bx = ev.ballX + (RIGHT_HOOP_X - ev.ballX) * flU;
              const by = ev.ballY + (HOOP_Y - ev.ballY) * flU;
              const bz = ev.ballZ + (RIM_Z - ev.ballZ) * flU + Math.sin(flU * Math.PI) * 115;
              if (flU < 1) {
                trail.push({ x: bx, y: by, z: bz, color: selectedDuo.trailColor, size: 6.5, alpha: 0.94 });
                drawBallOrb(ctx, bx, by, bz, 1.1, selectedDuo.trailColor);
              } else if (!impacted) {
                impacted = true;
                rimVel = 95;
                netVel = 155;
                shake = 0.75;
                vfx.spawnSwishSparkles('right', 3, true, selectedDuo.code, selectedDuo.name, 'portal_confetti', selectedDuo.trailColor, selectedDuo.accentColor);
                vfx.spawnDuoCombo(RIGHT_HOOP_X, HOOP_Y, `🔥 ${selectedDuo.code} ${selectedDuo.name}`, selectedDuo.trailColor, selectedDuo.accentColor);
              }
            } else {
              trail.push({ x: ev.ballX, y: ev.ballY, z: ev.ballZ, color: selectedDuo.trailColor, size: 6, alpha: 0.9 });
              drawBallOrb(ctx, ev.ballX, ev.ballY, ev.ballZ, 1.08, selectedDuo.trailColor);

              if (t >= 1 && !impacted) {
                impacted = true;
                shake = 0.85;
                if (selectedDuo.category === 'duo_dunk') {
                  rimVel = 180;
                  netVel = 140;
                  vfx.spawnDunkExplosion('right', 'inferno_pillar', selectedDuo.code, selectedDuo.name, selectedDuo.trailColor, selectedDuo.accentColor);
                }
                vfx.spawnDuoCombo(
                  selectedDuo.category === 'duo_dunk' ? RIGHT_HOOP_X : ev.leadX,
                  selectedDuo.category === 'duo_dunk' ? HOOP_Y : ev.leadY,
                  `🔥 ${selectedDuo.code} ${selectedDuo.name}`,
                  selectedDuo.trailColor,
                  selectedDuo.accentColor,
                );
              }
            }
          }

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
          for (const c of vfx.callouts) {
            ctx.globalAlpha = Math.min(1, c.life / 0.4);
            ctx.font = '900 12px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#090d16';
            ctx.strokeText(c.text, c.x, c.y);
            ctx.fillStyle = c.color;
            ctx.fillText(c.text, c.x, c.y);
          }
          ctx.globalAlpha = 1;
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    category,
    selectedDunk,
    selectedCross,
    selectedThree,
    selectedPass,
    selectedSteal,
    selectedBlock,
    selectedDuo,
    replayNonce,
  ]);

  const pickRandomPreview = () => {
    if (category === 'dunk') {
      setSelectedDunk(DUNK_CATALOG[Math.floor(Math.random() * DUNK_CATALOG.length)]);
    } else if (category === 'crossover') {
      setSelectedCross(CROSSOVER_CATALOG[Math.floor(Math.random() * CROSSOVER_CATALOG.length)]);
    } else if (category === 'three') {
      setSelectedThree(THREE_CATALOG[Math.floor(Math.random() * THREE_CATALOG.length)]);
    } else if (category === 'pass') {
      setSelectedPass(PASS_CATALOG[Math.floor(Math.random() * PASS_CATALOG.length)]);
    } else if (category === 'steal') {
      setSelectedSteal(STEAL_CATALOG[Math.floor(Math.random() * STEAL_CATALOG.length)]);
    } else if (category === 'block') {
      setSelectedBlock(BLOCK_CATALOG[Math.floor(Math.random() * BLOCK_CATALOG.length)]);
    } else {
      setSelectedDuo(DUO_CATALOG[Math.floor(Math.random() * DUO_CATALOG.length)]);
    }
    setReplayNonce((n) => n + 1);
  };

  const activeMeta =
    category === 'dunk'
      ? {
          code: selectedDunk.code,
          badgeLabel: TIER_COLORS[selectedDunk.tier].label,
          badgeColor: TIER_COLORS[selectedDunk.tier].color,
          name: selectedDunk.name,
          enName: selectedDunk.enName,
          accent: selectedDunk.accentColor,
          specs: [
            ['🚀 飛行軌跡', selectedDunk.trajectory],
            ['🌀 空中體操', selectedDunk.acrobatics],
            ['🏀 控球花招', selectedDunk.ballTrick],
            ['💥 砸框終結', selectedDunk.impact],
            ['📏 滯空高度', `${selectedDunk.peakZ} px`],
          ],
        }
      : category === 'crossover'
        ? {
            code: selectedCross.code,
            badgeLabel: TIER_COLORS[selectedCross.tier].label,
            badgeColor: TIER_COLORS[selectedCross.tier].color,
            name: selectedCross.name,
            enName: selectedCross.enName,
            accent: selectedCross.accentColor,
            specs: [
              ['👟 腳步身法', selectedCross.footwork],
              ['🏀 花式運球', selectedCross.ballTrick],
              ['⚡ 突破推進', `${selectedCross.burstDistance} px`],
              ['⏱️ 過人節奏', `${selectedCross.duration.toFixed(2)} s`],
            ],
          }
        : category === 'three'
          ? {
              code: selectedThree.code,
              badgeLabel: TIER_COLORS[selectedThree.tier].label,
              badgeColor: TIER_COLORS[selectedThree.tier].color,
              name: selectedThree.name,
              enName: selectedThree.enName,
              accent: selectedThree.accentColor,
              specs: [
                ['🕺 出手姿態', selectedThree.releaseStyle],
                ['☄️ 魔球彈道', selectedThree.flightStyle],
                ['🎆 刷網終結', selectedThree.swishFinish],
                ['⏱️ 滯空飛行', `${selectedThree.flightDuration.toFixed(2)} s`],
              ],
            }
          : category === 'pass'
            ? {
                code: selectedPass.code,
                badgeLabel: TIER_COLORS[selectedPass.tier].label,
                badgeColor: TIER_COLORS[selectedPass.tier].color,
                name: selectedPass.name,
                enName: selectedPass.enName,
                accent: selectedPass.accentColor,
                specs: [
                  ['🪄 傳球身法', selectedPass.releaseStyle],
                  ['💫 傳球彈道', selectedPass.flightStyle],
                  ['⚡ 飛行速度', `${selectedPass.flightDuration.toFixed(2)} s`],
                  ['🎭 出手節奏', `${selectedPass.releaseDuration.toFixed(2)} s`],
                ],
              }
            : category === 'steal'
              ? {
                  code: selectedSteal.code,
                  badgeLabel: TIER_COLORS[selectedSteal.tier].label,
                  badgeColor: TIER_COLORS[selectedSteal.tier].color,
                  name: selectedSteal.name,
                  enName: selectedSteal.enName,
                  accent: selectedSteal.accentColor,
                  specs: [
                    ['💨 抄截流派', selectedSteal.style],
                    ['⏱️ 出手瞬間', `${selectedSteal.duration.toFixed(2)} s`],
                    ['🎯 觸發時機', '對位斷球 / 防守壓迫'],
                  ],
                }
              : category === 'block'
                ? {
                    code: selectedBlock.code,
                    badgeLabel: TIER_COLORS[selectedBlock.tier].label,
                    badgeColor: TIER_COLORS[selectedBlock.tier].color,
                    name: selectedBlock.name,
                    enName: selectedBlock.enName,
                    accent: selectedBlock.accentColor,
                    specs: [
                      ['🖐️ 封蓋流派', selectedBlock.style],
                      ['⏱️ 滯空拍擊', `${selectedBlock.duration.toFixed(2)} s`],
                      ['🎯 觸發時機', '禁區協防 / 追魂火鍋'],
                    ],
                  }
                : {
                    code: selectedDuo.code,
                    badgeLabel: DUO_CAT_META[selectedDuo.category].label,
                    badgeColor: DUO_CAT_META[selectedDuo.category].color,
                    name: selectedDuo.name,
                    enName: selectedDuo.enName,
                    accent: selectedDuo.accentColor,
                    specs: [
                      ['🤝 觸發條件', '隊友羈絆 Lv.1=16% / Lv.2=30% / Lv.3=48%'],
                      ['🎬 合體演出', selectedDuo.desc],
                      ['⏱️ 合體節奏', `${selectedDuo.duration.toFixed(2)} s`],
                    ],
                  };

  return (
    <div className="gallery-backdrop" onClick={onClose}>
      <div className="px-panel gallery-modal" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-header">
          <div>
            <div className="panel-eyebrow">228 OUTRAGEOUS SIDE-VIEW MOVES LAB</div>
            <h2 style={{ margin: '2px 0 0', fontSize: 19 }}>
              🔥 228 種狂暴動作圖鑑（已實戰解鎖 {totalUnlocked} / 228）
            </h2>
          </div>
          <button className="px-btn px-btn-mini" onClick={onClose}>
            ✕ 關閉
          </button>
        </div>

        {/* 7 Category Switcher Tabs */}
        <div className="gallery-category-tabs" style={{ flexWrap: 'wrap' }}>
          <button
            className={`px-btn px-btn-mini ${category === 'dunk' ? 'px-btn-fire' : ''}`}
            onClick={() => {
              setCategory('dunk');
              setReplayNonce((n) => n + 1);
            }}
          >
            💥 100 灌籃 ({unlockedDunks.size}/100)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'crossover' ? 'px-btn-primary' : ''}`}
            onClick={() => {
              setCategory('crossover');
              setReplayNonce((n) => n + 1);
            }}
          >
            ⚡ 40 過人 ({unlockedCrosses.size}/40)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'three' ? 'px-btn-gold' : ''}`}
            onClick={() => {
              setCategory('three');
              setReplayNonce((n) => n + 1);
            }}
          >
            🎯 30 三分 ({unlockedThrees.size}/30)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'pass' ? 'active' : ''}`}
            onClick={() => {
              setCategory('pass');
              setReplayNonce((n) => n + 1);
            }}
          >
            🤝 30 傳球 ({unlockedPasses.size}/30)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'steal' ? 'px-btn-primary' : ''}`}
            onClick={() => {
              setCategory('steal');
              setReplayNonce((n) => n + 1);
            }}
          >
            💨 10 抄球 ({unlockedSteals.size}/10)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'block' ? 'active' : ''}`}
            onClick={() => {
              setCategory('block');
              setReplayNonce((n) => n + 1);
            }}
          >
            🖐️ 10 火鍋 ({unlockedBlocks.size}/10)
          </button>
          <button
            className={`px-btn px-btn-mini ${category === 'duo' ? 'px-btn-fire' : ''}`}
            onClick={() => {
              setCategory('duo');
              setReplayNonce((n) => n + 1);
            }}
          >
            🔥 8 雙人技 ({unlockedDuos.size}/8)
          </button>
        </div>

        {/* Live 60fps NBA Jam Side-View Demo Preview Stage */}
        <div className="gallery-preview-row">
          <canvas ref={canvasRef} width={540} height={310} className="gallery-canvas" />
          <div className="gallery-selected-info">
            <span className="arch-badge" style={{ background: activeMeta.badgeColor }}>
              {activeMeta.code} ・ {activeMeta.badgeLabel}
            </span>
            <h3 style={{ margin: '8px 0 4px', fontSize: 19 }}>{activeMeta.name}</h3>
            <div className="club-en" style={{ color: activeMeta.accent, marginBottom: 10 }}>
              {activeMeta.enName}
            </div>
            <div className="dunk-specs">
              {activeMeta.specs.map(([label, val]) => (
                <div key={label}>
                  {label}：<strong>{val}</strong>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button
                className="px-btn px-btn-gold"
                style={{ flex: 1 }}
                onClick={() => setReplayNonce((n) => n + 1)}
              >
                ▶ 再演一次
              </button>
              <button className="px-btn px-btn-fire" style={{ flex: 1 }} onClick={pickRandomPreview}>
                🎲 隨機試演
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="gallery-filters">
          {category === 'duo'
            ? (['all', 'duo_dunk', 'duo_cross', 'duo_three'] as const).map((f) => (
                <button
                  key={f}
                  className={`px-btn px-btn-mini ${duoFilter === f ? 'active' : ''}`}
                  onClick={() => setDuoFilter(f)}
                >
                  {f === 'all' ? '全部 8 招雙人技' : DUO_CAT_META[f].label}
                </button>
              ))
            : (['all', 'mythic', 'insane', 'pro', 'street'] as const).map((f) => (
                <button
                  key={f}
                  className={`px-btn px-btn-mini ${filter === f ? 'active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all'
                    ? category === 'dunk'
                      ? '全部 100 種'
                      : category === 'crossover'
                        ? '全部 40 種'
                        : category === 'three'
                          ? '全部 30 種'
                          : category === 'pass'
                            ? '全部 30 種'
                            : '全部 10 種'
                    : TIER_COLORS[f].label}
                </button>
              ))}
        </div>

        {/* Scrollable Picker Grid */}
        <div className="gallery-grid">
          {visibleItems.map((item) => {
            const isSel =
              category === 'dunk'
                ? item.id === selectedDunk.id
                : category === 'crossover'
                  ? item.id === selectedCross.id
                  : category === 'three'
                    ? item.id === selectedThree.id
                    : category === 'pass'
                      ? item.id === selectedPass.id
                      : category === 'steal'
                        ? item.id === selectedSteal.id
                        : category === 'block'
                          ? item.id === selectedBlock.id
                          : item.id === selectedDuo.id;
            const isUnlocked =
              category === 'dunk'
                ? unlockedDunks.has(item.id)
                : category === 'crossover'
                  ? unlockedCrosses.has(item.id)
                  : category === 'three'
                    ? unlockedThrees.has(item.id)
                    : category === 'pass'
                      ? unlockedPasses.has(item.id)
                      : category === 'steal'
                        ? unlockedSteals.has(item.id)
                        : category === 'block'
                          ? unlockedBlocks.has(item.id)
                          : unlockedDuos.has(item.id);
            const borderColor = isSel
              ? '#facc15'
              : category === 'duo'
                ? DUO_CAT_META[(item as DuoComboDef).category].color
                : TIER_COLORS[(item as DunkMoveDef).tier].color;
            return (
              <button
                key={item.id}
                className={`dunk-tile ${isSel ? 'selected' : ''} ${isUnlocked ? 'unlocked' : ''}`}
                style={{ borderColor }}
                onClick={() => {
                  if (category === 'dunk') setSelectedDunk(item as DunkMoveDef);
                  else if (category === 'crossover') setSelectedCross(item as CrossoverMoveDef);
                  else if (category === 'three') setSelectedThree(item as ThreeMoveDef);
                  else if (category === 'pass') setSelectedPass(item as PassMoveDef);
                  else if (category === 'steal') setSelectedSteal(item as StealMoveDef);
                  else if (category === 'block') setSelectedBlock(item as BlockMoveDef);
                  else setSelectedDuo(item as DuoComboDef);
                  setReplayNonce((n) => n + 1);
                }}
              >
                <div className="dunk-tile-top">
                  <span>{item.code}</span>
                  <span>{isUnlocked ? '★' : ''}</span>
                </div>
                <strong>{item.name}</strong>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
