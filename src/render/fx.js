/**
 * Lightweight canvas effect queue. Effects store cell coordinates and query the
 * renderer every frame, so they stay attached while the camera pans or zooms.
 */

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

export class EffectSystem {
  constructor(renderer) {
    this.renderer = renderer;
    this.items = [];
  }

  add(kind, duration, data = {}) {
    const item = {
      kind,
      duration,
      delay: 0,
      start: performance.now(),
      ...data,
    };
    this.items.push(item);
    return item;
  }

  clear() {
    this.items = [];
  }

  update(now) {
    this.items = this.items.filter(
      (item) => now - item.start < item.duration + (item.delay ?? 0),
    );
  }

  draw(ctx, now) {
    for (const item of this.items) {
      const age = now - item.start - (item.delay ?? 0);
      if (age < 0 || age > item.duration) continue;
      const p = Math.min(1, age / item.duration);
      switch (item.kind) {
        case 'tracer':
          this.drawTracer(ctx, item, p);
          break;
        case 'impact':
          this.drawImpact(ctx, item, p);
          break;
        case 'float':
          this.drawFloat(ctx, item, p);
          break;
        case 'muzzle':
          this.drawMuzzle(ctx, item, p);
          break;
        case 'shards':
          this.drawShards(ctx, item, p);
          break;
        case 'mark':
          this.drawMark(ctx, item, p);
          break;
        case 'aegis':
          this.drawAegis(ctx, item, p);
          break;
        case 'teleport':
          this.drawTeleport(ctx, item, p);
          break;
        case 'spawn':
          this.drawSpawn(ctx, item, p);
          break;
        case 'ring':
          this.drawRing(ctx, item, p);
          break;
        default:
          break;
      }
    }
  }

  drawTracer(ctx, item, p) {
    const renderer = this.renderer;
    const from = renderer.fxAnchor(item.from);
    const to = renderer.fxAnchor(item.to);
    const eased = easeOut(p);
    const headX = lerp(from.x, to.x, eased);
    const headY = lerp(from.y, to.y, eased);
    const alpha = 1 - Math.pow(p, 3);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.shadowBlur = 14;
    ctx.shadowColor = item.color;
    ctx.strokeStyle = item.color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#f4ffe9';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(headX, headY);
    ctx.stroke();
    ctx.restore();
  }

