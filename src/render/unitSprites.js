/**
 * BLACK RELAY — field unit icon registry.
 *
 * The art is a set of 100 x 100 stencilled helmets. This module owns the
 * catalogue, id resolution and the small canvas adapter used by the unit
 * cards; the glyph geometry itself lives in unitGlyphs.js.
 */

import { UNIT_GLYPHS } from './unitGlyphs.js';

const INK = '#f1f1eb';
const TAU = Math.PI * 2;

const freeze = (value) => Object.freeze(value);

const META = [
  {
    id: 'vale',
    name: '凯恩',
    callsign: 'VALE',
    role: '队长 / 步枪手',
    family: 'concord',
    gear: '棱角指挥盔 / 短波天线',
  },
  {
    id: 'rook',
    name: '罗克',
    callsign: 'ROOK',
    role: '机枪手',
    family: 'concord',
    gear: '重型护耳盔 / 弹链供弹',
  },
  {
    id: 'harrow',
    name: '哈罗',
    callsign: 'HARROW',
    role: '精确射手',
    family: 'concord',
    gear: '兜帽 / 单缝目镜',
  },
  {
    id: 'badger',
    name: '诺克斯',
    callsign: 'KNOX',
    role: '轻装甲火力组长',
    family: 'concord',
    gear: '獾式 4×4 / 25mm 机炮',
  },
  {
    id: 'lark',
    name: '拉克',
    callsign: 'LARK',
    role: '护盾工程兵',
    family: 'concord',
    gear: '工程硬盔 / 护盾发生器',
  },
  {
    id: 'lynx',
    name: '林克斯',
    callsign: 'LYNX',
    role: '相位侦察兵',
    family: 'concord',
    gear: '长天线盔 / 单目传感器',
  },
  {
    id: 'marten',
    name: '马丁',
    callsign: 'MARTEN',
    role: '近距突击兵',
    family: 'concord',
    gear: '宽檐盔 / 骷髅面甲',
  },
  {
    id: 'ash_rifleman',
    name: '灰烬步枪手',
    callsign: 'ASH RIFLE',
    role: '恐怖组织步枪手',
    family: 'ashfront',
    gear: '兜帽 / 双滤罐防毒面',
  },
  {
    id: 'ash_gunner',
    name: '灰烬机枪手',
    callsign: 'ASH GUNNER',
    role: '恐怖组织机枪手',
    family: 'ashfront',
    gear: '重型盔 / 弹鼓供弹',
  },
  {
    id: 'ash_breacher',
    name: '灰烬破门手',
    callsign: 'ASH BREACHER',
    role: '恐怖组织破门手',
    family: 'ashfront',
    gear: '面笼重盔 / 冲角肩甲',
  },
  {
    id: 'ash_marksman',
    name: '灰烬精确射手',
    callsign: 'ASH MARKSMAN',
    role: '恐怖组织精确射手',
    family: 'ashfront',
    gear: '长纱罩 / 单筒瞄具',
  },
  {
    id: 'ash_leader',
    name: '灰烬现场指挥',
    callsign: 'ASH LEADER',
    role: '恐怖组织现场指挥',
    family: 'ashfront',
    gear: '双角盔 / 高冠',
  },
  {
    id: 'ash_shieldbearer',
    name: '灰烬盾卫',
    callsign: 'ASH SHIELD',
    role: '恐怖组织盾卫',
    family: 'ashfront',
    gear: '塔盾 / 观察缝',
  },
  {
    id: 'ash_lancer',
    name: '灰烬破甲手',
    callsign: 'ASH LANCE',
    role: '恐怖组织反装甲手',
    family: 'ashfront',
    gear: '长檐盔 / 肩扛发射管',
  },
  {
    id: 'ash_raider',
    name: '灰烬掠袭者',
    callsign: 'ASH RAIDER',
    role: '恐怖组织掠袭者',
    family: 'ashfront',
    gear: '风镜 / 蒙面巾',
  },
  {
    id: 'riftclaw',
    name: '裂爪兽',
    callsign: 'RIFTCLAW',
    role: '裂隙虫群突击体',
    family: 'brood',
    gear: '甲壳头冠 / 双颚',
  },
  {
    id: 'spitter',
    name: '孢射兽',
    callsign: 'SPITTER',
    role: '裂隙虫群炮击体',
    family: 'brood',
    gear: '颅囊 / 三眼',
  },
  {
    id: 'spawnling',
    name: '幼体',
    callsign: 'SPAWNLING',
    role: '裂隙虫群炮灰',
    family: 'brood',
    gear: '巨口 / 前肢',
  },
];

export const UNIT_SPRITE_GROUPS = freeze([
  freeze({
    id: 'concord',
    english: 'CONCORD',
    label: '太阳系协约',
    color: '#9bffc9',
    ids: freeze(META.filter((entry) => entry.family === 'concord').map((entry) => entry.id)),
  }),
  freeze({
    id: 'ashfront',
    english: 'ASH FRONT',
    label: '灰烬阵线',
    color: '#ff8a6b',
    ids: freeze(META.filter((entry) => entry.family === 'ashfront').map((entry) => entry.id)),
  }),
  freeze({
    id: 'brood',
    english: 'RIFT BROOD',
    label: '裂隙虫群',
    color: '#ff6f66',
    ids: freeze(META.filter((entry) => entry.family === 'brood').map((entry) => entry.id)),
  }),
]);

