/**
 * BLACK RELAY — UNIT CARD LIBRARY / 兵牌库.
 *
 * A canvas-2D-only drawing library for the tactical map unit cards. The
 * renderer keeps ownership of the isometric projection, ground shadow,
 * selection brackets and the click hit-box; every card detail lives here so a
 * squad's "兵牌" reads like a printed field card instead of a tinted rectangle.
 *
 * Each card has its own silhouette, interior wireframe and top marker:
 *
 *   01 command  H-01 VALE   crown tab + command rails
 *   02 support  H-02 ROOK   ammo-feed lips + belt rows
 *   03 recon    H-03 HARROW optics cut + range ladder
 *   04 armor    H-04 BADGER wide hull + turret ring
 *   05 militia  ASH RIFLE   ragged cut + tape scratches
 *   06 breacher ASH BREACH  bolted frame + door panel
 *   07 marksman ASH MARK    long scope rail + crosshair
 *   08 gunner   ASH GUNNER  feed port + drum shroud
 *
 * Drawing here is pure (no DOM, no assets, no CSS). Human/creep silhouettes
 * are supplied by the renderer through `options.drawGlyph` so the existing
 * unit art keeps working. Ash Front silhouettes live in this file because the
 * renderer never had a glyph branch for them: each ash card draws its own
 * angular emblem instead of an empty card face.
 */

import { drawUnitSprite, unitSpriteStage } from './unitSprites.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const FONT_MONO = '"Share Tech Mono", "Cascadia Mono", Consolas, monospace';
const FONT_CN = '"Microsoft YaHei", "Noto Sans SC", sans-serif';

const INK = Object.freeze({
  faceBottom: 'rgba(2, 8, 6, 0.97)',
  plateBack: 'rgba(0, 0, 0, 0.55)',
  plateMid: 'rgba(3, 10, 7, 0.84)',
  hairline: 'rgba(255, 255, 255, 0.09)',
  text: 'rgba(235, 255, 245, 0.85)',
  textDim: 'rgba(155, 255, 201, 0.55)',
  white: '#effff7',
  cyan: '#7de9ff',
  amber: '#ffd27d',
  red: '#ff6f66',
  phosphor: '#9bffc9',
});

/** Trim accents are deliberately small: faction colour still owns the frame. */
const TRIM = Object.freeze({
  phosphor: Object.freeze({
    line: 'rgba(155, 255, 201, 0.82)',
    soft: 'rgba(155, 255, 201, 0.34)',
    fill: 'rgba(155, 255, 201, 0.16)',
  }),
  cyan: Object.freeze({
    line: 'rgba(125, 233, 255, 0.82)',
    soft: 'rgba(125, 233, 255, 0.34)',
    fill: 'rgba(125, 233, 255, 0.16)',
  }),
  amber: Object.freeze({
    line: 'rgba(255, 210, 125, 0.82)',
    soft: 'rgba(255, 210, 125, 0.34)',
    fill: 'rgba(255, 210, 125, 0.16)',
  }),
  ember: Object.freeze({
    line: 'rgba(255, 138, 107, 0.82)',
    soft: 'rgba(255, 138, 107, 0.34)',
    fill: 'rgba(255, 138, 107, 0.16)',
  }),
});

/** Card footprint in world pixels before the camera zoom is applied. */
export const UNIT_CARD_SIZE = Object.freeze({
  infantry: Object.freeze({ width: 44, height: 52 }),
  armor: Object.freeze({ width: 54, height: 45 }),
});

/** Cards stop shrinking at 0.55 so the lower zoom band stays legible. */
export const UNIT_CARD_ZOOM = Object.freeze({ min: 0.55, max: 1.35 });

const CARD_DEFS = [
  {
    id: 'command',
    index: '01',
    code: 'CMD/TRI',
    label: 'COMMAND',
    zh: '指挥',
    family: 'human',
    outlook: 'vertical',
    outer: 'crown',
    topMark: 'pennant',
    interior: 'orders',
    trim: 'phosphor',
    summary: '双肩切角 + 中央指挥凸台；内部为命令双轨与三道下压刻线。',
  },
  {
    id: 'support',
    index: '02',
    code: 'AUTO/BELT',
    label: 'SUPPORT',
    zh: '支援',
    family: 'human',
    outlook: 'vertical',
    outer: 'feed',
    topMark: 'belt',
    interior: 'belts',
    trim: 'amber',
    summary: '顶部双弹链进弹唇 + 底部深切角；内部为横向弹链行。',
  },
  {
    id: 'recon',
    index: '03',
    code: 'OPTICS/RNG',
    label: 'RECON',
    zh: '侦察',
    family: 'human',
    outlook: 'vertical',
    outer: 'optics',
    topMark: 'reticle',
    interior: 'ladder',
    trim: 'cyan',
    summary: '左上大斜切 + 右侧测距凹槽；内部为斜向观察线与距离梯。',
  },
  {
    id: 'armor',
    index: '04',
    code: 'HULL/LN',
    label: 'ARMOR',
    zh: '装甲',
    family: 'human',
    outlook: 'horizontal',
    outer: 'hull',
    topMark: 'sight',
    interior: 'turret',
    trim: 'amber',
    summary: '横向宽卡：车头斜鼻 + 底边履带齿；内部为炮塔环与炮管线。',
  },
  {
    id: 'militia',
    index: '05',
    code: 'ASH/RIFLE',
    label: 'MILITIA',
    zh: '民兵',
    family: 'ash',
    outlook: 'vertical',
    outer: 'ragged',
    topMark: 'slash',
    interior: 'scrap',
    trim: 'ember',
    summary: '四角不等切边 + 胶带刻痕；内部为刮擦短线与斜向补丁。',
  },
  {
    id: 'breacher',
    index: '06',
    code: 'ASH/BREACH',
    label: 'BREACHER',
    zh: '破门',
    family: 'ash',
    outlook: 'vertical',
    outer: 'bolted',
    topMark: 'wedge',
    interior: 'door',
    trim: 'ember',
    summary: '对称重切角 + 四角铆钉；内部为门板框、铰链与裂缝。',
  },
  {
    id: 'marksman',
    index: '07',
    code: 'ASH/MARK',
    label: 'MARKSMAN',
    zh: '射手',
    family: 'ash',
    outlook: 'vertical',
    outer: 'long',
    topMark: 'scope',
    interior: 'crosshair',
    trim: 'cyan',
    summary: '右肩长斜切 + 左下两脚架缺口；内部为贯通准星与测距刻线。',
  },
  {
    id: 'gunner',
    index: '08',
    code: 'ASH/AUTO',
    label: 'GUNNER',
    zh: '机枪',
    family: 'ash',
    outlook: 'vertical',
    outer: 'drum',
    topMark: 'burst',
    interior: 'shroud',
    trim: 'ember',
    summary: '右上供弹台阶 + 右下弹鼓豁口；内部为散热栅与弹鼓轮辐。',
  },
];

