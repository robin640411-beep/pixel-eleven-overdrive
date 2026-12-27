import { ARENA_MARGIN_X, ARENA_MARGIN_Y, COURT_H, COURT_W } from '../engine/constants';

export class CourtCamera {
  x = COURT_W / 2;
  y = COURT_H / 2 - 14;
  zoom = 1.05;
  trauma = 0;
  shakeX = 0;
  shakeY = 0;

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(
    focusX: number,
    focusY: number,
    desiredZoom: number,
    dt: number,
    canvasW: number,
    canvasH: number,
  ): void {
    // Keep half-court wonderfully framed while gently leaning toward action/hoop!
    const centerBiasX = COURT_W / 2 * 0.55 + focusX * 0.45;
    const centerBiasY = (COURT_H / 2 - 12) * 0.52 + focusY * 0.48;

    const follow = Math.min(1, dt * 6.5);
    this.x += (centerBiasX - this.x) * follow;
    this.y += (centerBiasY - this.y) * follow;
    this.zoom += (desiredZoom - this.zoom) * Math.min(1, dt * 4.8);

    const halfW = canvasW / (2 * this.zoom);
    const halfH = canvasH / (2 * this.zoom);
    const minX = -ARENA_MARGIN_X + halfW;
    const maxX = COURT_W + ARENA_MARGIN_X - halfW;
    const minY = -ARENA_MARGIN_Y + halfH;
    const maxY = COURT_H + ARENA_MARGIN_Y - halfH;

    this.x = minX < maxX ? Math.max(minX, Math.min(maxX, this.x)) : COURT_W / 2;
    this.y = minY < maxY ? Math.max(minY, Math.min(maxY, this.y)) : COURT_H / 2 - 12;

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.3);
      const shake = this.trauma * this.trauma * 15;
      this.shakeX = (Math.random() * 2 - 1) * shake;
      this.shakeY = (Math.random() * 2 - 1) * shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
