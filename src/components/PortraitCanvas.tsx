import React, { useEffect, useRef } from 'react';
import type { PlayerData, TeamKit } from '../game/types';
import { sharedSpriteBank } from '../renderer/spriteBaker';

interface PortraitCanvasProps {
  player: PlayerData;
  kit: TeamKit;
  size?: number;
  className?: string;
}

export const PortraitCanvas: React.FC<PortraitCanvasProps> = ({
  player,
  kit,
  size = 56,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sprites = sharedSpriteBank.getPlayerSprites(player, kit);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sprites.portrait, 0, 0, canvas.width, canvas.height);
  }, [player, kit]);

  return (
    <canvas
      ref={ref}
      width={48}
      height={48}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className={`pixel-portrait ${className}`}
    />
  );
};