const freezeDef = (def) => Object.freeze({ ...def });

export const UNIT_CARD_VARIANTS = Object.freeze(CARD_DEFS.map(freezeDef));

export const UNIT_CARD_LIBRARY = Object.freeze(
  Object.fromEntries(UNIT_CARD_VARIANTS.map((def) => [def.id, def])),
);

export const UNIT_CARD_ORDER = Object.freeze(UNIT_CARD_VARIANTS.map((def) => def.id));

/** Type id is authoritative; tags keep H-01..H-04 readable even if data is sparse. */
export const CARD_TYPE_VARIANTS = Object.freeze({
  vale: 'command',
  rook: 'support',
  harrow: 'recon',
  badger: 'armor',
  ash_rifleman: 'militia',
  ash_leader: 'militia',
  ash_breacher: 'breacher',
  ash_marksman: 'marksman',
  ash_gunner: 'gunner',
  lark: 'support',
  lynx: 'recon',
  marten: 'command',
  ash_shieldbearer: 'armor',
  ash_lancer: 'marksman',
  ash_raider: 'militia',
  // Legacy rift-brood types still render through the ash-side silhouettes.
  riftclaw: 'militia',
  spitter: 'marksman',
  spawnling: 'militia',
});

export const CARD_TAG_VARIANTS = Object.freeze({
  'H-01': 'command',
  'H-02': 'support',
  'H-03': 'recon',
  'H-04': 'armor',
});

const CORPS_FALLBACK = Object.freeze({
  human: Object.freeze({
    command: 'command',
    assault: 'command',
    support: 'support',
    recon: 'recon',
    armor: 'armor',
  }),
  ash: Object.freeze({
    command: 'militia',
    assault: 'militia',
    support: 'gunner',
    recon: 'marksman',
    armor: 'armor',
    brood: 'militia',
    spitter: 'gunner',
    spawn: 'militia',
  }),
});

/**
 * Resolve the card variant for a unit.
 * Order: type id → known squad tag → kind/corps/side fallback.
 */
export function unitCardVariant(unit) {
  if (!unit) return 'command';
  const typeId =
    unit.typeId ?? unit.type?.id ?? unit.type?.typeId ?? unit.kindType ?? null;
  if (typeId && CARD_TYPE_VARIANTS[typeId]) return CARD_TYPE_VARIANTS[typeId];

  const tag = typeof unit.tag === 'string' ? unit.tag.toUpperCase() : null;
  if (tag && CARD_TAG_VARIANTS[tag]) return CARD_TAG_VARIANTS[tag];

  const kind = unit.kind ?? unit.type?.kind ?? 'infantry';
  const corps = unit.corps ?? unit.type?.corps ?? '';
  const human = unit.side === 'player' || unit.faction?.id === 'concord';
  if (kind === 'armor' || unit.vehicle) return 'armor';

  const fallback = human ? CORPS_FALLBACK.human : CORPS_FALLBACK.ash;
  return fallback[corps] ?? (human ? 'command' : 'militia');
}

/**
 * Geometry for one card, including the click hit-box used by the renderer.
 * The hit-box keeps the original plate margins: -5px horizontal, -7px above,
 * +9px below (all multiplied by the clamped card scale).
 */
export function unitCardMetrics(unit, base = { x: 0, y: 0 }, zoom = 1) {
  const variant = unitCardVariant(unit);
  const def = UNIT_CARD_LIBRARY[variant] ?? UNIT_CARD_LIBRARY.command;
  const outlook = def.outlook;
  const size = outlook === 'horizontal' ? UNIT_CARD_SIZE.armor : UNIT_CARD_SIZE.infantry;
  const rawZoom = Number.isFinite(zoom) ? zoom : 1;
  const scale = clamp(rawZoom, UNIT_CARD_ZOOM.min, UNIT_CARD_ZOOM.max);
  const width = size.width * scale;
  const height = size.height * scale;
  const left = base.x - width / 2;
  const top = base.y - height - 3 * scale;
  const bottom = top + height;

  return {
    variant,
    def,
    outlook,
    scale,
    width,
    height,
    left,
    top,
    bottom,
    hitBox: {
      x: left - 5 * scale,
      y: top - 7 * scale,
      w: width + 10 * scale,
      h: height + 16 * scale,
    },
  };
}

function paletteFor(unit, def) {
  const faction = unit?.faction ?? null;
  const fallback =
    def.family === 'human'
      ? { color: INK.phosphor, rgb: '155, 255, 201' }
      : { color: '#ff8a6b', rgb: '255, 138, 107' };
  const enemy = unit?.side === 'enemy';
  return {
    accent: faction?.color ?? fallback.color,
    rgb: faction?.rgb ?? fallback.rgb,
    mark: enemy ? 'ASH' : 'SOL',
  };
}

function trimOf(def) {
  return TRIM[def.trim] ?? TRIM.phosphor;
}

function pathFromPoints(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index][0], points[index][1]);
  }
  ctx.closePath();
}

