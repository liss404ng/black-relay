import { EffectSystem } from './fx.js';
import { drawUnitPlate, unitCardMetrics } from './unitCards.js';

/** Isometric cell metrics in "world" units. */
const TW = 88;
const TH = 44;
const HZ = 18;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2.2;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const C = {
  bg: '#020706',
  phosphor: '#9bffc9',
  phosphorDim: '#5fae8b',
  cyan: '#7de9ff',
  amber: '#ffd27d',
  red: '#ff6f66',
  ink: '#03100b',
  white: '#effff7',
};

const TERRAIN = {
  ground: { top: '#0d1b16', alt: '#101f19', side: '#06120d' },
  biomass: { top: '#0f1c13', alt: '#132317', side: '#07130c' },
  ridge: { top: '#192a20', alt: '#1d3025', side: '#0b1812' },
  deck: { top: '#10201c', alt: '#132621', side: '#07130f' },
  gantry: { top: '#26332a', alt: '#2b3a30', side: '#111b15' },
  rift: { top: '#010303', alt: '#020505', side: '#000000' },
  rubble: { top: '#1a2820', alt: '#1e2e25', side: '#0b1510' },
  vent: { top: '#07100e', alt: '#091512', side: '#030a08' },
  spire: { top: '#0a1414', alt: '#0c1817', side: '#050c0c' },
  supply: { top: '#102019', alt: '#14261e', side: '#07140e' },
  relay: { top: '#0e2019', alt: '#12261e', side: '#071410' },
  beaconpad: { top: '#202a19', alt: '#26321e', side: '#11190d' },
  street: { top: '#0e1d19', alt: '#11231e', side: '#06120e' },
  sidewalk: { top: '#1a2721', alt: '#16231d', side: '#08130e' },
  plaza: { top: '#192a22', alt: '#1d3027', side: '#0b1712' },
  park: { top: '#172b1d', alt: '#1c3323', side: '#0a160f' },
  alley: { top: '#111e18', alt: '#14231c', side: '#07100c' },
  overpass: { top: '#27342c', alt: '#2c3b31', side: '#101a14' },
  building: { top: '#29434b', alt: '#213942', side: '#0a1a21' },
  barricade: { top: '#222b24', alt: '#27342b', side: '#0e1611' },
  devicepad: { top: '#192e26', alt: '#1d352b', side: '#0b1812' },
  water: { top: '#0b242c', alt: '#0e2a33', side: '#04161b' },
  dock: { top: '#1f2b24', alt: '#1a261f', side: '#0a140f' },
};

const hash = (x, y, salt = 0) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

function diamondPath(ctx, x, y, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(x, y - hh);
  ctx.lineTo(x + hw, y);
  ctx.lineTo(x, y + hh);
  ctx.lineTo(x - hw, y);
  ctx.closePath();
}

function platePath(ctx, left, top, width, height, scale) {
  const cut = 3.5 * scale;
  ctx.beginPath();
  ctx.moveTo(left + cut, top);
  ctx.lineTo(left + width - cut, top);
  ctx.lineTo(left + width, top + cut);
  ctx.lineTo(left + width, top + height - cut * 1.5);
  ctx.lineTo(left + width - cut * 1.4, top + height);
  ctx.lineTo(left + cut * 1.4, top + height);
  ctx.lineTo(left, top + height - cut * 1.5);
  ctx.lineTo(left, top + cut);
  ctx.closePath();
}

