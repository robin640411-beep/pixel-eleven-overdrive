import { PITCH_H, PITCH_W, STADIUM_MARGIN_X, STADIUM_MARGIN_Y } from '../engine/constants';

export class BroadcastCamera {
  x = PITCH_W / 2;
  y = PITCH_H / 2;
  zoom = 1.18;
  targetZoom = 1.18;
  trauma = 0;
  shakeX = 0;
  shakeY = 0;

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(
    targetX: number,
    targetY: number,
    velX: number,
    velY: number,
    desiredZoom: number,
    dt: number,
    canvasW: number,
    canvasH: number,
  ): void {
    // Look-ahead tracking so winger runs & shots stay framed gloriously
    const lookX = targetX + Math.max(-95, Math.min(95, velX * 0.24));
    const lookY = targetY + Math.max(-55, Math.min(55, velY * 0.18));

    const follow = Math.min(1, dt * 6.5);
    this.x += (lookX - this.x) * follow;
    this.y += (lookY - this.y) * follow;

    this.targetZoom = desiredZoom;
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 4.5);

    // Clamp camera softly inside stadium perimeter
    const halfViewW = canvasW / (2 * this.zoom);
    const halfViewH = canvasH / (2 * this.zoom);
    const minX = -STADIUM_MARGIN_X + halfViewW;
    const maxX = PITCH_W + STADIUM_MARGIN_X - halfViewW;
    const minY = -STADIUM_MARGIN_Y + halfViewH;
    const maxY = PITCH_H + STADIUM_MARGIN_Y - halfViewH;

    if (minX < maxX) {
      this.x = Math.max(minX, Math.min(maxX, this.x));
    } else {
      this.x = PITCH_W / 2;
    }
    if (minY < maxY) {
      this.y = Math.max(minY, Math.min(maxY, this.y));
    } else {
      this.y = PITCH_H / 2;
    }

    // Trauma-squared screen shake
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
      const shake = this.trauma * this.trauma * 15;
      this.shakeX = (Math.random() * 2 - 1) * shake;
      this.shakeY = (Math.random() * 2 - 1) * shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
