import test from 'node:test';
import assert from 'node:assert/strict';
import MISSION_01 from '../src/content/mission01.js';
import { Battle } from '../src/game/battle.js';
import { RULES, attackProfile, hasLineOfSight } from '../src/core/rules.js';
import { manhattan } from '../src/core/grid.js';

async function cityBattle() {
  const battle = new Battle(MISSION_01, { seed: 11 });
  await battle.start();
  return battle;
}

function roofTiles(battle) {
  return battle.level.map.tiles.flat().filter((tile) => tile.roofAccess);
}

function streetPassable(map, x, y) {
  const tile = map.tiles[y]?.[x];
  return Boolean(tile?.passable && !tile.prop?.blocksMove);
}

function streetReachable(map, start) {
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  while (queue.length) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !streetPassable(map, nx, ny)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function findStreetTarget(battle, roof, distance) {
  for (const tile of battle.level.map.tiles.flat()) {
    if (!tile.passable || tile.prop?.blocksMove) continue;
    if (battle.unitAt(tile.x, tile.y)) continue;
    if (manhattan(roof, tile) !== distance) continue;
    if (!hasLineOfSight(battle.level, roof, tile)) continue;
    return tile;
  }
  return null;
}

test('city core exposes eight connected stairwells on raised building roofs', async () => {
  const battle = await cityBattle();
  const map = battle.level.map;
  const roofs = roofTiles(battle);
  assert.equal(roofs.length, 8);
  assert.deepEqual(
    roofs.map((tile) => tile.roofAccess.code).sort(),
    ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'],
  );
  assert.equal(new Set(roofs.map((tile) => tile.roofAccess.name)).size, 8);

  const start = battle.getPlayerUnits()[0];
  const reached = streetReachable(map, start);
  for (const tile of roofs) {
    assert.equal(tile.terrain, 'building', `${tile.roofAccess.code}: building roof`);
    assert.ok(tile.elevation > 0, `${tile.roofAccess.code}: elevated roof`);
    assert.equal(tile.prop, null, `${tile.roofAccess.code}: stairwell is not blocked by a prop`);
    const approaches = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: tile.x + dx, y: tile.y + dy }))
      .filter((cell) => streetReachable(map, start).has(`${cell.x},${cell.y}`));
    assert.ok(
      approaches.length > 0,
      `${tile.roofAccess.code}: needs a connected street approach`,
    );
    assert.ok(
      approaches.every((cell) => streetPassable(map, cell.x, cell.y)),
      `${tile.roofAccess.code}: approaches must be passable street tiles`,
    );
    // The roof has at least one open approach on the street network.
    assert.ok(reached.has(`${approaches[0].x},${approaches[0].y}`));
  }
});

