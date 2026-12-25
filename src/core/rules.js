import { inBounds, lineClear, manhattan, neighbors4 } from './grid.js';

export const RULES = Object.freeze({
  baseAp: 2,
  crouchAccuracy: 10,
  crouchEvasion: 10,
  crouchApBonus: 1,
  coverBonus: 15,
  highGroundBonus: 8,
  flankAccuracy: 10,
  markedAccuracy: 15,
  markedDamage: 2,
  critChance: 0.12,
  critMultiplier: 1.5,
  minHitChance: 5,
  maxHitChance: 95,
  packBonus: 8,
  maxShield: 20,
  rangeFalloff: 2,
  rangePenaltyCap: 10,
  suppressedAccuracy: 15,
  braceCover: 15,
  rooftopRangeBonus: 2,
  rooftopCoverBonus: 15,
  overwatchAccuracy: 15,
  suppressionDuration: 2,
  moraleMax: 100,
  moraleShaken: 50,
  moralePinned: 25,
  moraleHitScale: 1.5,
  moraleSuppressedLoss: 8,
  moraleAllyLoss: 12,
  moraleLeaderLoss: 18,
  moraleRecoverCover: 8,
  moraleRecoverOpen: 4,
  moraleRecoverLeader: 4,
  badLuckStep: 3,
  badLuckCap: 9,
});

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function isCrouched(unit) {
  return unit?.stance === 'crouched';
}

export function maxApFor(unit) {
  return RULES.baseAp + (isCrouched(unit) ? RULES.crouchApBonus : 0);
}

export function moraleState(morale) {
  if (morale == null) return 'steady';
  if (morale < RULES.moralePinned) return 'pinned';
  if (morale < RULES.moraleShaken) return 'shaken';
  return 'steady';
}

export function moraleAccuracyPenalty(morale) {
  const state = moraleState(morale);
  if (state === 'pinned') return 20;
  if (state === 'shaken') return 10;
  return 0;
}

export function moraleLossForDamage(damage) {
  if (damage <= 0) return 0;
  return Math.min(30, Math.max(3, Math.ceil(damage * RULES.moraleHitScale)));
}

export function tileAt(level, x, y) {
  if (!inBounds(x, y, level.map.width, level.map.height)) return null;
  return level.map.tiles[y][x];
}

export function elevationAt(level, x, y) {
  return tileAt(level, x, y)?.elevation ?? 0;
}

export function coverAt(level, x, y) {
  let best = tileAt(level, x, y)?.cover ?? 0;
  for (const cell of neighbors4(x, y)) {
    const tile = tileAt(level, cell.x, cell.y);
    const cover = Math.max(tile?.cover ?? 0, tile?.prop?.cover ?? 0);
    if (cover > best) best = cover;
  }
  return best;
}

export function distanceBetween(a, b) {
  return manhattan(a, b);
}

export function isBlockingSight(level, x, y) {
  const tile = tileAt(level, x, y);
  return Boolean(tile?.blocksSight || tile?.prop?.blocksSight);
}

export function hasLineOfSight(level, from, to) {
  return lineClear(from.x, from.y, to.x, to.y, (x, y) =>
    isBlockingSight(level, x, y),
  );
}

export function hitChance({
  accuracy,
  evasion = 0,
  cover = 0,
  elevationDelta = 0,
  marked = false,
  packBonus = 0,
  rangePenalty = 0,
  suppressedPenalty = 0,
  reactionPenalty = 0,
  moralePenalty = 0,
  flankBonus = 0,
  deviceBonus = 0,
  badLuckBonus = 0,
}) {
  let chance =
    accuracy -
    evasion -
    cover -
    rangePenalty -
    suppressedPenalty -
    reactionPenalty -
    moralePenalty;
  if (elevationDelta > 0) chance += RULES.highGroundBonus;
  if (marked) chance += RULES.markedAccuracy;
  chance += packBonus;
  chance += flankBonus;
  chance += deviceBonus;
  chance += badLuckBonus;
  return Math.round(clamp(chance, RULES.minHitChance, RULES.maxHitChance));
}

export function damageAfterArmor({
  damage,
  armor = 0,
  pierce = 0,
  marked = false,
}) {
  const effectiveArmor = Math.max(0, armor - pierce);
  return Math.max(1, damage + (marked ? RULES.markedDamage : 0) - effectiveArmor);
}

