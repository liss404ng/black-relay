import {
  RULES,
  attackProfile,
  clamp,
  coverAt,
  describeReason,
  hasLineOfSight,
  isCrouched,
  maxApFor,
  moraleLossForDamage,
  moraleState,
} from '../core/rules.js';
import {
  cellsInRange,
  inBounds,
  keyOf,
  manhattan,
  neighbors4,
  pathFrom,
  reachableCells,
} from '../core/grid.js';
import { freshSeed, makeRng } from '../core/rng.js';
import {
  createUnit,
  effectiveHp,
  formatCell,
  unitLabel,
} from './unit.js';

const fail = (reason, extra = {}) => ({ ok: false, reason, ...extra });
const ok = (extra = {}) => ({ ok: true, ...extra });
const pause = (ms) =>
  new Promise((resolve) => {
    if (!ms) resolve();
    else setTimeout(resolve, ms);
  });

export class Battle {
  constructor(level, { seed = freshSeed(), onEvent = null, snapshot = null } = {}) {
    this.level = level;
    this.seed = seed;
    this.rng = makeRng(seed);
    this.units = [];
    this.round = 0;
    this.phase = 'setup';
    this.endState = null;
    this.listeners = [];
    this.logs = [];
    this.spawnedCount = 0;
    this.nextSpawnTag = 6;
    this._enemyPhaseRunning = false;
    this.enemySide = level.enemySide ?? 'brood';
    this.devices = (level.devices ?? []).map((device) => ({
      ...device,
      online: true,
      captured: false,
      capturedBy: null,
      capturedRound: null,
    }));
    this.stats = {
      shots: 0,
      hits: 0,
      playerShots: 0,
      playerHits: 0,
      damageDealt: 0,
      damageTaken: 0,
      kills: 0,
      unitsLost: 0,
      marks: 0,
      spawns: 0,
      overwatches: 0,
      overwatchShots: 0,
      suppressions: 0,
      braces: 0,
      reloads: 0,
      roundsFired: 0,
      moraleBreaks: 0,
      aimedShots: 0,
      devicesCaptured: 0,
      droneMarks: 0,
      moraleRestores: 0,
      roofClimbs: 0,
      roofDescents: 0,
      crouches: 0,
    };
    if (onEvent) this.listeners.push(onEvent);
    this._buildUnits();
    this._initialUnitCount = this.units.length;
    this._validateDeployment();
    if (snapshot) this._restoreSnapshot(snapshot);
    else this._onStateChange?.();
  }

  setOnStateChange(listener) {
    this._onStateChange = typeof listener === 'function' ? listener : null;
  }

  _restoreSnapshot(snapshot) {
    const boundedCount = (value, max = 999999) =>
      Number.isInteger(value) && value >= 0 && value <= max;
    if (
      !snapshot ||
      !Number.isInteger(snapshot.seed) ||
      snapshot.seed < 0 ||
      snapshot.seed > 0xffffffff ||
      !Number.isInteger(snapshot.rngState) ||
      snapshot.rngState < 0 ||
      snapshot.rngState > 0xffffffff ||
      !Number.isInteger(snapshot.round) ||
      snapshot.round < 1 ||
      !['player', 'ended'].includes(snapshot.phase) ||
      !Array.isArray(snapshot.units) ||
      snapshot.units.length < this.units.length ||
      snapshot.units.length > 128 ||
      !Array.isArray(snapshot.devices) ||
      !snapshot.stats ||
      !Array.isArray(snapshot.logs)
    ) {
      throw new Error('Invalid battle snapshot');
    }
    const existing = new Map(this.units.map((unit) => [unit.tag, unit]));
    const restored = [];
    const occupied = new Set();
    const tags = new Set();
    const ids = new Set();
    for (const saved of snapshot.units) {
      if (
        !saved ||
        typeof saved.tag !== 'string' ||
        tags.has(saved.tag) ||
        typeof saved.id !== 'string' ||
        ids.has(saved.id) ||
        typeof saved.typeId !== 'string' ||
        !Number.isInteger(saved.x) ||
        !Number.isInteger(saved.y) ||
        typeof saved.alive !== 'boolean' ||
        !['player', this.enemySide].includes(saved.side)
      ) {
        throw new Error('Invalid unit snapshot');
      }
      tags.add(saved.tag);
      ids.add(saved.id);
      let unit = existing.get(saved.tag);
      if (unit && unit.side !== saved.side) throw new Error('Invalid unit side in snapshot');
      if (!unit) {
        unit = createUnit({
          typeId: saved.typeId,
          x: saved.x,
          y: saved.y,
          tag: saved.tag,
          side: saved.side,
          unitTypes: this.level.unitTypes ?? this.level.UNIT_TYPES,
          factions: this.level.factions ?? this.level.FACTIONS,
        });
      }
      const tile = this.tile(saved.x, saved.y);
      const key = keyOf(saved.x, saved.y);
      if (
        unit.typeId !== saved.typeId ||
        !tile ||
        (saved.alive && occupied.has(key)) ||
        (saved.onRoof && !tile.roofAccess) ||
        !Number.isFinite(saved.hp) ||
        saved.hp < 0 ||
        saved.hp > unit.maxHp ||
        !Number.isFinite(saved.ap) ||
        saved.ap < 0 ||
        saved.ap > 8 ||
        !Number.isFinite(saved.maxAp) ||
        saved.maxAp < 0 ||
        saved.maxAp > 8 ||
        saved.ap > saved.maxAp ||
        !boundedCount(saved.cooldown, 100) ||
        !boundedCount(saved.marked, 100) ||
        !boundedCount(saved.suppressed, 100) ||
        (saved.missStreak != null && !boundedCount(saved.missStreak, 100)) ||
        !boundedCount(saved.roundsFired) ||
        !boundedCount(saved.reloads) ||
        !boundedCount(saved.shield, 10000) ||
        (saved.morale != null && (!Number.isFinite(saved.morale) || saved.morale < 0 || saved.morale > 100)) ||
        (saved.ammo != null && typeof saved.ammo !== 'object')
      ) {
        throw new Error('Invalid unit state in snapshot');
      }
      if (saved.alive) occupied.add(key);
      unit.id = saved.id;
      unit.x = saved.x;
      unit.y = saved.y;
      unit.onRoof = Boolean(saved.onRoof);
      unit.hp = saved.hp;
      unit.morale = saved.morale;
      unit.ap = saved.ap;
      unit.maxAp = saved.maxAp;
      unit.stance = saved.stance === 'crouched' ? 'crouched' : 'standing';
      unit.stanceTouched = Boolean(saved.stanceTouched);
      unit.hasMoved = Boolean(saved.hasMoved);
      unit.hasAttacked = Boolean(saved.hasAttacked);
      unit.cooldown = Math.max(0, Number(saved.cooldown) || 0);
      unit.marked = Math.max(0, Number(saved.marked) || 0);
      unit.shield = Math.max(0, Number(saved.shield) || 0);
      unit.overwatch = Boolean(saved.overwatch);
      unit.braced = Boolean(saved.braced);
      unit.suppressed = Math.max(0, Number(saved.suppressed) || 0);
      unit.missStreak = Math.max(0, Number(saved.missStreak) || 0);
      unit.roundsFired = Math.max(0, Number(saved.roundsFired) || 0);
      unit.reloads = Math.max(0, Number(saved.reloads) || 0);
      unit.alive = Boolean(saved.alive);
      unit.fireMode =
        unit.weapon?.modes?.[saved.fireMode]
          ? saved.fireMode
          : unit.weapon?.defaultMode ?? 'single';
      unit.ammoType =
        unit.weapon?.ammoTypes?.[saved.ammoType] && saved.ammo?.[saved.ammoType]
          ? saved.ammoType
          : unit.ammoType;
      if (unit.ammo && saved.ammo && typeof saved.ammo === 'object') {
        for (const [ammoKey, slot] of Object.entries(unit.ammo)) {
          const savedSlot = saved.ammo[ammoKey];
          if (savedSlot && Number.isFinite(savedSlot.mag) && Number.isFinite(savedSlot.reserve)) {
            slot.mag = Math.max(0, Math.min(unit.weapon.magSize, savedSlot.mag));
            slot.reserve = Math.max(0, Math.min(999, savedSlot.reserve));
          }
        }
      }
      restored.push(unit);
    }
    this.units = restored;
    if (tags.size < this._initialUnitCount) throw new Error('Snapshot is missing deployed units');
    for (const unit of existing.values()) {
      if (!tags.has(unit.tag)) throw new Error('Snapshot is missing a mission unit');
    }
    if (snapshot.devices.length !== this.devices.length) {
      throw new Error('Snapshot device roster does not match the mission');
    }
    const savedDevices = new Map(snapshot.devices.map((device) => [device.id, device]));
    if (savedDevices.size !== snapshot.devices.length) throw new Error('Duplicate device in snapshot');
    for (const device of this.devices) {
      const saved = savedDevices.get(device.id);
      if (!saved || typeof saved.captured !== 'boolean' || typeof saved.online !== 'boolean') {
        throw new Error('Invalid device snapshot');
      }
      device.captured = saved.captured;
      device.capturedBy = typeof saved.capturedBy === 'string' ? saved.capturedBy : null;
      device.capturedRound = Number.isInteger(saved.capturedRound) ? saved.capturedRound : null;
      device.online = saved.online;
    }
    this.seed = snapshot.seed >>> 0;
    this.rng = makeRng(this.seed, snapshot.rngState >>> 0);
    this.round = snapshot.round;
    this.phase = snapshot.phase;
    this.endState = snapshot.endState ? structuredClone(snapshot.endState) : null;
    for (const value of Object.values(snapshot.stats)) {
      if (!Number.isFinite(value) || value < 0) throw new Error('Invalid statistics in snapshot');
    }
    this.stats = { ...this.stats, ...snapshot.stats };
    this.spawnedCount = Math.max(0, Number(snapshot.spawnedCount) || 0);
    this.nextSpawnTag = Math.max(1, Number(snapshot.nextSpawnTag) || 1);
    this.logs = snapshot.logs.slice(-500).map((entry) => ({ ...entry }));
  }

