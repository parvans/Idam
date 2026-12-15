import { clamp, type Point } from '@hearth/shared';

export class Camera {
  public x: number;
  public y: number;
  public zoom: number;
  public panOffsetX = 0;
  public panOffsetY = 0;

  constructor(initialX = 980, initialY = 360, initialZoom = 0.92) {
    this.x = initialX;
    this.y = initialY;
    this.zoom = initialZoom;
  }

  public setZoom(nextZoom: number): void {
    this.zoom = clamp(nextZoom, 0.5, 1.85);
  }

  public panByScreenDelta(dx: number, dy: number): void {
    this.panOffsetX -= dx / this.zoom;
    this.panOffsetY -= dy / this.zoom;
  }

  public recenter(): void {
    this.panOffsetX = 0;
    this.panOffsetY = 0;
  }

  public follow(targetX: number, targetY: number, dt: number): void {
    const desiredX = targetX + this.panOffsetX;
    const desiredY = targetY + this.panOffsetY;
    const alpha = 1 - Math.exp(-8 * dt);
    this.x += (desiredX - this.x) * alpha;
    this.y += (desiredY - this.y) * alpha;
  }

  public worldToScreen(world: Point, viewportW: number, viewportH: number): Point {
    return {
      x: (world.x - this.x) * this.zoom + viewportW / 2,
      y: (world.y - this.y) * this.zoom + viewportH / 2,
    };
  }

  public screenToWorld(screen: Point, viewportW: number, viewportH: number): Point {
    return {
      x: (screen.x - viewportW / 2) / this.zoom + this.x,
      y: (screen.y - viewportH / 2) / this.zoom + this.y,
    };
  }
}
