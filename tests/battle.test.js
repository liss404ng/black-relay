import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_01 } from '../src/content/level01.js';
import { Battle } from '../src/game/battle.js';
import { damageAfterArmor, moraleState } from '../src/core/rules.js';

async function freshBattle(seed = 7) {
  const battle = new Battle(LEVEL_01, { seed });
  await battle.start();
  return battle;
}

test('level and battle start with a valid deployment', async () => {
  const battle = await freshBattle();
  assert.equal(battle.round, 1);
  assert.equal(battle.phase, 'player');
  assert.equal(battle.getPlayerUnits().length, 4);
  assert.equal(battle.getHostiles().length, 7);
  assert.equal(battle.getUnitById('missing'), null);
  assert.equal(battle.getBeacon().tag, 'CORE');
  assert.ok(battle.getPlayerUnits().every((unit) => unit.ap === 2));
  assert.ok(battle.getPlayerUnits().every((unit) => unit.alive));
});

test('moving spends one AP and blocks a second move', async () => {
  const battle = await freshBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const nodes = battle.reachableCellsFor(unit);
  const destination = nodes.find((node) => node.cost > 0 && !battle.unitAt(node.x, node.y));
  assert.ok(destination, 'expected at least one reachable cell');

  const result = await battle.moveUnit(unit, destination);
  assert.equal(result.ok, true);
  assert.equal(unit.x, destination.x);
  assert.equal(unit.y, destination.y);
  assert.equal(unit.ap, 1);
  assert.equal(unit.hasMoved, true);

  const again = await battle.moveUnit(unit, destination);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'ALREADY_MOVED');
});

test('forced hit and crit resolve damage and stats', async () => {
  const battle = await freshBattle(1);
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  battle.rng = () => 0;

  const result = await battle.attack(attacker, target);
  assert.equal(result.ok, true);
  assert.equal(result.hit, true);
  assert.equal(result.crit, true);
  assert.equal(result.damage, 8);
  assert.equal(target.hp, 6);
  assert.equal(attacker.ap, 1);
  assert.equal(attacker.hasAttacked, true);
  assert.equal(battle.stats.shots, 1);
  assert.equal(battle.stats.hits, 1);
  assert.equal(battle.stats.damageDealt, 8);
});

test('mark applies a debuff and starts its cooldown', async () => {
  const battle = await freshBattle();
  const caster = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  const check = battle.canUseAbility(caster, target);
  assert.equal(check.ok, true, JSON.stringify(check));

  const events = [];
  battle.onEvent((event) => events.push(event));
  const result = await battle.useAbility(caster, target);
  assert.equal(result.ok, true);
  assert.equal(result.kind, 'mark');
  assert.equal(target.marked, 2);
  assert.equal(caster.cooldown, 2);
  assert.equal(caster.ap, 1);
  assert.ok(events.some((event) => event.type === 'ability' && event.kind === 'mark'));
});

function placeTarget(battle, attacker, target, maxDistance = 6) {
  for (let y = 0; y < battle.level.map.height; y += 1) {
    for (let x = 0; x < battle.level.map.width; x += 1) {
      if (x === attacker.x && y === attacker.y) continue;
      if (!battle.isPassableCell(x, y)) continue;
      const occupant = battle.unitAt(x, y);
      if (occupant && occupant !== target) continue;
      if (Math.abs(x - attacker.x) + Math.abs(y - attacker.y) > maxDistance) continue;
      target.x = x;
      target.y = y;
      if (battle.getAttackProfile(attacker, target).valid) return target;
    }
  }
  throw new Error('no valid firing position found');
}

test('light armor starts with a loaded HE belt and can fire its autocannon', async () => {
  const battle = await freshBattle(4);
  const armor = battle.getPlayerUnits().find((entry) => entry.tag === 'H-04');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');

  assert.equal(armor.ammoType, 'he');
  assert.equal(armor.ammo.he.mag, 12);
  placeTarget(battle, armor, target, 9);
  battle.rng = () => 0.5;
  const hpBefore = target.hp;

  const result = await battle.attack(armor, target);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.hit, true);
  assert.equal(armor.ammo.he.mag, 11);
  assert.ok(target.hp < hpBefore);
});

test('burst fire spends three rounds and reload refills from reserve', async () => {
  const battle = await freshBattle(3);
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  placeTarget(battle, unit, target);
  await battle.setFireMode(unit, 'burst');

  const profile = battle.getAttackProfile(unit, target);
  assert.equal(profile.rounds, 3);
  assert.equal(profile.magBefore, 30);
  assert.equal(profile.magAfter, 27);

  battle.rng = () => 0.01;
  const result = await battle.attack(unit, target);
  assert.equal(result.ok, true);
  assert.equal(result.magazine, 27);
  assert.equal(unit.ammo.standard.mag, 27);
  assert.equal(battle.stats.roundsFired, 3);
  assert.equal(unit.ap, 1);

  const reloaded = await battle.reload(unit);
  assert.equal(reloaded.ok, true);
  assert.equal(unit.ammo.standard.mag, 30);
  assert.equal(unit.ammo.standard.reserve, 87);
  assert.equal(unit.ap, 0);
  assert.equal(battle.stats.reloads, 1);
});