export class IsometricRenderer {
  constructor(canvas, level) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = level;
    this.battle = null;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.time = performance.now();
    this.camera = { zoom: 1, originX: 0, originY: 0 };
    this._framed = false;
    this._manualView = false;
    this.viewRotation = 0;
    this.viewAngle = 0;
    this.highlight = {
      move: [],
      climb: [],
      descend: [],
      attack: [],
      ability: [],
      path: [],
      selectedCell: null,
      selectedUnit: null,
      inspectedUnit: null,
      hoverCell: null,
      hoverUnit: null,
      attackPreview: null,
    };
    this.effects = new EffectSystem(this);
    this.shake = { until: 0, intensity: 0 };
    this.stars = Array.from({ length: 90 }, (_, index) => ({
      x: hash(index, 1, 4),
      y: hash(index, 2, 8),
      radius: 0.4 + hash(index, 3, 2) * 1.4,
      alpha: 0.08 + hash(index, 4, 6) * 0.3,
      twinkle: hash(index, 5, 2) * Math.PI * 2,
    }));
    this.tilesByDepth = [...level.map.tiles.flat()].sort(
      (a, b) => b.x + b.y - (a.x + a.y),
    );
    this.tilesByDepthAsc = [...this.tilesByDepth].reverse();
    this.resize();
  }

  setBattle(battle) {
    this.battle = battle;
    if (battle) {
      for (const unit of battle.units) {
        unit._render = {
          x: unit.x,
          y: unit.y,
          elevation: this.tileElevation(unit.x, unit.y),
        };
      }
    }
  }

  setHighlights(patch) {
    this.highlight = { ...this.highlight, climb: [], descend: [], ...patch };
  }

  clearHighlights() {
    this.highlight = {
      move: [],
      climb: [],
      descend: [],
      attack: [],
      ability: [],
      path: [],
      selectedCell: null,
      selectedUnit: null,
      inspectedUnit: null,
      hoverCell: null,
      hoverUnit: null,
      attackPreview: null,
    };
  }

  tileElevation(x, y) {
    return this.level.map.tiles[y]?.[x]?.elevation ?? 0;
  }

  resize() {
    const width = Math.max(1, Math.round(this.canvas.clientWidth || 0));
    const height = Math.max(1, Math.round(this.canvas.clientHeight || 0));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (width !== this.width || height !== this.height || dpr !== this.dpr) {
      const previousWidth = this.width;
      const previousHeight = this.height;
      const wasFramed = this._framed;
      this.width = width;
      this.height = height;
      this.dpr = dpr;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!wasFramed) {
        this.fit();
      } else if (this.viewAngle && !this._manualView) {
        // Rotated overview framing has a different bounding box. Refit while
        // the player has not taken manual control of zoom/pan.
        this.fit();
      } else {
        // HUD updates can change the canvas by a few pixels between rounds.
        // Keep the player's current zoom and recenter on the same world point
        // instead of snapping back to the overview framing.
        this.camera.originX += (width - previousWidth) / 2;
        this.camera.originY += (height - previousHeight) / 2;
      }
    }
  }

  fit() {
    if (!this.width || !this.height) return;
    const { width: cols, height: rows } = this.level.map;
    const hw = TW / 2;
    const minX = -(rows - 1) * hw - hw;
    const maxX = (cols - 1) * hw + hw;
    const minY = -TH / 2 - HZ;
    const maxY = (cols + rows - 2) * (TH / 2) + TH / 2;
    // The map is a tactical projection, not an architectural render. Use a
    // near-full-width frame and a slight overscan so street/roof detail stays
    // readable at the default overview instead of collapsing into a diagram.
    const padX = Math.max(8, this.width * 0.012);
    const padTop = Math.max(64, this.height * 0.09);
    const padBottom = Math.max(64, this.height * 0.1);
    const usableW = this.width - padX * 2;
    const usableH = this.height - padTop - padBottom;
    const fitZoom = clamp(
      Math.min(usableW / (maxX - minX), usableH / (maxY - minY)),
      MIN_ZOOM,
      1.45,
    );
    const zoom = clamp(fitZoom * 1.07, MIN_ZOOM, 1.45);
    this.camera.zoom = zoom;
    this.camera.originX = this.width / 2 - ((minX + maxX) / 2) * zoom;
    this.camera.originY =
      padTop + usableH / 2 - ((minY + maxY) / 2) * zoom;
    this._framed = true;
    this._manualView = false;
    this._fitRotatedBounds();
  }

  resetView() {
    this._framed = true;
    this.fit();
  }

  saveView() {
    return {
      rotation: this.viewRotation,
      zoom: this.camera.zoom,
      originX: this.width ? this.camera.originX / this.width : 0.5,
      originY: this.height ? this.camera.originY / this.height : 0.5,
      manual: this._manualView,
    };
  }

  restoreView(view) {
    if (!view || !Number.isInteger(view.rotation) || view.rotation < 0 || view.rotation > 7) {
      return false;
    }
    this.viewRotation = view.rotation;
    this.viewAngle = (this.viewRotation * Math.PI) / 4;
    this.sortTilesByDepth();
    if (!view.manual) {
      this.fit();
      return true;
    }
    const zoom = Number(view.zoom);
    const originX = Number(view.originX);
    const originY = Number(view.originY);
    if (!Number.isFinite(zoom) || !Number.isFinite(originX) || !Number.isFinite(originY)) {
      this.fit();
      return false;
    }
    this.camera.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    this.camera.originX = originX * this.width;
    this.camera.originY = originY * this.height;
    this._manualView = true;
    this._framed = true;
    return true;
  }

  pan(dx, dy) {
    this._manualView = true;
    this.camera.originX += dx;
    this.camera.originY += dy;
  }

  zoomAt(screenX, screenY, factor) {
    const oldZoom = this.camera.zoom;
    const nextZoom = clamp(oldZoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (nextZoom === oldZoom) return;
    const worldX = (screenX - this.camera.originX) / oldZoom;
    const worldY = (screenY - this.camera.originY) / oldZoom;
    this.camera.zoom = nextZoom;
    this.camera.originX = screenX - worldX * nextZoom;
    this.camera.originY = screenY - worldY * nextZoom;
    this._manualView = true;
  }

  mapCenterScreen() {
    const { width, height } = this.level.map;
    return this.project((width - 1) / 2, (height - 1) / 2);
  }

  // A yaw around the vertical axis is an affine map of the ground plane. It
  // keeps the board flat on the table instead of rolling the camera.
  groundTransform() {
    if (this._groundMatrixAngle === this.viewAngle) return this._groundMatrix;
    const cos = Math.cos(this.viewAngle);
    const sin = Math.sin(this.viewAngle);
    const ax = TW / 2;
    const ay = TH / 2;
    const bx = -TW / 2;
    const by = TH / 2;
    // Screen-space basis after the grid yaw.
    const ax2 = (TW / 2) * (cos - sin);
    const ay2 = (TH / 2) * (cos + sin);
    const bx2 = (TW / 2) * (-sin - cos);
    const by2 = (TH / 2) * (cos - sin);
    const det = ax * by - bx * ay;
    this._groundMatrix = {
      a: (ax2 * by - bx2 * ay) / det,
      b: (bx2 * ax - ax2 * bx) / det,
      c: (ay2 * by - by2 * ay) / det,
      d: (by2 * ax - ay2 * bx) / det,
    };
    this._groundMatrixAngle = this.viewAngle;
    return this._groundMatrix;
  }

  rotateAround(point, pivot, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = point.x - pivot.x;
    const dy = point.y - pivot.y;
    return {
      x: pivot.x + dx * cos - dy * sin,
      y: pivot.y + dx * sin + dy * cos,
    };
  }

  viewPoint(point) {
    if (!this.viewAngle) return { x: point.x, y: point.y };
    const pivot = this.mapCenterScreen();
    const t = this.groundTransform();
    const dx = point.x - pivot.x;
    const dy = point.y - pivot.y;
    return {
      x: pivot.x + t.a * dx + t.b * dy,
      y: pivot.y + t.c * dx + t.d * dy,
    };
  }

  unviewPoint(point) {
    if (!this.viewAngle) return { x: point.x, y: point.y };
    const pivot = this.mapCenterScreen();
    const t = this.groundTransform();
    const det = t.a * t.d - t.b * t.c;
    const dx = point.x - pivot.x;
    const dy = point.y - pivot.y;
    return {
      x: pivot.x + (t.d * dx - t.b * dy) / det,
      y: pivot.y + (-t.c * dx + t.a * dy) / det,
    };
  }

  applyViewRotation(ctx) {
    if (!this.viewAngle) return;
    const pivot = this.mapCenterScreen();
    const t = this.groundTransform();
    ctx.translate(pivot.x, pivot.y);
    ctx.transform(t.a, t.c, t.b, t.d, 0, 0);
    ctx.translate(-pivot.x, -pivot.y);
  }

  // The ground is yawed, but physical verticals must remain screen-vertical.
  // Return the inverse-mapped screen "down" vector used by wall extrusion.
  screenUp(distance) {
    const t = this.groundTransform();
    const det = t.a * t.d - t.b * t.c;
    return {
      x: (-t.b * distance) / det,
      y: (t.a * distance) / det,
    };
  }

  _fitRotatedBounds() {
    if (!this.viewAngle) return;
    const pivot = this.mapCenterScreen();
    const rotated = this.boardCorners().map((point) => this.viewPoint(point));
    const xs = rotated.map((point) => point.x);
    const ys = rotated.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const padX = Math.max(8, this.width * 0.012);
    const padTop = Math.max(64, this.height * 0.09);
    const padBottom = Math.max(64, this.height * 0.1);
    const availableW = Math.max(1, this.width - padX * 2);
    const availableH = Math.max(1, this.height - padTop - padBottom);
    const scale = Math.min(
      1,
      availableW / Math.max(1, maxX - minX),
      availableH / Math.max(1, maxY - minY),
    );
    if (scale >= 0.999) return;
    this.camera.zoom = clamp(this.camera.zoom * scale, MIN_ZOOM, MAX_ZOOM);
    this.camera.originX = pivot.x - (pivot.x - this.camera.originX) * scale;
    this.camera.originY = pivot.y - (pivot.y - this.camera.originY) * scale;
  }

  rotate(direction = 1) {
    // Quarter turns keep the isometric read. A 45-degree yaw aligns the grid
    // with the screen and flattens the city into a top-down plan.
    const step = direction < 0 ? -2 : 2;
    this.viewRotation = (this.viewRotation + step + 8) % 8;
    this.viewAngle = (this.viewRotation * Math.PI) / 4;
    this.sortTilesByDepth();
    if (!this._manualView) {
      this.fit();
    }
    this._framed = true;
    return this.viewRotation;
  }

  sortTilesByDepth() {
    const tiles = [...this.level.map.tiles.flat()];
    const depth = (tile) => this.viewPoint(this.project(tile.x, tile.y, 0)).y;
    this.tilesByDepth = tiles.sort((a, b) => depth(b) - depth(a));
    this.tilesByDepthAsc = [...this.tilesByDepth].reverse();
  }

  get zoom() {
    return this.camera.zoom;
  }

  project(x, y, elevation = 0) {
    const worldX = ((x - y) * TW) / 2;
    const worldY = ((x + y) * TH) / 2 - elevation * HZ;
    const zoom = this.camera.zoom;
    return {
      x: this.camera.originX + worldX * zoom,
      y: this.camera.originY + worldY * zoom,
    };
  }

  tileScreen(x, y) {
    return this.localPoint(x, y, this.tileElevation(x, y));
  }

  cellScreen(cell) {
    if (!cell) return { x: 0, y: 0 };
    return this.localPoint(
      cell.x,
      cell.y,
      cell.elevation ?? this.tileElevation(cell.x, cell.y),
    );
  }

  localPoint(x, y, elevation = 0) {
    const base = this.project(x, y, 0);
    const up = this.screenUp(elevation * HZ * this.zoom);
    return { x: base.x - up.x, y: base.y - up.y };
  }

  screenPoint(x, y, elevation = 0) {
    const base = this.viewPoint(this.project(x, y, 0));
    return { x: base.x, y: base.y - elevation * HZ * this.zoom };
  }

  unitAnchor(target) {
    const center = this.screenPoint(
      target.x,
      target.y,
      target._render?.elevation ?? this.tileElevation(target.x, target.y),
    );
    const s = this.zoom;
    if (target?.objective) return { x: center.x, y: center.y - 60 * s };
    if (target?.type?.objective) return { x: center.x, y: center.y - 60 * s };
    return { x: center.x, y: center.y - 29 * s };
  }

  screenBase(target, renderX, renderY) {
    return this.screenPoint(
      renderX ?? target.x,
      renderY ?? target.y,
      target._render?.elevation ?? this.tileElevation(target.x, target.y),
    );
  }

  fxAnchor(target) {
    return this.unitAnchor(target);
  }

  addShake(intensity = 5, duration = 260) {
    this.shake = {
      until: performance.now() + duration,
      intensity,
    };
  }

  animateMove(unit, from, path, duration = 340) {
    const points = [
      { x: from.x, y: from.y },
      ...path.map((cell) => ({ x: cell.x, y: cell.y })),
    ];
    return new Promise((resolve) => {
      unit._anim = {
        points,
        start: performance.now(),
        duration,
        resolve,
      };
    });
  }

  updateUnits(now) {
    if (!this.battle) return;
    for (const unit of this.battle.units) {
      if (unit._anim) {
        const { points, start, duration, resolve } = unit._anim;
        const progress = clamp((now - start) / duration, 0, 1);
        const eased = easeInOut(progress);
        const scaled = eased * (points.length - 1);
        const index = Math.min(points.length - 2, Math.floor(scaled));
        const fraction = scaled - index;
        const point = points[index];
        const next = points[index + 1];
        const x = lerp(point.x, next.x, fraction);
        const y = lerp(point.y, next.y, fraction);
        const elevation = lerp(
          this.tileElevation(point.x, point.y),
          this.tileElevation(next.x, next.y),
          fraction,
        );
        unit._render = { x, y, elevation };
        if (progress >= 1) {
          unit._render = {
            x: unit.x,
            y: unit.y,
            elevation: this.tileElevation(unit.x, unit.y),
          };
          delete unit._anim;
          resolve();
        }
      } else {
        unit._render = {
          x: unit.x,
          y: unit.y,
          elevation: this.tileElevation(unit.x, unit.y),
        };
      }
    }
  }

  cellAtScreen(screenX, screenY) {
    const view = this.unviewPoint({ x: screenX, y: screenY });
    screenX = view.x;
    screenY = view.y;
    const hw = (TW / 2) * this.zoom;
    const hh = (TH / 2) * this.zoom;
    for (const tile of this.tilesByDepth) {
      const block = HZ * Math.max(1, tile.elevation) * this.zoom;
      const center = this.tileScreen(tile.x, tile.y);
      const dx = Math.abs((screenX - center.x) / hw);
      const dy = Math.abs((screenY - center.y) / hh);
      if (dx + dy <= 1.03) return { x: tile.x, y: tile.y, tile };
      if (
        tile.elevation > 0 &&
        screenY >= center.y &&
        screenY <= center.y + hh + block &&
        dx <= 1.02
      ) {
        return { x: tile.x, y: tile.y, tile };
      }
    }
    return null;
  }

  unitAtScreen(screenX, screenY) {
    if (!this.battle) return null;
    const units = this.battle.units
      .filter((unit) => unit.alive)
      .sort((a, b) => {
        // A tall objective (the relay) can cover several squads on screen.
        // Ordinary units win the hit test first; among them the smallest
        // silhouette wins, then the one nearest the camera.
        const aObjective = a.objective ? 1 : 0;
        const bObjective = b.objective ? 1 : 0;
        if (aObjective !== bObjective) return aObjective - bObjective;
        const areaA = (a._hitBox?.w ?? 0) * (a._hitBox?.h ?? 0);
        const areaB = (b._hitBox?.w ?? 0) * (b._hitBox?.h ?? 0);
        if (areaA !== areaB) return areaA - areaB;
        return (
          (b._render?.x ?? b.x) +
          (b._render?.y ?? b.y) -
          ((a._render?.x ?? a.x) + (a._render?.y ?? a.y))
        );
      });
    for (const unit of units) {
      const box = unit._hitBox;
      if (!box) continue;
      if (
        screenX >= box.x &&
        screenX <= box.x + box.w &&
        screenY >= box.y &&
        screenY <= box.y + box.h
      ) {
        return unit;
      }
    }
    return null;
  }

  pick(screenX, screenY) {
    const unit = this.unitAtScreen(screenX, screenY);
    if (unit) {
      return {
        unit,
        cell: { x: unit.x, y: unit.y, tile: this.level.map.tiles[unit.y][unit.x] },
      };
    }
    const cell = this.cellAtScreen(screenX, screenY);
    return { unit: null, cell };
  }

  draw(now) {
    if (!this.width || !this.height) this.resize();
    if (!this.width || !this.height) return;
    this.time = now;
    this.updateUnits(now);
    this.effects.update(now);

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawBackground(ctx, now);

    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (now < this.shake.until) {
      const left = (this.shake.until - now) / 260;
      const amp = this.shake.intensity * clamp(left, 0, 1);
      shakeX = Math.sin(now * 0.12) * amp;
      shakeY = Math.cos(now * 0.17) * amp * 0.6;
    }
    ctx.translate(shakeX, shakeY);
    this.applyViewRotation(ctx);
    this.drawBoardFrame(ctx);
    this.drawTiles(ctx);
    this.drawHighlights(ctx, now);
    ctx.restore();

    // Cards, markers and effects are screen-space HUD layers. Draw them after
    // the rotated ground so labels, props and cards remain upright.
    this.drawProps(ctx, now);
    this.drawRoofMarkers(ctx, now);
    this.drawMapLabels(ctx);
    this.drawUnits(ctx, now);
    this.drawAttackPreview(ctx);
    this.effects.draw(ctx, now);

    this.drawWeather(ctx, now);
    this.drawChrome(ctx, now);
  }

  drawBackground(ctx, now) {
    const gradient = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.47,
      20,
      this.width * 0.5,
      this.height * 0.47,
      Math.max(this.width, this.height) * 0.78,
    );
    gradient.addColorStop(0, '#071612');
    gradient.addColorStop(0.48, '#04100c');
    gradient.addColorStop(1, '#010504');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    for (const star of this.stars) {
      const alpha =
        star.alpha * (0.7 + Math.sin(now * 0.0007 + star.twinkle) * 0.3);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = C.phosphor;
      ctx.beginPath();
      ctx.arc(
        star.x * this.width,
        star.y * this.height,
        star.radius,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();

    const center = this.project(
      (this.level.map.width - 1) / 2,
      (this.level.map.height - 1) / 2,
    );
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.045)';
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring += 1) {
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y,
        this.width * 0.1 * ring,
        this.width * 0.045 * ring,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  boardCorners() {
    const { width, height } = this.level.map;
    return [
      this.project(-0.5, -0.5),
      this.project(width - 0.5, -0.5),
      this.project(width - 0.5, height - 0.5),
      this.project(-0.5, height - 0.5),
    ];
  }

  boardBounds() {
    const points = this.boardCorners().map((point) => this.viewPoint(point));
    return {
      left: Math.min(...points.map((point) => point.x)),
      top: Math.min(...points.map((point) => point.y)),
      right: Math.max(...points.map((point) => point.x)),
      bottom: Math.max(...points.map((point) => point.y)),
    };
  }

  drawBoardFrame(ctx) {
    const corners = this.boardCorners();
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    corners.forEach((point, index) => {
      const x = point.x;
      const y = point.y + 14;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    corners.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.55)';
    ctx.lineWidth = 1.4;
    const tick = 13;
    for (const point of corners) {
      const dirs = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        const inward = corners.reduce(
          (sum, other) => ({
            x: sum.x + other.x / corners.length,
            y: sum.y + other.y / corners.length,
          }),
          { x: 0, y: 0 },
        );
        if (
          (inward.x - point.x) * dx + (inward.y - point.y) * dy <= 0
        ) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(point.x + dx * tick, point.y + dy * tick);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawTiles(ctx) {
    for (const tile of this.tilesByDepthAsc) {
      this.drawTile(ctx, tile);
    }
  }

  drawTile(ctx, tile) {
    const center = this.tileScreen(tile.x, tile.y);
    const hw = (TW / 2) * this.zoom;
    const hh = (TH / 2) * this.zoom;
    const palette = TERRAIN[tile.terrain] ?? TERRAIN.ground;
    const alternate = (tile.x + tile.y) % 2 === 0;
    const top = alternate ? palette.top : palette.alt;

    if (tile.elevation > 0) {
      const block = HZ * Math.max(1, tile.elevation) * this.zoom;
      const up = this.screenUp(block);
      const left = { x: center.x - hw, y: center.y };
      const right = { x: center.x + hw, y: center.y };
      const bottom = { x: center.x, y: center.y + hh };
      const exposedLeft =
        this.tileElevation(tile.x, tile.y + 1) < tile.elevation;
      const exposedRight =
        this.tileElevation(tile.x + 1, tile.y) < tile.elevation;

      if (exposedLeft) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.moveTo(left.x, left.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.lineTo(bottom.x + up.x, bottom.y + up.y + 2);
        ctx.lineTo(left.x + up.x, left.y + up.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = palette.side;
        ctx.beginPath();
        ctx.moveTo(left.x, left.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.lineTo(bottom.x + up.x, bottom.y + up.y);
        ctx.lineTo(left.x + up.x, left.y + up.y);
        ctx.closePath();
        ctx.fill();
      }

      if (exposedRight) {
        ctx.fillStyle = palette.side;
        ctx.beginPath();
        ctx.moveTo(bottom.x, bottom.y);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(right.x + up.x, right.y + up.y);
        ctx.lineTo(bottom.x + up.x, bottom.y + up.y);
        ctx.closePath();
        ctx.fill();
      }

      if (tile.terrain === 'building') {
        ctx.lineWidth = Math.max(0.7, this.zoom);
        for (let index = 0; index < 3; index += 1) {
          const t = 0.2 + index * 0.26;
          if (exposedLeft) {
            const wx = lerp(left.x, bottom.x, t);
            const wy = lerp(left.y, bottom.y, t);
            ctx.strokeStyle = `rgba(255, 210, 125, ${0.24 + index * 0.06})`;
            ctx.beginPath();
            ctx.moveTo(wx + up.x * 0.24, wy + up.y * 0.24);
            ctx.lineTo(wx + up.x * 0.48, wy + up.y * 0.48);
            ctx.stroke();
          }
          if (exposedRight) {
            const wx = lerp(bottom.x, right.x, t);
            const wy = lerp(bottom.y, right.y, t);
            ctx.strokeStyle = `rgba(125, 233, 255, ${0.18 + index * 0.05})`;
            ctx.beginPath();
            ctx.moveTo(wx + up.x * 0.3, wy + up.y * 0.3);
            ctx.lineTo(wx + up.x * 0.55, wy + up.y * 0.55);
            ctx.stroke();
          }
        }
        ctx.lineWidth = 0.8;
        for (const ratio of [0.3, 0.62]) {
          ctx.strokeStyle = `rgba(125, 233, 255, ${ratio === 0.3 ? 0.26 : 0.17})`;
          ctx.beginPath();
          if (exposedLeft) {
            ctx.moveTo(left.x + up.x * ratio, left.y + up.y * ratio);
            ctx.lineTo(bottom.x + up.x * ratio, bottom.y + up.y * ratio);
          }
          if (exposedRight) {
            ctx.moveTo(bottom.x + up.x * ratio, bottom.y + up.y * ratio);
            ctx.lineTo(right.x + up.x * ratio, right.y + up.y * ratio);
          }
          ctx.stroke();
        }
      }

      ctx.strokeStyle =
        tile.terrain === 'building'
          ? 'rgba(155, 255, 201, 0.52)'
          : 'rgba(155, 255, 201, 0.3)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      if (exposedLeft) {
        ctx.moveTo(left.x + up.x, left.y + up.y);
        ctx.lineTo(bottom.x + up.x, bottom.y + up.y);
      }
      if (exposedRight) {
        ctx.moveTo(bottom.x + up.x, bottom.y + up.y);
        ctx.lineTo(right.x + up.x, right.y + up.y);
      }
      ctx.stroke();
    }

    diamondPath(ctx, center.x, center.y, hw, hh);
    const fill = ctx.createLinearGradient(
      center.x,
      center.y - hh,
      center.x,
      center.y + hh,
    );
    fill.addColorStop(0, top);
    fill.addColorStop(
      1,
      tile.terrain === 'building' ? palette.alt : palette.side,
    );
    ctx.fillStyle = fill;
    ctx.fill();

    if (tile.terrain === 'building') {
      this.drawBuildingEdges(ctx, tile, center, hw, hh);
    } else {
      ctx.strokeStyle = alternate
        ? 'rgba(155, 255, 201, 0.24)'
        : 'rgba(155, 255, 201, 0.17)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (tile.terrain === 'biomass') {
      ctx.save();
      ctx.globalAlpha = 0.38;
      for (let index = 0; index < 4; index += 1) {
        const rx = hash(tile.x, tile.y, index) * hw * 0.8 - hw * 0.4;
        const ry = hash(tile.x + 2, tile.y + 4, index) * hh * 0.6 - hh * 0.3;
        ctx.fillStyle = index % 2 ? '#4b7a54' : '#2c5a3b';
        ctx.beginPath();
        ctx.arc(center.x + rx, center.y + ry, 1.2 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(99, 158, 112, 0.3)';
      ctx.lineWidth = 0.8;
      for (let index = 0; index < 3; index += 1) {
        const startX = center.x - hw * 0.42 + hash(tile.x, index, 11) * hw * 0.7;
        const startY = center.y + hh * 0.15;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(
          startX + (hash(index, tile.y, 3) - 0.5) * 9 * this.zoom,
          startY - hh * 0.38,
          startX + (hash(tile.x, index, 5) - 0.5) * 12 * this.zoom,
          startY - hh * 0.55,
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tile.terrain === 'ridge') {
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 255, 205, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.6, center.y + hh * 0.2);
      ctx.lineTo(center.x - hw * 0.18, center.y - hh * 0.28);
      ctx.lineTo(center.x + hw * 0.3, center.y + hh * 0.18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.09)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.44, center.y + hh * 0.46);
      ctx.lineTo(center.x - hw * 0.1, center.y + hh * 0.1);
      ctx.lineTo(center.x + hw * 0.4, center.y + hh * 0.46);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'deck') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.1)';
      ctx.lineWidth = 0.8;
      diamondPath(ctx, center.x, center.y, hw * 0.76, hh * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.48, center.y - hh * 0.1);
      ctx.lineTo(center.x + hw * 0.48, center.y + hh * 0.1);
      ctx.moveTo(center.x - hw * 0.22, center.y + hh * 0.36);
      ctx.lineTo(center.x + hw * 0.54, center.y - hh * 0.08);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 210, 125, 0.3)';
      for (const [dx, dy] of [
        [-0.62, 0.08],
        [0.62, -0.08],
        [-0.28, 0.48],
      ]) {
        ctx.beginPath();
        ctx.arc(center.x + hw * dx, center.y + hh * dy, 1.1 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (tile.terrain === 'gantry') {
      ctx.save();
      diamondPath(ctx, center.x, center.y, hw * 0.86, hh * 0.86);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.19)';
      ctx.lineWidth = 0.9;
      for (let offset = -hh * 0.7; offset <= hh * 0.7; offset += 5.5 * this.zoom) {
        ctx.beginPath();
        ctx.moveTo(center.x - hw, center.y + offset);
        ctx.lineTo(center.x + hw, center.y + offset);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.46)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.7, center.y - hh * 0.2);
      ctx.lineTo(center.x + hw * 0.7, center.y + hh * 0.2);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.65)';
      ctx.lineWidth = 1.1;
      diamondPath(ctx, center.x, center.y, hw * 0.88, hh * 0.88);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'rift') {
      ctx.save();
      const depth = ctx.createLinearGradient(
        center.x,
        center.y - hh,
        center.x,
        center.y + hh,
      );
      depth.addColorStop(0, '#010404');
      depth.addColorStop(0.5, '#000202');
      depth.addColorStop(1, '#030807');
      diamondPath(ctx, center.x, center.y + hh * 0.08, hw * 0.9, hh * 0.82);
      ctx.fillStyle = depth;
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 233, 255, 0.13)';
      ctx.lineWidth = 1;
      diamondPath(ctx, center.x, center.y + hh * 0.08, hw * 0.9, hh * 0.82);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 233, 255, 0.2)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.86, center.y + hh * 0.03);
      ctx.lineTo(center.x - hw * 0.28, center.y - hh * 0.5);
      ctx.lineTo(center.x + hw * 0.55, center.y - hh * 0.22);
      ctx.stroke();
      for (let index = 0; index < 4; index += 1) {
        const sx = center.x + (hash(tile.x, tile.y, index) - 0.5) * hw * 1.1;
        const sy = center.y + (hash(tile.y, tile.x, index + 2) - 0.5) * hh * 1.2;
        ctx.strokeStyle = `rgba(125, 233, 255, ${0.06 + index * 0.025})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (hash(index, tile.x, 9) - 0.5) * 18 * this.zoom, sy + 6 * this.zoom);
        ctx.stroke();
      }
      const ember = 0.5 + Math.sin(this.time * 0.0018 + tile.x) * 0.5;
      ctx.fillStyle = `rgba(255, 111, 102, ${0.08 + ember * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(
        center.x + hw * 0.08,
        center.y + hh * 0.3,
        hw * 0.2,
        hh * 0.24,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    if (tile.terrain === 'rubble') {
      ctx.save();
      for (let index = 0; index < 6; index += 1) {
        const sx = center.x + (hash(tile.x, tile.y, index) - 0.5) * hw * 1.1;
        const sy = center.y + (hash(tile.y, tile.x, index + 3) - 0.5) * hh * 1.1;
        const size = (2.5 + hash(index, tile.x, 7) * 4) * this.zoom;
        ctx.fillStyle = index % 2 ? '#20332a' : '#17261f';
        ctx.strokeStyle = 'rgba(155, 255, 201, 0.13)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - size, sy + size * 0.5);
        ctx.lineTo(sx - size * 0.2, sy - size);
        ctx.lineTo(sx + size, sy - size * 0.2);
        ctx.lineTo(sx + size * 0.5, sy + size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.6, center.y - hh * 0.16);
      ctx.lineTo(center.x - hw * 0.6, center.y + hh * 0.18);
      ctx.lineTo(center.x - hw * 0.44, center.y + hh * 0.18);
      ctx.moveTo(center.x + hw * 0.6, center.y - hh * 0.16);
      ctx.lineTo(center.x + hw * 0.6, center.y + hh * 0.18);
      ctx.lineTo(center.x + hw * 0.44, center.y + hh * 0.18);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'vent') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.5, center.y + hh * 0.12);
      ctx.lineTo(center.x - hw * 0.17, center.y - hh * 0.08);
      ctx.lineTo(center.x, center.y + hh * 0.12);
      ctx.lineTo(center.x + hw * 0.24, center.y - hh * 0.06);
      ctx.lineTo(center.x + hw * 0.5, center.y + hh * 0.16);
      ctx.stroke();
      const pulse = (Math.sin(this.time * 0.0025 + tile.x) + 1) / 2;
      ctx.fillStyle = `rgba(255, 210, 125, ${0.06 + pulse * 0.05})`;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y + hh * 0.22, hw * 0.26, hh * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let index = 0; index < 3; index += 1) {
        const rise = ((this.time * 0.018 + index * 13 + tile.x * 5) % 32) * this.zoom;
        ctx.strokeStyle = `rgba(210, 255, 238, ${0.2 - rise / (190 * this.zoom)})`;
        ctx.beginPath();
        ctx.ellipse(
          center.x + Math.sin(index + tile.y) * 4 * this.zoom,
          center.y - rise,
          (7 + index * 3) * this.zoom,
          (2.4 + index) * this.zoom,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tile.terrain === 'beaconpad') {
      const beacon = this.battle?.getBeacon?.();
      const pulse = 0.2 + Math.sin(this.time * 0.002) * 0.06;
      if (beacon?.alive) {
        ctx.fillStyle = `rgba(255, 111, 102, ${pulse * 0.35})`;
        diamondPath(ctx, center.x, center.y, hw * 0.8, hh * 0.8);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.24)';
      ctx.lineWidth = 1;
      diamondPath(ctx, center.x, center.y, hw * 0.7, hh * 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.48, center.y);
      ctx.lineTo(center.x, center.y - hh * 0.48);
      ctx.lineTo(center.x + hw * 0.48, center.y);
      ctx.lineTo(center.x, center.y + hh * 0.48);
      ctx.closePath();
      ctx.stroke();
    }

    if (tile.terrain === 'street') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.08)';
      ctx.lineWidth = 0.8;
      diamondPath(ctx, center.x, center.y, hw * 0.84, hh * 0.84);
      ctx.stroke();
      this.drawStreetLane(ctx, tile, center, hw, hh);
      if ((tile.x * 7 + tile.y * 3) % 11 === 0) {
        ctx.fillStyle = 'rgba(7, 12, 10, 0.75)';
        ctx.beginPath();
        ctx.ellipse(center.x + hw * 0.3, center.y + hh * 0.1, 3.6 * this.zoom, 1.8 * this.zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 233, 255, 0.16)';
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tile.terrain === 'sidewalk') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.075)';
      ctx.lineWidth = 0.7;
      diamondPath(ctx, center.x, center.y, hw * 0.84, hh * 0.84);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.56, center.y + hh * 0.02);
      ctx.lineTo(center.x - hw * 0.18, center.y - hh * 0.09);
      ctx.lineTo(center.x + hw * 0.2, center.y + hh * 0.02);
      ctx.lineTo(center.x + hw * 0.58, center.y - hh * 0.09);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.09)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.74, center.y + hh * 0.18);
      ctx.lineTo(center.x - hw * 0.24, center.y + hh * 0.34);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'park') {
      ctx.save();
      for (let index = 0; index < 7; index += 1) {
        const gx = center.x + (hash(tile.x, tile.y, index) - 0.5) * hw * 0.9;
        const gy = center.y + (hash(tile.y, tile.x, index + 4) - 0.5) * hh * 0.9;
        ctx.strokeStyle = `rgba(155, 255, 201, ${0.11 + index * 0.012})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 2.4 * this.zoom);
        ctx.lineTo(gx - 1.6 * this.zoom, gy - 2.8 * this.zoom);
        ctx.moveTo(gx, gy + 2.4 * this.zoom);
        ctx.lineTo(gx + 1.8 * this.zoom, gy - 2.1 * this.zoom);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.08)';
      diamondPath(ctx, center.x, center.y, hw * 0.62, hh * 0.62);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'alley') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.07)';
      ctx.lineWidth = 0.6;
      diamondPath(ctx, center.x, center.y, hw * 0.82, hh * 0.82);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 233, 255, 0.12)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.5, center.y + hh * 0.12);
      ctx.lineTo(center.x - hw * 0.1, center.y - hh * 0.16);
      ctx.lineTo(center.x + hw * 0.3, center.y + hh * 0.2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(3, 9, 8, 0.55)';
      ctx.beginPath();
      ctx.ellipse(
        center.x + hw * 0.18,
        center.y + hh * 0.24,
        hw * 0.22,
        hh * 0.18,
        -0.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    if (tile.terrain === 'water') {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 233, 255, 0.18)';
      ctx.lineWidth = 0.8;
      for (let index = 0; index < 3; index += 1) {
        const drift = Math.sin(this.time * 0.0014 + tile.x * 0.9 + index) * 3;
        ctx.beginPath();
        ctx.moveTo(center.x - hw * 0.56, center.y + hh * (0.02 + index * 0.22) + drift);
        ctx.lineTo(center.x - hw * (0.12 - index * 0.04), center.y - hh * (0.06 - index * 0.06) + drift);
        ctx.lineTo(center.x + hw * 0.52, center.y + hh * (0.12 + index * 0.06) + drift);
        ctx.stroke();
      }
      const shimmer = 0.03 + Math.sin(this.time * 0.0017 + tile.y) * 0.015;
      ctx.fillStyle = `rgba(125, 233, 255, ${shimmer})`;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, hw * 0.7, hh * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (tile.terrain === 'dock') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.08)';
      ctx.lineWidth = 0.7;
      diamondPath(ctx, center.x, center.y, hw * 0.9, hh * 0.9);
      ctx.stroke();
      ctx.beginPath();
      for (let index = -2; index <= 2; index += 1) {
        const offset = index * 8 * this.zoom;
        ctx.moveTo(center.x - hw * 0.62, center.y + offset);
        ctx.lineTo(center.x + hw * 0.62, center.y + offset + hh * 0.05);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.10)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.4, center.y - hh * 0.4);
      ctx.lineTo(center.x + hw * 0.4, center.y + hh * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'plaza') {
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.1)';
      ctx.lineWidth = 0.7;
      for (const factor of [0.32, 0.64]) {
        diamondPath(ctx, center.x, center.y, hw * factor, hh * factor);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.1)';
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.62, center.y);
      ctx.lineTo(center.x + hw * 0.62, center.y);
      ctx.moveTo(center.x, center.y - hh * 0.62);
      ctx.lineTo(center.x, center.y + hh * 0.62);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'building') {
      this.drawRooftop(ctx, tile, center, hw, hh);
    }

    if (tile.terrain === 'overpass') {
      ctx.save();
      diamondPath(ctx, center.x, center.y, hw * 0.9, hh * 0.9);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.2)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.86, center.y + hh * 0.3);
      ctx.lineTo(center.x + hw * 0.86, center.y - hh * 0.3);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.16)';
      ctx.lineWidth = 0.8;
      for (let index = -2; index <= 2; index += 1) {
        const offset = index * 9 * this.zoom;
        ctx.beginPath();
        ctx.moveTo(center.x - hw, center.y + offset);
        ctx.lineTo(center.x + hw, center.y + offset);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.55)';
      ctx.lineWidth = 1.2;
      diamondPath(ctx, center.x, center.y, hw * 0.9, hh * 0.9);
      ctx.stroke();
      ctx.restore();
    }

    if (tile.terrain === 'barricade') {
      ctx.save();
      diamondPath(ctx, center.x, center.y, hw * 0.9, hh * 0.9);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.3)';
      ctx.lineWidth = 1.5;
      for (let offset = -hw; offset < hw; offset += 12 * this.zoom) {
        ctx.beginPath();
        ctx.moveTo(center.x + offset, center.y + hh * 0.7);
        ctx.lineTo(center.x + offset + hw * 0.6, center.y - hh * 0.7);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tile.terrain === 'devicepad') {
      const device = this.battle?.deviceAt?.(tile.x, tile.y);
      const captured = device?.captured;
      const contested = device ? this.battle?.deviceContested?.(device) : false;
      const color = captured
        ? '125, 233, 255'
        : contested
          ? '255, 210, 125'
          : '255, 111, 102';
      ctx.save();
      const pulse = 0.45 + Math.sin(this.time * 0.003 + tile.x) * 0.25;
      ctx.strokeStyle = `rgba(${color}, ${pulse})`;
      ctx.lineWidth = 1.4;
      diamondPath(ctx, center.x, center.y, hw * 0.8, hh * 0.8);
      ctx.stroke();
      diamondPath(ctx, center.x, center.y, hw * 0.52, hh * 0.52);
      ctx.stroke();
      ctx.fillStyle = `rgba(${color}, 0.14)`;
      diamondPath(ctx, center.x, center.y, hw * 0.36, hh * 0.36);
      ctx.fill();
      ctx.strokeStyle = `rgba(${color}, 0.55)`;
      ctx.beginPath();
      ctx.moveTo(center.x - 5 * this.zoom, center.y);
      ctx.lineTo(center.x + 5 * this.zoom, center.y);
      ctx.moveTo(center.x, center.y - 3 * this.zoom);
      ctx.lineTo(center.x, center.y + 3 * this.zoom);
      ctx.stroke();
      ctx.restore();
    }

    this.drawTileDecal(ctx, tile, center, hw, hh);

    if (this.zoom > 0.82) {
      const alternateLabel = (tile.x + tile.y) % 2 === 0;
      ctx.save();
      ctx.globalAlpha = alternateLabel ? 0.3 : 0.19;
      ctx.fillStyle = C.phosphor;
      ctx.font = '500 7.5px "Share Tech Mono", "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${String.fromCharCode(65 + tile.x)}${tile.y + 1}`,
        center.x - hw * 0.72,
        center.y + hh * 0.32,
      );
      ctx.restore();
    }
  }

  drawStreetLane(ctx, tile, center, hw, hh) {
    if (tile.detail) return;
    const at = (dx, dy) =>
      this.level.map.tiles[tile.y + dy]?.[tile.x + dx]?.terrain === 'street';
    const alongX = at(-1, 0) || at(1, 0);
    const alongY = at(0, -1) || at(0, 1);
    if (!alongX && !alongY) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.24)';
    ctx.lineWidth = Math.max(0.8, 1.05 * this.zoom);
    ctx.setLineDash([6 * this.zoom, 7 * this.zoom]);
    ctx.beginPath();
    if (alongX) {
      ctx.moveTo(center.x - hw * 0.58, center.y - hh * 0.58);
      ctx.lineTo(center.x + hw * 0.58, center.y + hh * 0.58);
    }
    if (alongY) {
      ctx.moveTo(center.x + hw * 0.58, center.y - hh * 0.58);
      ctx.lineTo(center.x - hw * 0.58, center.y + hh * 0.58);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawBuildingEdges(ctx, tile, center, hw, hh) {
    const top = { x: center.x, y: center.y - hh };
    const right = { x: center.x + hw, y: center.y };
    const bottom = { x: center.x, y: center.y + hh };
    const left = { x: center.x - hw, y: center.y };
    const sameRoof = (dx, dy) => {
      const neighbor = this.level.map.tiles[tile.y + dy]?.[tile.x + dx];
      return (
        neighbor?.terrain === 'building' &&
        neighbor.elevation === tile.elevation
      );
    };
    const clusterTone = hash(
      Math.floor(tile.x / 3),
      Math.floor(tile.y / 3),
      4,
    );
    ctx.save();
    ctx.lineWidth = 1.35;
    ctx.strokeStyle =
      clusterTone > 0.74
        ? 'rgba(255, 210, 125, 0.54)'
        : 'rgba(125, 233, 255, 0.58)';
    ctx.beginPath();
    if (!sameRoof(1, 0)) {
      ctx.moveTo(bottom.x, bottom.y);
      ctx.lineTo(right.x, right.y);
    }
    if (!sameRoof(0, 1)) {
      ctx.moveTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
    }
    if (!sameRoof(-1, 0)) {
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(left.x, left.y);
    }
    if (!sameRoof(0, -1)) {
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawRooftop(ctx, tile, center, hw, hh) {
    const seed = tile.x * 31 + tile.y * 17;
    const u = clamp(this.zoom, 0.62, 1.2);
    ctx.save();

    // Roof planes stay quiet inside a city block; only the block perimeter
    // gets a hard edge. This keeps the map from reading as a uniform grid.
    diamondPath(ctx, center.x, center.y, hw * 0.76, hh * 0.76);
    const cluster = hash(Math.floor(tile.x / 3), Math.floor(tile.y / 3), 9);
    ctx.fillStyle =
      cluster > 0.66
        ? 'rgba(75, 92, 85, 0.16)'
        : cluster > 0.33
          ? 'rgba(39, 71, 78, 0.18)'
          : 'rgba(44, 76, 83, 0.16)';
    ctx.fill();

    ctx.strokeStyle = 'rgba(125, 233, 255, 0.16)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(center.x - hw * 0.62, center.y + hh * 0.2);
    ctx.lineTo(center.x + hw * 0.34, center.y + hh * 0.46);
    ctx.stroke();

    const detailed = hash(seed, 8, 2) > 0.46;
    if (!detailed) {
      ctx.restore();
      return;
    }

    // A roof plant room / HVAC block and a lit skylight make each roof read
    // as a built structure rather than a flat painted diamond.
    const plantX = center.x - hw * (0.16 + hash(seed, 1, 3) * 0.12);
    const plantY = center.y - hh * (0.04 + hash(seed, 2, 5) * 0.14);
    const boxW = 10 * u;
    const boxD = 4.6 * u;
    const boxH = 5.2 * u;
    ctx.fillStyle = 'rgba(5, 13, 10, 0.42)';
    ctx.beginPath();
    ctx.ellipse(plantX, plantY + boxH * 0.8, boxW * 1.2, boxD * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16261f';
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.48)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(plantX - boxW, plantY - boxH);
    ctx.lineTo(plantX, plantY - boxH + boxD);
    ctx.lineTo(plantX, plantY + boxD * 0.5);
    ctx.lineTo(plantX - boxW, plantY - boxH * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0c1914';
    ctx.beginPath();
    ctx.moveTo(plantX, plantY - boxH + boxD);
    ctx.lineTo(plantX + boxW, plantY - boxH);
    ctx.lineTo(plantX + boxW, plantY - boxH * 0.45);
    ctx.lineTo(plantX, plantY + boxD * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b4136';
    ctx.beginPath();
    ctx.moveTo(plantX - boxW, plantY - boxH);
    ctx.lineTo(plantX, plantY - boxH - boxD);
    ctx.lineTo(plantX + boxW, plantY - boxH);
    ctx.lineTo(plantX, plantY - boxH + boxD);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.5)';
    ctx.stroke();

    const skyX = center.x + hw * 0.34;
    const skyY = center.y - hh * 0.02;
    const skyW = 7.5 * u;
    const skyD = 3 * u;
    ctx.fillStyle = 'rgba(125, 233, 255, 0.18)';
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.52)';
    ctx.beginPath();
    ctx.moveTo(skyX - skyW, skyY);
    ctx.lineTo(skyX, skyY - skyD);
    ctx.lineTo(skyX + skyW, skyY);
    ctx.lineTo(skyX, skyY + skyD);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.42)';
    ctx.beginPath();
    ctx.moveTo(skyX - skyW, skyY);
    ctx.lineTo(skyX + skyW, skyY);
    ctx.stroke();

    if (hash(seed, 4, 9) > 0.64) {
      const mastX = center.x + hw * 0.5;
      const mastY = center.y + hh * 0.12;
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.42)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(mastX, mastY);
      ctx.lineTo(mastX, mastY - 12 * u);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 111, 102, 0.62)';
      ctx.beginPath();
      ctx.arc(mastX, mastY - 12 * u, 1.5 * u, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawTileDecal(ctx, tile, center, hw, hh) {
    if (!tile.detail) return;
    const elevation = tile.elevation ?? 0;
    ctx.save();
    if (tile.detail === 'lane-v' || tile.detail === 'lane-h') {
      const alongY = tile.detail === 'lane-v';
      const a = alongY
        ? this.localPoint(tile.x, tile.y - 0.44, elevation)
        : this.localPoint(tile.x - 0.44, tile.y, elevation);
      const b = alongY
        ? this.localPoint(tile.x, tile.y + 0.44, elevation)
        : this.localPoint(tile.x + 0.44, tile.y, elevation);
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.48)';
      ctx.lineWidth = Math.max(1.1, 1.5 * this.zoom);
      ctx.setLineDash([8 * this.zoom, 7 * this.zoom]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (tile.detail === 'crosswalk') {
      ctx.strokeStyle = 'rgba(224, 255, 241, 0.56)';
      ctx.lineWidth = Math.max(1.4, 2.4 * this.zoom);
      for (let index = -2; index <= 2; index += 1) {
        const offset = index * 0.12;
        const a = this.localPoint(tile.x - 0.28, tile.y + offset, elevation);
        const b = this.localPoint(tile.x + 0.28, tile.y + offset, elevation);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (tile.detail === 'arrow') {
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.56)';
      ctx.lineWidth = Math.max(1.2, 1.9 * this.zoom);
      ctx.beginPath();
      ctx.moveTo(center.x - hw * 0.20, center.y + hh * 0.14);
      ctx.lineTo(center.x + hw * 0.08, center.y - hh * 0.02);
      ctx.lineTo(center.x - hw * 0.05, center.y + hh * 0.20);
      ctx.stroke();
    } else if (tile.detail === 'puddle' || tile.detail === 'oil') {
      ctx.fillStyle =
        tile.detail === 'puddle'
          ? 'rgba(125, 233, 255, 0.09)'
          : 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(
        center.x + hw * 0.1,
        center.y + hh * 0.15,
        hw * 0.3,
        hh * 0.2,
        0.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  drawMapLabels(ctx) {
    const labels = this.level.map.meta?.labels ?? [];
    if (!labels.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const label of labels) {
      const point = this.screenPoint(
        label.x,
        label.y,
        label.elevation ?? 0,
      );
      const size = Math.max(8, (label.size ?? 0.5) * 30 * this.zoom);
      const bright = label.tone === 'bright';
      const color = bright ? C.cyan : C.phosphor;
      const alpha = bright ? 0.86 : 0.52;
      ctx.font = `700 ${size}px "Share Tech Mono", "Cascadia Mono", Consolas, monospace`;
      ctx.strokeStyle = 'rgba(2, 8, 6, 0.86)';
      ctx.lineWidth = Math.max(2, size * 0.3);
      ctx.strokeText(label.text, point.x, point.y);
      ctx.fillStyle = `rgba(${bright ? '125, 233, 255' : '155, 255, 201'}, ${alpha})`;
      ctx.fillText(label.text, point.x, point.y);
      const width = ctx.measureText(label.text).width;
      ctx.strokeStyle = `rgba(${bright ? '125, 233, 255' : '155, 255, 201'}, ${alpha * 0.78})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(point.x - width / 2, point.y + size * 0.72);
      ctx.lineTo(point.x + width / 2, point.y + size * 0.72);
      ctx.stroke();
      if (bright) {
        ctx.beginPath();
        ctx.moveTo(point.x - width / 2, point.y - size * 0.78);
        ctx.lineTo(point.x - width / 2 + size * 0.5, point.y - size * 0.78);
        ctx.moveTo(point.x + width / 2 - size * 0.5, point.y - size * 0.78);
        ctx.lineTo(point.x + width / 2, point.y - size * 0.78);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawWeather(ctx, now) {
    const weather = this.level.map.meta?.weather ?? 'clear';
    if (weather === 'rain') {
      ctx.save();
      ctx.lineWidth = 0.8;
      for (let index = 0; index < 54; index += 1) {
        const x = hash(index, 2, 7) * this.width;
        const speed = 0.08 + hash(index, 5, 3) * 0.11;
        const y = (hash(index, 9, 1) * this.height + now * speed) % (this.height + 30);
        const length = (7 + hash(index, 1, 5) * 13) * this.zoom;
        ctx.strokeStyle = `rgba(155, 255, 201, ${0.035 + hash(index, 3, 2) * 0.075})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4 * this.zoom, y + length);
        ctx.stroke();
      }
      ctx.restore();
    } else if (weather === 'fog') {
      const fog = ctx.createLinearGradient(0, 0, 0, this.height);
      fog.addColorStop(0, 'rgba(125, 233, 255, 0.055)');
      fog.addColorStop(0.32, 'rgba(125, 233, 255, 0.012)');
      fog.addColorStop(0.7, 'rgba(155, 255, 201, 0.015)');
      fog.addColorStop(1, 'rgba(3, 10, 8, 0.1)');
      ctx.save();
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  drawHighlights(ctx, now) {
    const h = this.highlight;
    const hw = (TW / 2) * this.zoom;
    const hh = (TH / 2) * this.zoom;
    for (const cell of h.move ?? []) {
      const center = this.cellScreen(cell);
      ctx.fillStyle = 'rgba(125, 233, 255, 0.075)';
      diamondPath(ctx, center.x, center.y, hw, hh);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 233, 255, 0.24)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    for (const cell of h.climb ?? []) {
      const center = this.cellScreen(cell);
      const pulse = 0.5 + Math.sin(now * 0.007) * 0.5;
      ctx.save();
      ctx.fillStyle = `rgba(255, 210, 125, ${0.15 + pulse * 0.06})`;
      diamondPath(ctx, center.x, center.y, hw, hh);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 210, 125, ${0.62 + pulse * 0.3})`;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([5 * this.zoom, 3 * this.zoom]);
      ctx.stroke();
      ctx.restore();
    }
    for (const cell of h.descend ?? []) {
      const center = this.cellScreen(cell);
      const pulse = 0.5 + Math.sin(now * 0.007) * 0.5;
      ctx.save();
      ctx.fillStyle = `rgba(125, 233, 255, ${0.13 + pulse * 0.05})`;
      diamondPath(ctx, center.x, center.y, hw, hh);
      ctx.fill();
      ctx.strokeStyle = `rgba(125, 233, 255, ${0.6 + pulse * 0.28})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4 * this.zoom, 3 * this.zoom]);
      ctx.stroke();
      ctx.restore();
    }
    for (const cell of h.ability ?? []) {
      const center = this.cellScreen(cell);
      ctx.fillStyle = 'rgba(255, 210, 125, 0.08)';
      diamondPath(ctx, center.x, center.y, hw, hh);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    for (const cell of h.attack ?? []) {
      const center = this.cellScreen(cell);
      ctx.fillStyle = 'rgba(255, 111, 102, 0.075)';
      diamondPath(ctx, center.x, center.y, hw, hh);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 111, 102, 0.3)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    if (h.selectedCell) {
      const center = this.cellScreen(h.selectedCell);
      const pulse = 0.55 + Math.sin(now * 0.006) * 0.25;
      ctx.strokeStyle = `rgba(155, 255, 201, ${pulse})`;
      ctx.lineWidth = 1.4;
      diamondPath(ctx, center.x, center.y, hw * 1.01, hh * 1.01);
      ctx.stroke();
    }

    if (h.path && h.path.length > 0) {
      this.drawPath(ctx, h.path);
    }

    if (h.hoverCell) {
      const center = this.cellScreen(h.hoverCell);
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 255, 247, 0.72)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      diamondPath(ctx, center.x, center.y, hw * 1.015, hh * 1.015);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawRoofMarkers(ctx, now) {
    const hw = (TW / 2) * this.zoom;
    const hh = (TH / 2) * this.zoom;
    const h = this.highlight;
    const activeCells = [...(h.climb ?? []), ...(h.descend ?? [])];
    for (const tile of this.level.map.tiles.flat()) {
      const access = tile.roofAccess;
      if (!access) continue;
      const center = this.screenPoint(
        tile.x,
        tile.y,
        this.tileElevation(tile.x, tile.y),
      );
      const pulse = 0.5 + Math.sin(now * 0.003 + tile.x * 0.7 + tile.y) * 0.5;
      const active = activeCells.some(
        (cell) => cell.x === tile.x && cell.y === tile.y,
      );
      ctx.save();
      ctx.translate(center.x, center.y);
      // A small roof hatch: diamond frame with ladder rungs.
      const frameW = hw * 0.36;
      const frameH = hh * 0.36;
      ctx.beginPath();
      ctx.moveTo(0, -frameH);
      ctx.lineTo(frameW, 0);
      ctx.lineTo(0, frameH);
      ctx.lineTo(-frameW, 0);
      ctx.closePath();
      ctx.fillStyle = active ? 'rgba(30, 22, 8, 0.88)' : 'rgba(7, 15, 12, 0.8)';
      ctx.fill();
      ctx.strokeStyle = active
        ? 'rgba(255, 220, 150, 0.98)'
        : `rgba(255, 210, 125, ${0.62 + pulse * 0.24})`;
      ctx.lineWidth = active ? 1.5 : 1.05;
      ctx.stroke();
      ctx.strokeStyle = active
        ? 'rgba(255, 225, 160, 0.95)'
        : 'rgba(255, 210, 125, 0.72)';
      ctx.lineWidth = 0.9;
      for (const row of [-0.45, 0, 0.45]) {
        const y = frameH * row;
        const half = frameW * (1 - Math.abs(row)) * 0.62;
        ctx.beginPath();
        ctx.moveTo(-half, y);
        ctx.lineTo(half, y);
        ctx.stroke();
      }
      ctx.font = `600 ${Math.max(9, 9.5 * this.zoom)}px "Share Tech Mono", Consolas, monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = active ? '#ffe4ad' : 'rgba(255, 220, 154, 0.92)';
      ctx.fillText(access.code, hw * 0.43, -hh * 0.36);
      ctx.restore();
    }
  }

  drawPath(ctx, cells) {
    if (cells.length < 1) return;
    const points = cells.map((cell) => this.cellScreen(cell));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.22)';
    ctx.lineWidth = 7 * this.zoom;
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 233, 255, 0.9)';
    ctx.lineWidth = 1.7 * this.zoom;
    ctx.setLineDash([5 * this.zoom, 4 * this.zoom]);
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = C.cyan;
    for (const point of points.slice(1, -1)) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2 * this.zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    if (points.length > 1) {
      const end = points[points.length - 1];
      const prev = points[points.length - 2];
      const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
      ctx.save();
      ctx.translate(end.x, end.y);
      ctx.rotate(angle);
      ctx.fillStyle = C.cyan;
      ctx.beginPath();
      ctx.moveTo(10 * this.zoom, 0);
      ctx.lineTo(1 * this.zoom, -4 * this.zoom);
      ctx.lineTo(1 * this.zoom, 4 * this.zoom);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawProps(ctx, now) {
    const props = [];
    for (const tile of this.level.map.tiles.flat()) {
      if (tile.prop) {
        props.push({
          tile,
          x: tile.x,
          y: tile.y,
          depth: tile.x + tile.y,
        });
      }
    }
    props.sort((a, b) => a.depth - b.depth);
    for (const item of props) this.drawProp(ctx, item.tile, now);
  }

  drawUnits(ctx, now) {
    const units = [];
    if (this.battle) {
      for (const unit of this.battle.units) {
        if (!unit.alive) continue;
        const render = unit._render ?? {
          x: unit.x,
          y: unit.y,
          elevation: this.tileElevation(unit.x, unit.y),
        };
        units.push({
          unit,
          x: render.x,
          y: render.y,
          depth: render.x + render.y,
        });
      }
    }
    units.sort((a, b) => a.depth - b.depth);
    for (const item of units) this.drawUnit(ctx, item.unit, now, item.x, item.y);
  }

  drawProp(ctx, tile, now) {
    const center = this.screenPoint(
      tile.x,
      tile.y,
      this.tileElevation(tile.x, tile.y),
    );
    // Keep street furniture legible at the overview zoom. The map is designed
    // as a tactical projection, not a literal architectural model.
    const s = Math.max(this.zoom, 0.58);
    const type = tile.prop.type;
    if (type === 'crate') this.drawCrate(ctx, center, s);
    else if (type === 'rock') this.drawRock(ctx, center, s, tile);
    else if (type === 'spire') this.drawSpire(ctx, center, s, tile, now);
    else if (type === 'relay') this.drawRelay(ctx, center, s, now);
    else if (type === 'barricade') this.drawBarricade(ctx, center, s);
    else if (type === 'device') this.drawDevice(ctx, center, s, tile, now);
    else if (type === 'car' || type === 'van' || type === 'bus') {
      this.drawVehicle(ctx, center, s, tile, type);
    } else if (type === 'tree') this.drawTree(ctx, center, s, tile);
    else if (type === 'planter') this.drawPlanter(ctx, center, s, tile);
    else if (type === 'streetlight') this.drawStreetlight(ctx, center, s);
    else if (type === 'kiosk') this.drawKiosk(ctx, center, s);
    else if (type === 'dumpster') this.drawDumpster(ctx, center, s);
    else if (type === 'sandbags') this.drawSandbags(ctx, center, s, tile);
    else if (type === 'fountain') this.drawFountain(ctx, center, s, now);
    else if (type === 'billboard') this.drawBillboard(ctx, center, s);
    else if (type === 'helipad') this.drawHelipad(ctx, center, s);
    else if (type === 'neon_sign') this.drawNeonSign(ctx, center, s, now);
    else if (type === 'checkpoint') this.drawCheckpoint(ctx, center, s, now);
    else if (type === 'monument') this.drawMonument(ctx, center, s, now);
    else if (type === 'bench') this.drawBench(ctx, center, s);
    else if (type === 'sign') this.drawSign(ctx, center, s);
    else if (type === 'roof_ac') this.drawRoofUnit(ctx, center, s, false);
    else if (type === 'water_tank') this.drawRoofUnit(ctx, center, s, true);
    else if (type === 'satellite') this.drawSatellite(ctx, center, s);
    else if (type === 'container') this.drawContainer(ctx, center, s, tile);
    else if (type === 'crane') this.drawCrane(ctx, center, s);
    else if (type === 'bollard') this.drawBollard(ctx, center, s);
  }

  drawVehicle(ctx, center, s, tile, type) {
    const config = {
      car: { length: 32, width: 13, height: 9, body: 8 },
      van: { length: 38, width: 15, height: 13, body: 10 },
      bus: { length: 52, width: 18, height: 19, body: 14 },
    }[type];
    const { length, width, height, body } = config;
    const hw = (length / 2) * s;
    const hh = (width / 2) * s;
    const topY = center.y - height * s;
    const topBottom = topY + hh;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, hw * 0.94, hh * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c1612';
    ctx.beginPath();
    ctx.moveTo(center.x - hw, topY);
    ctx.lineTo(center.x, topY + hh);
    ctx.lineTo(center.x, topY + hh + body * 1.5 * s);
    ctx.lineTo(center.x - hw, topY + body * 1.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#07100c';
    ctx.beginPath();
    ctx.moveTo(center.x, topY + hh);
    ctx.lineTo(center.x + hw, topY);
    ctx.lineTo(center.x + hw, topY + body * 1.5 * s);
    ctx.lineTo(center.x, topY + hh + body * 1.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const roofLength = hw * (type === 'bus' ? 1.1 : 1.2);
    ctx.fillStyle = 'rgba(30, 46, 39, 0.95)';
    ctx.beginPath();
    ctx.moveTo(center.x - roofLength, topY);
    ctx.lineTo(center.x, topY + hh);
    ctx.lineTo(center.x + roofLength, topY);
    ctx.lineTo(center.x, topY - hh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.26)';
    ctx.stroke();

    // Cabin: a smaller, darker diamond toward the front of the roof.
    const cabinX = center.x + ((tile.x + tile.y) % 2 === 0 ? hw * 0.22 : -hw * 0.22);
    ctx.fillStyle = 'rgba(7, 16, 13, 0.9)';
    ctx.beginPath();
    ctx.moveTo(cabinX - hw * 0.24, topY);
    ctx.lineTo(cabinX, topY + hh * 0.42);
    ctx.lineTo(cabinX + hw * 0.24, topY);
    ctx.lineTo(cabinX, topY - hh * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.4)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 210, 125, 0.58)';
    ctx.beginPath();
    ctx.arc(center.x - hw * 0.72, topY + body * 1.2 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.arc(center.x - hw * 0.62, topY + body * 1.2 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    if (type === 'bus') {
      ctx.fillStyle = 'rgba(255, 111, 102, 0.32)';
      ctx.fillRect(center.x - hw * 0.35, topY + body * 0.72 * s, hw * 0.7, 2.2 * s);
    }
    ctx.restore();
  }

  drawTree(ctx, center, s, tile) {
    const seed = tile.x * 11 + tile.y * 7;
    const height = (34 + hash(seed, 1, 4) * 15) * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, 13 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + (hash(seed, 3) - 0.5) * 5 * s, center.y - height * 0.48);
    ctx.stroke();
    for (let index = 0; index < 4; index += 1) {
      const angle = hash(seed, index, 8) * Math.PI * 2;
      const radius = (10 + hash(seed, index, 2) * 9) * s;
      const x = center.x + Math.cos(angle) * radius;
      const y = center.y - height * (0.42 + index * 0.12);
      ctx.fillStyle = index % 2 ? 'rgba(40, 86, 55, 0.95)' : 'rgba(28, 68, 44, 0.95)';
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.34)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.75, radius * 0.42, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlanter(ctx, center, s, tile) {
    ctx.save();
    this.drawIsoBox(ctx, center, 11, 7, 4, '#1a231c', '#0c130f');
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(center.x - 8 * s, center.y - 7 * s);
    ctx.lineTo(center.x + 8 * s, center.y - 7 * s);
    ctx.stroke();
    ctx.restore();
    this.drawTree(ctx, { x: center.x, y: center.y - 4 * s }, s, tile);
  }

  drawStreetlight(ctx, center, s) {
    const height = 34 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x, center.y - height);
    ctx.lineTo(center.x + 8 * s, center.y - height + 2 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 210, 125, 0.55)';
    ctx.beginPath();
    ctx.arc(center.x + 9 * s, center.y - height + 3 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 125, 0.045)';
    ctx.beginPath();
    ctx.ellipse(center.x + 10 * s, center.y - 6 * s, 10 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawKiosk(ctx, center, s) {
    ctx.save();
    this.drawIsoBox(ctx, center, 14, 9, 10, '#101b16', '#08110d');
    ctx.fillStyle = 'rgba(255, 210, 125, 0.28)';
    ctx.beginPath();
    ctx.moveTo(center.x - 16 * s, center.y - 9 * s);
    ctx.lineTo(center.x, center.y - 17 * s);
    ctx.lineTo(center.x + 16 * s, center.y - 9 * s);
    ctx.lineTo(center.x, center.y - 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.48)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  drawDumpster(ctx, center, s) {
    ctx.save();
    this.drawIsoBox(ctx, center, 15, 9, 9, '#1a231d', '#0a130e');
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(center.x - 11 * s, center.y - 5 * s);
    ctx.lineTo(center.x + 8 * s, center.y + 3 * s);
    ctx.stroke();
    ctx.restore();
  }

  drawSandbags(ctx, center, s, tile) {
    ctx.save();
    for (let row = 0; row < 2; row += 1) {
      for (let index = 0; index < 3 - row; index += 1) {
        const ox = (index - (2 - row) / 2) * 8 * s;
        const oy = row * 4 * s;
        ctx.fillStyle = row % 2 ? 'rgba(44, 48, 34, 0.95)' : 'rgba(33, 40, 29, 0.95)';
        ctx.strokeStyle = 'rgba(255, 210, 125, 0.26)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(
          center.x + ox,
          center.y - 2 * s - oy,
          5 * s,
          2.8 * s,
          hash(tile.x, index, row) * 0.4,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawFountain(ctx, center, s, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 12, 13, 0.8)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 2 * s, 25 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.3)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 2 * s, 17 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.4)';
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x, center.y - 18 * s);
    ctx.stroke();
    ctx.fillStyle = `rgba(125, 233, 255, ${0.18 + Math.sin(now * 0.002) * 0.04})`;
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y + 2 * s - index * 4 * s,
        (8 + index * 4) * s,
        (2 + index) * s,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  drawBillboard(ctx, center, s) {
    const top = center.y - 48 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center.x - 9 * s, center.y);
    ctx.lineTo(center.x - 5 * s, top + 9 * s);
    ctx.moveTo(center.x + 9 * s, center.y);
    ctx.lineTo(center.x + 5 * s, top + 9 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(9, 19, 15, 0.96)';
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.42)';
    ctx.fillRect(center.x - 17 * s, top, 34 * s, 12 * s);
    ctx.strokeRect(center.x - 17 * s, top, 34 * s, 12 * s);
    ctx.fillStyle = 'rgba(255, 210, 125, 0.45)';
    ctx.font = `600 ${5.5 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NORTHBANK', center.x, top + 6 * s);
    ctx.restore();
  }

  drawHelipad(ctx, center, s) {
    const rx = 24 * s;
    const ry = 11 * s;
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.fillStyle = 'rgba(4, 15, 17, 0.7)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.56)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.28)';
    ctx.setLineDash([3 * s, 3 * s]);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Painted H, aligned to the tactical ground plane.
    const hw = 5.5 * s;
    const hh = 6.5 * s;
    ctx.strokeStyle = 'rgba(239, 255, 247, 0.82)';
    ctx.lineWidth = 1.8 * s;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.lineTo(-hw, hh);
    ctx.moveTo(hw, -hh);
    ctx.lineTo(hw, hh);
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    ctx.lineCap = 'butt';

    for (let index = 0; index < 4; index += 1) {
      const angle = index * (Math.PI / 2) + Math.PI / 4;
      const x = Math.cos(angle) * rx * 1.02;
      const y = Math.sin(angle) * ry * 1.02;
      ctx.fillStyle = index % 2 ? 'rgba(255, 210, 125, 0.9)' : 'rgba(125, 233, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 1.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawNeonSign(ctx, center, s, now) {
    const top = center.y - 48 * s;
    const flicker = 0.68 + Math.sin(now * 0.006 + center.x * 0.03) * 0.16;
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(center.x - 5 * s, center.y);
    ctx.lineTo(center.x - 4 * s, top + 7 * s);
    ctx.moveTo(center.x + 5 * s, center.y);
    ctx.lineTo(center.x + 4 * s, top + 7 * s);
    ctx.stroke();

    ctx.fillStyle = 'rgba(7, 15, 16, 0.95)';
    ctx.strokeStyle = `rgba(255, 111, 102, ${0.5 + flicker * 0.28})`;
    ctx.lineWidth = 1;
    ctx.fillRect(center.x - 4.5 * s, top, 9 * s, 38 * s);
    ctx.strokeRect(center.x - 4.5 * s, top, 9 * s, 38 * s);

    ctx.shadowColor = 'rgba(255, 111, 102, 0.85)';
    ctx.shadowBlur = 7 * s;
    for (let index = 0; index < 3; index += 1) {
      const y = top + (7 + index * 9) * s;
      ctx.fillStyle = `rgba(255, 174, 120, ${flicker + index * 0.05})`;
      ctx.fillRect(center.x - 2.3 * s, y, 4.6 * s, 2.4 * s);
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 111, 102, 0.95)';
    ctx.beginPath();
    ctx.arc(center.x, top + 34 * s, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCheckpoint(ctx, center, s, now) {
    const span = 17 * s;
    const boomY = center.y - 7 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 9, 10, 0.5)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, span * 1.05, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.38)';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      const x = center.x + side * span;
      ctx.beginPath();
      ctx.moveTo(x, center.y + 2 * s);
      ctx.lineTo(x, boomY - 1 * s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 210, 125, 0.72)';
      ctx.fillRect(x - 1.6 * s, boomY - 4 * s, 3.2 * s, 3 * s);
    }
    for (let index = 0; index < 6; index += 1) {
      const width = (span * 2) / 6;
      ctx.fillStyle = index % 2
        ? 'rgba(255, 210, 125, 0.72)'
        : 'rgba(7, 15, 13, 0.95)';
      ctx.fillRect(center.x - span + index * width, boomY, width, 2.8 * s);
    }
    const pulse = 0.5 + Math.sin(now * 0.005) * 0.3;
    ctx.fillStyle = `rgba(255, 111, 102, ${pulse})`;
    ctx.beginPath();
    ctx.arc(center.x + span, boomY - 5 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawMonument(ctx, center, s, now) {
    const top = center.y - 46 * s;
    const half = 8 * s;
    const depth = 4 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(3, 11, 12, 0.82)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, 14 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, 14 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(12, 26, 27, 0.98)';
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.42)';
    ctx.beginPath();
    ctx.moveTo(center.x - half, center.y);
    ctx.lineTo(center.x, center.y + depth);
    ctx.lineTo(center.x + half, center.y);
    ctx.lineTo(center.x, center.y - depth);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const baseY = center.y - 4 * s;
    ctx.fillStyle = '#102426';
    ctx.beginPath();
    ctx.moveTo(center.x - 4.5 * s, baseY);
    ctx.lineTo(center.x - 1.8 * s, top + 4 * s);
    ctx.lineTo(center.x, top);
    ctx.lineTo(center.x + 1.8 * s, top + 4 * s);
    ctx.lineTo(center.x + 4.5 * s, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.58)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.28)';
    ctx.beginPath();
    ctx.moveTo(center.x, baseY);
    ctx.lineTo(center.x, top + 3 * s);
    ctx.stroke();
    const glow = 0.5 + Math.sin(now * 0.003) * 0.25;
    ctx.shadowColor = 'rgba(125, 233, 255, 0.8)';
    ctx.shadowBlur = 8 * s;
    ctx.fillStyle = `rgba(125, 233, 255, ${glow})`;
    ctx.beginPath();
    ctx.arc(center.x, top, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBench(ctx, center, s) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.3)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(center.x - 11 * s, center.y);
    ctx.lineTo(center.x - 6 * s, center.y - 5 * s);
    ctx.lineTo(center.x + 8 * s, center.y - 5 * s);
    ctx.lineTo(center.x + 12 * s, center.y - 1 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(center.x - 9 * s, center.y + 3 * s);
    ctx.lineTo(center.x + 9 * s, center.y + 1 * s);
    ctx.stroke();
    ctx.restore();
  }

  drawSign(ctx, center, s) {
    const top = center.y - 27 * s;
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x, top);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.38)';
    ctx.strokeRect(center.x - 7 * s, top - 7 * s, 14 * s, 7 * s);
    ctx.restore();
  }

  drawRoofUnit(ctx, center, s, tank) {
    ctx.save();
    if (tank) {
      this.drawIsoBox(ctx, { x: center.x, y: center.y - 8 * s }, 11, 8, 11, '#1d2922', '#0b1410');
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.26)';
      ctx.beginPath();
      ctx.moveTo(center.x - 10 * s, center.y - 9 * s);
      ctx.lineTo(center.x + 10 * s, center.y - 9 * s);
      ctx.stroke();
    } else {
      this.drawIsoBox(ctx, { x: center.x, y: center.y - 5 * s }, 10, 7, 5, '#1b2620', '#0b1410');
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.2)';
      ctx.beginPath();
      ctx.arc(center.x, center.y - 10 * s, 4 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSatellite(ctx, center, s) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 12 * s, 9 * s, Math.PI * 0.2, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - 6 * s);
    ctx.lineTo(center.x, center.y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 210, 125, 0.55)';
    ctx.beginPath();
    ctx.arc(center.x + 4 * s, center.y - 15 * s, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawContainer(ctx, center, s, tile) {
    const horizontal = (tile.x + tile.y) % 2 === 0;
    const w = (horizontal ? 25 : 19) * s;
    const d = (horizontal ? 11 : 15) * s;
    const height = 13 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4 * s, w, d, 0, 0, Math.PI * 2);
    ctx.fill();
    this.drawIsoBox(ctx, center, w / s / 2, d / s, height / s, '#1b2924', '#0a120f');
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.2)';
    ctx.lineWidth = 0.7;
    for (let index = -2; index <= 2; index += 1) {
      const offset = index * 5 * s;
      ctx.beginPath();
      ctx.moveTo(center.x - w * 0.62 + offset, center.y - height + d * 0.1);
      ctx.lineTo(center.x - w * 0.62 + offset, center.y + d * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 210, 125, 0.28)';
    ctx.font = `600 ${5 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('TL-04', center.x, center.y - height * 0.45);
    ctx.restore();
  }

  drawCrane(ctx, center, s) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(center.x - 9 * s, center.y);
    ctx.lineTo(center.x, center.y - 54 * s);
    ctx.lineTo(center.x + 34 * s, center.y - 54 * s);
    ctx.moveTo(center.x + 12 * s, center.y - 54 * s);
    ctx.lineTo(center.x + 12 * s, center.y - 38 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(155, 255, 201, 0.3)';
    ctx.fillRect(center.x + 8 * s, center.y - 38 * s, 8 * s, 4 * s);
    ctx.restore();
  }

  drawBollard(ctx, center, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(21, 32, 27, 0.96)';
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 2 * s, 3.2 * s, 1.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(center.x - 3.2 * s, center.y - 2 * s);
    ctx.lineTo(center.x - 3.2 * s, center.y - 7 * s);
    ctx.lineTo(center.x + 3.2 * s, center.y - 7 * s);
    ctx.lineTo(center.x + 3.2 * s, center.y - 2 * s);
    ctx.stroke();
    ctx.restore();
  }

  drawIsoBox(ctx, center, width, depth, height, topColor, sideColor) {
    const hw = width * this.zoom;
    const hh = depth * 0.55 * this.zoom;
    const body = height * this.zoom;
    const top = { x: center.x, y: center.y - body };
    const left = { x: top.x - hw, y: top.y };
    const right = { x: top.x + hw, y: top.y };
    const bottom = { x: top.x, y: top.y + hh };
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + body);
    ctx.lineTo(left.x, left.y + body);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + body);
    ctx.lineTo(bottom.x, bottom.y + body);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = topColor;
    diamondPath(ctx, top.x, top.y, hw, hh);
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.2)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  drawBarricade(ctx, center, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4 * s, 21 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const segments = [
      [-13, 4, 10, 8],
      [2, 1, 12, 9],
      [15, 6, 7, 6],
    ];
    for (const [dx, dy, width, height] of segments) {
      ctx.fillStyle = '#29332c';
      ctx.strokeStyle = 'rgba(255, 210, 125, 0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x + dx * s, center.y + dy * s);
      ctx.lineTo(center.x + (dx + width * 0.4) * s, center.y + (dy - 5) * s);
      ctx.lineTo(center.x + (dx + width) * s, center.y + dy * s);
      ctx.lineTo(center.x + (dx + width * 0.6) * s, center.y + (dy + height) * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 111, 102, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(center.x - 13 * s, center.y - 4 * s);
    ctx.lineTo(center.x + 19 * s, center.y + 8 * s);
    ctx.stroke();
    ctx.restore();
  }

  drawDevice(ctx, center, s, tile, now) {
    const device = this.battle?.deviceAt?.(tile.x, tile.y);
    const captured = Boolean(device?.captured);
    const contested = device ? this.battle?.deviceContested?.(device) : false;
    const color = captured ? '125, 233, 255' : contested ? '255, 210, 125' : '255, 111, 102';
    const mast = 58 * s;
    const topY = center.y - mast;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${color}, 0.75)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x, topY);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${color}, 0.42)`;
    ctx.lineWidth = 1;
    for (let index = 0; index < 3; index += 1) {
      const y = center.y - (mast / 3) * (index + 0.6);
      ctx.beginPath();
      ctx.moveTo(center.x - (8 - index * 2) * s, y);
      ctx.lineTo(center.x + (8 - index * 2) * s, y);
      ctx.stroke();
    }
    const pulse = 0.45 + Math.sin(now * 0.004 + tile.x) * 0.3;
    ctx.fillStyle = `rgba(${color}, ${pulse})`;
    ctx.beginPath();
    ctx.arc(center.x, topY, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${color}, 0.32)`;
    ctx.beginPath();
    ctx.ellipse(center.x, topY, 11 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${color}, 0.8)`;
    ctx.font = `600 ${6 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(device?.code ?? 'NODE', center.x, topY - 9 * s);
    ctx.restore();
  }

  drawCrate(ctx, center, s) {
    const hw = 10 * s;
    const hh = 5 * s;
    const height = 15 * s;
    const top = { x: center.x, y: center.y - height };
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 3 * s, 14 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    const left = { x: top.x - hw, y: top.y };
    const right = { x: top.x + hw, y: top.y };
    const bottom = { x: top.x, y: top.y + hh };
    ctx.fillStyle = '#121c16';
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + height);
    ctx.lineTo(left.x, left.y + height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0b1410';
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + height);
    ctx.lineTo(bottom.x, bottom.y + height);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#18251d';
    diamondPath(ctx, top.x, top.y, hw, hh);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 125, 0.45)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 210, 125, 0.2)';
    ctx.beginPath();
    ctx.moveTo(left.x + 3 * s, left.y + height * 0.45);
    ctx.lineTo(bottom.x - 2 * s, bottom.y + height * 0.45);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 210, 125, 0.4)';
    ctx.font = `600 ${6.5 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('SUP', top.x, top.y + height * 0.54);
    ctx.restore();
  }

  drawRock(ctx, center, s, tile) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4 * s, 17 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const seed = tile.x * 7 + tile.y * 13;
    for (let index = 0; index < 3; index += 1) {
      const offsetX = (hash(seed, index, 2) - 0.5) * 16 * s;
      const offsetY = (hash(seed, index, 4) - 0.4) * 8 * s;
      const height = (12 + hash(seed, index, 6) * 14) * s;
      const width = (10 + hash(seed, index, 8) * 10) * s;
      ctx.fillStyle = index % 2 ? '#1b2b22' : '#14231b';
      ctx.strokeStyle = 'rgba(155, 255, 201, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(center.x + offsetX - width / 2, center.y + offsetY);
      ctx.lineTo(center.x + offsetX - width * 0.35, center.y + offsetY - height);
      ctx.lineTo(center.x + offsetX + width * 0.2, center.y + offsetY - height * 0.8);
      ctx.lineTo(center.x + offsetX + width / 2, center.y + offsetY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRelay(ctx, center, s, now) {
    const baseY = center.y;
    const mast = 76 * s;
    const topY = baseY - mast;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(center.x, baseY + 5 * s, 24 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(center.x - 14 * s, baseY);
    ctx.lineTo(center.x, topY);
    ctx.lineTo(center.x + 14 * s, baseY);
    ctx.stroke();

    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.22)';
    for (let index = 1; index <= 5; index += 1) {
      const y = baseY - (mast / 6) * index;
      const width = 13 * s * (1 - index / 7);
      ctx.beginPath();
      ctx.moveTo(center.x - width, y);
      ctx.lineTo(center.x + width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(center.x, baseY);
    ctx.lineTo(center.x, topY);
    ctx.stroke();

    ctx.save();
    ctx.translate(center.x + 3 * s, topY + 13 * s);
    ctx.rotate(-0.32);
    ctx.fillStyle = 'rgba(9, 21, 16, 0.9)';
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const pulse = (Math.sin(now * 0.006) + 1) / 2;
    ctx.fillStyle = `rgba(255, 111, 102, ${0.35 + pulse * 0.65})`;
    ctx.shadowBlur = 12;
    ctx.shadowColor = C.red;
    ctx.beginPath();
    ctx.arc(center.x, topY, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(155, 255, 201, 0.45)';
    ctx.font = `600 ${6 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('RELAY', center.x, baseY + 12 * s);
    ctx.restore();
  }

  drawSpire(ctx, center, s, tile, now) {
    const seed = tile.x * 11 + tile.y * 17;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4 * s, 23 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    const halo = ctx.createRadialGradient(
      center.x,
      center.y - 26 * s,
      2 * s,
      center.x,
      center.y - 26 * s,
      38 * s,
    );
    halo.addColorStop(0, 'rgba(125, 233, 255, 0.08)');
    halo.addColorStop(1, 'rgba(125, 233, 255, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(center.x - 40 * s, center.y - 82 * s, 80 * s, 98 * s);

    const shards = [
      { dx: -11, dy: 3, height: 36, width: 7, lean: -5 },
      { dx: 10, dy: 4, height: 48, width: 8, lean: 4 },
      { dx: -2, dy: 1, height: 72, width: 10, lean: 2 },
      { dx: 3, dy: 7, height: 25, width: 6, lean: -2 },
    ];

    for (let index = 0; index < shards.length; index += 1) {
      const shard = shards[index];
      const jitterX = (hash(seed, index, 3) - 0.5) * 5;
      const baseX = center.x + (shard.dx + jitterX) * s;
      const baseY = center.y + shard.dy * s;
      const tipX = baseX + shard.lean * s;
      const tipY = baseY - shard.height * s;
      const halfWidth = shard.width * s;

      const body = ctx.createLinearGradient(baseX - halfWidth, baseY, baseX + halfWidth, tipY);
      body.addColorStop(0, '#07100f');
      body.addColorStop(0.55, '#0d1b1a');
      body.addColorStop(1, '#17302c');
      ctx.fillStyle = body;
      ctx.strokeStyle = `rgba(125, 233, 255, ${0.18 + index * 0.04})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(baseX - halfWidth, baseY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(baseX + halfWidth, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(155, 255, 201, 0.16)';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY + 7 * s);
      ctx.lineTo(baseX + halfWidth * 0.1, baseY - 2 * s);
      ctx.stroke();

      if (index === 2) {
        const pulse = 0.45 + Math.sin(now * 0.002 + tile.x) * 0.25;
        ctx.strokeStyle = `rgba(255, 111, 102, ${pulse * 0.5})`;
        ctx.beginPath();
        ctx.moveTo(baseX - halfWidth * 0.4, baseY - 9 * s);
        ctx.lineTo(baseX - halfWidth * 0.1, baseY - 18 * s);
        ctx.lineTo(baseX + halfWidth * 0.2, baseY - 24 * s);
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(125, 233, 255, 0.35)';
    for (let index = 0; index < 3; index += 1) {
      const x = center.x + (hash(seed, index, 9) - 0.5) * 30 * s;
      const y = center.y + (hash(seed, index, 12) - 0.2) * 8 * s;
      ctx.beginPath();
      ctx.arc(x, y, (0.8 + hash(seed, index, 15)) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawUnit(ctx, unit, now, renderX, renderY) {
    const base = this.screenBase(unit, renderX, renderY);
    if (unit.objective) {
      this.drawBeacon(ctx, unit, base, now);
      return;
    }
    this.drawPlate(ctx, unit, base, now);
  }

  drawPlate(ctx, unit, base, now) {
    // Ground shadow, anchor stem and selection diamond stay in the renderer;
    // every card detail is drawn by the shared unit-card library.
    const metrics = unitCardMetrics(unit, base, this.zoom);
    const { scale: s, left, top, width, height, bottom } = metrics;
    const accent = unit.faction.color;
    const selected = this.highlight.selectedUnit?.id === unit.id;
    const inspected = this.highlight.inspectedUnit?.id === unit.id;
    const hovered = this.highlight.hoverUnit?.id === unit.id;
    const pulse = 0.5 + Math.sin(now * 0.006) * 0.5;

    unit._hitBox = metrics.hitBox;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 4 * s, 16 * s, 6.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(155, 255, 201, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y + 1 * s);
    ctx.lineTo(base.x, bottom + 4 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(155, 255, 201, 0.22)';
    ctx.beginPath();
    ctx.moveTo(base.x - 5 * s, base.y + 3 * s);
    ctx.lineTo(base.x + 5 * s, base.y + 3 * s);
    ctx.lineTo(base.x, base.y - 2 * s);
    ctx.closePath();
    ctx.fill();

    if (selected) {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.32 + pulse * 0.25;
      ctx.lineWidth = 1.4;
      diamondPath(ctx, base.x, base.y, 21 * s, 10.5 * s);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    drawUnitPlate(ctx, unit, base, now, {
      zoom: this.zoom,
      metrics,
      selected,
      inspected,
      hovered,
      drawGlyph: (glyphCtx, glyphUnit, cx, cy, glyphWidth, glyphHeight) =>
        this.drawGlyph(glyphCtx, glyphUnit, cx, cy, glyphWidth, glyphHeight),
    });

    if (selected) {
      this.drawBrackets(
        ctx,
        left - 5 * s,
        top - 6 * s,
        width + 10 * s,
        height + 12 * s,
        accent,
        0.65 + pulse * 0.35,
        7 * s,
      );
    } else if (inspected) {
      this.drawBrackets(
        ctx,
        left - 5 * s,
        top - 6 * s,
        width + 10 * s,
        height + 12 * s,
        C.cyan,
        0.55 + pulse * 0.3,
        7 * s,
      );
    } else if (hovered) {
      this.drawBrackets(
        ctx,
        left - 3 * s,
        top - 4 * s,
        width + 6 * s,
        height + 8 * s,
        C.white,
        0.55,
        5 * s,
      );
    }
  }

  drawGlyph(ctx, unit, cx, cy, width, height) {
    const color = unit.faction.color;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(width / 2, height / 2);
    ctx.lineWidth = 0.07;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = `rgba(${unit.faction.rgb}, 0.16)`;

    if (unit.typeId === 'vale') {
      ctx.beginPath();
      ctx.arc(-0.06, -0.42, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.34, 0.16);
      ctx.lineTo(-0.22, -0.22);
      ctx.lineTo(0.1, -0.2);
      ctx.lineTo(0.26, 0.08);
      ctx.lineTo(0.2, 0.38);
      ctx.lineTo(-0.18, 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.05);
      ctx.lineTo(0.78, -0.16);
      ctx.lineWidth = 0.09;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.06, -0.02);
      ctx.lineTo(0.05, 0.2);
      ctx.lineWidth = 0.05;
      ctx.stroke();
      ctx.strokeStyle = C.cyan;
      ctx.beginPath();
      ctx.moveTo(-0.17, -0.41);
      ctx.lineTo(0.05, -0.45);
      ctx.lineWidth = 0.05;
      ctx.stroke();
    } else if (unit.typeId === 'rook') {
      ctx.beginPath();
      ctx.arc(-0.08, -0.44, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.47, 0.12);
      ctx.lineTo(-0.37, -0.22);
      ctx.lineTo(0.04, -0.25);
      ctx.lineTo(0.28, 0.02);
      ctx.lineTo(0.25, 0.35);
      ctx.lineTo(-0.34, 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.rect(-0.24, -0.06, 0.3, 0.25);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.12, -0.04);
      ctx.lineTo(0.82, -0.1);
      ctx.lineWidth = 0.12;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.42, 0.26);
      ctx.lineTo(0.62, 0.14);
      ctx.lineTo(0.74, 0.3);
      ctx.lineWidth = 0.04;
      ctx.stroke();
      ctx.strokeStyle = C.amber;
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.42);
      ctx.lineTo(0.04, -0.46);
      ctx.lineWidth = 0.05;
      ctx.stroke();
    } else if (unit.typeId === 'harrow') {
      ctx.beginPath();
      ctx.arc(-0.16, -0.36, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.38, 0.26);
      ctx.lineTo(-0.3, -0.16);
      ctx.lineTo(-0.02, -0.2);
      ctx.lineTo(0.16, 0.06);
      ctx.lineTo(0.12, 0.36);
      ctx.lineTo(-0.2, 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.2, -0.06);
      ctx.lineTo(0.84, -0.28);
      ctx.lineWidth = 0.07;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.rect(0.14, -0.24, 0.16, 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = C.cyan;
      ctx.beginPath();
      ctx.moveTo(-0.25, -0.35);
      ctx.lineTo(-0.08, -0.39);
      ctx.lineWidth = 0.04;
      ctx.stroke();
    } else if (unit.typeId === 'badger') {
      ctx.beginPath();
      ctx.moveTo(-0.78, 0.02);
      ctx.lineTo(-0.66, -0.2);
      ctx.lineTo(-0.18, -0.25);
      ctx.lineTo(-0.02, -0.42);
      ctx.lineTo(0.34, -0.42);
      ctx.lineTo(0.5, -0.3);
      ctx.lineTo(0.7, -0.26);
      ctx.lineTo(0.84, 0.02);
      ctx.lineTo(0.68, 0.18);
      ctx.lineTo(-0.62, 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.06, -0.4);
      ctx.lineTo(-0.02, -0.62);
      ctx.lineTo(0.38, -0.62);
      ctx.lineTo(0.52, -0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.42, -0.55);
      ctx.lineTo(1.02, -0.57);
      ctx.lineWidth = 0.1;
      ctx.stroke();
      ctx.lineWidth = 0.07;
      for (const wheel of [-0.5, 0.5]) {
        ctx.beginPath();
        ctx.arc(wheel, 0.2, 0.16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(wheel, 0.2, 0.05, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = C.amber;
      ctx.beginPath();
      ctx.moveTo(-0.4, -0.1);
      ctx.lineTo(-0.14, -0.1);
      ctx.lineTo(-0.06, -0.02);
      ctx.stroke();
    } else if (unit.typeId === 'riftclaw') {
      ctx.beginPath();
      ctx.moveTo(-0.5, 0.18);
      ctx.lineTo(-0.3, -0.12);
      ctx.lineTo(0.06, -0.24);
      ctx.lineTo(0.36, -0.04);
      ctx.lineTo(0.58, 0.16);
      ctx.lineTo(0.24, 0.30);
      ctx.lineTo(-0.22, 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 0.18, 0.12);
        ctx.lineTo(side * 0.54, 0.42);
        ctx.moveTo(side * 0.3, 0.02);
        ctx.lineTo(side * 0.72, 0.2);
        ctx.lineWidth = 0.07;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-0.38, -0.1);
      ctx.lineTo(-0.7, -0.38);
      ctx.lineTo(-0.48, -0.3);
      ctx.closePath();
      ctx.fill();
    } else if (unit.typeId === 'spitter') {
      ctx.beginPath();
      ctx.ellipse(0, 0.06, 0.44, 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.24, -0.08);
      ctx.lineTo(0.72, -0.4);
      ctx.lineTo(0.56, 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 0.22, 0.24);
        ctx.lineTo(side * 0.4, 0.46);
        ctx.moveTo(side * 0.08, 0.3);
        ctx.lineTo(side * 0.12, 0.52);
        ctx.lineWidth = 0.06;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0.32, -0.02, 0.08, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 111, 102, 0.55)';
      ctx.fill();
    } else if (unit.typeId === 'spawnling') {
      ctx.beginPath();
      ctx.ellipse(0, 0.08, 0.36, 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let index = 0; index < 3; index += 1) {
        const sx = -0.24 + index * 0.24;
        ctx.beginPath();
        ctx.moveTo(sx, 0.18);
        ctx.lineTo(sx - 0.14, 0.44);
        ctx.moveTo(sx, 0.18);
        ctx.lineTo(sx + 0.14, 0.44);
        ctx.lineWidth = 0.045;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0.2, 0.02, 0.07, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 111, 102, 0.65)';
      ctx.fill();
    }
    ctx.restore();
  }

  drawBeacon(ctx, unit, base, now) {
    const s = clamp(this.zoom, 0.55, 1.35);
    const height = 86 * s;
    const top = base.y - height;
    const pulse = (Math.sin(now * 0.004) + 1) / 2;
    const selected = this.highlight.selectedUnit?.id === unit.id;
    const inspected = this.highlight.inspectedUnit?.id === unit.id;
    const hovered = this.highlight.hoverUnit?.id === unit.id;
    const width = 72 * s;

    unit._hitBox = {
      x: base.x - width * 0.62,
      y: top - 42 * s,
      w: width * 1.24,
      h: height + 58 * s,
    };

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 5 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let ring = 0; ring < 2; ring += 1) {
      ctx.strokeStyle = `rgba(255, 111, 102, ${
        0.12 + pulse * 0.18 - ring * 0.04
      })`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(
        base.x,
        base.y,
        (24 + ring * 8 + pulse * 3) * s,
        (9 + ring * 3) * s,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 111, 102, 0.55)';
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(base.x + side * 15 * s, base.y);
      ctx.lineTo(base.x + side * 7 * s, top + height * 0.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(base.x + side * 9 * s, base.y - 1 * s);
      ctx.lineTo(base.x + side * 22 * s, base.y - 12 * s);
      ctx.stroke();
    }

    const bodyGradient = ctx.createLinearGradient(0, top, 0, base.y);
    bodyGradient.addColorStop(0, '#24110f');
    bodyGradient.addColorStop(0.5, '#1a0d0c');
    bodyGradient.addColorStop(1, '#0c0707');
    ctx.fillStyle = bodyGradient;
    ctx.strokeStyle = 'rgba(255, 111, 102, 0.7)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(base.x - 12 * s, base.y - 8 * s);
    ctx.lineTo(base.x - 8 * s, top + 8 * s);
    ctx.lineTo(base.x, top);
    ctx.lineTo(base.x + 8 * s, top + 8 * s);
    ctx.lineTo(base.x + 12 * s, base.y - 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (let segment = 1; segment <= 4; segment += 1) {
      const y = top + (height / 5) * segment;
      const half = lerp(8 * s, 12 * s, segment / 5);
      ctx.strokeStyle = 'rgba(255, 111, 102, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(base.x - half, y);
      ctx.lineTo(base.x + half, y);
      ctx.stroke();
    }

    const coreY = base.y - height * 0.58;
    const glow = ctx.createRadialGradient(
      base.x,
      coreY,
      0,
      base.x,
      coreY,
      24 * s,
    );
    glow.addColorStop(0, `rgba(255, 220, 190, ${0.75 + pulse * 0.2})`);
    glow.addColorStop(0.22, 'rgba(255, 111, 102, 0.6)');
    glow.addColorStop(1, 'rgba(255, 111, 102, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, coreY, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a8e';
    ctx.beginPath();
    ctx.arc(base.x, coreY, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = `rgba(255, 111, 102, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([6 * s, 5 * s]);
    ctx.beginPath();
    ctx.ellipse(base.x, coreY, 27 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(base.x, coreY - 8 * s, 22 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = `rgba(255, 111, 102, ${0.55 + pulse * 0.4})`;
    ctx.shadowBlur = 14;
    ctx.shadowColor = C.red;
    ctx.beginPath();
    ctx.arc(base.x, top - 2 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    const beam = ctx.createLinearGradient(base.x, top, base.x, 0);
    beam.addColorStop(0, `rgba(255, 111, 102, ${0.24 + pulse * 0.1})`);
    beam.addColorStop(1, 'rgba(255, 111, 102, 0)');
    ctx.strokeStyle = beam;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(base.x, top - 4 * s);
    ctx.lineTo(base.x, 0);
    ctx.stroke();

    const boxW = 78 * s;
    const boxH = 22 * s;
    const boxX = base.x - boxW / 2;
    const boxY = top - 31 * s;
    ctx.fillStyle = 'rgba(4, 8, 7, 0.9)';
    ctx.strokeStyle = selected
      ? C.white
      : inspected
        ? C.cyan
        : 'rgba(255, 111, 102, 0.65)';
    ctx.lineWidth = 1;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = C.red;
    ctx.font = `600 ${6.4 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('RIFT BEACON', boxX + 4 * s, boxY + 6 * s);
    const hpRatio = clamp(unit.hp / unit.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(boxX + 4 * s, boxY + 12 * s, boxW - 8 * s, 4 * s);
    ctx.fillStyle = hpRatio < 0.35 ? C.red : '#ff9b72';
    ctx.fillRect(
      boxX + 4 * s,
      boxY + 12 * s,
      (boxW - 8 * s) * hpRatio,
      4 * s,
    );
    ctx.fillStyle = 'rgba(255, 230, 215, 0.8)';
    ctx.font = `500 ${5.8 * s}px "Share Tech Mono", Consolas, monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${unit.hp}/${unit.maxHp}`,
      boxX + boxW - 4 * s,
      boxY + 6 * s,
    );

    if (unit.shield > 0) {
      ctx.fillStyle = C.cyan;
      ctx.textAlign = 'left';
      ctx.fillText(`SH ${unit.shield}`, boxX + 4 * s, boxY + 19 * s);
    }

    if (unit.marked > 0) {
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 1;
      ctx.setLineDash([3 * s, 3 * s]);
      ctx.strokeRect(boxX - 2 * s, boxY - 2 * s, boxW + 4 * s, boxH + 4 * s);
      ctx.setLineDash([]);
      ctx.fillStyle = C.amber;
      ctx.textAlign = 'center';
      ctx.fillText('MARKED', base.x, boxY + 19 * s);
    }

    if (selected) {
      this.drawBrackets(
        ctx,
        base.x - 25 * s,
        top - 3 * s,
        50 * s,
        height + 6 * s,
        C.red,
        0.7 + pulse * 0.3,
        8 * s,
      );
    } else if (inspected) {
      this.drawBrackets(
        ctx,
        base.x - 25 * s,
        top - 3 * s,
        50 * s,
        height + 6 * s,
        C.cyan,
        0.7 + pulse * 0.3,
        8 * s,
      );
    } else if (hovered) {
      this.drawBrackets(
        ctx,
        base.x - 21 * s,
        top,
        42 * s,
        height,
        C.white,
        0.55,
        6 * s,
      );
    }
    ctx.restore();
  }

  drawBrackets(ctx, x, y, width, height, color, alpha, length) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.2;
    const corners = [
      [x, y, 1, 1],
      [x + width, y, -1, 1],
      [x, y + height, 1, -1],
      [x + width, y + height, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * length);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * length, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAttackPreview(ctx) {
    const preview = this.highlight.attackPreview;
    if (!preview) return;
    const from = this.unitAnchor(preview.attacker);
    const to = this.unitAnchor(preview.target);
    const color = preview.valid ? C.red : C.phosphorDim;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = preview.valid ? 0.8 : 0.45;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const label = preview.label;
    if (label) {
      ctx.font = '600 9px "Share Tech Mono", "Cascadia Mono", Consolas, "Microsoft YaHei", monospace';
      const width = ctx.measureText(label).width + 14;
      const x = to.x - width / 2;
      const y = to.y - 54 * this.zoom;
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(3, 10, 8, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, width, 18);
      ctx.strokeRect(x, y, width, 18);
      ctx.fillStyle = preview.valid ? C.red : C.phosphorDim;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, to.x, y + 9);
    }
    ctx.restore();
  }

  drawChrome(ctx, now) {
    const width = this.width;
    const height = this.height;
    const compact = width < 620;
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.4)';
    ctx.lineWidth = 1;
    const inset = 10;
    const bracket = 16;
    for (const [x, y, dx, dy] of [
      [inset, inset, 1, 1],
      [width - inset, inset, -1, 1],
      [inset, height - inset, 1, -1],
      [width - inset, height - inset, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy * bracket);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * bracket, y);
      ctx.stroke();
    }

    this.label(ctx, compact ? 'TAC FEED // 2.5D' : 'TACTICAL PROJECTION // 2.5D', 24, 24, {
      size: compact ? 7 : 9,
      color: C.phosphor,
      weight: 600,
      spacing: 0.5,
    });
    this.label(
      ctx,
      compact
        ? `GRID ${this.level.map.width}×${this.level.map.height} · 10 M/CELL`
        : `SECTOR ${this.level.sector} · GRID ${this.level.map.width}×${this.level.map.height} · 10 M/CELL`,
      24,
      39,
      { size: compact ? 6 : 7, color: 'rgba(155, 255, 201, 0.5)' },
    );

    if (!compact) {
      const heading = String((this.viewRotation * 45) % 360).padStart(3, '0');
      this.label(
        ctx,
        `ZOOM ${Math.round(this.zoom * 100)}% // HDG ${heading}°`,
        width - 24,
        24,
        {
          size: 8,
          color: 'rgba(155, 255, 201, 0.65)',
          align: 'right',
        },
      );
    }
    this.drawCompass(ctx, width - 32, 53, now);

    if (this.battle) {
      const phase = this.battle.phase;
      // No turn cap in the current mission rotation — show the round only.
      const turn = `ROUND ${String(this.battle.round).padStart(2, '0')} // NO LIMIT`;
      this.label(ctx, turn, width / 2, 24, {
        size: 10,
        color: C.phosphor,
        weight: 600,
        align: 'center',
      });
      const phaseText =
        phase === 'player'
          ? 'AWAITING ORDERS'
          : phase === 'enemy'
            ? 'HOSTILE ACTIVITY'
            : phase === 'ended'
              ? 'FEED TERMINATED'
              : 'LINK SYNC';
      const phaseColor =
        phase === 'enemy'
          ? `rgba(255, 111, 102, ${0.55 + Math.sin(now * 0.008) * 0.35})`
          : phase === 'ended'
            ? 'rgba(255, 210, 125, 0.7)'
            : 'rgba(125, 233, 255, 0.7)';
      this.label(ctx, phaseText, width / 2, 39, {
        size: 7,
        color: phaseColor,
        align: 'center',
        weight: 600,
      });
    }

    const scaleX = 24;
    const scaleY = height - 30;
    const cellPx = TW * 0.5 * this.zoom * 2;
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(scaleX, scaleY);
    ctx.lineTo(scaleX + cellPx, scaleY);
    ctx.moveTo(scaleX, scaleY - 4);
    ctx.lineTo(scaleX, scaleY + 4);
    ctx.moveTo(scaleX + cellPx, scaleY - 4);
    ctx.lineTo(scaleX + cellPx, scaleY + 4);
    ctx.moveTo(scaleX + cellPx / 2, scaleY - 2);
    ctx.lineTo(scaleX + cellPx / 2, scaleY + 2);
    ctx.stroke();
    this.label(ctx, '20 M', scaleX + cellPx + 8, scaleY, {
      size: 7,
      color: 'rgba(155, 255, 201, 0.55)',
    });

    const clock = new Date();
    const stamp = `${String(clock.getHours()).padStart(2, '0')}:${String(
      clock.getMinutes(),
    ).padStart(2, '0')}:${String(clock.getSeconds()).padStart(2, '0')}`;
    this.label(ctx, `LIVE FEED // ${stamp}`, width - 24, height - 26, {
      size: 7,
      color: 'rgba(155, 255, 201, 0.5)',
      align: 'right',
    });

    const scanY = ((now * 0.015) % (height + 90)) - 45;
    const scan = ctx.createLinearGradient(0, scanY - 14, 0, scanY + 14);
    scan.addColorStop(0, 'rgba(155, 255, 201, 0)');
    scan.addColorStop(0.5, 'rgba(155, 255, 201, 0.04)');
    scan.addColorStop(1, 'rgba(155, 255, 201, 0)');
    ctx.fillStyle = scan;
    ctx.fillRect(0, scanY - 14, width, 28);
    ctx.restore();
  }

  drawCompass(ctx, x, y, now) {
    ctx.save();
    ctx.strokeStyle = 'rgba(155, 255, 201, 0.4)';
    ctx.fillStyle = 'rgba(155, 255, 201, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x - 3, y + 3);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 3, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.font = '600 6px "Share Tech Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', x, y - 14);
    const sweep = (now * 0.0004) % (Math.PI * 2);
    ctx.strokeStyle = 'rgba(125, 233, 255, 0.5)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(sweep) * 10, y + Math.sin(sweep) * 10);
    ctx.stroke();
    ctx.restore();
  }

  label(ctx, text, x, y, options = {}) {
    const {
      size = 8,
      color = C.phosphor,
      weight = 500,
      align = 'left',
      baseline = 'middle',
      alpha = 1,
      spacing = 0,
    } = options;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Share Tech Mono", "Cascadia Mono", Consolas, "Microsoft YaHei", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
}