export const UNIT_SPRITE_LIBRARY = freeze(
  Object.fromEntries(
    META.map((entry) => [
      entry.id,
      freeze({
        id: entry.id,
        name: entry.name,
        callsign: entry.callsign,
        role: entry.role,
        family: entry.family,
        gear: entry.gear,
        tags: freeze([entry.family === 'concord' ? '协约' : entry.family === 'ashfront' ? '灰烬' : '虫群', entry.role]),
      }),
    ]),
  ),
);

export const UNIT_SPRITE_IDS = freeze(META.map((entry) => entry.id));

export const UNIT_SPRITE_DEFAULT_STAGE = freeze({
  cx: 0,
  cy: 0,
  width: 100,
  height: 100,
});

const TYPE_FALLBACK = freeze({
  concord: 'vale',
  ashfront: 'ash_rifleman',
  brood: 'riftclaw',
});

const ART = freeze(
  Object.fromEntries(
    META.map((entry) => [
      entry.id,
      (ctx) => {
        const draw = UNIT_GLYPHS[entry.id];
        if (!draw) return;
        ctx.save();
        ctx.fillStyle = INK;
        draw(ctx);
        ctx.restore();
      },
    ]),
  ),
);

export function unitSpriteId(unit) {
  if (!unit) return null;
  if (unit.objective) return null;
  const id = unit.typeId ?? unit.type?.id;
  if (typeof id === 'string' && UNIT_SPRITE_LIBRARY[id]) return id;
  const family =
    typeof unit.faction === 'string'
      ? unit.faction.toLowerCase()
      : unit.faction?.id ?? unit.faction?.code?.toLowerCase();
  if (family === 'ash' || family === 'ashfront') return TYPE_FALLBACK.ashfront;
  if (family === 'brd' || family === 'brood') return TYPE_FALLBACK.brood;
  if (family === 'sol' || family === 'concord') return TYPE_FALLBACK.concord;
  if (unit.side === 'enemy') return TYPE_FALLBACK.ashfront;
  return TYPE_FALLBACK.concord;
}

export function unitSpriteStage(metrics = {}) {
  const width = Number.isFinite(metrics.width) ? metrics.width : 44;
  const height = Number.isFinite(metrics.height) ? metrics.height : 52;
  const left = Number.isFinite(metrics.left) ? metrics.left : 0;
  const top = Number.isFinite(metrics.top) ? metrics.top : 0;
  const size = Math.max(1, Math.min(width * 0.8, height * 0.64));
  return {
    cx: left + width / 2,
    cy: top + height * 0.44,
    width: size,
    height: size,
  };
}

export function unitSpritePlan(idOrUnit) {
  const id = typeof idOrUnit === 'string' ? idOrUnit : unitSpriteId(idOrUnit);
  const entry = UNIT_SPRITE_LIBRARY[id];
  if (!entry) return [];
  return [{ id, family: entry.family, gear: entry.gear }];
}

export function drawUnitSprite(ctx, unit, stage, state = {}, now = 0) {
  if (!ctx || !unit || !stage) return false;
  const id = unitSpriteId(unit);
  if (!id) return false;
  return drawUnitSpriteById(ctx, id, stage, state, now, unit.faction);
}

export function drawUnitSpriteById(ctx, id, stage, state = {}, now = 0, faction = null) {
  if (!ctx || !id || !UNIT_SPRITE_LIBRARY[id] || !stage) return false;
  const draw = ART[id];
  if (!draw) return false;
  const size = Math.min(stage.width, stage.height);
  if (!Number.isFinite(size) || size <= 0) return false;
  const scale = size / 100;
  const left = stage.cx - size / 2;
  const top = stage.cy - size / 2;

  ctx.save();
  ctx.translate(left, top);
  ctx.scale(scale, scale);

  if (state.selected) {
    ctx.beginPath();
    ctx.arc(50, 50, 47, 0, TAU);
    ctx.fillStyle = 'rgba(155, 255, 201, 0.1)';
    ctx.fill();
  }

  draw(ctx);

  if (state.hovered) {
    ctx.beginPath();
    ctx.arc(50, 50, 48, 0, TAU);
    ctx.strokeStyle = 'rgba(241, 241, 235, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  const family = UNIT_SPRITE_LIBRARY[id].family;
  const accent =
    faction === 'ashfront' || faction === 'ash' || family === 'ashfront'
      ? '#ff8a6b'
      : faction === 'brood' || faction === 'brd' || family === 'brood'
        ? '#ff6f66'
        : '#9bffc9';
  ctx.fillStyle = accent;
  ctx.fillRect(6, 94, 20, 2.2);
  ctx.fillRect(30, 94, 4, 2.2);

  ctx.restore();
  return true;
}