  drawImpact(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const alpha = 1 - p;
    const radius = (8 + 34 * easeOut(p)) * renderer.zoom;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = item.color;
    ctx.shadowBlur = 12;
    ctx.shadowColor = item.color;

    for (let ring = 0; ring < 3; ring += 1) {
      const local = Math.max(0, p - ring * 0.12);
      ctx.globalAlpha = Math.max(0, (1 - local) * 0.65);
      ctx.lineWidth = Math.max(0.6, (2.4 - ring * 0.5) * renderer.zoom);
      ctx.beginPath();
      ctx.arc(
        center.x,
        center.y,
        Math.max(1, (10 + 30 * easeOut(local)) * renderer.zoom),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    ctx.globalAlpha = Math.max(0, 1 - p * 2.4);
    const flash = ctx.createRadialGradient(
      center.x,
      center.y,
      0,
      center.x,
      center.y,
      22 * renderer.zoom,
    );
    flash.addColorStop(0, '#ffffff');
    flash.addColorStop(0.45, item.color);
    flash.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.arc(center.x, center.y, 22 * renderer.zoom, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = item.color;
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * Math.PI * 2 + 0.3;
      const distance = (14 + 32 * easeOut(p)) * renderer.zoom;
      const size = Math.max(0.8, (2.4 - p * 1.8) * renderer.zoom);
      ctx.fillRect(
        center.x + Math.cos(angle) * distance,
        center.y + Math.sin(angle) * distance * 0.8,
        size,
        size,
      );
    }
    ctx.restore();
  }

  drawFloat(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const rise = 34 * easeOut(p);
    const alpha = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
    const size = (item.big ? 18 : 13) * Math.max(0.8, renderer.zoom);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${item.big ? 700 : 600} ${size}px "Share Tech Mono", "Cascadia Mono", Consolas, "Microsoft YaHei", monospace`;
    ctx.strokeStyle = 'rgba(2, 8, 6, 0.9)';
    ctx.lineWidth = 3.4;
    ctx.strokeText(item.text, center.x, center.y - rise);
    ctx.fillStyle = item.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = item.color;
    ctx.fillText(item.text, center.x, center.y - rise);
    ctx.restore();
  }

  drawMuzzle(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.fxAnchor(item.cell);
    const alpha = 1 - p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.5 * renderer.zoom;
    const size = (8 + 10 * p) * renderer.zoom;
    for (let index = 0; index < 4; index += 1) {
      const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(
        center.x + Math.cos(angle) * size,
        center.y + Math.sin(angle) * size,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShards(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const alpha = 1 - p;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = item.color;
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2 + 0.2;
      const distance = (6 + 46 * easeOut(p)) * renderer.zoom;
      const x = center.x + Math.cos(angle) * distance;
      const y =
        center.y +
        Math.sin(angle) * distance * 0.55 +
        p * p * 26 * renderer.zoom;
      const size = Math.max(1, (4 - p * 3) * renderer.zoom);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + p * 3);
      ctx.fillRect(-size / 2, -size / 2, size, size * 0.55);
      ctx.restore();
    }
    ctx.globalAlpha = Math.max(0, 1 - p * 2);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(center.x, center.y, (10 + 30 * p) * renderer.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawMark(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const size = 26 * renderer.zoom;
    const inset = (1 - easeOut(p)) * 18 * renderer.zoom;
    const alpha = Math.min(1, p * 3) * (1 - Math.max(0, (p - 0.7) / 0.3));
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.6;
    ctx.shadowBlur = 8;
    ctx.shadowColor = item.color;
    const corners = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sy] of corners) {
      const x = center.x + sx * (size + inset);
      const y = center.y + sy * (size + inset);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - sx * 8, y);
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - sy * 8);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(center.x, center.y, size * 0.55, 0, Math.PI * 2);
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(center.x - size * 0.35, center.y);
    ctx.lineTo(center.x + size * 0.35, center.y);
    ctx.moveTo(center.x, center.y - size * 0.35);
    ctx.lineTo(center.x, center.y + size * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  drawAegis(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const radius = (22 + Math.sin(p * Math.PI) * 7) * renderer.zoom;
    const alpha = Math.min(1, p * 4) * (1 - Math.max(0, (p - 0.75) / 0.25));
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.strokeStyle = item.color;
    ctx.fillStyle = 'rgba(125, 233, 255, 0.08)';
    ctx.lineWidth = 1.3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = item.color;
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawTeleport(ctx, item, p) {
    const renderer = this.renderer;
    const from = renderer.unitAnchor(item.from);
    const to = renderer.unitAnchor(item.to);
    const alpha = 1 - p;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const flicker = 1 - Math.min(1, p * 3);
    for (const point of [from, to]) {
      ctx.globalAlpha = Math.max(0, flicker);
      ctx.fillStyle = item.color;
      ctx.shadowBlur = 16;
      ctx.shadowColor = item.color;
      const width = (6 + 18 * p) * renderer.zoom;
      ctx.fillRect(point.x - width / 2, point.y - 26 * renderer.zoom, width, 52 * renderer.zoom);
    }
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = item.color;
    ctx.beginPath();
    ctx.arc(to.x, to.y, (8 + 24 * p) * renderer.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawSpawn(ctx, item, p) {
    const renderer = this.renderer;
    const alpha = 1 - p;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const cell of item.cells) {
      const center = renderer.cellScreen(cell);
      ctx.globalAlpha = Math.max(0, alpha * 0.8);
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(
        center.x,
        center.y,
        (6 + 30 * easeOut(p)) * renderer.zoom,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      for (let index = 0; index < 5; index += 1) {
        const angle = (index / 5) * Math.PI * 2;
        const distance = 18 * p * renderer.zoom;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(
          center.x + Math.cos(angle) * distance,
          center.y - 8 * renderer.zoom + Math.sin(angle) * distance * 0.6,
          1.6 * renderer.zoom,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawRing(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.cellScreen(item.cell);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(center.x, center.y, (10 + 34 * easeOut(p)) * renderer.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}