function outerPoints(def, left, top, width, height, s) {
  const l = left;
  const t = top;
  const w = width;
  const h = height;
  const c = 3.3 * s;

  switch (def.outer) {
    case 'crown': {
      const tabW = Math.min(9.5 * s, w * 0.36);
      const rise = 2.6 * s;
      return [
        [l + c * 1.6, t],
        [l + w * 0.5 - tabW * 0.5, t],
        [l + w * 0.5 - tabW * 0.5, t - rise],
        [l + w * 0.5 + tabW * 0.5, t - rise],
        [l + w * 0.5 + tabW * 0.5, t],
        [l + w - c, t],
        [l + w, t + c],
        [l + w, t + h - c * 1.4],
        [l + w - c * 1.4, t + h],
        [l + c, t + h],
        [l, t + h - c * 1.4],
        [l, t + c * 1.4],
      ];
    }
    case 'feed': {
      const lip = 2.3 * s;
      const lipW = 4.4 * s;
      const x1 = l + w * 0.2;
      const x2 = l + w * 0.8 - lipW;
      return [
        [l + c, t],
        [x1, t],
        [x1, t - lip],
        [x1 + lipW, t - lip],
        [x1 + lipW, t],
        [x2, t],
        [x2, t - lip],
        [x2 + lipW, t - lip],
        [x2 + lipW, t],
        [l + w - c, t],
        [l + w, t + c],
        [l + w, t + h - c * 1.6],
        [l + w - c * 1.6, t + h],
        [l + c * 1.6, t + h],
        [l, t + h - c * 1.6],
        [l, t + c],
      ];
    }
    case 'optics': {
      const d = Math.min(9.5 * s, w * 0.3);
      const slot = 2.2 * s;
      return [
        [l + d, t],
        [l + w - c * 0.6, t],
        [l + w, t + c * 0.6],
        [l + w, t + h * 0.32],
        [l + w - slot, t + h * 0.32],
        [l + w - slot, t + h * 0.52],
        [l + w, t + h * 0.52],
        [l + w, t + h - c],
        [l + w - c, t + h],
        [l + c * 1.8, t + h],
        [l, t + h - c * 1.8],
        [l, t + d * 0.9],
      ];
    }
    case 'hull': {
      const tread = 2.2 * s;
      const right = l + w - c * 0.35;
      const leftB = l + c * 0.55;
      const seg = (right - leftB) / 3;
      const points = [
        [l + c * 1.2, t],
        [l + w * 0.66, t],
        [l + w * 0.8, t + c * 0.6],
        [l + w, t + c * 1.5],
        [l + w - c * 0.3, t + h * 0.52],
        [l + w - c * 0.3, t + h],
      ];
      for (let index = 0; index < 3; index += 1) {
        points.push([right - seg * (index + 0.5), t + h - tread]);
        points.push([right - seg * (index + 1), t + h]);
      }
      points.push(
        [l + c * 2, t + h],
        [l, t + h - c * 1.2],
        [l, t + c * 1.2],
        [l + c * 0.8, t],
      );
      return points;
    }
    case 'ragged':
      return [
        [l + c * 2.4, t],
        [l + w - c * 0.6, t],
        [l + w, t + c * 0.9],
        [l + w, t + h - c * 2.6],
        [l + w - c * 0.8, t + h],
        [l + c * 0.9, t + h],
        [l, t + h - c * 0.5],
        [l, t + c * 2.1],
        [l + c * 0.5, t],
      ];
    case 'bolted': {
      const chamfer = c * 1.35;
      return [
        [l + chamfer, t],
        [l + w - chamfer, t],
        [l + w, t + chamfer],
        [l + w, t + h - chamfer],
        [l + w - chamfer, t + h],
        [l + chamfer, t + h],
        [l, t + h - chamfer],
        [l, t + chamfer],
      ];
    }
    case 'long': {
      const d = 6.6 * s;
      return [
        [l + c, t],
        [l + w - d, t],
        [l + w, t + d * 0.9],
        [l + w, t + h - c * 1.2],
        [l + w - c * 0.9, t + h],
        [l + c * 2.6, t + h],
        [l + c * 1.4, t + h - 2.2 * s],
        [l + 2.2 * s, t + h - 2.2 * s],
        [l, t + h - c * 2.1],
        [l, t + c * 1.4],
      ];
    }
    case 'drum': {
      const portW = 3.6 * s;
      const portH = 1.8 * s;
      const bite = 7.6 * s;
      return [
        [l + c * 2.1, t],
        [l + w - portW - c * 1.3, t],
        [l + w - portW - c * 1.3, t - portH],
        [l + w - c * 1.3, t - portH],
        [l + w - c * 1.3, t],
        [l + w - c * 0.7, t],
        [l + w, t + c * 0.7],
        [l + w, t + h - bite],
        [l + w - bite, t + h - bite],
        [l + w - bite * 0.6, t + h],
        [l + c * 1.4, t + h],
        [l, t + h - c * 1.2],
        [l, t + c * 2.3],
        [l + c * 1.5, t],
      ];
    }
    default:
      return [
        [l + c, t],
        [l + w - c, t],
        [l + w, t + c],
        [l + w, t + h - c],
        [l + w - c, t + h],
        [l + c, t + h],
        [l, t + h - c],
        [l, t + c],
      ];
  }
}

function traceOuter(ctx, def, metrics) {
  const { left, top, width, height, scale } = metrics;
  pathFromPoints(ctx, outerPoints(def, left, top, width, height, scale));
}