test('an empty magazine blocks overwatch until reload', async () => {
  const battle = await freshBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  unit.ammo.standard.mag = 0;

  assert.equal(battle.canOverwatch(unit).reason, 'NO_AMMO');
  const reloaded = await battle.reload(unit);
  assert.equal(reloaded.ok, true);
  assert.equal(unit.ammo.standard.mag, 50);
  assert.equal(unit.ammo.standard.reserve, 50);
  assert.equal(battle.canOverwatch(unit).ok, true);
});

test('aimed shot spends one round, adds accuracy and damage, and starts cooldown', async () => {
  const battle = await freshBattle(5);
  const shooter = battle.getPlayerUnits().find((entry) => entry.tag === 'H-03');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  placeTarget(battle, shooter, target, 9);
  const base = battle.getAttackProfile(shooter, target);
  battle.rng = () => 0.99;

  const result = await battle.useAbility(shooter, target);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.kind, 'aimed_shot');
  assert.equal(shooter.ammo.standard.mag, 19);
  assert.equal(shooter.cooldown, 3);
  assert.equal(shooter.ap, 1);
  assert.equal(battle.stats.aimedShots, 1);
  assert.ok(result.profile.chance >= base.chance);
  assert.ok(result.profile.damage >= base.damage + 3);
  assert.equal(battle.stats.roundsFired, 1);
});

test('suppressive fire pins the target and nearby hostiles', async () => {
  const battle = await freshBattle(2);
  const gunner = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  placeTarget(battle, gunner, target, 7);
  const magBefore = gunner.ammo.standard.mag;
  const result = await battle.useAbility(gunner, target);

  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.kind, 'suppress_fire');
  assert.ok(result.victims.includes(target));
  assert.equal(target.suppressed, 2);
  assert.equal(gunner.ammo.standard.mag, magBefore - 10);
  assert.equal(gunner.cooldown, 2);
  assert.equal(battle.stats.suppressions >= 1, true);
});

test('destroying the beacon ends the battle in victory', async () => {
  const battle = await freshBattle();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-03');
  const beacon = battle.getBeacon();
  const ends = [];

  attacker.x = beacon.x - 1;
  attacker.y = beacon.y;
  beacon.hp = 1;
  battle.rng = () => 0;
  battle.onEvent((event) => {
    if (event.type === 'end') ends.push(event);
  });

  const result = await battle.attack(attacker, beacon);
  assert.equal(result.ok, true);
  assert.equal(beacon.alive, false);
  assert.equal(battle.endState.outcome, 'victory');
  assert.equal(battle.phase, 'ended');
  assert.equal(ends.length, 1);
  assert.equal(ends[0].endState.outcome, 'victory');
});

test('overwatch ends activation and fires a reaction shot', async () => {
  const battle = await freshBattle(3);
  const watcher = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const mover = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  mover.x = 3;
  mover.y = 2;
  assert.equal(
    battle.getAttackProfile(watcher, mover, watcher, { reaction: true }).valid,
    true,
  );

  const armed = await battle.setOverwatch(watcher);
  assert.equal(armed.ok, true);
  assert.equal(watcher.overwatch, true);
  assert.equal(watcher.ap, 0);
  assert.equal(watcher.hasAttacked, true);
  assert.equal(battle.canOverwatch(watcher).reason, 'ALREADY_OVERWATCH');

  const hpBefore = mover.hp;
  battle.rng = () => 0.5;
  const moved = await battle._moveInternal(mover, [{ x: 2, y: 2 }]);
  assert.equal(moved.ok, true);
  assert.equal(watcher.overwatch, false);
  assert.equal(mover.hp, hpBefore - 5);
  assert.equal(battle.stats.overwatchShots, 1);
  assert.equal(battle.stats.shots, 1);
  assert.equal(watcher.ap, 0);
});

test('brace trades the activation for cover and lowers incoming hit chance', async () => {
  const battle = await freshBattle();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const defender = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  const before = battle.getAttackProfile(attacker, defender);

  const result = await battle.brace(defender);
  assert.equal(result.ok, true);
  assert.equal(defender.braced, true);
  assert.equal(defender.ap, 0);
  assert.equal(battle.stats.braces, 1);

  const after = battle.getAttackProfile(attacker, defender);
  assert.equal(after.braceCover, 15);
  assert.equal(after.cover, before.cover + 15);
  assert.ok(after.chance < before.chance);
});

