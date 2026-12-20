/**
 * Reusable, data-driven map templates.
 *
 * A template is deliberately content-only: it builds tiles, props and
 * recommended anchor points, while missions keep control of factions, story,
 * objectives and win conditions. The renderer consumes the same tile/prop
 * schema as the legacy hand-authored map.
 */

export const TERRAIN_SPECS = Object.freeze({
  street: { char: '.', passable: true },
  sidewalk: { char: '-', passable: true },
  plaza: { char: ':', passable: true },
  park: { char: 'p', passable: true },
  alley: { char: 'a', passable: true },
  overpass: { char: '=', passable: true, elevation: 1 },
  building: {
    char: '#',
    passable: false,
    elevation: 2,
    cover: 20,
    blocksSight: true,
  },
  rubble: { char: 'u', passable: true, cover: 10 },
  barricade: {
    char: ',',
    passable: false,
    cover: 15,
  },
  vent: {
    char: 'v',
    passable: false,
    blocksSight: true,
    hazard: 'steam',
  },
  devicepad: {
    char: 'D',
    passable: false,
    blocksSight: true,
  },
  water: { char: '~', passable: false },
  dock: { char: '_', passable: true },
});

/**
 * Shared prop presets. `blocksMove` controls collision and `cover` is read by
 * `coverAt`; purely visual props intentionally leave both at zero.
 */