function drawPlateStack(ctx, unit, metrics, def, palette, highlighted) {
  const { left, top, width, height, bottom, scale: s } = metrics;
  const hovered = Boolean(highlighted.hovered);

  for (let depth = 2; depth >= 0; depth -= 1) {
    ctx.save();
    ctx.translate(0, depth * 1.5 * s);
    traceOuter(ctx, def, metrics);
    if (depth === 0) {
      const fill = ctx.createLinearGradient(0, top, 0, bottom);
      fill.addColorStop(0, `rgba(${palette.rgb}, 0.3)`);
      fill.addColorStop(0.52, `rgba(${palette.rgb}, 0.1)`);
      fill.addColorStop(1, INK.faceBottom);
      ctx.fillStyle = fill;
    } else {
      ctx.fillStyle = depth === 2 ? INK.plateBack : INK.plateMid;
    }
    ctx.fill();
    if (depth === 0) {
      ctx.strokeStyle = hovered ? INK.white : palette.accent;
      ctx.lineWidth = hovered ? 1.6 : 1.1;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  traceOuter(ctx, def, metrics);
  ctx.strokeStyle = INK.hairline;
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();

  // Front face wash keeps the faction readable without flooding the map.
  ctx.save();
  traceOuter(ctx, def, metrics);
  ctx.clip();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(left, top - 6 * s, width, height + 12 * s);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawTopBand(ctx, def, metrics, accent, s) {
  const { left, top, width } = metrics;
  const h = Math.max(1.6, 2.6 * s);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  if (def.id === 'command') {
    ctx.fillRect(left, top, width * 0.42, h);
    ctx.fillRect(left + width * 0.58, top, width * 0.42, h);
  } else if (def.id === 'support') {
    for (let index = 0; index < 3; index += 1) {
      ctx.fillRect(left + width * (0.07 + index * 0.3), top, width * 0.16, h);
    }
  } else if (def.id === 'recon') {
    ctx.beginPath();
    ctx.moveTo(left + width * 0.06, top);
    ctx.lineTo(left + width * 0.94, top);
    ctx.lineTo(left + width * 0.94 - 5 * s, top + h);
    ctx.lineTo(left + width * 0.06 + 2 * s, top + h);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'armor') {
    ctx.fillRect(left, top, width * 0.34, h);
    ctx.fillRect(left + width * 0.66, top, width * 0.34, h);
  } else if (def.id === 'militia') {
    const segments = [0.06, 0.3, 0.56, 0.8];
    segments.forEach((start, index) => {
      ctx.fillRect(left + width * start, top, width * (index % 2 ? 0.1 : 0.14), h);
    });
  } else if (def.id === 'breacher') {
    ctx.fillRect(left + width * 0.08, top, width * 0.42, h * 1.5);
  } else if (def.id === 'marksman') {
    ctx.fillRect(left, top, width * 0.28, h);
    ctx.fillRect(left + width * 0.72, top, width * 0.28, h);
    ctx.fillRect(left + width * 0.3, top + h * 0.25, width * 0.4, h * 0.5);
  } else {
    for (let index = 0; index < 3; index += 1) {
      ctx.fillRect(left + width * (0.08 + index * 0.34), top, width * 0.2, h);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawScanlines(ctx, metrics, s) {
  const { left, top, width, height } = metrics;
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = INK.phosphor;
  const count = 6;
  for (let index = 1; index < count; index += 1) {
    ctx.fillRect(left, top + (height / count) * index, width, 1);
  }
  ctx.restore();
  // Inner registration ticks, common to the whole card family.
  const trim = TRIM.phosphor;
  const len = 3.2 * s;
  const inset = 2.4 * s;
  ctx.save();
  ctx.strokeStyle = trim.soft;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(0.5, 0.7 * s);
  const corners = [
    [left + inset, top + inset, 1, 1],
    [left + width - inset, top + inset, -1, 1],
    [left + inset, top + height - inset, 1, -1],
    [left + width - inset, top + height - inset, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInterior(ctx, def, metrics) {
  const { left, top, width, height, scale: s, bottom } = metrics;
  const trim = trimOf(def);
  const cx = left + width / 2;
  ctx.save();
  ctx.strokeStyle = trim.soft;
  ctx.fillStyle = trim.fill;
  ctx.lineWidth = Math.max(0.5, 0.7 * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.55;

  switch (def.interior) {
    case 'orders': {
      for (const side of [-1, 1]) {
        const railX = cx + side * width * 0.34;
        ctx.beginPath();
        ctx.moveTo(railX, top + height * 0.27);
        ctx.lineTo(railX, bottom - height * 0.3);
        ctx.stroke();
        for (let index = 0; index < 5; index += 1) {
          const y = top + height * (0.3 + index * 0.1);
          ctx.beginPath();
          ctx.moveTo(railX, y);
          ctx.lineTo(railX - side * 2.2 * s, y);
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.moveTo(cx - 3.4 * s, top + height * 0.66);
      ctx.lineTo(cx, top + height * 0.62);
      ctx.lineTo(cx + 3.4 * s, top + height * 0.66);
      ctx.stroke();
      break;
    }
    case 'belts': {
      for (const ratio of [0.27, 0.58]) {
        const y = top + height * ratio;
        for (let index = 0; index < 5; index += 1) {
          const x = left + width * (0.07 + index * 0.2);
          ctx.fillRect(x, y, width * 0.11, Math.max(0.8, 1.2 * s));
        }
      }
      break;
    }
    case 'ladder': {
      ctx.beginPath();
      ctx.moveTo(left + 3.4 * s, bottom - height * 0.28);
      ctx.lineTo(left + width - 3.4 * s, top + height * 0.3);
      ctx.stroke();
      for (let index = 0; index < 5; index += 1) {
        const y = top + height * (0.26 + index * 0.1);
        ctx.beginPath();
        ctx.moveTo(left + 2.2 * s, y);
        ctx.lineTo(left + 2.2 * s + (index % 2 ? 2.6 : 4.2) * s, y);
        ctx.stroke();
      }
      break;
    }
    case 'turret': {
      const ringX = left + width * 0.42;
      const ringY = top + height * 0.46;
      ctx.beginPath();
      ctx.arc(ringX, ringY, height * 0.19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ringX, ringY - height * 0.19);
      ctx.lineTo(ringX, ringY + height * 0.19);
      ctx.moveTo(ringX - height * 0.19, ringY);
      ctx.lineTo(ringX + height * 0.19, ringY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ringX + height * 0.19, ringY - 1.4 * s);
      ctx.lineTo(left + width - 5 * s, ringY - 1.4 * s);
      ctx.moveTo(ringX + height * 0.19, ringY + 1.4 * s);
      ctx.lineTo(left + width - 8 * s, ringY + 1.4 * s);
      ctx.stroke();
      ctx.strokeRect(left + width * 0.1, top + height * 0.34, 4.6 * s, 3.4 * s);
      break;
    }
    case 'scrap': {
      const scratches = [
        [left + 5 * s, top + 19 * s, left + 10 * s, top + 24 * s],
        [left + width - 5 * s, top + 18 * s, left + width - 10 * s, top + 23 * s],
        [left + 6 * s, bottom - 25 * s, left + 12 * s, bottom - 20 * s],
        [left + width - 6 * s, bottom - 24 * s, left + width - 13 * s, bottom - 19 * s],
      ];
      for (const [x1, y1, x2, y2] of scratches) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, top + height * 0.72);
      ctx.lineTo(cx + 7 * s, top + height * 0.66);
      ctx.stroke();
      break;
    }
    case 'door': {
      ctx.strokeRect(left + 7 * s, top + 16 * s, width - 14 * s, height * 0.36);
      for (let index = 0; index < 3; index += 1) {
        const y = top + 19 * s + index * 4.4 * s;
        ctx.beginPath();
        ctx.moveTo(left + 7 * s, y);
        ctx.lineTo(left + 10 * s, y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx + 3 * s, top + height * 0.55);
      ctx.lineTo(cx - 2 * s, top + height * 0.62);
      ctx.lineTo(cx + 2.6 * s, top + height * 0.68);
      ctx.stroke();
      break;
    }
    case 'crosshair': {
      ctx.beginPath();
      ctx.moveTo(cx, top + height * 0.24);
      ctx.lineTo(cx, bottom - height * 0.2);
      ctx.moveTo(cx, top + height * 0.4);
      ctx.lineTo(cx - 16 * s, top + height * 0.4);
      ctx.moveTo(cx, top + height * 0.4);
      ctx.lineTo(cx + 16 * s, top + height * 0.4);
      ctx.stroke();
      for (let index = 0; index < 5; index += 1) {
        const y = top + height * (0.28 + index * 0.09);
        ctx.beginPath();
        ctx.moveTo(left + 2.4 * s, y);
        ctx.lineTo(left + 2.4 * s + (index % 2 ? 2.4 : 4.4) * s, y);
        ctx.stroke();
      }
      break;
    }
    case 'shroud':
    default: {
      for (let row = 0; row < 4; row += 1) {
        const y = top + height * (0.26 + row * 0.07);
        ctx.beginPath();
        ctx.moveTo(left + 4 * s, y);
        ctx.lineTo(left + 11 * s, y);
        ctx.moveTo(left + width - 11 * s, y);
        ctx.lineTo(left + width - 4 * s, y);
        ctx.stroke();
      }
      const drumX = left + width - 8 * s;
      const drumY = bottom - 11 * s;
      ctx.beginPath();
      ctx.arc(drumX, drumY, 5.2 * s, 0, Math.PI * 2);
      ctx.stroke();
      for (let index = 0; index < 4; index += 1) {
        const angle = (Math.PI / 4) * index;
        ctx.beginPath();
        ctx.moveTo(drumX - Math.cos(angle) * 5.2 * s, drumY - Math.sin(angle) * 5.2 * s);
        ctx.lineTo(drumX + Math.cos(angle) * 5.2 * s, drumY + Math.sin(angle) * 5.2 * s);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

function drawTopMarker(ctx, def, metrics, highlighted) {
  const { left, top, width, scale: s } = metrics;
  const trim = trimOf(def);
  const cx = left + width / 2;
  ctx.save();
  ctx.strokeStyle = trim.line;
  ctx.fillStyle = trim.soft;
  ctx.lineWidth = Math.max(0.6, 0.9 * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = highlighted.hovered ? 1 : 0.9;

  switch (def.topMark) {
    case 'pennant': {
      ctx.beginPath();
      ctx.moveTo(cx, top - 2.2 * s);
      ctx.lineTo(cx, top + 4.4 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, top - 2.2 * s);
      ctx.lineTo(cx + 5 * s, top - 1.4 * s);
      ctx.lineTo(cx, top - 0.4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (let index = 0; index < 2; index += 1) {
        const y = top + 5.6 * s + index * 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(cx - 2.6 * s, y);
        ctx.lineTo(cx, y + 1.6 * s);
        ctx.lineTo(cx + 2.6 * s, y);
        ctx.stroke();
      }
      break;
    }
    case 'belt': {
      for (let index = 0; index < 3; index += 1) {
        const x = cx - 5.4 * s + index * 4.4 * s;
        ctx.strokeRect(x, top - 3.6 * s, 3.2 * s, 2.8 * s);
        if (index < 2) {
          ctx.beginPath();
          ctx.moveTo(x + 3.2 * s, top - 2.2 * s);
          ctx.lineTo(x + 4.4 * s, top - 2.2 * s);
          ctx.stroke();
        }
      }
      break;
    }
    case 'reticle': {
      ctx.beginPath();
      ctx.arc(cx, top - 2.2 * s, 2.7 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4.4 * s, top - 2.2 * s);
      ctx.lineTo(cx + 4.4 * s, top - 2.2 * s);
      ctx.moveTo(cx, top - 5.4 * s);
      ctx.lineTo(cx, top + 0.6 * s);
      ctx.stroke();
      break;
    }
    case 'sight': {
      ctx.fillRect(cx - 3.8 * s, top - 3.8 * s, 7.6 * s, 2 * s);
      ctx.beginPath();
      ctx.moveTo(cx - 6.4 * s, top - 3.8 * s);
      ctx.lineTo(cx - 6.4 * s, top - 0.6 * s);
      ctx.moveTo(cx + 6.4 * s, top - 3.8 * s);
      ctx.lineTo(cx + 6.4 * s, top - 0.6 * s);
      ctx.stroke();
      ctx.fillStyle = trim.line;
      ctx.fillRect(cx - 6.4 * s, top - 1.8 * s, 1.6 * s, 1.6 * s);
      ctx.fillRect(cx + 4.8 * s, top - 1.8 * s, 1.6 * s, 1.6 * s);
      break;
    }
    case 'slash': {
      ctx.beginPath();
      ctx.moveTo(cx - 4.8 * s, top - 4.4 * s);
      ctx.lineTo(cx - 0.2 * s, top - 0.2 * s);
      ctx.moveTo(cx - 1.2 * s, top - 4.6 * s);
      ctx.lineTo(cx + 3.4 * s, top - 0.4 * s);
      ctx.moveTo(cx + 4.6 * s, top - 3.2 * s);
      ctx.lineTo(cx + 6.6 * s, top - 1 * s);
      ctx.stroke();
      break;
    }
    case 'wedge': {
      ctx.beginPath();
      ctx.moveTo(cx - 4.2 * s, top - 0.4 * s);
      ctx.lineTo(cx, top - 5.2 * s);
      ctx.lineTo(cx + 4.2 * s, top - 0.4 * s);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, top - 4.4 * s);
      ctx.lineTo(cx, top - 0.6 * s);
      ctx.moveTo(cx - 2.6 * s, top - 0.4 * s);
      ctx.lineTo(cx + 2.6 * s, top - 0.4 * s);
      ctx.stroke();
      break;
    }
    case 'scope': {
      ctx.beginPath();
      ctx.moveTo(cx, top - 5.4 * s);
      ctx.lineTo(cx + 2.8 * s, top - 2.6 * s);
      ctx.lineTo(cx, top + 0.2 * s);
      ctx.lineTo(cx - 2.8 * s, top - 2.6 * s);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, top - 2.6 * s);
      ctx.lineTo(cx + 8 * s, top - 2.6 * s);
      ctx.stroke();
      for (let index = 0; index < 3; index += 1) {
        const x = cx + (4.6 + index * 1.4) * s;
        ctx.beginPath();
        ctx.moveTo(x, top - 3.6 * s);
        ctx.lineTo(x, top - 1.6 * s);
        ctx.stroke();
      }
      break;
    }
    case 'burst':
    default: {
      for (let index = 0; index < 3; index += 1) {
        const height = (1.8 + index * 1.5) * s;
        const x = cx - 4.6 * s + index * 3.4 * s;
        ctx.beginPath();
        ctx.moveTo(x, top - 0.4 * s);
        ctx.lineTo(x, top - 0.4 * s - height);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx + 6.6 * s, top - 2.2 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function setFont(ctx, weight, size, family) {
  ctx.font = `${weight} ${size.toFixed(2)}px ${family}`;
}

function fitFontSize(ctx, text, maxWidth, preferred, minimum, weight, family) {
  let size = preferred;
  setFont(ctx, weight, size, family);
  let width = ctx.measureText(text).width;
  while (width > maxWidth && size > minimum) {
    size = Math.max(minimum, size - 0.35);
    setFont(ctx, weight, size, family);
    width = ctx.measureText(text).width;
  }
  return size;
}

function textSizes(scale) {
  return {
    tag: Math.max(5.4, 6.8 * scale),
    name: Math.max(6.1, 7.3 * scale),
    status: Math.max(4.9, 5.4 * scale),
    shield: Math.max(4.6, 5.2 * scale),
    cooldown: Math.max(4.6, 5.5 * scale),
  };
}

function drawTag(ctx, unit, metrics, accent, sizes) {
  const { left, top, width, scale: s } = metrics;
  const tag = typeof unit.tag === 'string' && unit.tag ? unit.tag : 'UNIT';
  const maxWidth = Math.max(width * 0.5, width * 0.56 - 2 * s);
  fitFontSize(ctx, tag, maxWidth, sizes.tag, 4.6, 600, FONT_MONO);
  ctx.save();
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, left + 4 * s, top + 8.2 * s);
  ctx.restore();
}

function drawSideMarker(ctx, unit, metrics, accent, sizes) {
  const { left, top, width, scale: s } = metrics;
  ctx.save();
  if (unit.side === 'player') {
    for (let index = 0; index < 2; index += 1) {
      const px = left + width - 5 * s - index * 5 * s;
      const py = top + 5.5 * s;
      ctx.fillStyle = unit.ap > index ? accent : 'rgba(155, 255, 201, 0.14)';
      ctx.fillRect(px, py, 3.2 * s, 3.2 * s);
    }
  } else {
    ctx.strokeStyle = 'rgba(255, 111, 102, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left + width - 8 * s, top + 5 * s);
    ctx.lineTo(left + width - 4 * s, top + 9 * s);
    ctx.lineTo(left + width - 8 * s, top + 13 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 138, 107, 0.9)';
    fitFontSize(ctx, 'ASH', width * 0.3, sizes.shield, 4.2, 600, FONT_MONO);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('ASH', left + width - 3 * s, top + 16 * s);
  }
  ctx.restore();
}

function drawName(ctx, unit, metrics, sizes) {
  const { bottom, scale: s } = metrics;
  if (typeof unit.name !== 'string' || !unit.name) return;
  const name = unit.name;
  const centerX = metrics.left + metrics.width / 2;
  fitFontSize(ctx, name, metrics.width - 6 * s, sizes.name, 4.4, 500, FONT_CN);
  ctx.save();
  ctx.fillStyle = INK.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, centerX, bottom - 14 * s);
  ctx.restore();
}

function drawHpBar(ctx, unit, metrics, accent) {
  const { left, bottom, width, scale: s } = metrics;
  const hpRatio = clamp(
    unit.maxHp > 0 ? unit.hp / unit.maxHp : 0,
    0,
    1,
  );
  const barX = left + 4 * s;
  const barY = bottom - 8.5 * s;
  const barW = width - 8 * s;
  const barH = Math.max(2.4, 3.2 * s);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = hpRatio < 0.3 && unit.side === 'player' ? INK.red : accent;
  ctx.fillRect(barX, barY, barW * hpRatio, barH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(barX, barY, barW, barH);
  // Segment ticks keep the bar reading as instrumentation, not a plain fill.
  ctx.strokeStyle = 'rgba(3, 12, 9, 0.8)';
  ctx.lineWidth = Math.max(0.5, 0.8 * s);
  for (let index = 1; index < 4; index += 1) {
    const x = barX + (barW / 4) * index;
    ctx.beginPath();
    ctx.moveTo(x, barY);
    ctx.lineTo(x, barY + barH);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShield(ctx, unit, metrics, sizes) {
  if (!(unit.shield > 0)) return;
  const { left, top, bottom, width, scale: s } = metrics;
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 233, 255, 0.78)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 2 * s, top - 2 * s, width + 4 * s, bottom - top + 4 * s);
  ctx.fillStyle = INK.cyan;
  setFont(ctx, 600, sizes.shield, FONT_MONO);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SH ${unit.shield}`, left + width - 3 * s, bottom - 2.6 * s);
  ctx.restore();
}

function drawMark(ctx, unit, metrics) {
  if (!(unit.marked > 0)) return;
  const { left, top, width, height, scale: s } = metrics;
  ctx.save();
  ctx.strokeStyle = INK.amber;
  ctx.lineWidth = 1;
  ctx.setLineDash([3 * s, 3 * s]);
  ctx.globalAlpha = 0.8;
  ctx.strokeRect(left - 3 * s, top - 3 * s, width + 6 * s, height + 6 * s);
  ctx.setLineDash([]);
  const mx = left + width + 5 * s;
  const my = top + height * 0.45;
  ctx.beginPath();
  ctx.arc(mx, my, 3.2 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mx - 4.8 * s, my);
  ctx.lineTo(mx + 4.8 * s, my);
  ctx.moveTo(mx, my - 4.8 * s);
  ctx.lineTo(mx, my + 4.8 * s);
  ctx.stroke();
  ctx.restore();
}

function drawStatus(ctx, unit, metrics, sizes) {
  const { left, top, scale: s } = metrics;
  const tags = [];
  if (unit.overwatch) tags.push(['OVR', INK.cyan]);
  if (unit.braced) tags.push(['BRC', INK.phosphor]);
  if (unit.suppressed > 0) tags.push([`SUP${unit.suppressed}`, INK.red]);
  if (unit.side === 'player' && unit.morale != null && unit.morale < 50) {
    tags.push([
      unit.morale < 25 ? 'MOR·PIN' : 'MOR·SHK',
      unit.morale < 25 ? INK.red : INK.amber,
    ]);
  }
  if (!tags.length) return;
  const label = tags.map(([text]) => text).join(' · ');
  const size = sizes.status;
  setFont(ctx, 600, size, FONT_MONO);
  const boxH = Math.max(7.5 * s, size * 1.55);
  const boxW = ctx.measureText(label).width + 6 * s;
  const boxY = top - 6 * s - boxH;
  ctx.save();
  ctx.fillStyle = 'rgba(2, 9, 7, 0.86)';
  ctx.fillRect(left, boxY, boxW, boxH);
  ctx.strokeStyle = tags[0][1];
  ctx.globalAlpha = 0.7;
  ctx.strokeRect(left, boxY, boxW, boxH);
  ctx.globalAlpha = 1;
  ctx.fillStyle = tags[0][1];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, left + 3 * s, boxY + boxH / 2);
  ctx.restore();
}

function drawCooldown(ctx, unit, metrics, sizes) {
  if (!unit.ability || !(unit.cooldown > 0)) return;
  const { left, bottom, scale: s } = metrics;
  const cx = left + 2 * s;
  const cy = bottom - 2 * s;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 9, 0.85)';
  ctx.strokeStyle = 'rgba(255, 210, 125, 0.6)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK.amber;
  setFont(ctx, 600, sizes.cooldown, FONT_MONO);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(unit.cooldown), cx, cy);
  ctx.restore();
}

const isAshUnit = (unit) => {
  const typeId = typeof unit.typeId === 'string' ? unit.typeId : '';
  return /^ash_/i.test(typeId) || unit.faction?.code === 'ASH';
};

/**
 * Angular Ash Front silhouettes, drawn in a normalised [-1, 1] square. They
 * share the card interior stage with the renderer glyph but stay independent
 * of it so `unitCards.js` still renders a complete card on its own.
 */
function drawAshEmblem(ctx, unit, def, metrics) {
  const { left, top, width, height } = metrics;
  const cx = left + width / 2;
  const cy = top + height * 0.43;
  const stageW = width * 0.62;
  const stageH = height * 0.35;
  const color = unit.faction?.color ?? INK.red;
  const rgb = unit.faction?.rgb ?? '255, 122, 96';
  const typeId = typeof unit.typeId === 'string' ? unit.typeId : '';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(stageW / 2, stageH / 2);
  ctx.lineWidth = 0.07;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = `rgba(${rgb}, 0.18)`;

  const head = () => {
    ctx.beginPath();
    ctx.moveTo(-0.18, -0.6);
    ctx.lineTo(0.04, -0.72);
    ctx.lineTo(0.2, -0.5);
    ctx.lineTo(0.02, -0.32);
    ctx.lineTo(-0.18, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-0.36, 0.36);
    ctx.lineTo(-0.28, -0.2);
    ctx.lineTo(0.04, -0.3);
    ctx.lineTo(0.3, 0.02);
    ctx.lineTo(0.22, 0.42);
    ctx.lineTo(-0.2, 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  if (typeId === 'ash_breacher') {
    // Door-breacher: ribbed shotgun and a breaching wedge.
    torso();
    head();
    ctx.beginPath();
    ctx.moveTo(-0.32, 0.36);
    ctx.lineTo(-0.86, 0.34);
    ctx.lineTo(-0.6, 0.06);
    ctx.lineTo(-0.32, 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.11;
    ctx.beginPath();
    ctx.moveTo(-0.3, 0.02);
    ctx.lineTo(0.94, -0.16);
    ctx.stroke();
    ctx.lineWidth = 0.06;
    for (const rib of [0.14, 0.3, 0.46]) {
      ctx.beginPath();
      ctx.moveTo(rib, -0.03);
      ctx.lineTo(rib + 0.03, 0.12);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-0.04, 0.14);
    ctx.lineTo(0.2, 0.2);
    ctx.stroke();
  } else if (typeId === 'ash_gunner') {
    // Gunner: thick LMG, drum shroud and deployed bipod.
    torso();
    head();
    ctx.beginPath();
    ctx.arc(0.46, -0.04, 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(0.02, -0.02);
    ctx.lineTo(1.0, -0.14);
    ctx.stroke();
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.moveTo(0.52, 0.06);
    ctx.lineTo(0.66, 0.46);
    ctx.moveTo(0.52, 0.06);
    ctx.lineTo(0.4, 0.46);
    ctx.moveTo(-0.12, 0.16);
    ctx.lineTo(0.16, 0.1);
    ctx.stroke();
  } else if (typeId === 'ash_marksman') {
    // Marksman: crouched spotter profile with an extra-long scoped rifle.
    head();
    ctx.beginPath();
    ctx.moveTo(-0.46, 0.42);
    ctx.lineTo(-0.38, 0.02);
    ctx.lineTo(-0.04, -0.16);
    ctx.lineTo(0.18, 0.24);
    ctx.lineTo(0.06, 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.moveTo(-0.4, 0.06);
    ctx.lineTo(1.0, -0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(0.14, -0.42, 0.22, 0.09);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.54, -0.02);
    ctx.lineTo(0.66, 0.4);
    ctx.moveTo(0.54, -0.02);
    ctx.lineTo(0.42, 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.82, -0.26, 0.05, 0, Math.PI * 2);
    ctx.stroke();
  } else if (typeId === 'ash_leader') {
    // Cell leader: the rifleman base plus a command antenna and chevron.
    torso();
    head();
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(-0.04, 0.1);
    ctx.lineTo(0.9, -0.2);
    ctx.stroke();
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.06, -0.7);
    ctx.lineTo(0.06, -0.96);
    ctx.moveTo(0.06, -0.96);
    ctx.lineTo(0.32, -0.88);
    ctx.moveTo(0.06, -0.96);
    ctx.lineTo(-0.2, -0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.4, 0.02);
    ctx.lineTo(0.28, 0.12);
    ctx.lineTo(0.4, 0.22);
    ctx.stroke();
  } else {
    // Rifleman: broken-line helmet, slung rifle, scrap scratches.
    torso();
    head();
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(-0.06, 0.12);
    ctx.lineTo(0.92, -0.2);
    ctx.stroke();
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.32, -0.03);
    ctx.lineTo(0.28, 0.16);
    ctx.moveTo(-0.34, -0.1);
    ctx.lineTo(-0.22, -0.02);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw one full unit card.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} unit battle unit (uses typeId/tag/side/faction/hp/ap/...)
 * @param {{x:number,y:number}} base projected ground point of the unit
 * @param {number} now animation clock in milliseconds
 * @param {object} [options]
 *   zoom, metrics, selected, inspected, hovered,
 *   drawGlyph(ctx, unit, cx, cy, width, height)
 * @returns {object|null} card metrics (including `hitBox`)
 */
export function drawUnitPlate(ctx, unit, base, now = 0, options = {}) {
  if (!ctx || !unit) return null;
  const metrics =
    options.metrics ?? unitCardMetrics(unit, base, options.zoom ?? 1);
  const def = metrics.def;
  const s = metrics.scale;
  const palette = paletteFor(unit, def);
  const sizes = textSizes(s);
  const highlighted = {
    selected: Boolean(options.selected),
    inspected: Boolean(options.inspected),
    hovered: Boolean(options.hovered),
  };
  const pulse = 0.5 + Math.sin((Number.isFinite(now) ? now : 0) * 0.006) * 0.5;
  const glyph =
    typeof options.drawGlyph === 'function' ? options.drawGlyph : null;

  ctx.save();

  drawPlateStack(ctx, unit, metrics, def, palette, highlighted);

  ctx.save();
  traceOuter(ctx, def, metrics);
  ctx.clip();
  drawTopBand(ctx, def, metrics, palette.accent, s);
  drawScanlines(ctx, metrics, s);
  drawInterior(ctx, def, metrics);
  ctx.restore();

  const spriteDrawn = drawUnitSprite(
    ctx,
    unit,
    unitSpriteStage(metrics),
    {
      selected: highlighted.selected,
      inspected: highlighted.inspected,
      marked: unit.marked > 0,
      suppressed: unit.suppressed > 0,
    },
    now,
  );

  if (!spriteDrawn && isAshUnit(unit)) {
    drawAshEmblem(ctx, unit, def, metrics);
  } else if (!spriteDrawn && glyph) {
    ctx.save();
    glyph(
      ctx,
      unit,
      metrics.left + metrics.width / 2,
      metrics.top + metrics.height * 0.43,
      metrics.width * 0.62,
      metrics.height * 0.35,
    );
    ctx.restore();
  }

  drawTopMarker(ctx, def, metrics, highlighted);
  drawTag(ctx, unit, metrics, palette.accent, sizes);
  drawSideMarker(ctx, unit, metrics, palette.accent, sizes);
  drawName(ctx, unit, metrics, sizes);
  drawHpBar(ctx, unit, metrics, palette.accent);
  drawCooldown(ctx, unit, metrics, sizes);
  drawShield(ctx, unit, metrics, sizes);
  drawMark(ctx, unit, metrics);
  drawStatus(ctx, unit, metrics, sizes);

  if (highlighted.selected || highlighted.inspected) {
    ctx.save();
    ctx.globalAlpha = 0.35 + pulse * 0.35;
    ctx.strokeStyle = highlighted.selected ? palette.accent : INK.cyan;
    ctx.lineWidth = 1;
    const inset = 2.4 * s;
    traceOuter(ctx, def, {
      ...metrics,
      left: metrics.left + inset,
      top: metrics.top + inset,
      width: metrics.width - inset * 2,
      height: metrics.height - inset * 2,
    });
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return metrics;
}

export default UNIT_CARD_LIBRARY;