test('a squad climbs to a roof, gains range, and descends on its next activation', async () => {
  const battle = await cityBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const baseRange = battle.rangeFor(unit);
  assert.equal(baseRange, unit.weapon.range);
  unit.x = 18;
  unit.y = 7;
  unit.onRoof = false;
  const roof = battle.tile(17, 7);
  assert.equal(roof.roofAccess.code, 'R4');
  assert.equal(battle.unitAt(17, 7), null);

  const moves = battle.roofMovesFor(unit);
  assert.deepEqual(
    moves.ascend.map(({ x, y }) => ({ x, y })),
    [{ x: 17, y: 7 }],
  );
  assert.equal(moves.ascend[0].roof.code, 'R4');
  assert.equal(battle.roofCheck(unit, 'ascend').ok, true);

  const apBefore = unit.ap;
  const climbed = await battle.climbRoof(unit, { x: 17, y: 7 });
  assert.equal(climbed.ok, true);
  assert.equal(unit.x, 17);
  assert.equal(unit.y, 7);
  assert.equal(unit.onRoof, true);
  assert.equal(battle.isOnRoof(unit), true);
  assert.equal(unit.ap, apBefore - 1);
  assert.equal(unit.hasMoved, true);
  assert.equal(battle.stats.roofClimbs, 1);
  assert.equal(battle.rangeFor(unit), baseRange + RULES.rooftopRangeBonus);
  assert.equal(
    battle.loadoutFor(unit).range,
    unit.weapon.range + RULES.rooftopRangeBonus,
  );
  assert.equal(
    battle.abilityRangeFor(unit),
    unit.ability.range + RULES.rooftopRangeBonus,
  );
  assert.equal(battle.roofMovesFor(unit).ascend.length, 0);
  assert.deepEqual(
    battle.roofMovesFor(unit).descend.map(({ x, y }) => ({ x, y })),
    [{ x: 18, y: 7 }],
  );
  assert.equal((await battle.moveUnit(unit, { x: 18, y: 7 })).reason, 'ALREADY_MOVED');
  assert.equal(battle.roofCheck(unit, 'ascend').reason, 'ALREADY_MOVED');
  assert.equal(battle.roofCheck(unit, 'descend').reason, 'ALREADY_MOVED');

  await battle.startPlayerRound();
  assert.equal(unit.ap, 2);
  assert.equal(unit.hasMoved, false);
  assert.equal(unit.onRoof, true);
  assert.equal(battle.isOnRoof(unit), true);
  assert.equal(battle.roofCheck(unit, 'ascend').reason, 'ALREADY_ON_ROOF');
  assert.equal(battle.roofCheck(unit, 'descend').ok, true);

  const descended = await battle.descendRoof(unit, { x: 18, y: 7 });
  assert.equal(descended.ok, true);
  assert.equal(unit.x, 18);
  assert.equal(unit.y, 7);
  assert.equal(unit.onRoof, false);
  assert.equal(battle.isOnRoof(unit), false);
  assert.equal(unit.ap, 1);
  assert.equal(unit.hasMoved, true);
  assert.equal(battle.stats.roofDescents, 1);
  assert.equal(battle.rangeFor(unit), baseRange);

  await battle.startPlayerRound();
  assert.equal(unit.hasMoved, false);
  assert.equal(battle.roofCheck(unit, 'descend').reason, 'NOT_ON_ROOF');
  assert.equal(battle.roofMovesFor(unit).descend.length, 0);
});

test('roof access rejects units without a stairwell and is blocked by occupants', async () => {
  const battle = await cityBattle();
  const [climber, blocker, farUnit] = battle.getPlayerUnits();
  assert.equal(battle.roofCheck(farUnit, 'ascend').reason, 'NO_ROOF_ACCESS');
  assert.equal(battle.roofCheck(farUnit, 'descend').reason, 'NOT_ON_ROOF');
  assert.equal(battle.roofCheck(farUnit, 'teleport').reason, 'INVALID_TARGET');

  climber.x = 18;
  climber.y = 7;
  blocker.x = 17;
  blocker.y = 7;
  blocker.onRoof = true;
  assert.equal(battle.roofCheck(climber, 'ascend').reason, 'ROOF_OCCUPIED');
  const refused = await battle.climbRoof(climber, { x: 17, y: 7 });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'ROOF_OCCUPIED');
  assert.equal(climber.x, 18);
  assert.equal(climber.y, 7);
  assert.equal(climber.onRoof ?? false, false);
  assert.equal(battle.stats.roofClimbs, 0);
});

test('a roof with every street exit occupied cannot be left', async () => {
  const battle = await cityBattle();
  const [climber, blocker] = battle.getPlayerUnits();
  climber.x = 18;
  climber.y = 7;
  const climbed = await battle.climbRoof(climber, { x: 17, y: 7 });
  assert.equal(climbed.ok, true);

  blocker.x = 18;
  blocker.y = 7;
  await battle.startPlayerRound();
  assert.equal(battle.roofCheck(climber, 'descend').reason, 'NO_DESCENT');
  const refused = await battle.descendRoof(climber, { x: 18, y: 7 });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'NO_DESCENT');
  assert.equal(climber.x, 17);
  assert.equal(climber.y, 7);
  assert.equal(climber.onRoof, true);
  assert.equal(climber.ap, 2);
  assert.equal(climber.hasMoved, false);
  assert.equal(battle.stats.roofDescents, 0);
});