export function attackProfile({
  level,
  attacker,
  defender,
  from = attacker,
  packBonus = 0,
  includeRange = true,
  reaction = false,
  flankBonus = 0,
  deviceBonus = 0,
  badLuckBonus = 0,
}) {
  const distance = manhattan(from, defender);
  const inRange = !includeRange || distance <= attacker.range;
  const los = hasLineOfSight(level, from, defender);
  const terrainCover = coverAt(level, defender.x, defender.y);
  const rooftopCover =
    defender.onRoof && tileAt(level, defender.x, defender.y)?.roofAccess
      ? RULES.rooftopCoverBonus
      : 0;
  const braceCover = defender.braced ? RULES.braceCover : 0;
  const cover = terrainCover + rooftopCover + braceCover;
  const attackerElevation = elevationAt(level, from.x, from.y);
  const defenderElevation = elevationAt(level, defender.x, defender.y);
  const elevationDelta = attackerElevation - defenderElevation;
  const marked = defender.marked > 0;
  const optimal = Math.max(0, attacker.optimal ?? attacker.range);
  const rangePenalty = Math.min(
    RULES.rangePenaltyCap,
    Math.max(0, distance - optimal) * RULES.rangeFalloff,
  );
  const suppressionPenalty =
    (attacker.suppressed ?? 0) > 0 ? RULES.suppressedAccuracy : 0;
  const reactionPenalty = reaction ? RULES.overwatchAccuracy : 0;
  const moralePenalty = moraleAccuracyPenalty(attacker.morale);
  const crouchAccuracy = isCrouched(attacker) ? RULES.crouchAccuracy : 0;
  const crouchEvasion = isCrouched(defender) ? RULES.crouchEvasion : 0;
  const chance = hitChance({
    accuracy: attacker.accuracy + crouchAccuracy,
    evasion: defender.evasion + crouchEvasion,
    cover,
    elevationDelta,
    marked,
    packBonus,
    rangePenalty,
    suppressedPenalty: suppressionPenalty,
    reactionPenalty,
    moralePenalty,
    flankBonus,
    deviceBonus,
    badLuckBonus,
  });
  const pierce = Math.max(0, attacker.pierce ?? 0);
  const effectiveArmor = Math.max(0, defender.armor - pierce);
  const damage = damageAfterArmor({
    damage: attacker.damage,
    armor: defender.armor,
    pierce,
    marked,
  });
  const critChance = clamp(
    attacker.crit ?? RULES.critChance,
    0,
    1,
  );

  return {
    distance,
    inRange,
    los,
    cover,
    terrainCover,
    rooftopCover,
    braceCover,
    elevationDelta,
    marked,
    packBonus,
    flankBonus,
    deviceBonus,
    badLuckBonus,
    accuracy: attacker.accuracy + crouchAccuracy,
    evasion: defender.evasion + crouchEvasion,
    optimal,
    pierce,
    effectiveArmor,
    rangePenalty,
    suppressionPenalty,
    reactionPenalty,
    moralePenalty,
    crouchAccuracy,
    crouchEvasion,
    moraleState: moraleState(attacker.morale),
    reaction,
    chance,
    damage,
    critChance,
    valid: inRange && los,
    reason: !inRange ? 'OUT_OF_RANGE' : !los ? 'NO_LINE_OF_SIGHT' : null,
  };
}

export function describeReason(reason) {
  switch (reason) {
    case 'OUT_OF_RANGE':
      return '目标超出射程';
    case 'NO_LINE_OF_SIGHT':
      return '视线被遮挡';
    case 'NO_AP':
      return '行动点不足';
    case 'ALREADY_FIRED':
      return '本回合已开火';
    case 'ALREADY_MOVED':
      return '本回合已移动';
    case 'NOT_YOUR_TURN':
      return '尚未轮到我方行动';
    case 'NO_ABILITY':
      return '技能尚未就绪';
    case 'ABILITY_COOLDOWN':
      return '技能冷却中';
    case 'UNREACHABLE':
      return '无法抵达该格';
    case 'OCCUPIED':
      return '该格已有单位';
    case 'SHIELD_FULL':
      return '目标护盾已满';
    case 'ALREADY_OVERWATCH':
      return '本回合已进入警戒';
    case 'SUPPRESSED':
      return '被压制，无法进入警戒';
    case 'ALREADY_BRACED':
      return '本回合已据守';
    case 'NO_RANGED_WEAPON':
      return '该单位没有远程武器';
    case 'NO_AMMO':
      return '弹匣或备弹不足';
    case 'MAG_FULL':
      return '弹匣已满';
    case 'NO_RESERVE':
      return '没有备用弹药';
    case 'MORALE_PINNED':
      return '士气崩溃，无法进入警戒';
    case 'INVALID_AMMO':
      return '该弹药类型不可用';
    case 'INVALID_MODE':
      return '该射击模式不可用';
    case 'NO_WEAPON':
      return '没有可用的武器系统';
    case 'ALREADY_ON_ROOF':
      return '已经在楼顶';
    case 'NOT_ON_ROOF':
      return '不在楼顶';
    case 'NO_ROOF_ACCESS':
      return '相邻没有可用的屋顶入口';
    case 'ROOF_OCCUPIED':
      return '屋顶入口已被占用';
    case 'NO_DESCENT':
      return '没有可用的下楼位置';
    case 'INVALID_TARGET':
      return '无效目标';
    default:
      return '无法执行';
  }
}