  createSnapshot() {
    if (!['player', 'ended'].includes(this.phase) || this._enemyPhaseRunning) {
      throw new Error('Cannot save during an unresolved enemy phase');
    }
    return {
      seed: this.seed,
      rngState: this.rng.getState(),
      round: this.round,
      phase: this.phase,
      endState: this.endState ? structuredClone(this.endState) : null,
      units: this.units.map((unit) => ({
        id: unit.id,
        typeId: unit.typeId,
        tag: unit.tag,
        side: unit.side,
        x: unit.x,
        y: unit.y,
        onRoof: unit.onRoof,
        hp: unit.hp,
        morale: unit.morale,
        ap: unit.ap,
        maxAp: unit.maxAp,
        stance: unit.stance,
        stanceTouched: unit.stanceTouched,
        hasMoved: unit.hasMoved,
        hasAttacked: unit.hasAttacked,
        cooldown: unit.cooldown,
        marked: unit.marked,
        shield: unit.shield,
        overwatch: unit.overwatch,
        braced: unit.braced,
        suppressed: unit.suppressed,
        missStreak: unit.missStreak ?? 0,
        roundsFired: unit.roundsFired,
        reloads: unit.reloads,
        alive: unit.alive,
        fireMode: unit.fireMode,
        ammoType: unit.ammoType,
        ammo: unit.ammo ? structuredClone(unit.ammo) : null,
      })),
      devices: this.devices.map(({ id, captured, capturedBy, capturedRound, online }) => ({
        id,
        captured,
        capturedBy,
        capturedRound,
        online,
      })),
      stats: { ...this.stats },
      spawnedCount: this.spawnedCount,
      nextSpawnTag: this.nextSpawnTag,
      logs: this.logs.slice(-500).map((entry) => ({ ...entry })),
    };
  }

  async start() {
    await this._say(
      `战术链路建立 · ${this.level.sector} · 种子 ${this.seed.toString(16).toUpperCase()}`,
      'system',
    );
    const objective =
      this.level.objectiveKind === 'eliminate'
        ? '消灭全部敌方武装人员'
        : '摧毁裂隙信标';
    await this._say(
      `${this.level.opCode} ${this.level.codeName}：${objective}。行动窗口已解除，按战术节奏推进。`,
      'accent',
    );
    await this.startPlayerRound();
  }

  _buildUnits() {
    const unitTypes = this.level.unitTypes ?? this.level.UNIT_TYPES;
    const factions = this.level.factions ?? this.level.FACTIONS;
    const players = this.level.deploy.map((entry) => ({
      ...createUnit({
        typeId: entry.type,
        x: entry.x,
        y: entry.y,
        tag: entry.tag,
        side: 'player',
        unitTypes,
        factions,
      }),
    }));
    const hostiles = this.level.hostiles.map((entry) =>
      createUnit({
        typeId: entry.type,
        x: entry.x,
        y: entry.y,
        tag: entry.tag,
        side: this.enemySide,
        unitTypes,
        factions,
      }),
    );
    this.units = [...players, ...hostiles];
  }

  _validateDeployment() {
    const seen = new Set();
    for (const unit of this.units) {
      const tile = this.tile(unit.x, unit.y);
      if (!tile) throw new Error(`Unit ${unit.tag} deployed outside the map`);
      if (seen.has(keyOf(unit.x, unit.y))) {
        throw new Error(`Two units share cell ${formatCell(unit)}`);
      }
      seen.add(keyOf(unit.x, unit.y));
    }
  }

