import { ARENA_MARGIN_X, ARENA_MARGIN_Y, COURT_H, COURT_W } from '../engine/constants';

export class CourtCamera {
  x = COURT_W / 2;
  y = COURT_H * 0.43;
  zoom = 1.14;
  trauma = 0;
  shakeX = 0;
  shakeY = 0;

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(
    focusX: number,
    focusY: number,
    velX: number,
    desiredZoom: number,
    dt: number,
    canvasW: number,
    canvasH: number,
  ): void {
    // Classic NBA Jam side-scrolling horizontal camera with fast-break look-ahead!
    const lookX = focusX + Math.max(-110, Math.min(110, velX * 0.24));
    const lookY = COURT_H * 0.43 + (focusY - COURT_H / 2) * 0.14;

    const follow = Math.min(1, dt * 6.8);
    this.x += (lookX - this.x) * follow;
    this.y += (lookY - this.y) * follow;
    this.zoom += (desiredZoom - this.zoom) * Math.min(1, dt * 4.5);

    const halfW = canvasW / (2 * this.zoom);
    const halfH = canvasH / (2 * this.zoom);
    const minX = -ARENA_MARGIN_X + halfW;
    const maxX = COURT_W + ARENA_MARGIN_X - halfW;
    const minY = -ARENA_MARGIN_Y + 8 + halfH;
    const maxY = COURT_H + 34 - halfH;

    this.x = minX < maxX ? Math.max(minX, Math.min(maxX, this.x)) : COURT_W / 2;
    this.y = minY < maxY ? Math.max(minY, Math.min(maxY, this.y)) : (minY + maxY) * 0.5;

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
