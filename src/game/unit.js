import { FACTIONS as LEGACY_FACTIONS, UNIT_TYPES as LEGACY_TYPES } from '../content/level01.js';
import { RULES, maxApFor } from '../core/rules.js';

let sequence = 0;

export function formatCell(cell) {
  if (!cell) return '—';
  return `${String.fromCharCode(65 + cell.x)}-${cell.y + 1}`;
}

export function createUnit({
  typeId,
  x,
  y,
  tag,
  side,
  unitTypes = LEGACY_TYPES,
  factions = LEGACY_FACTIONS,
}) {
  const type = unitTypes[typeId];
  if (!type) throw new Error(`Unknown unit type: ${typeId}`);
  sequence += 1;
  const weapon = type.weapon ?? null;
  const shoot = weapon && Number.isFinite(weapon.damage) ? weapon : type;
  const ammo = weapon?.ammoTypes
    ? Object.fromEntries(
        Object.entries(weapon.ammoTypes).map(([key, spec]) => [
          key,
          { mag: weapon.magSize ?? 0, reserve: spec.reserve ?? 0 },
        ]),
      )
    : null;
  const ammoType = !ammo
    ? null
    : weapon.defaultAmmo && ammo[weapon.defaultAmmo]
      ? weapon.defaultAmmo
      : ammo.standard
        ? 'standard'
        : (Object.keys(ammo)[0] ?? null);

  return {
    id: `${typeId}-${sequence}`,
    typeId,
    type,
    faction: factions[type.race] ?? null,
    name: type.name,
    callsign: type.callsign,
    role: type.role,
    corps: type.corps ?? 'assault',
    kind: type.kind ?? 'infantry',
    squad: type.squad ?? null,
    vehicle: Boolean(type.vehicle),
    tag: tag ?? `UNIT-${sequence}`,
    side,
    x,
    y,
    onRoof: false,
    hp: type.maxHp,
    maxHp: type.maxHp,
    armor: type.armor,
    evasion: type.evasion,
    suppressionResistance: Math.max(0, Number(type.suppressionResistance) || 0),
    move: type.move,
    range: shoot.range ?? type.range ?? 1,
    damage: shoot.damage ?? type.damage ?? 0,
    accuracy: shoot.accuracy ?? type.accuracy ?? 70,
    optimal: shoot.optimal ?? type.optimal ?? shoot.range ?? type.range ?? 1,
    pierce: shoot.pierce ?? type.pierce ?? 0,
    crit: shoot.crit ?? type.crit ?? 0.12,
    suppress: shoot.suppress ?? type.suppress ?? 0,
    traits: [...(type.traits ?? [])],
    pack: Boolean(type.pack),
    immobile: Boolean(type.immobile),
    objective: Boolean(type.objective),
    ability: type.ability ?? null,
    weapon,
    fireMode: weapon?.defaultMode ?? 'single',
    ammoType,
    ammo,
    morale: type.morale ?? (side === 'player' ? 80 : null),
    maxMorale: 100,
    leader: Boolean(type.leader),
    ap: 0,
    maxAp: RULES.baseAp,
    stance: 'standing',
    stanceTouched: false,
    hasMoved: false,
    hasAttacked: false,
    cooldown: 0,
    marked: 0,
    shield: 0,
    overwatch: false,
    braced: false,
    suppressed: 0,
    missStreak: 0,
    roundsFired: 0,
    reloads: 0,
    alive: true,
  };
}

export function resetUnitForRound(unit, { player = false } = {}) {
  unit.stanceTouched = false;
  unit.maxAp = maxApFor(unit);
  unit.ap = unit.maxAp;
  unit.hasMoved = false;
  unit.hasAttacked = false;
  unit.cooldown = Math.max(0, unit.cooldown - 1);
  unit.marked = Math.max(0, unit.marked - 1);
  unit.suppressed = Math.max(0, unit.suppressed - 1);
  unit.overwatch = false;
  unit.braced = false;
}

export function effectiveHp(unit) {
  return unit.hp + unit.shield;
}

export function unitLabel(unit) {
  if (!unit) return '未知单位';
  return `${unit.name} ${unit.tag}`;
}

export function shortLabel(unit) {
  return unit?.tag ?? '—';
}