  onEvent(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((entry) => entry !== listener);
    };
  }

  async _emit(event) {
    this._onStateChange?.();
    for (const listener of this.listeners) {
      try {
        const result = listener(event, this);
        if (result && typeof result.then === 'function') await result;
      } catch (error) {
        console.error('[black-relay] event listener failed', error);
      }
    }
  }

  async _say(text, tone = 'info') {
    const entry = {
      round: this.round,
      phase: this.phase,
      tone,
      text,
      at: this.logs.length,
    };
    this.logs.push(entry);
    this._onStateChange?.();
    await this._emit({ type: 'log', entry });
    return entry;
  }

  log(text, tone = 'info') {
    const entry = {
      round: this.round,
      phase: this.phase,
      tone,
      text,
      at: this.logs.length,
    };
    this.logs.push(entry);
    this._onStateChange?.();
    this.listeners.forEach((listener) => {
      try {
        listener({ type: 'log', entry }, this);
      } catch (error) {
        console.error('[black-relay] log listener failed', error);
      }
    });
    return entry;
  }

  getUnitById(id) {
    return this.units.find((unit) => unit.id === id) ?? null;
  }

  getPlayerUnits() {
    return this.units.filter((unit) => unit.side === 'player');
  }

  getHostiles() {
    return this.units.filter((unit) => unit.side === this.enemySide);
  }

  isEnemyUnit(unit) {
    return Boolean(unit && unit.side === this.enemySide);
  }

  getBeacon() {
    return this.units.find((unit) => unit.objective || unit.kind === 'beacon') ?? null;
  }

  getDevices() {
    return this.devices;
  }

  getDevice(id) {
    return this.devices.find((device) => device.id === id) ?? null;
  }

  deviceAt(x, y) {
    return this.devices.find((device) => device.x === x && device.y === y) ?? null;
  }

  deviceEffect(effect) {
    return this.devices.some((device) => device.captured && device.effect === effect);
  }

  tile(x, y) {
    if (!inBounds(x, y, this.level.map.width, this.level.map.height)) return null;
    return this.level.map.tiles[y][x];
  }

  unitAt(x, y, { includeDead = false } = {}) {
    return (
      this.units.find(
        (unit) => (includeDead || unit.alive) && unit.x === x && unit.y === y,
      ) ?? null
    );
  }

  isPassableCell(x, y) {
    const tile = this.tile(x, y);
    if (!tile) return false;
    if (!tile.passable) return false;
    if (tile.prop?.blocksMove) return false;
    return !this.unitAt(x, y);
  }

  reachable(unit) {
    const passable = (x, y) => this.isPassableCell(x, y);
    return reachableCells({
      width: this.level.map.width,
      height: this.level.map.height,
      start: unit,
      maxCost: unit.move,
      passable,
    });
  }

  reachableCellsFor(unit) {
    return [...this.reachable(unit).values()].filter((node) => node.cost > 0);
  }

  roofAccessAt(x, y) {
    return this.tile(x, y)?.roofAccess ?? null;
  }

  isOnRoof(unit) {
    return Boolean(unit?.alive && unit.onRoof && this.roofAccessAt(unit.x, unit.y));
  }

  roofRangeBonus(unit) {
    return this.isOnRoof(unit) ? RULES.rooftopRangeBonus : 0;
  }

  rangeFor(unit) {
    const base = unit?.weapon?.range ?? unit?.range ?? 0;
    return base + this.roofRangeBonus(unit);
  }

  abilityRangeFor(unit) {
    const ability = unit?.ability;
    if (!ability) return 0;
    return ability.range + this.roofRangeBonus(unit);
  }

  // Rooftop access is a one-tile strongpoint: climb from a street tile next to
  // a stairwell, or step down from the roof to any free adjacent street tile.
  roofMovesFor(unit) {
    const empty = { ascend: [], descend: [] };
    if (!unit?.alive) return empty;
    if (this.isOnRoof(unit)) {
      return {
        ascend: [],
        descend: neighbors4(unit.x, unit.y)
          .filter((cell) => this.isPassableCell(cell.x, cell.y))
          .map((cell) => ({
            x: cell.x,
            y: cell.y,
            roof: this.roofAccessAt(unit.x, unit.y),
          })),
      };
    }
    if (unit.onRoof) return empty;
    const ascend = [];
    for (const cell of neighbors4(unit.x, unit.y)) {
      const tile = this.tile(cell.x, cell.y);
      if (!tile?.roofAccess) continue;
      if (this.unitAt(cell.x, cell.y)) continue;
      ascend.push({ x: cell.x, y: cell.y, roof: tile.roofAccess });
    }
    return { ascend, descend: [] };
  }

  roofKindAt(unit, x, y) {
    if (!unit?.alive) return null;
    const moves = this.roofMovesFor(unit);
    if (moves.ascend.some((cell) => cell.x === x && cell.y === y)) return 'ascend';
    if (moves.descend.some((cell) => cell.x === x && cell.y === y)) return 'descend';
    return null;
  }

  roofCheck(unit, kind) {
    if (kind !== 'ascend' && kind !== 'descend') return fail('INVALID_TARGET');
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    if (unit.hasMoved) return fail('ALREADY_MOVED');
    const moves = this.roofMovesFor(unit);
    if (kind === 'ascend') {
      if (this.isOnRoof(unit)) return fail('ALREADY_ON_ROOF');
      if (!moves.ascend.length) {
        const hasAccess = neighbors4(unit.x, unit.y).some((cell) =>
          this.roofAccessAt(cell.x, cell.y),
        );
        return fail(hasAccess ? 'ROOF_OCCUPIED' : 'NO_ROOF_ACCESS');
      }
      return ok({ moves: moves.ascend });
    }
    if (!this.isOnRoof(unit)) return fail('NOT_ON_ROOF');
    if (!moves.descend.length) return fail('NO_DESCENT');
    return ok({ moves: moves.descend });
  }

  async climbRoof(unit, destination) {
    const check = this.roofCheck(unit, 'ascend');
    if (!check.ok) return check;
    const dest = check.moves.find(
      (cell) => cell.x === destination?.x && cell.y === destination?.y,
    );
    if (!dest) return fail('UNREACHABLE');
    const from = { x: unit.x, y: unit.y };
    unit.x = dest.x;
    unit.y = dest.y;
    unit.onRoof = true;
    unit.ap = Math.max(0, unit.ap - 1);
    unit.hasMoved = true;
    this._breakCrouch(unit);
    this.stats.roofClimbs += 1;
    await this._emit({
      type: 'roof',
      kind: 'ascend',
      unit,
      from,
      path: [{ x: dest.x, y: dest.y }],
      roof: dest.roof,
    });
    await this._say(
      `${unitLabel(unit)} 登上 ${formatCell(dest)} ${dest.roof.code} ${dest.roof.name} // 射程 +${RULES.rooftopRangeBonus} · 屋顶掩体 +${RULES.rooftopCoverBonus}`,
      'good',
    );
    return ok({ unit, from, destination: { ...dest } });
  }

  async descendRoof(unit, destination) {
    const check = this.roofCheck(unit, 'descend');
    if (!check.ok) return check;
    const dest = check.moves.find(
      (cell) => cell.x === destination?.x && cell.y === destination?.y,
    );
    if (!dest) return fail('UNREACHABLE');
    const from = { x: unit.x, y: unit.y };
    const roof = this.roofAccessAt(unit.x, unit.y);
    unit.x = dest.x;
    unit.y = dest.y;
    unit.onRoof = false;
    unit.ap = Math.max(0, unit.ap - 1);
    unit.hasMoved = true;
    this._breakCrouch(unit);
    this.stats.roofDescents += 1;
    await this._emit({
      type: 'roof',
      kind: 'descend',
      unit,
      from,
      path: [{ x: dest.x, y: dest.y }],
      roof,
    });
    await this._say(
      `${unitLabel(unit)} 沿 ${roof.code} ${roof.name} 下楼至 ${formatCell(dest)}`,
      'info',
    );
    return ok({ unit, from, destination: { x: dest.x, y: dest.y } });
  }

  packBonusFor(attacker, target) {
    if (!attacker.pack) return 0;
    const allies =
      target.side === 'player' ? this.getHostiles() : this.getPlayerUnits();
    const flankers = allies.filter(
      (unit) =>
        unit.alive &&
        unit.pack &&
        unit.id !== attacker.id &&
        manhattan(unit, target) === 1,
    );
    return Math.min(24, flankers.length * RULES.packBonus);
  }

  _flankBonusFor(attacker, target) {
    if (!attacker?.alive || !target?.alive || attacker.id === target.id) return 0;
    const sx = Math.sign(attacker.x - target.x);
    const sy = Math.sign(attacker.y - target.y);
    const oppositeCells = [];
    if (sx !== 0) oppositeCells.push({ x: target.x - sx, y: target.y });
    if (sy !== 0) oppositeCells.push({ x: target.x, y: target.y - sy });
    if (oppositeCells.length === 0) return 0;
    const allies =
      target.side === 'player' ? this.getHostiles() : this.getPlayerUnits();
    const flanking = allies.some(
      (unit) =>
        unit.alive &&
        unit.id !== attacker.id &&
        oppositeCells.some(
          (cell) => unit.x === cell.x && unit.y === cell.y,
        ),
    );
    return flanking ? RULES.flankAccuracy : 0;
  }

  loadoutFor(unit, { reaction = false } = {}) {
    const weapon = unit.weapon;
    if (!weapon?.range) {
      return {
        ...unit,
        mode: null,
        ammo: null,
        ammoType: null,
        rounds: 1,
        weapon: null,
      };
    }
    const modeKey = reaction ? 'single' : unit.fireMode;
    const mode =
      weapon.modes?.[modeKey] ??
      weapon.modes?.[weapon.defaultMode] ??
      Object.values(weapon.modes ?? {})[0] ??
      null;
    const ammoKey =
      unit.ammoType && weapon.ammoTypes?.[unit.ammoType]
        ? unit.ammoType
        : Object.keys(weapon.ammoTypes ?? {})[0] ?? null;
    const ammoSpec = ammoKey ? weapon.ammoTypes[ammoKey] : null;
    const rounds = reaction ? 1 : Math.max(1, mode?.rounds ?? 1);
    return {
      ...unit,
      weapon,
      mode,
      ammo: ammoSpec,
      ammoType: ammoKey,
      rounds,
      range: weapon.range + (this.isOnRoof(unit) ? RULES.rooftopRangeBonus : 0),
      optimal: weapon.optimal ?? weapon.range,
      damage:
        weapon.damage + (mode?.damage ?? 0) + (ammoSpec?.damage ?? 0),
      accuracy:
        weapon.accuracy + (mode?.accuracy ?? 0),
      pierce:
        (weapon.pierce ?? 0) +
        (mode?.pierce ?? 0) +
        (ammoSpec?.pierce ?? 0),
      crit:
        (weapon.crit ?? 0) +
        (mode?.crit ?? 0) +
        (ammoSpec?.crit ?? 0),
      suppress: (weapon.suppress ?? 0) + (mode?.suppress ?? 0),
    };
  }

  currentAmmo(unit, ammoType = unit.ammoType) {
    return unit.ammo?.[ammoType] ?? null;
  }

  getAttackProfile(attacker, defender, from = attacker, { reaction = false } = {}) {
    const shooter = this.loadoutFor(attacker, { reaction });
    const base = attackProfile({
      level: this.level,
      attacker: shooter,
      defender,
      from,
      packBonus: this.packBonusFor(attacker, defender),
      flankBonus: this._flankBonusFor(attacker, defender),
      deviceBonus:
        attacker.side === 'player' && this.deviceEffect('accuracy') ? 8 : 0,
      badLuckBonus: Math.min(
        RULES.badLuckCap,
        (attacker.missStreak ?? 0) * RULES.badLuckStep,
      ),
      reaction,
    });
    base.deviceBonus = base.deviceBonus ?? 0;
    base.flankBonus = base.flankBonus ?? 0;
    base.badLuckBonus = base.badLuckBonus ?? 0;
    const slot = shooter.ammoType
      ? this.currentAmmo(attacker, shooter.ammoType)
      : null;
    return {
      ...base,
      weapon: shooter.weapon,
      mode: shooter.mode,
      ammo: shooter.ammo,
      ammoType: shooter.ammoType,
      rounds: shooter.rounds,
      magBefore: slot?.mag ?? null,
      magAfter: slot ? Math.max(0, slot.mag - shooter.rounds) : null,
    };
  }

  _guardPlayerAction(unit) {
    if (this.phase !== 'player') return fail('NOT_YOUR_TURN');
    if (!unit || !unit.alive || unit.side !== 'player') return fail('INVALID_TARGET');
    if (unit.ap < 1) return fail('NO_AP');
    return null;
  }

  hasAmmoFor(unit, rounds = 1, ammoType = unit.ammoType) {
    const slot = this.currentAmmo(unit, ammoType);
    return Boolean(slot && slot.mag >= rounds);
  }

  canReload(unit) {
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    if (!unit.weapon) return fail('NO_WEAPON');
    const slot = this.currentAmmo(unit);
    if (!slot) return fail('NO_WEAPON');
    if (slot.mag >= unit.weapon.magSize) return fail('MAG_FULL');
    if (slot.reserve <= 0) return fail('NO_RESERVE');
    return ok();
  }

  async reload(unit) {
    const check = this.canReload(unit);
    if (!check.ok) return check;
    const slot = this.currentAmmo(unit);
    const need = unit.weapon.magSize - slot.mag;
    const loaded = Math.min(need, slot.reserve);
    slot.mag += loaded;
    slot.reserve -= loaded;
    unit.ap = Math.max(0, unit.ap - 1);
    unit.reloads += 1;
    this.stats.reloads += 1;
    await this._emit({
      type: 'reload',
      unit,
      loaded,
      mag: slot.mag,
      reserve: slot.reserve,
    });
    await this._say(
      `${unitLabel(unit)} 完成换弹：${loaded} 发入匣（${slot.mag}/${slot.reserve}）`,
      'info',
    );
    return ok({ loaded, mag: slot.mag, reserve: slot.reserve });
  }

  adjacentDevices(unit) {
    if (!unit) return [];
    return this.devices.filter((device) => manhattan(unit, device) <= 1);
  }

  deviceContested(device) {
    return this.getHostiles().some(
      (hostile) => hostile.alive && manhattan(hostile, device) <= 1,
    );
  }

  canCapture(unit, device) {
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    if (!device) return fail('INVALID_TARGET');
    if (device.captured) return fail('DEVICE_CAPTURED');
    if (manhattan(unit, device) > 1) return fail('OUT_OF_RANGE');
    if (this.deviceContested(device)) return fail('DEVICE_CONTESTED');
    return ok();
  }

  captureDevice(unit, device) {
    const check = this.canCapture(unit, device);
    if (!check.ok) return check;
    device.captured = true;
    device.capturedBy = unit.tag;
    device.capturedRound = this.round;
    unit.ap = Math.max(0, unit.ap - 1);
    this.stats.devicesCaptured += 1;
    if (device.effect === 'morale') {
      for (const ally of this.getPlayerUnits()) {
        if (!ally.alive) continue;
        ally.morale = Math.min(ally.maxMorale ?? 100, ally.morale + 12);
      }
      this.stats.moraleRestores += 1;
    }
    this._say(
      `${unitLabel(unit)} 占领 ${device.code} ${device.name}：${device.effectLabel}`,
      'accent',
    );
    this._emit({ type: 'device', device, unit, captured: true });
    return ok({ device });
  }

  async setFireMode(unit, modeKey) {
    if (unit.side !== 'player' || this.phase !== 'player') {
      return fail('NOT_YOUR_TURN');
    }
    if (!unit.weapon?.modes?.[modeKey]) return fail('INVALID_MODE');
    unit.fireMode = modeKey;
    await this._emit({ type: 'loadout', unit });
    return ok({ mode: modeKey });
  }

  async setAmmoType(unit, ammoKey) {
    if (unit.side !== 'player' || this.phase !== 'player') {
      return fail('NOT_YOUR_TURN');
    }
    if (!unit.weapon?.ammoTypes?.[ammoKey]) return fail('INVALID_AMMO');
    if (!unit.ammo?.[ammoKey]) return fail('NO_AMMO');
    unit.ammoType = ammoKey;
    unit.fireMode = unit.weapon.defaultMode ?? unit.fireMode;
    await this._emit({ type: 'loadout', unit });
    return ok({ ammoType: ammoKey });
  }

  _moraleGain(unit) {
    if (unit.side !== 'player' || unit.morale == null) return 0;
    const enemyNear = this.getHostiles().some(
      (enemy) => enemy.alive && manhattan(unit, enemy) <= 4,
    );
    if (unit.suppressed > 0 || enemyNear) return 0;
    const cover = coverAt(this.level, unit.x, unit.y);
    let gain = cover > 0 ? RULES.moraleRecoverCover : RULES.moraleRecoverOpen;
    const leaderNear = this.getPlayerUnits().some(
      (ally) =>
        ally.alive &&
        ally.leader &&
        ally.id !== unit.id &&
        manhattan(unit, ally) <= 4,
    );
    if (leaderNear) gain += RULES.moraleRecoverLeader;
    return gain;
  }

  async _applyMorale(unit, delta, reason) {
    if (unit?.side !== 'player' || unit.morale == null || !unit.alive) {
      return { before: null, after: null, lost: 0, state: null, broke: false };
    }
    const before = unit.morale;
    const beforeState = moraleState(before);
    unit.morale = clamp(before + delta, 0, RULES.moraleMax);
    const afterState = moraleState(unit.morale);
    const broke = beforeState !== afterState && afterState !== 'steady';
    if (broke) this.stats.moraleBreaks += 1;
    await this._emit({
      type: 'morale',
      unit,
      before,
      after: unit.morale,
      delta: unit.morale - before,
      state: afterState,
      reason,
    });
    return {
      before,
      after: unit.morale,
      lost: Math.max(0, before - unit.morale),
      state: afterState,
      broke,
    };
  }

  async _squadMoraleShock(fallen) {
    if (fallen?.side !== 'player') return [];
    const affected = [];
    for (const ally of this.getPlayerUnits()) {
      if (!ally.alive || ally.id === fallen.id) continue;
      if (manhattan(ally, fallen) > 6) continue;
      const loss = fallen.leader
        ? RULES.moraleLeaderLoss
        : RULES.moraleAllyLoss;
      const result = await this._applyMorale(ally, -loss, 'casualty');
      affected.push({ unit: ally, ...result });
    }
    return affected;
  }

  async moveUnit(unit, destination) {
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    if (unit.hasMoved) return fail('ALREADY_MOVED');
    if (!destination) return fail('INVALID_TARGET');

    const nodes = this.reachable(unit);
    const endKey = keyOf(destination.x, destination.y);
    if (!nodes.has(endKey) || (destination.x === unit.x && destination.y === unit.y)) {
      return fail('UNREACHABLE');
    }

    const path = pathFrom(nodes, destination.x, destination.y);
    if (!path || path.length < 2) return fail('UNREACHABLE');
    const steps = path.slice(1);
    return this._moveInternal(unit, steps, {
      tone: 'info',
      text: `${unitLabel(unit)} 推进至 ${formatCell(destination)}`,
    });
  }

  async _moveInternal(unit, steps, { tone = 'info', text = null } = {}) {
    if (!steps.length) return fail('UNREACHABLE');
    const from = { x: unit.x, y: unit.y };
    unit.x = steps[steps.length - 1].x;
    unit.y = steps[steps.length - 1].y;
    unit.ap = Math.max(0, unit.ap - 1);
    unit.hasMoved = true;
    this._breakCrouch(unit);

    await this._emit({ type: 'move', unit, from, path: steps });
    if (text) await this._say(text, tone);
    if (unit.side !== 'player' && !this.endState) {
      await this._triggerOverwatch(unit);
    }
    return ok({ path: steps });
  }

  async attack(attacker, target) {
    const guard = this._guardPlayerAction(attacker);
    if (guard) return guard;
    if (!target || !target.alive || target.side === attacker.side) {
      return fail('INVALID_TARGET');
    }
    if (attacker.hasAttacked) return fail('ALREADY_FIRED');
    const profile = this.getAttackProfile(attacker, target);
    if (!profile.inRange) return fail('OUT_OF_RANGE', { profile });
    if (!profile.los) return fail('NO_LINE_OF_SIGHT', { profile });
    if (
      profile.magBefore != null &&
      profile.magBefore < profile.rounds
    ) {
      return fail('NO_AMMO', { profile });
    }
    return this._executeAttack(attacker, target);
  }

  canOverwatch(unit) {
    if (unit.overwatch) return fail('ALREADY_OVERWATCH');
    if (unit.suppressed > 0) return fail('SUPPRESSED');
    if (unit.morale != null && moraleState(unit.morale) === 'pinned') {
      return fail('MORALE_PINNED');
    }
    if (this.rangeFor(unit) <= 1) return fail('NO_RANGED_WEAPON');
    if (!this.hasAmmoFor(unit, 1)) return fail('NO_AMMO');
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    if (unit.hasAttacked) return fail('ALREADY_FIRED');
    return ok();
  }

  canBrace(unit) {
    if (unit.braced) return fail('ALREADY_BRACED');
    const guard = this._guardPlayerAction(unit);
    if (guard) return guard;
    return ok();
  }

  _breakCrouch(unit) {
    unit.stance = 'standing';
    unit.maxAp = maxApFor(unit);
    unit.stanceTouched = true;
    unit.ap = Math.min(unit.ap, unit.maxAp);
  }

  canToggleCrouch(unit) {
    if (this.phase !== 'player') return fail('NOT_YOUR_TURN');
    if (!unit || !unit.alive || unit.side !== 'player') {
      return fail('INVALID_TARGET');
    }
    return ok();
  }

  async toggleCrouch(unit) {
    const check = this.canToggleCrouch(unit);
    if (!check.ok) return check;
    const crouching = !isCrouched(unit);
    if (crouching) {
      unit.stance = 'crouched';
      unit.maxAp = maxApFor(unit);
      if (!unit.stanceTouched && unit.ap > 0) {
        unit.ap = Math.min(unit.maxAp, unit.ap + RULES.crouchApBonus);
      }
    } else {
      unit.stance = 'standing';
      unit.maxAp = maxApFor(unit);
      unit.ap = Math.min(unit.ap, unit.maxAp);
    }
    unit.stanceTouched = true;
    this.stats.crouches += 1;
    await this._emit({
      type: 'status',
      kind: 'stance',
      unit,
      stance: unit.stance,
    });
    await this._say(
      crouching
        ? `${unitLabel(unit)} 切换为蹲姿：命中 +${RULES.crouchAccuracy} · 受击 −${RULES.crouchEvasion} · 行动点上限 +${RULES.crouchApBonus}`
        : `${unitLabel(unit)} 起身恢复站姿：行动点上限 ${RULES.baseAp}`,
      crouching ? 'accent' : 'info',
    );
    return ok({ stance: unit.stance });
  }

  async setOverwatch(unit) {
    const check = this.canOverwatch(unit);
    if (!check.ok) return check;
    unit.overwatch = true;
    unit.braced = false;
    unit.ap = 0;
    unit.hasMoved = true;
    unit.hasAttacked = true;
    this.stats.overwatches += 1;
    await this._emit({ type: 'status', kind: 'overwatch', unit });
    await this._say(
      `${unitLabel(unit)} 进入警戒：压迫射界，等待敌军移动（反应射击 −15 命中）`,
      'accent',
    );
    return ok({ kind: 'overwatch' });
  }

  async brace(unit) {
    const check = this.canBrace(unit);
    if (!check.ok) return check;
    unit.braced = true;
    unit.overwatch = false;
    unit.ap = 0;
    unit.hasMoved = true;
    unit.hasAttacked = true;
    this.stats.braces += 1;
    await this._emit({ type: 'status', kind: 'brace', unit });
    await this._say(
      `${unitLabel(unit)} 进入据守：利用地形收紧轮廓（+${RULES.braceCover} 掩体）`,
      'accent',
    );
    return ok({ kind: 'brace' });
  }

  async _triggerOverwatch(mover) {
    if (!mover?.alive || this.endState) return;
    const watchers = this.getPlayerUnits().filter(
      (unit) =>
        unit.alive &&
        unit.overwatch &&
        unit.suppressed <= 0 &&
        this.rangeFor(unit) > 1,
    );

    for (const watcher of watchers) {
      if (!mover.alive || this.endState) break;
      const profile = this.getAttackProfile(watcher, mover, watcher, {
        reaction: true,
      });
      if (!profile.valid) continue;
      if (profile.magBefore != null && profile.magBefore < 1) continue;

      watcher.overwatch = false;
      await this._emit({
        type: 'overwatch',
        unit: watcher,
        target: mover,
        profile,
      });
      await this._say(
        `${unitLabel(watcher)} 触发警戒射击：锁定 ${unitLabel(mover)}`,
        'accent',
      );
      await this._executeAttack(watcher, mover, { reaction: true });
    }
  }

  async _executeAttack(
    attacker,
    target,
    { reaction = false, profile: forcedProfile = null } = {},
  ) {
    if (!attacker?.alive || !target?.alive) return fail('INVALID_TARGET');
    const profile =
      forcedProfile ??
      this.getAttackProfile(attacker, target, attacker, { reaction });
    if (!profile.inRange) return fail('OUT_OF_RANGE', { profile });
    if (!profile.los) return fail('NO_LINE_OF_SIGHT', { profile });
    const slot = profile.ammoType
      ? this.currentAmmo(attacker, profile.ammoType)
      : null;
    if (slot && slot.mag < profile.rounds) {
      return fail('NO_AMMO', { profile });
    }

    const roll = Math.floor(this.rng() * 100) + 1;
    const hit = roll <= profile.chance;
    const crit = hit && this.rng() < profile.critChance;
    if (hit) {
      attacker.missStreak = 0;
    } else {
      attacker.missStreak = Math.min(99, (attacker.missStreak ?? 0) + 1);
    }
    const hpBefore = target.hp;
    const shieldBefore = target.shield;
    const moraleBefore = target.morale ?? null;
    const moraleStateBefore = moraleState(moraleBefore);
    let damage = 0;
    let shieldAbsorbed = 0;
    let rawDamage = 0;
    let suppressionApplied = 0;
    let nearMissSuppression = 0;
    let moraleLost = 0;
    let moraleBroke = false;

    if (!reaction) {
      attacker.ap = Math.max(0, attacker.ap - 1);
      attacker.hasAttacked = true;
    }
    if (slot) {
      slot.mag = Math.max(0, slot.mag - profile.rounds);
      attacker.roundsFired += profile.rounds;
      this.stats.roundsFired += profile.rounds;
    }
    this.stats.shots += 1;
    if (attacker.side === 'player') this.stats.playerShots += 1;
    if (reaction) this.stats.overwatchShots += 1;

    if (hit) {
      this.stats.hits += 1;
      if (attacker.side === 'player') this.stats.playerHits += 1;
      rawDamage = crit
        ? Math.round(profile.damage * RULES.critMultiplier)
        : profile.damage;
      if (target.shield > 0) {
        shieldAbsorbed = Math.min(target.shield, rawDamage);
        target.shield -= shieldAbsorbed;
      }
      damage = Math.max(0, rawDamage - shieldAbsorbed);
      target.hp = Math.max(0, target.hp - damage);
      if (attacker.side === 'player') this.stats.damageDealt += damage;
      if (target.side === 'player') this.stats.damageTaken += damage;
      if (
        target.hp > 0 &&
        attacker.suppress > 0 &&
        !target.objective &&
        !target.immobile
      ) {
        const effective = Math.max(
          0,
          attacker.suppress - (target.suppressionResistance ?? 0),
        );
        const before = target.suppressed;
        if (effective >= 1) {
          target.suppressed = Math.max(target.suppressed, effective);
          if (target.suppressed > before) {
            suppressionApplied = target.suppressed - before;
            target.overwatch = false;
            this.stats.suppressions += 1;
          }
        }
      }
      if (
        target.side === 'player' &&
        target.morale != null &&
        target.hp > 0
      ) {
        const before = target.morale;
        const stateBefore = moraleState(before);
        let loss = moraleLossForDamage(damage);
        if (suppressionApplied > 0) {
          loss += RULES.moraleSuppressedLoss;
        }
        target.morale = clamp(before - loss, 0, RULES.moraleMax);
        moraleLost = Math.max(0, before - target.morale);
        moraleBroke = stateBefore !== moraleState(target.morale);
        if (moraleBroke) this.stats.moraleBreaks += 1;
      }
    }

    if (
      !hit &&
      !reaction &&
      attacker.suppress > 0 &&
      target.alive &&
      target.hp > 0 &&
      !target.objective &&
      !target.immobile
    ) {
      const effective = Math.max(0, 1 - (target.suppressionResistance ?? 0));
      if (effective >= 1) {
        const before = target.suppressed;
        target.suppressed = Math.max(target.suppressed, effective);
        if (target.suppressed > before) {
          nearMissSuppression = target.suppressed - before;
          target.overwatch = false;
          this.stats.suppressions += 1;
        }
      }
    }

    const killed = hit && target.hp <= 0;
    const event = {
      type: 'attack',
      attacker,
      target,
      profile,
      roll,
      hit,
      crit,
      damage,
      rawDamage,
      shieldAbsorbed,
      shieldBefore,
      hpBefore,
      hpAfter: target.hp,
      killed,
      reaction,
      suppressionApplied,
      nearMissSuppression,
      moraleBefore,
      moraleAfter: target.morale ?? null,
      moraleLost,
      moraleBroke,
      moraleState: moraleState(target.morale ?? null),
      magazine: slot?.mag ?? null,
      reserve: slot?.reserve ?? null,
    };
    await this._emit(event);

    const shooter = attacker.side === 'player' ? 'good' : 'bad';
    const fireLabel = reaction
      ? '警戒射击'
      : profile.mode?.label
        ? `${profile.mode.label}射击`
        : '射击';
    if (!hit) {
      await this._say(
        `${unitLabel(attacker)} ${fireLabel}未命中 ${unitLabel(
          target,
        )}（命中率 ${profile.chance}%，掷 ${roll}）${
          nearMissSuppression > 0 ? ' · 近失压制' : ''
        }`,
        attacker.side === 'player' ? 'warn' : 'bad',
      );
    } else {
      const notes = [];
      if (crit) notes.push('暴击');
      if (shieldAbsorbed > 0) notes.push(`护盾吸收 ${shieldAbsorbed}`);
      if (suppressionApplied > 0) notes.push('压制');
      if (moraleLost > 0) notes.push(`士气 -${moraleLost}`);
      if (profile.rounds > 1) notes.push(`${profile.rounds} 发`);
      if (slot && slot.mag === 0) notes.push('弹匣已空');
      await this._say(
        `${unitLabel(attacker)} ${reaction ? '警戒射击命中' : '命中'} ${unitLabel(
          target,
        )}：${rawDamage} 伤害${notes.length ? `（${notes.join(' / ')}）` : ''}`,
        shooter,
      );
    }

    if (killed) {
      target.alive = false;
      target.ap = 0;
      if (target.side === 'player') this.stats.unitsLost += 1;
      else this.stats.kills += 1;
      await this._emit({ type: 'death', unit: target });
      await this._say(
        `${unitLabel(target)} ${target.objective ? '信号中断' : '失去战斗能力'}`,
        target.objective ? 'accent' : target.side === 'player' ? 'bad' : 'good',
      );
      if (attacker.side === 'player' && target.side !== 'player') {
        await this._applyMorale(attacker, 6, 'kill');
        for (const ally of this.getPlayerUnits()) {
          if (!ally.alive || ally.id === attacker.id) continue;
          if (manhattan(ally, target) > 5) continue;
          await this._applyMorale(ally, 3, 'kill_nearby');
        }
      }
      const shocked = await this._squadMoraleShock(target);
      if (shocked.length > 0) {
        await this._say(
          `${unitLabel(target)} 倒下，附近小队士气受挫。`,
          'bad',
        );
      }
      await this._checkBattleState();
    }

    return ok({
      hit,
      crit,
      damage,
      rawDamage,
      shieldAbsorbed,
      killed,
      reaction,
      suppressionApplied,
      nearMissSuppression,
      moraleLost,
      moraleBroke,
      magazine: slot?.mag ?? null,
      reserve: slot?.reserve ?? null,
      profile,
      hpBefore,
      hpAfter: target.hp,
    });
  }

  abilityTargets(unit) {
    if (!unit?.ability) return { kind: null, units: [], cells: [] };
    const ability = unit.ability;
    const range = this.abilityRangeFor(unit);
    if (ability.target === 'enemy') {
      const units = this.getHostiles().filter(
        (target) =>
          target.alive &&
          manhattan(unit, target) <= range &&
          hasLineOfSight(this.level, unit, target),
      );
      return { kind: 'enemy', units, cells: [] };
    }
    if (ability.target === 'ally') {
      const units = this.getPlayerUnits().filter(
        (target) => target.alive && manhattan(unit, target) <= range,
      );
      return { kind: 'ally', units, cells: [] };
    }
    const cells = cellsInRange(
      unit,
      range,
      this.level.map.width,
      this.level.map.height,
    ).filter((cell) => this.isPassableCell(cell.x, cell.y));
    return { kind: 'tile', units: [], cells };
  }

  canUseAbility(unit, target) {
    if (this.phase !== 'player') return fail('NOT_YOUR_TURN');
    if (!unit?.alive || unit.side !== 'player') return fail('INVALID_TARGET');
    if (!unit.ability) return fail('NO_ABILITY');
    if (unit.ap < 1) return fail('NO_AP');
    if (unit.cooldown > 0) return fail('ABILITY_COOLDOWN');
    const ability = unit.ability;
    const range = this.abilityRangeFor(unit);
    if (ability.ammoCost) {
      const slot = this.currentAmmo(unit);
      if (!slot || slot.mag < ability.ammoCost) return fail('NO_AMMO');
    }

    if (ability.target === 'tile') {
      if (!target) return fail('INVALID_TARGET');
      if (manhattan(unit, target) > range) return fail('OUT_OF_RANGE');
      if (!this.isPassableCell(target.x, target.y)) return fail('OCCUPIED');
      return ok();
    }

    if (!target || !target.alive) return fail('INVALID_TARGET');
    if (ability.target === 'enemy' && target.side === unit.side) {
      return fail('INVALID_TARGET');
    }
    if (ability.target === 'ally' && target.side !== unit.side) {
      return fail('INVALID_TARGET');
    }
    if (manhattan(unit, target) > range) return fail('OUT_OF_RANGE');
    if (
      ability.target === 'enemy' &&
      !hasLineOfSight(this.level, unit, target)
    ) {
      return fail('NO_LINE_OF_SIGHT');
    }
    if (
      ability.id === 'aegis' &&
      target.shield >= RULES.maxShield
    ) {
      return fail('SHIELD_FULL');
    }
    return ok();
  }

  async useAbility(unit, target) {
    const check = this.canUseAbility(unit, target);
    if (!check.ok) return check;
    const ability = unit.ability;

    if (ability.id === 'mark') {
      target.marked = 2;
      unit.ap = Math.max(0, unit.ap - 1);
      unit.cooldown = ability.cooldown;
      this.stats.marks += 1;
      await this._emit({
        type: 'ability',
        kind: 'mark',
        unit,
        target,
        duration: 2,
      });
      await this._say(
        `${unitLabel(unit)} 完成光谱标记：${unitLabel(target)}（2 回合）`,
        'accent',
      );
      return ok({ kind: 'mark', target });
    }

    if (ability.id === 'suppress_fire') {
      const slot = this.currentAmmo(unit);
      const affected = [];
      for (const victim of this.getHostiles()) {
        if (!victim.alive || victim.objective || victim.immobile) continue;
        if (victim.id !== target.id && manhattan(victim, target) > 1) continue;
        if (!hasLineOfSight(this.level, unit, victim)) continue;
        const duration = Math.max(
          0,
          RULES.suppressionDuration - (victim.suppressionResistance ?? 0),
        );
        if (duration < 1) continue;
        const before = victim.suppressed;
        victim.suppressed = Math.max(victim.suppressed, duration);
        victim.overwatch = false;
        if (victim.suppressed > before) {
          affected.push(victim);
          this.stats.suppressions += 1;
        }
      }
      slot.mag = Math.max(0, slot.mag - ability.ammoCost);
      unit.roundsFired += ability.ammoCost;
      this.stats.roundsFired += ability.ammoCost;
      unit.ap = Math.max(0, unit.ap - 1);
      unit.cooldown = ability.cooldown;
      await this._emit({
        type: 'ability',
        kind: 'suppress_fire',
        unit,
        target,
        victims: affected,
        rounds: ability.ammoCost,
        magazine: slot.mag,
      });
      await this._say(
        `${unitLabel(unit)} 压制射击：${affected.length} 个目标被钉在掩体后（弹匣 ${slot.mag}）`,
        'accent',
      );
      return ok({ kind: 'suppress_fire', target, victims: affected });
    }

    if (ability.id === 'aimed_shot') {
      const base = this.getAttackProfile(unit, target);
      if (!base.valid) return fail(base.reason ?? 'INVALID_TARGET', { profile: base });
      const aimed = {
        ...base,
        chance: Math.min(RULES.maxHitChance, base.chance + 12),
        damage: base.damage + 3,
        pierce: base.pierce + 2,
        effectiveArmor: Math.max(0, base.effectiveArmor - 2),
        aimBonus: 12,
      };
      const result = await this._executeAttack(unit, target, { profile: aimed });
      if (!result.ok) return result;
      unit.cooldown = ability.cooldown;
      this.stats.aimedShots += 1;
      await this._emit({
        type: 'ability',
        kind: 'aimed_shot',
        unit,
        target,
        result,
        profile: aimed,
      });
      await this._say(
        `${unitLabel(unit)} 完成定点狙杀：命中率 ${aimed.chance}%，伤害 ${aimed.damage}`,
        'accent',
      );
      return { ...result, kind: 'aimed_shot', profile: aimed };
    }

    if (ability.id === 'aegis') {
      const before = target.shield;
      target.shield = Math.min(RULES.maxShield, target.shield + 10);
      const applied = target.shield - before;
      unit.ap = Math.max(0, unit.ap - 1);
      unit.cooldown = ability.cooldown;
      await this._emit({
        type: 'ability',
        kind: 'aegis',
        unit,
        target,
        points: applied,
        shieldAfter: target.shield,
      });
      await this._say(
        `${unitLabel(unit)} 投射护盾：${unitLabel(target)} +${applied} 护盾`,
        'good',
      );
      return ok({ kind: 'aegis', target, applied });
    }

    if (ability.id === 'phase') {
      const from = { x: unit.x, y: unit.y };
      unit.x = target.x;
      unit.y = target.y;
      unit.ap = Math.max(0, unit.ap - 1);
      unit.hasMoved = true;
      unit.cooldown = ability.cooldown;
      await this._emit({
        type: 'ability',
        kind: 'phase',
        unit,
        from,
        to: { x: unit.x, y: unit.y },
      });
      await this._say(
        `${unitLabel(unit)} 相位跃迁至 ${formatCell(unit)}`,
        'accent',
      );
      return ok({ kind: 'phase', target });
    }

    return fail('NO_ABILITY');
  }

  async startPlayerRound() {
    if (this.endState) return;
    this.round += 1;
    this.phase = 'player';
    let healed = 0;

    for (const unit of this.units) {
      if (!unit.alive) continue;
      unit.marked = Math.max(0, unit.marked - 1);
      unit.suppressed = Math.max(0, unit.suppressed - 1);
      if (unit.side !== 'player') continue;
      // A squad that begins the round already crouched has already received
      // the third AP. Standing up and crouching again this turn must not
      // refund it.
      unit.stanceTouched = isCrouched(unit);
      unit.maxAp = maxApFor(unit);
      unit.ap = unit.maxAp;
      unit.hasMoved = false;
      unit.hasAttacked = false;
      unit.overwatch = false;
      unit.braced = false;
      unit.cooldown = Math.max(0, unit.cooldown - 1);
      if (this.round > 1 && unit.hp < unit.maxHp) {
        const amount = Math.min(3, unit.maxHp - unit.hp);
        unit.hp += amount;
        healed += amount;
      }
    }

    for (const unit of this.getPlayerUnits()) {
      if (!unit.alive) continue;
      const gain = this._moraleGain(unit);
      if (gain > 0) await this._applyMorale(unit, gain, 'recover');
    }

    await this._applyDeviceUpkeep();

    await this._emit({
      type: 'round',
      round: this.round,
    });
    await this._say(
      `第 ${this.round} 回合 · 协约行动`,
      'system',
    );
    if (healed > 0) {
      await this._say(`战地维生协议激活：全队恢复 ${healed} HP`, 'good');
    }
    await this._emit({ type: 'phase', phase: 'player' });
  }

  async _applyDeviceUpkeep() {
    if (this.deviceEffect('morale')) {
      for (const unit of this.getPlayerUnits()) {
        if (!unit.alive) continue;
        unit.morale = Math.min(unit.maxMorale ?? 100, unit.morale + 3);
      }
      this.stats.moraleRestores += 1;
      await this._say('城市广播在线：全队士气 +3', 'good');
    }
    if (this.deviceEffect('drone')) {
      const exposed = this.getHostiles().find(
        (hostile) =>
          hostile.alive &&
          hostile.marked <= 0 &&
          coverAt(this.level, hostile.x, hostile.y) === 0,
      );
      if (exposed) {
        exposed.marked = 1;
        this.stats.droneMarks += 1;
        await this._say(
          `无人机坞标记暴露目标：${unitLabel(exposed)}（命中 +${RULES.markedAccuracy}）`,
          'accent',
        );
      }
    }
  }

  async endPlayerRound() {
    if (this.phase !== 'player') return fail('NOT_YOUR_TURN');
    if (this.level.objectiveKind === 'eliminate') {
      if (!this.getHostiles().some((hostile) => hostile.alive)) {
        await this._finish('victory', '灰烬阵线北岸小组已全部失去战斗能力。');
        return ok();
      }
    } else {
      const beacon = this.getBeacon();
      if (beacon && !beacon.alive) {
        await this._finish('victory', '信标广播中断，轨道净火已获授权。');
        return ok();
      }
    }
    this.phase = 'enemy';
    this._enemyPhaseRunning = true;
    await this._emit({ type: 'phase', phase: 'enemy', round: this.round });
    await this._say(
      `敌军回合 · ${this.level.enemyShort ?? '敌方'}开始行动`,
      'warn',
    );
    try {
      await this._enemyPhase();
    } finally {
      this._enemyPhaseRunning = false;
    }
    return ok();
  }

  async _enemyPhase() {
    const actors = this.getHostiles().filter((unit) => unit.alive);
    for (const unit of actors) {
      unit.stanceTouched = isCrouched(unit);
      unit.maxAp = maxApFor(unit);
      unit.ap = unit.maxAp;
      unit.hasMoved = false;
      unit.hasAttacked = false;
      unit.overwatch = false;
      unit.braced = false;
    }

    if ((this.level.spawnRounds ?? []).includes(this.round)) {
      await this._spawnFromBeacon();
    }

    for (const unit of actors) {
      if (this.endState) return;
      await this.enemyTakeTurn(unit);
    }

    if (this.endState) return;
    await pause(160);
    await this.startPlayerRound();
  }

  async _spawnFromBeacon() {
    const beacon = this.getBeacon();
    if (!beacon || !beacon.alive) return;
    const room = (this.level.spawnCap ?? 0) - this.spawnedCount;
    if (room <= 0) return;

    const open = [];
    for (let radius = 1; radius <= 2; radius += 1) {
      for (const cell of cellsInRange(
        beacon,
        radius,
        this.level.map.width,
        this.level.map.height,
      )) {
        if (open.some((existing) => existing.x === cell.x && existing.y === cell.y)) {
          continue;
        }
        if (this.isPassableCell(cell.x, cell.y)) open.push(cell);
      }
    }
    const chosen = open.slice(0, Math.min(2, room));
    if (!chosen.length) {
      await this._say('信标孵化失败：周围没有可用生物质。', 'system');
      return;
    }

    const spawned = [];
    for (const cell of chosen) {
    const unit = createUnit({
      typeId: 'spawnling',
      x: cell.x,
      y: cell.y,
      tag: `B-${String(this.nextSpawnTag).padStart(2, '0')}`,
      side: this.enemySide,
      unitTypes: this.level.unitTypes ?? this.level.UNIT_TYPES,
      factions: this.level.factions ?? this.level.FACTIONS,
    });
      this.nextSpawnTag += 1;
      unit.ap = 0;
      this.units.push(unit);
      spawned.push(unit);
      this.spawnedCount += 1;
      this.stats.spawns += 1;
    }

    await this._emit({ type: 'spawn', units: spawned, beacon });
    await this._say(
      `生物质读数上升：信标孵化 ${spawned.length} 只幼体（${spawned
        .map((unit) => formatCell(unit))
        .join('、')}）`,
      'bad',
    );
  }

  async enemyTakeTurn(unit) {
    if (!unit || !unit.alive || unit.immobile || this.endState) return;
    if (unit.ap < 1) return;
    const targets = this.getPlayerUnits().filter((target) => target.alive);
    if (!targets.length) return;

    const openingShot = this._chooseEnemyShot(unit, targets);
    if (openingShot) {
      await this._executeAttack(unit, openingShot.target, {
        profile: openingShot.profile,
      });
      if (this.endState || !unit.alive) return;

      if (unit.ap >= 1 && !unit.hasMoved) {
        const reposition = this._bestEnemyMove(unit, targets, {
          afterShot: true,
        });
        if (reposition) {
          const nodes = this.reachable(unit);
          const path = pathFrom(nodes, reposition.x, reposition.y);
          if (path && path.length > 1) {
            await this._moveInternal(unit, path.slice(1), {
              tone: 'warn',
              text: `${unitLabel(unit)} 转移至 ${formatCell(reposition)}`,
            });
          }
        }
      }
    } else {
      const advance = this._bestEnemyMove(unit, targets, { afterShot: false });
      if (advance) {
        const nodes = this.reachable(unit);
        const path = pathFrom(nodes, advance.x, advance.y);
        if (path && path.length > 1) {
          await this._moveInternal(unit, path.slice(1), {
            tone: 'warn',
            text: `${unitLabel(unit)} 推进至 ${formatCell(advance)}`,
          });
        }
      }
      if (this.endState || !unit.alive) return;

      const followUp = this._chooseEnemyShot(unit, targets);
      if (followUp) {
        await this._executeAttack(unit, followUp.target, {
          profile: followUp.profile,
        });
      }
    }

    if (this.endState || !unit.alive) return;
    if (unit.ap >= 1) await this._hunkerDown(unit);
  }

  _enemyProfileUsable(profile) {
    return Boolean(
      profile?.valid &&
        (profile.magBefore == null || profile.magBefore >= profile.rounds),
    );
  }

  _enemyShotOptions(unit, targets) {
    return targets
      .map((target) => ({
        target,
        profile: this.getAttackProfile(unit, target),
      }))
      .filter((entry) => this._enemyProfileUsable(entry.profile));
  }

  _enemyTargetScore(unit, target, profile) {
    let score = profile.chance;
    const tactics = this._enemyTactics(unit);
    if (target.marked > 0) score += 22;
    if (target.morale != null && moraleState(target.morale) === 'pinned') {
      score += 18;
    }
    if (profile.damage >= effectiveHp(target)) score += 30;
    if (tactics.antiArmor && (target.vehicle || target.armor >= 3)) score += 38;
    if (tactics.precision && target.hp <= target.maxHp * 0.55) score += 12;
    if (tactics.suppression && target.overwatch) score += 24;
    if (tactics.raider) {
      const support = this.getPlayerUnits().filter(
        (ally) => ally.alive && ally.id !== target.id && manhattan(ally, target) <= 2,
      ).length;
      score -= support * 9;
    }
    if (tactics.leader) {
      const nearbyHostiles = this.getHostiles().filter(
        (ally) => ally.alive && ally.id !== unit.id && manhattan(ally, target) <= 3,
      ).length;
      score += Math.min(nearbyHostiles, 3) * 4;
    }
    return score - effectiveHp(target) * 0.35;
  }

  _enemyTactics(unit) {
    switch (unit.typeId) {
      case 'ash_breacher':
        return {
          desiredRange: 2,
          rangeWeight: 2.8,
          coverWeight: 0.8,
          exposureWeight: 18,
          assault: true,
        };
      case 'ash_raider':
        return {
          desiredRange: 3,
          rangeWeight: 2.1,
          coverWeight: 0.5,
          exposureWeight: 9,
          raider: true,
        };
      case 'ash_marksman':
        return {
          desiredRange: unit.optimal ?? 7,
          rangeWeight: 1.7,
          coverWeight: 2.4,
          elevationWeight: 5,
          exposureWeight: 16,
          precision: true,
        };
      case 'ash_lancer':
        return {
          desiredRange: unit.optimal ?? 6,
          rangeWeight: 1.3,
          coverWeight: 1.8,
          elevationWeight: 2,
          exposureWeight: 14,
          antiArmor: true,
        };
      case 'ash_gunner':
        return {
          desiredRange: unit.optimal ?? 5,
          rangeWeight: 1.1,
          coverWeight: 3,
          elevationWeight: 1.2,
          exposureWeight: 18,
          suppression: true,
          anchor: true,
        };
      case 'ash_shieldbearer':
        return {
          desiredRange: 2,
          rangeWeight: 1.5,
          coverWeight: 1.2,
          elevationWeight: 0.2,
          exposureWeight: 7,
          assault: true,
          screen: true,
        };
      case 'ash_leader':
        return {
          desiredRange: unit.optimal ?? 4,
          rangeWeight: 1.3,
          coverWeight: 1.8,
          elevationWeight: 1,
          exposureWeight: 15,
          leader: true,
        };
      default:
        return {
          desiredRange: unit.optimal ?? Math.min(unit.range ?? 4, 4),
          rangeWeight: 1,
          coverWeight: 2,
          elevationWeight: 0.3,
          exposureWeight: 14,
        };
    }
  }

  _chooseEnemyShot(unit, targets) {
    const options = this._enemyShotOptions(unit, targets);
    if (!options.length) return null;
    options.sort((a, b) => {
      const delta =
        this._enemyTargetScore(unit, b.target, b.profile) -
        this._enemyTargetScore(unit, a.target, a.profile);
      if (Math.abs(delta) > 0.0001) return delta;
      return a.target.tag < b.target.tag ? -1 : a.target.tag > b.target.tag ? 1 : 0;
    });
    return options[0];
  }

  _enemyOverwatchExposure(node, targets) {
    return targets.filter(
      (target) =>
        target.overwatch &&
        target.suppressed <= 0 &&
        manhattan(node, target) <= this.rangeFor(target) &&
        hasLineOfSight(this.level, node, target),
    ).length;
  }

  _enemyMoveScore(unit, node, targets, { afterShot = false } = {}) {
    const eligible = targets.filter(
      (target) =>
        target.alive &&
        target.side === 'player' &&
        this._enemyProfileUsable(this.getAttackProfile(unit, target, node)),
    );
    const tactics = this._enemyTactics(unit);
    const nearestTarget = targets.reduce(
      (best, target) =>
        target.alive && (!best || manhattan(node, target) < manhattan(node, best))
          ? target
          : best,
      null,
    );
    const nearest = nearestTarget ? manhattan(node, nearestTarget) : Infinity;
    const cover = coverAt(this.level, node.x, node.y);
    const elevation = this.tile(node.x, node.y)?.elevation ?? 0;
    const exposure = this._enemyOverwatchExposure(node, targets);
    const canAttack = eligible.length > 0;
    const rangeFit = Number.isFinite(nearest)
      ? -Math.abs(nearest - tactics.desiredRange) * tactics.rangeWeight
      : 0;
    let cohesion = 0;
    if (tactics.leader) {
      const nearby = this.getHostiles().filter(
        (ally) => ally.alive && ally.id !== unit.id && manhattan(node, ally) <= 3,
      ).length;
      cohesion = Math.min(nearby, 2) * 5;
    }
    if (tactics.screen) {
      const nearestSquadmate = this.getHostiles().reduce(
        (best, ally) => ally.alive && ally.id !== unit.id
          ? Math.min(best, manhattan(node, ally))
          : best,
        Infinity,
      );
      if (nearestSquadmate <= 2) cohesion += 5;
    }
    const base =
      cover * tactics.coverWeight * (afterShot ? 1.15 : 1) +
      elevation * (tactics.elevationWeight ?? 0.3) -
      exposure * tactics.exposureWeight +
      rangeFit +
      cohesion -
      (Number.isFinite(nearest) ? nearest * (afterShot ? 0.08 : tactics.assault ? 0.12 : 0.3) : 0);
    return base + (afterShot ? 0 : canAttack ? 60 : 0) - (afterShot && tactics.anchor ? 5 : 0);
  }

  _bestEnemyMove(unit, targets, { afterShot = false } = {}) {
    const nodes = this.reachable(unit);
    const currentScore = this._enemyMoveScore(
      unit,
      { x: unit.x, y: unit.y },
      targets,
      { afterShot },
    );
    let best = null;
    for (const node of nodes.values()) {
      if (node.x === unit.x && node.y === unit.y) continue;
      if (node.cost <= 0) continue;
      const score = this._enemyMoveScore(unit, node, targets, { afterShot });
      if (!best || score > best.score) {
        best = { x: node.x, y: node.y, score };
      }
    }
    const threshold = afterShot ? 3 : 0.25;
    return best && best.score > currentScore + threshold ? best : null;
  }

  async _hunkerDown(unit) {
    if (!unit?.alive || unit.ap < 1 || unit.braced) return;
    unit.braced = true;
    unit.overwatch = false;
    unit.ap = 0;
    unit.hasMoved = true;
    await this._say(
      `${unitLabel(unit)} 就地据守：收紧轮廓，等待下一轮射击窗口（+${RULES.braceCover} 掩体）`,
      'warn',
    );
  }

  async _checkBattleState() {
    if (this.endState) return;
    if (this.level.objectiveKind === 'eliminate') {
      if (!this.getHostiles().some((hostile) => hostile.alive)) {
        await this._finish('victory', '灰烬阵线北岸小组已全部失去战斗能力。');
        return;
      }
    } else {
      const beacon = this.getBeacon();
      if (!beacon || !beacon.alive) {
        await this._finish('victory', '信标广播中断，轨道净火已获授权。');
        return;
      }
    }
    const survivors = this.getPlayerUnits().filter((unit) => unit.alive);
    if (!survivors.length) {
      await this._finish('defeat', '特遣队失去全部战斗能力。');
    }
  }

  async _finish(outcome, reason) {
    if (this.endState) return;
    this.phase = 'ended';
    const survivors = this.getPlayerUnits().filter((unit) => unit.alive);
    this.endState = {
      outcome,
      reason,
      round: this.round,
      survivors: survivors.length,
      secondary:
        outcome === 'victory' &&
        (this.devices.length
          ? this.devices.every((device) => device.captured)
          : this.stats.unitsLost === 0),
      stats: { ...this.stats },
    };
    await this._say(
      outcome === 'victory'
        ? `任务完成：${reason}`
        : `任务失败：${reason}`,
      outcome === 'victory' ? 'good' : 'bad',
    );
    await this._emit({
      type: 'end',
      outcome,
      reason,
      endState: this.endState,
    });
  }

  describeFailure(reason) {
    return describeReason(reason);
  }
}
