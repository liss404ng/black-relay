/**
 * Lightweight canvas effect queue. Effects store cell coordinates and query the
 * renderer every frame, so they stay attached while the camera pans or zooms.
 */

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const hash = (index, salt = 0) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/** Convert an opaque hex/rgb colour into an rgba() string with a set alpha. */
function withAlpha(color, alpha) {
  const value = String(color ?? '').trim();
  const a = clamp(alpha, 0, 1);
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const r = parseInt(value[1] + value[1], 16);
    const g = parseInt(value[2] + value[2], 16);
    const b = parseInt(value[3] + value[3], 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  if (/^#[0-9a-f]{6}$/i.test(value)) {
    const r = parseInt(value.slice(1, 3), 16);
    const g = parseInt(value.slice(3, 5), 16);
    const b = parseInt(value.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  if (/^rgba?\(/i.test(value)) {
    const parts = value
      .replace(/^rgba?\(/i, '')
      .replace(/\)$/, '')
      .split(',')
      .slice(0, 3)
      .map((part) => part.trim());
    if (parts.length === 3) return `rgba(${parts.join(', ')}, ${a})`;
  }
  return `rgba(190, 190, 178, ${a})`;
}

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
        case 'dust':
        case 'impactDust':
          this.drawDust(ctx, item, p);
          break;
        case 'smoke':
        case 'residue':
          this.drawSmoke(ctx, item, p);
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
    const zoom = renderer.zoom;
    const fromAnchor = renderer.fxAnchor(item.from);
    const toAnchor = renderer.fxAnchor(item.to);
    const fromJitter = item.fromJitter ?? { x: 0, y: 0 };
    const toJitter = item.toJitter ?? { x: 0, y: 0 };
    const from = {
      x: fromAnchor.x + (fromJitter.x ?? 0) * zoom,
      y: fromAnchor.y + (fromJitter.y ?? 0) * zoom,
    };
    const to = {
      x: toAnchor.x + (toJitter.x ?? 0) * zoom,
      y: toAnchor.y + (toJitter.y ?? 0) * zoom,
    };
    const progress = clamp(p, 0, 1);
    const headX = lerp(from.x, to.x, progress);
    const headY = lerp(from.y, to.y, progress);
    const alpha = progress < 0.92 ? 1 : (1 - progress) / 0.08;
    const width = Math.max(0.6, Number(item.width) || 1);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const total = Math.hypot(dx, dy);
    if (total < 2) return;

    // A real tracer is only visible for a short distance behind the bullet,
    // not as a continuous beam from muzzle to target. Keep the streak in
    // screen space so it does not turn into a long line when zoomed out.
    const streak = clamp(total * 0.16, 10, 42);
    const tailProgress = Math.max(0, progress - streak / total);
    const tailX = lerp(from.x, to.x, tailProgress);
    const tailY = lerp(from.y, to.y, tailProgress);
    const ux = dx / total;
    const uy = dy / total;
    const nx = -uy;
    const ny = ux;
    const seed = Number(item.seed) || 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over';

    // Thin, neutral wake left by the projectile. It reads as disturbed air and
    // propellant rather than a glowing laser.
    ctx.globalAlpha = alpha * 0.16;
    ctx.strokeStyle = item.smokeColor ?? '#d7dbce';
    ctx.lineWidth = Math.max(0.8, width * 0.9);
    ctx.beginPath();
    ctx.moveTo(tailX - ux * 8, tailY - uy * 8);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    // Bright tracer core, fading toward the tail.
    const gradient = ctx.createLinearGradient(tailX, tailY, headX, headY);
    gradient.addColorStop(0, withAlpha(item.color, 0));
    gradient.addColorStop(0.55, withAlpha(item.color, 0.45));
    gradient.addColorStop(1, withAlpha(item.color, 0.95));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(0.7, width * 0.62);
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(headX, headY);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = Math.max(0.45, width * 0.24);
    ctx.strokeStyle = '#fff8dc';
    ctx.beginPath();
    ctx.moveTo(lerp(tailX, headX, 0.62), lerp(tailY, headY, 0.62));
    ctx.lineTo(headX, headY);
    ctx.stroke();

    // Bullet head and a couple of tiny sparks. No full-length glow.
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(headX, headY, Math.max(0.8, width * 0.52), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(item.color, 0.5);
    ctx.lineWidth = 0.6;
    for (let index = 0; index < 2; index += 1) {
      const side = index === 0 ? -1 : 1;
      const spread = (0.7 + hash(index + 1, seed + 3) * 2.4) * (side * 2 - 1);
      const spark = 3 + hash(index + 1, seed + 5) * 5;
      ctx.beginPath();
      ctx.moveTo(headX - ux * 2, headY - uy * 2);
      ctx.lineTo(headX - ux * spark + nx * spread, headY - uy * spark + ny * spread);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTracerSmoke(ctx, item, p, from, headX, headY, width, zoom) {
    const smoke = clamp(Number(item.smoke) || 0, 0, 2);
    if (smoke <= 0.01) return;
    const dx = headX - from.x;
    const dy = headY - from.y;
    const length = Math.hypot(dx, dy);
    if (length < 4) return;
    const nx = -dy / length;
    const ny = dx / length;
    const seed = Number(item.seed) || 0;
    const color = item.smokeColor ?? '#b8bbae';
    const puffs = Math.round(3 + smoke * 5 + Math.min(4, width));
    const base = (1.8 + width * 1.3) * zoom;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = color;
    for (let index = 0; index < puffs; index += 1) {
      const fraction = (index + 1) / (puffs + 1);
      const wobble = (hash(index + 1, seed) - 0.5) * 1.7;
      const x = from.x + dx * fraction + nx * wobble * base;
      const y = from.y + dy * fraction + ny * wobble * base;
      const puff = base * (0.5 + 0.55 * hash(index + 1, seed + 2));
      const fade = Math.max(0, 1 - p);
      ctx.globalAlpha = clamp(
        fade * smoke * 0.13 * (0.55 + 0.45 * (1 - fraction)),
        0,
        0.32,
      );
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, puff), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawImpact(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const unit = renderer.zoom * Math.max(0.4, Number(item.scale) || 1);
    const fade = Math.max(0, 1 - p);
    const seed = Number(item.seed) || 0;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // Brief kinetic flash. It lasts two or three frames, like a real impact,
    // then gives way to sparks and the dust cloud.
    const flashFade = Math.max(0, 1 - p * 3.4);
    if (flashFade > 0) {
      const flash = ctx.createRadialGradient(
        center.x,
        center.y,
        0,
        center.x,
        center.y,
        9 * unit,
      );
      flash.addColorStop(0, `rgba(255, 250, 220, ${flashFade * 0.85})`);
      flash.addColorStop(0.4, withAlpha(item.color, flashFade * 0.45));
      flash.addColorStop(1, withAlpha(item.color, 0));
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(center.x, center.y, 9 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sparks: short metal fragments thrown from the impact, with gravity.
    ctx.lineCap = 'round';
    for (let index = 0; index < 8; index += 1) {
      const angle =
        hash(index + 1, seed + 1) * Math.PI * 2 - Math.PI * 0.85;
      const speed = 12 + hash(index + 1, seed + 2) * 26;
      const travel = easeOut(Math.min(1, p * 1.7)) * speed * unit;
      const x = center.x + Math.cos(angle) * travel;
      const y =
        center.y +
        Math.sin(angle) * travel * 0.6 +
        p * p * 15 * unit;
      const tail = Math.max(1, (3.2 + hash(index + 1, seed + 3) * 4) * unit);
      ctx.globalAlpha = fade * 0.75;
      ctx.strokeStyle = index % 3 === 0 ? '#ffd18a' : item.color;
      ctx.lineWidth = Math.max(0.6, 1.1 * unit);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(
        x - Math.cos(angle) * tail,
        y - Math.sin(angle) * tail * 0.6,
      );
      ctx.stroke();
    }

    // A few dark specks of wall/armour material.
    ctx.globalAlpha = fade * 0.4;
    ctx.fillStyle = '#282b27';
    for (let index = 0; index < 5; index += 1) {
      const angle = hash(index + 1, seed + 7) * Math.PI * 2;
      const distance = (4 + p * 16) * unit;
      const size = Math.max(0.6, (1.7 - p) * unit);
      ctx.fillRect(
        center.x + Math.cos(angle) * distance,
        center.y + Math.sin(angle) * distance * 0.5,
        size,
        size,
      );
    }
    ctx.restore();
  }

  /**
   * Impact dust/debris. Small grey particles for rifles; heavy rounds get a
   * bigger, slower and denser cloud. `scale`, `color`, `heavy`, `count`,
   * `offset` (screen px at zoom 1) and `seed` are all optional.
   */
  drawDust(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const zoom = renderer.zoom;
    const scale = clamp(Number(item.scale) || 1, 0.3, 4);
    const offset = item.offset ?? { x: 0, y: 0 };
    const cx = center.x + (offset.x ?? 0) * zoom;
    const cy = center.y + (offset.y ?? 0) * zoom;
    const heavy = Boolean(item.heavy);
    const seed = Number(item.seed) || 0;
    const count = clamp(
      Math.round(Number(item.count) || (heavy ? 18 : 9)),
      3,
      44,
    );
    const color = item.color ?? '#c9c9b8';
    const ease = easeOut(p);
    const fade = Math.max(0, 1 - p);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    const hazeRadius = (12 + 30 * ease) * scale * zoom;
    if (hazeRadius > 1) {
      const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, hazeRadius);
      haze.addColorStop(0, withAlpha(color, 0.24 * fade));
      haze.addColorStop(0.6, withAlpha(color, 0.11 * fade));
      haze.addColorStop(1, withAlpha(color, 0));
      ctx.fillStyle = haze;
      ctx.beginPath();
      ctx.arc(cx, cy, hazeRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let index = 0; index < count; index += 1) {
      const angle = hash(index + 1, seed + 1) * Math.PI * 2;
      const speed = 0.45 + 0.55 * hash(index + 1, seed + 2);
      const distance = (6 + 42 * ease) * scale * speed * zoom;
      const rise = -Math.sin(p * Math.PI) * (heavy ? 11 : 7) * scale * zoom;
      const fall = p * p * (heavy ? 16 : 10) * scale * zoom;
      const x = cx + Math.cos(angle) * distance;
      const y = cy + Math.sin(angle) * distance * 0.55 + rise + fall;
      const size =
        (1.4 + 2.3 * (1 - p)) *
        scale *
        (0.6 + 0.7 * hash(index + 1, seed + 3)) *
        zoom;
      ctx.globalAlpha = clamp(
        fade * (0.5 + 0.45 * hash(index + 1, seed + 4)),
        0,
        0.72,
      );
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, size), 0, Math.PI * 2);
      ctx.fill();
    }

    if (item.debris !== false) {
      const chips = heavy ? 6 : 3;
      ctx.fillStyle = withAlpha('#3a3c33', 0.75 * fade);
      for (let index = 0; index < chips; index += 1) {
        const angle = hash(index + 1, seed + 6) * Math.PI * 2;
        const distance = (10 + 34 * ease) * scale * zoom;
        const size = Math.max(0.8, (2.2 - p * 1.4) * scale * zoom);
        ctx.save();
        ctx.translate(
          cx + Math.cos(angle) * distance,
          cy + Math.sin(angle) * distance * 0.5 + p * p * 12 * scale * zoom,
        );
        ctx.rotate(angle + p * 4);
        ctx.fillRect(-size / 2, -size / 2, size, size * 0.55);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** Lingering smoke puff left at a heavy impact point. */
  drawSmoke(ctx, item, p) {
    const renderer = this.renderer;
    const center = renderer.unitAnchor(item.cell);
    const zoom = renderer.zoom;
    const scale = clamp(Number(item.scale) || 1, 0.3, 4);
    const offset = item.offset ?? { x: 0, y: 0 };
    const cx = center.x + (offset.x ?? 0) * zoom;
    const cy = center.y + (offset.y ?? 0) * zoom;
    const seed = Number(item.seed) || 0;
    const count = clamp(Math.round(Number(item.count) || 6), 2, 16);
    const color = item.color ?? '#9aa094';
    const ease = easeOut(p);
    const fade = Math.max(0, 1 - p);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = color;
    for (let index = 0; index < count; index += 1) {
      const angle = hash(index + 1, seed + 1) * Math.PI * 2;
      const drift = (0.35 + 0.65 * hash(index + 1, seed + 2)) * 18 * scale;
      const rise = (6 + 26 * ease) * scale * zoom;
      const x =
        cx +
        Math.cos(angle) * drift * ease * zoom +
        (hash(index + 1, seed + 3) - 0.5) * 10 * scale * zoom;
      const y = cy - rise * (0.5 + 0.5 * hash(index + 1, seed + 4));
      const puff =
        (3.5 + 14 * ease) * scale * (0.6 + 0.6 * hash(index + 1, seed + 5));
      ctx.globalAlpha = clamp(
        fade * 0.16 * (0.6 + 0.4 * hash(index + 1, seed + 6)),
        0,
        0.26,
      );
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1, puff * zoom), 0, Math.PI * 2);
      ctx.fill();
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
    const scale = clamp(Number(item.scale) || 1, 0.5, 2.5);
    const to = item.to ? renderer.fxAnchor(item.to) : null;
    const angle = to ? Math.atan2(to.y - center.y, to.x - center.x) : 0;
    const length = (12 + 16 * (1 - p)) * renderer.zoom * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);

    // Concentrated propellant flash along the bore, not a four-point star.
    ctx.globalAlpha = alpha * 0.9;
    const flash = ctx.createLinearGradient(0, 0, length, 0);
    flash.addColorStop(0, `rgba(255, 247, 215, ${alpha})`);
    flash.addColorStop(0.35, withAlpha(item.color, alpha * 0.75));
    flash.addColorStop(1, withAlpha(item.color, 0));
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.moveTo(0, -1.6 * renderer.zoom * scale);
    ctx.lineTo(length, 0);
    ctx.lineTo(0, 1.6 * renderer.zoom * scale);
    ctx.closePath();
    ctx.fill();

    // A thin smoke wisp peeling off the muzzle.
    ctx.globalAlpha = alpha * 0.18;
    ctx.fillStyle = '#c9c9b8';
    for (let index = 0; index < 3; index += 1) {
      const x = (5 + index * 7) * renderer.zoom * scale;
      const y = (index - 1) * 2.3 * renderer.zoom * scale;
      ctx.beginPath();
      ctx.arc(x, y, (2.4 + index) * renderer.zoom * scale, 0, Math.PI * 2);
      ctx.fill();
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