export const PROP_SPECS = Object.freeze({
  car: {
    name: '废弃轿车',
    cover: 12,
    blocksMove: true,
    blocksSight: false,
  },
  van: {
    name: '弃置厢式车',
    cover: 14,
    blocksMove: true,
    blocksSight: false,
  },
  bus: {
    name: '停驶公交',
    cover: 18,
    blocksMove: true,
    blocksSight: true,
  },
  tree: {
    name: '行道树',
    cover: 8,
    blocksMove: true,
    blocksSight: true,
  },
  planter: {
    name: '混凝土花坛',
    cover: 8,
    blocksMove: true,
    blocksSight: false,
  },
  streetlight: {
    name: '路灯',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  kiosk: {
    name: '街角售货亭',
    cover: 12,
    blocksMove: true,
    blocksSight: true,
  },
  dumpster: {
    name: '垃圾箱',
    cover: 12,
    blocksMove: true,
    blocksSight: true,
  },
  sandbags: {
    name: '沙袋工事',
    cover: 18,
    blocksMove: true,
    blocksSight: false,
  },
  fountain: {
    name: '广场喷泉',
    cover: 10,
    blocksMove: true,
    blocksSight: false,
  },
  billboard: {
    name: '广告牌',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  helipad: {
    name: '屋顶停机坪',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  neon_sign: {
    name: '霓虹招牌',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  checkpoint: {
    name: '街垒检查站',
    cover: 8,
    blocksMove: false,
    blocksSight: false,
  },
  monument: {
    name: '市政纪念碑',
    cover: 20,
    blocksMove: true,
    blocksSight: true,
  },
  bench: {
    name: '长椅',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  sign: {
    name: '街道路牌',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  roof_ac: {
    name: '屋顶空调',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  water_tank: {
    name: '屋顶水箱',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  satellite: {
    name: '卫星天线',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  crate: {
    name: '货箱',
    cover: 10,
    blocksMove: true,
    blocksSight: false,
  },
  container: {
    name: '集装箱',
    cover: 18,
    blocksMove: true,
    blocksSight: true,
  },
  crane: {
    name: '港口吊机',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  bollard: {
    name: '系缆桩',
    cover: 0,
    blocksMove: false,
    blocksSight: false,
  },
  device: {
    name: '城市节点',
    cover: 15,
    blocksMove: true,
    blocksSight: true,
  },
});

export function makeProp(type, patch = {}) {
  const preset = PROP_SPECS[type];
  if (!preset) throw new Error(`Unknown prop type: ${type}`);
  return { ...preset, type, ...patch };
}

const DEFAULT_META = Object.freeze({
  weather: 'clear',
  labels: [],
});

export class MapSurface {
  constructor(width, height, base = 'street', meta = {}) {
    this.width = width;
    this.height = height;
    this.meta = { ...DEFAULT_META, ...meta };
    this.tiles = Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => this._tile(x, y, base)),
    );
  }

  _tile(x, y, terrain, patch = {}) {
    const spec = TERRAIN_SPECS[terrain];
    if (!spec) throw new Error(`Unknown terrain: ${terrain}`);
    return {
      x,
      y,
      char: spec.char,
      terrain,
      elevation: spec.elevation ?? 0,
      passable: spec.passable ?? true,
      cover: spec.cover ?? 0,
      blocksSight: Boolean(spec.blocksSight),
      hazard: spec.hazard ?? null,
      prop: patch.prop ?? null,
      detail: patch.detail ?? null,
      ...patch,
      x,
      y,
      terrain,
      char: patch.char ?? spec.char,
      elevation: patch.elevation ?? spec.elevation ?? 0,
      passable: patch.passable ?? spec.passable ?? true,
      cover: patch.cover ?? spec.cover ?? 0,
      blocksSight: patch.blocksSight ?? Boolean(spec.blocksSight),
      hazard: patch.hazard ?? spec.hazard ?? null,
    };
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    return this.tiles[y][x];
  }

  set(x, y, terrain, patch = {}) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      throw new Error(`Map paint outside bounds: ${x},${y}`);
    }
    this.tiles[y][x] = this._tile(x, y, terrain, patch);
    return this.tiles[y][x];
  }

  rect(x, y, width, height, terrain, options = {}) {
    for (let py = y; py < y + height; py += 1) {
      for (let px = x; px < x + width; px += 1) {
        this.paint(px, py, terrain, options);
      }
    }
    return this;
  }

  border(terrain, options = {}) {
    this.rect(0, 0, this.width, 1, terrain, options);
    this.rect(0, this.height - 1, this.width, 1, terrain, options);
    this.rect(0, 0, 1, this.height, terrain, options);
    this.rect(this.width - 1, 0, 1, this.height, terrain, options);
    return this;
  }

  outline(rect, terrain, options = {}) {
    const { x, y, w, h } = rect;
    for (let py = y - 1; py <= y + h; py += 1) {
      for (let px = x - 1; px <= x + w; px += 1) {
        const onRing =
          px === x - 1 || px === x + w || py === y - 1 || py === y + h;
        if (onRing) this.paint(px, py, terrain, options);
      }
    }
    return this;
  }

  line(x0, y0, x1, y1, terrain, options = {}) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let index = 0; index <= steps; index += 1) {
      const t = steps === 0 ? 0 : index / steps;
      this.paint(
        Math.round(x0 + (x1 - x0) * t),
        Math.round(y0 + (y1 - y0) * t),
        terrain,
        options,
      );
    }
    return this;
  }

  paint(x, y, terrain, options = {}) {
    const tile = this.get(x, y);
    if (!tile) return this;
    const only = options.only;
    if (only) {
      const allowed = Array.isArray(only) ? only : [only];
      if (!allowed.includes(tile.terrain)) return this;
    }
    const patch = { ...options };
    delete patch.only;
    this.set(x, y, terrain, patch);
    return this;
  }

  mark(x, y, detail) {
    const tile = this.get(x, y);
    if (tile) tile.detail = detail;
    return this;
  }

  prop(x, y, type, patch = {}) {
    const tile = this.get(x, y);
    if (!tile) throw new Error(`Prop outside bounds: ${x},${y}`);
    tile.prop = makeProp(type, patch);
    return tile.prop;
  }

  device(x, y, id, patch = {}) {
    this.set(x, y, 'devicepad');
    return this.prop(x, y, 'device', { deviceId: id, ...patch });
  }

  finish(template = null) {
    const meta = {
      ...this.meta,
      ...(template ? { template } : {}),
    };
    return {
      width: this.width,
      height: this.height,
      tiles: this.tiles,
      rows: this.tiles.map((row) => row.map((tile) => tile.char).join('')),
      meta,
    };
  }
}

export function tileAtSurface(surface, x, y) {
  return surface.get(x, y);
}