test('rooftop range is applied when checking an attack target', async () => {
  const battle = await cityBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles()[0];
  const roof = battle.tile(15, 7);
  assert.equal(roof.roofAccess.code, 'R3');
  const baseRange = unit.weapon.range;
  const targetCell = findStreetTarget(battle, roof, baseRange + 1);
  assert.ok(targetCell, 'expected a visible street tile just beyond the carbine range');

  unit.x = roof.x;
  unit.y = roof.y;
  unit.onRoof = false;
  target.x = targetCell.x;
  target.y = targetCell.y;
  const fromStreet = battle.getAttackProfile(unit, target);
  assert.equal(fromStreet.distance, baseRange + 1);
  assert.equal(fromStreet.inRange, false);
  assert.equal(fromStreet.reason, 'OUT_OF_RANGE');
  assert.equal(battle.loadoutFor(unit).range, baseRange);

  unit.onRoof = true;
  const fromRoof = battle.getAttackProfile(unit, target);
  assert.equal(battle.isOnRoof(unit), true);
  assert.equal(fromRoof.distance, baseRange + 1);
  assert.equal(fromRoof.inRange, true);
  assert.equal(fromRoof.los, true);
  assert.equal(fromRoof.valid, true);
  assert.equal(battle.loadoutFor(unit).range, baseRange + RULES.rooftopRangeBonus);
});

test('an elevated target gains rooftop cover, stacking with terrain and brace', async () => {
  const battle = await cityBattle();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const defender = battle.getHostiles()[0];
  attacker.x = 18;
  attacker.y = 7;
  attacker.onRoof = false;
  defender.x = 17;
  defender.y = 7;
  defender.onRoof = false;
  defender.braced = false;
  defender.marked = 0;

  const onStreet = battle.getAttackProfile(attacker, defender);
  assert.equal(onStreet.valid, true);
  assert.equal(onStreet.rooftopCover, 0);

  defender.onRoof = true;
  const onRoof = battle.getAttackProfile(attacker, defender);
  assert.equal(onRoof.rooftopCover, RULES.rooftopCoverBonus);
  assert.equal(onRoof.cover, onStreet.cover + RULES.rooftopCoverBonus);
  assert.ok(onRoof.chance < onStreet.chance);

  defender.braced = true;
  const bracedOnRoof = battle.getAttackProfile(attacker, defender);
  assert.equal(bracedOnRoof.braceCover, RULES.braceCover);
  assert.equal(
    bracedOnRoof.cover,
    onRoof.cover + RULES.braceCover,
    'rooftop cover and brace cover should stack',
  );
  assert.ok(bracedOnRoof.chance < onRoof.chance);
});

test('rules.attackProfile applies +15 rooftop cover only on a roof access tile', () => {
  const tiles = Array.from({ length: 3 }, (_, y) =>
    Array.from({ length: 5 }, (_, x) => ({
      x,
      y,
      terrain: 'street',
      elevation: 0,
      passable: true,
      cover: x === 3 && y === 1 ? 10 : 0,
      blocksSight: false,
      prop: null,
      roofAccess: x === 3 && y === 1 ? { code: 'T-01', name: '测试梯' } : null,
    })),
  );
  const level = { map: { width: 5, height: 3, tiles } };
  const attacker = {
    x: 1,
    y: 1,
    range: 5,
    optimal: 5,
    accuracy: 80,
    damage: 10,
    pierce: 0,
  };
  const defender = {
    x: 3,
    y: 1,
    evasion: 0,
    armor: 0,
    marked: 0,
    braced: false,
  };

  const ground = attackProfile({ level, attacker, defender });
  assert.equal(ground.terrainCover, 10);
  assert.equal(ground.rooftopCover, 0);
  assert.equal(ground.cover, 10);
  assert.equal(ground.chance, 70);

  defender.onRoof = true;
  const roof = attackProfile({ level, attacker, defender });
  assert.equal(roof.terrainCover, 10);
  assert.equal(roof.rooftopCover, RULES.rooftopCoverBonus);
  assert.equal(roof.cover, 25);
  assert.equal(roof.chance, 55);

  defender.braced = true;
  const braced = attackProfile({ level, attacker, defender });
  assert.equal(braced.cover, 40);
  assert.equal(braced.chance, 40);

  tiles[1][3].roofAccess = null;
  const withoutStairwell = attackProfile({ level, attacker, defender });
  assert.equal(withoutStairwell.rooftopCover, 0);
  assert.equal(withoutStairwell.cover, 25);
});