test('suppression applies on hit, penalizes accuracy, and expires', async () => {
  const battle = await freshBattle(1);
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  placeTarget(battle, attacker, target, 7);
  battle.rng = () => 0.1;

  const result = await battle.attack(attacker, target);
  assert.equal(result.ok, true);
  assert.equal(result.suppressionApplied, 2);
  assert.equal(target.suppressed, 2);
  assert.equal(battle.stats.suppressions, 1);

  attacker.suppressed = 1;
  const suppressed = battle.getAttackProfile(attacker, target);
  attacker.suppressed = 0;
  const clear = battle.getAttackProfile(attacker, target);
  assert.equal(suppressed.suppressionPenalty, 15);
  assert.ok(suppressed.chance < clear.chance);

  await battle.startPlayerRound();
  assert.equal(target.suppressed, 1);
  await battle.startPlayerRound();
  assert.equal(target.suppressed, 0);
});

test('morale thresholds penalize accuracy and pin overwatch', async () => {
  const battle = await freshBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  unit.morale = 40;
  assert.equal(moraleState(unit.morale), 'shaken');

  const shaken = battle.getAttackProfile(unit, battle.getHostiles()[0]);
  unit.morale = 20;
  assert.equal(moraleState(unit.morale), 'pinned');
  const pinned = battle.getAttackProfile(unit, battle.getHostiles()[0]);
  assert.equal(shaken.moralePenalty, 10);
  assert.equal(pinned.moralePenalty, 20);
  assert.ok(pinned.chance < shaken.chance);
  assert.equal(battle.canOverwatch(unit).reason, 'MORALE_PINNED');

  const event = [];
  battle.onEvent((value) => event.push(value));
  const result = await battle._applyMorale(unit, 8, 'test');
  assert.equal(result.after, 28);
  assert.equal(result.broke, true);
  assert.equal(moraleState(unit.morale), 'shaken');
  assert.equal(battle.stats.moraleBreaks, 1);
  assert.ok(event.some((value) => value.type === 'morale' && value.reason === 'test'));
});

test('pierce reduces effective armor and damage always chips', () => {
  assert.equal(damageAfterArmor({ damage: 5, armor: 4, pierce: 2 }), 3);
  assert.equal(
    damageAfterArmor({ damage: 5, armor: 4, pierce: 2, marked: true }),
    5,
  );
  assert.equal(damageAfterArmor({ damage: 1, armor: 9 }), 1);
});

test('enemy AI fires from cover and hunkers when it cannot reposition', async () => {
  const battle = await freshBattle(5);
  const enemy = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  const target = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  placeTarget(battle, enemy, target, 6);
  enemy.ap = 2;
  enemy.move = 0;
  battle.rng = () => 0.99;

  const shotsBefore = battle.stats.shots;
  await battle.enemyTakeTurn(enemy);

  assert.equal(battle.stats.shots, shotsBefore + 1);
  assert.equal(enemy.hasAttacked, true);
  assert.equal(enemy.ap, 0);
  assert.equal(enemy.braced, true);
  assert.equal(battle.getAttackProfile(target, enemy).braceCover, 15);
});

test('enemy AI spends its full activation when it has no opening shot', async () => {
  const battle = await freshBattle(9);
  const enemy = battle.getHostiles().find((entry) => entry.tag === 'B-02');
  enemy.ap = 2;
  const shotsBefore = battle.stats.shots;

  await battle.enemyTakeTurn(enemy);

  assert.equal(enemy.ap, 0);
  assert.ok(
    enemy.hasMoved || enemy.hasAttacked || enemy.braced,
    'enemy should use its activation instead of keeping AP',
  );
  assert.equal(battle.stats.shots, shotsBefore);
});

test('enemy AI prioritizes a marked, pinned target', async () => {
  const battle = await freshBattle(3);
  const enemy = battle.getHostiles().find((entry) => entry.tag === 'B-02');
  const marked = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const healthy = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  placeTarget(battle, enemy, marked, 6);
  placeTarget(battle, enemy, healthy, 6);
  marked.marked = 2;
  marked.morale = 20;

  const choice = battle._chooseEnemyShot(enemy, [marked, healthy]);
  assert.ok(choice, 'expected a valid shot');
  assert.equal(choice.target, marked);
});

test('enemy AI advances from deployment and opens fire within three rounds', async () => {
  const battle = await freshBattle(21);
  const before = new Map(
    battle.getHostiles().filter((entry) => !entry.immobile).map((entry) => [entry.tag, `${entry.x},${entry.y}`]),
  );

  for (let round = 0; round < 3; round += 1) {
    await battle.endPlayerRound();
  }

  const advanced = battle
    .getHostiles()
    .filter((entry) => !entry.immobile && before.has(entry.tag))
    .some((entry) => before.get(entry.tag) !== `${entry.x},${entry.y}`);

  assert.ok(advanced, 'at least one hostile should leave its deployment cell');
  assert.ok(battle.stats.shots > 0, 'the brood should open fire instead of hunkering forever');
  assert.ok(battle.stats.damageTaken > 0, 'the brood should be able to reach a squad member');
});
