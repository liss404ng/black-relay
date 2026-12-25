import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_01 } from '../src/content/level01.js';
import { MISSION_01 } from '../src/content/mission01.js';
import { Battle } from '../src/game/battle.js';
import { RULES, damageAfterArmor, isCrouched, moraleState } from '../src/core/rules.js';

async function freshBattle(seed = 7) {
  const battle = new Battle(LEVEL_01, { seed });
  await battle.start();
  return battle;
}

async function freshMission(seed = 7) {
  const battle = new Battle(MISSION_01, { seed });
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

test('Ash unit roles drive distinct movement and target priorities', async () => {
  const battle = new Battle(MISSION_01, { seed: 14 });
  await battle.start();
  const findEnemy = (typeId) => battle.getHostiles().find((unit) => unit.typeId === typeId);
  const breacher = findEnemy('ash_breacher');
  const marksman = findEnemy('ash_marksman');
  const gunner = findEnemy('ash_gunner');
  const lancer = findEnemy('ash_lancer');
  const raider = findEnemy('ash_raider');
  const shield = findEnemy('ash_shieldbearer');

  assert.ok(battle._enemyTactics(breacher).desiredRange < battle._enemyTactics(marksman).desiredRange);
  assert.ok(battle._enemyTactics(gunner).anchor);
  assert.ok(battle._enemyTactics(shield).screen);
  assert.ok(battle._enemyTactics(raider).raider);

  const [vehicle, infantry] = battle.getPlayerUnits();
  vehicle.vehicle = true;
  vehicle.armor = 4;
  vehicle.hp = vehicle.maxHp = 20;
  infantry.vehicle = false;
  infantry.armor = 1;
  infantry.hp = infantry.maxHp = 20;
  const lancerProfile = { chance: 70, damage: 1 };
  assert.ok(
    battle._enemyTargetScore(lancer, vehicle, lancerProfile) >
      battle._enemyTargetScore(lancer, infantry, lancerProfile),
    'the anti-armor lancer should select armored targets first',
  );

  const [overwatching, passive] = battle.getPlayerUnits().slice(2);
  overwatching.overwatch = true;
  passive.overwatch = false;
  const gunnerProfile = { chance: 70, damage: 1 };
  assert.ok(
    battle._enemyTargetScore(gunner, overwatching, gunnerProfile) >
      battle._enemyTargetScore(gunner, passive, gunnerProfile),
    'the gunner should prioritize disrupting an overwatch lane',
  );
});

test('raiders prefer isolated targets over targets protected by nearby squadmates', async () => {
  const battle = new Battle(MISSION_01, { seed: 15 });
  await battle.start();
  const raider = battle.getHostiles().find((unit) => unit.typeId === 'ash_raider');
  const [isolated, protectedTarget, coverA, coverB] = battle.getPlayerUnits();
  isolated.x = 2;
  isolated.y = 2;
  protectedTarget.x = 10;
  protectedTarget.y = 10;
  coverA.x = 11;
  coverA.y = 10;
  coverB.x = 9;
  coverB.y = 10;
  const profile = { chance: 70, damage: 1 };
  const aloneScore = battle._enemyTargetScore(raider, isolated, profile);
  const protectedScore = battle._enemyTargetScore(raider, protectedTarget, profile);
  assert.ok(aloneScore > protectedScore);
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

test('crouching grants one bonus AP per turn and exposes the stance to hit math', async () => {
  const battle = await freshBattle();
  const unit = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const enemy = battle.getHostiles()[0];
  const before = battle.getAttackProfile(unit, enemy);
  const events = [];
  battle.onEvent((event) => events.push(event));

  assert.equal(unit.stance, 'standing');
  assert.equal(unit.ap, 2);
  assert.equal(unit.maxAp, 2);
  const entered = await battle.toggleCrouch(unit);
  assert.equal(entered.ok, true);
  assert.equal(isCrouched(unit), true);
  assert.equal(unit.ap, 3);
  assert.equal(unit.maxAp, 3);
  assert.equal(unit.stanceTouched, true);
  assert.equal(battle.stats.crouches, 1);
  const after = battle.getAttackProfile(unit, enemy);
  assert.equal(after.crouchAccuracy, 10);
  assert.equal(after.chance, Math.min(95, before.chance + 10));
  assert.ok(events.some((event) => event.type === 'status' && event.kind === 'stance' && event.stance === 'crouched'));

  const stood = await battle.toggleCrouch(unit);
  assert.equal(stood.ok, true);
  assert.equal(isCrouched(unit), false);
  assert.equal(unit.ap, 2);
  assert.equal(unit.maxAp, 2);
  const reentered = await battle.toggleCrouch(unit);
  assert.equal(reentered.ok, true);
  assert.equal(isCrouched(unit), true);
  assert.equal(unit.ap, 2, 're-entering in the same turn must not grant another AP');
  assert.equal(unit.maxAp, 3);
  assert.equal(battle.stats.crouches, 3);

  const destination = battle
    .reachableCellsFor(unit)
    .find((node) => node.cost > 0 && !battle.unitAt(node.x, node.y));
  assert.ok(destination, 'expected a reachable move from the opening cell');
  const moved = await battle.moveUnit(unit, destination);
  assert.equal(moved.ok, true);
  assert.equal(isCrouched(unit), false, 'moving must break crouch');
  assert.equal(unit.maxAp, 2);
  assert.equal(unit.ap, 1);
  await battle.toggleCrouch(unit);
  assert.equal(unit.ap, 1, 'a move already used the once-per-turn AP bonus');
  assert.equal(unit.maxAp, 3);

  const restored = await freshBattle();
  const second = restored.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  await restored.toggleCrouch(second);
  second.ap = 0;
  await restored.startPlayerRound();
  assert.equal(isCrouched(second), true);
  assert.equal(second.stanceTouched, true, 'a round that starts crouched must not refund the bonus');
  assert.equal(second.maxAp, 3);
  assert.equal(second.ap, 3, 'a crouched unit starts its next turn with three AP');
  await restored.toggleCrouch(second);
  assert.equal(second.ap, 2);
  await restored.toggleCrouch(second);
  assert.equal(second.ap, 2, 'standing and re-crouching after spending must not farm AP');

  const standingTurn = await freshBattle();
  const fourth = standingTurn.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  await standingTurn.toggleCrouch(fourth);
  await standingTurn.toggleCrouch(fourth);
  await standingTurn.startPlayerRound();
  assert.equal(fourth.stanceTouched, false, 'a standing unit gets a fresh crouch opportunity next round');
  assert.equal(fourth.ap, 2);
  await standingTurn.toggleCrouch(fourth);
  assert.equal(isCrouched(fourth), true);
  assert.equal(fourth.ap, 3, 'a fresh turn allows the crouch AP bonus again');
});

test('enemy units cannot toggle the player crouch stance', async () => {
  const battle = await freshBattle();
  const enemy = battle.getHostiles()[0];
  const check = battle.canToggleCrouch(enemy);
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'INVALID_TARGET');
  const result = await battle.toggleCrouch(enemy);
  assert.equal(result.ok, false);
  assert.equal(enemy.stance, 'standing');
  assert.equal(isCrouched(enemy), false);
});

function parkEveryoneElse(battle, keep) {
  const keepIds = new Set(keep.map((unit) => unit.id));
  let slot = 0;
  for (const unit of battle.units) {
    if (keepIds.has(unit.id)) continue;
    unit.x = slot % 2;
    unit.y = battle.level.map.height - 1 - Math.floor(slot / 2);
    slot += 1;
  }
}

function oppositeCellsOf(attacker, target) {
  const sx = Math.sign(attacker.x - target.x);
  const sy = Math.sign(attacker.y - target.y);
  const cells = [];
  if (sx !== 0) cells.push({ x: target.x - sx, y: target.y });
  if (sy !== 0) cells.push({ x: target.x, y: target.y - sy });
  return cells;
}

test('an ally on the opposite side of the target grants the flank bonus', async () => {
  const battle = await freshBattle();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  const ally = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  placeTarget(battle, attacker, target);
  parkEveryoneElse(battle, [attacker, target, ally]);

  const withoutAlly = battle.getAttackProfile(attacker, target);
  assert.equal(withoutAlly.flankBonus, 0);

  const cell = oppositeCellsOf(attacker, target)[0];
  ally.x = cell.x;
  ally.y = cell.y;
  const flanked = battle.getAttackProfile(attacker, target);
  assert.equal(flanked.flankBonus, RULES.flankAccuracy);
  assert.equal(
    flanked.chance,
    Math.min(RULES.maxHitChance, withoutAlly.chance + RULES.flankAccuracy),
  );
});

test('flank bonus needs opposite-side adjacency and works for enemies too', async () => {
  const battle = await freshBattle();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  const ally = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  placeTarget(battle, attacker, target);
  parkEveryoneElse(battle, [attacker, target, ally]);
  const cell = oppositeCellsOf(attacker, target)[0];

  ally.x = attacker.x + (attacker.x - target.x === 0 ? 0 : Math.sign(target.x - attacker.x));
  ally.y = attacker.y + (attacker.y - target.y === 0 ? 0 : Math.sign(target.y - attacker.y));
  if (ally.x === attacker.x && ally.y === attacker.y) ally.x += 1;
  assert.equal(battle.getAttackProfile(attacker, target).flankBonus, 0, 'same side as the shooter');

  ally.x = cell.x + Math.sign(cell.x - target.x || 1);
  ally.y = cell.y;
  if (ally.x === target.x && ally.y === target.y) ally.x += 1;
  assert.equal(battle.getAttackProfile(attacker, target).flankBonus, 0, 'adjacent but not opposite');

  const enemy = battle.getHostiles().find((entry) => entry.tag === 'B-02');
  const helper = battle.getHostiles().find((entry) => entry.tag === 'B-03');
  parkEveryoneElse(battle, [enemy, attacker, helper]);
  placeTarget(battle, enemy, attacker);
  const enemyCell = oppositeCellsOf(enemy, attacker)[0];
  assert.equal(battle.getAttackProfile(enemy, attacker).flankBonus, 0);
  helper.x = enemyCell.x;
  helper.y = enemyCell.y;
  assert.equal(battle.getAttackProfile(enemy, attacker).flankBonus, RULES.flankAccuracy);
});

test('device accuracy bonus joins the unified chance calculation', async () => {
  const battle = new Battle(MISSION_01, { seed: 21 });
  await battle.start();
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.typeId === 'ash_rifleman');
  placeTarget(battle, attacker, target);
  const before = battle.getAttackProfile(attacker, target);
  const device = battle.getDevice('surveillance');
  assert.ok(device, 'surveillance device expected on level 01');
  device.captured = true;
  const after = battle.getAttackProfile(attacker, target);
  assert.equal(after.deviceBonus, 8);
  assert.equal(after.chance, Math.min(RULES.maxHitChance, before.chance + 8));
});

test('miss streak grants a capped bonus and resets on hit', async () => {
  const battle = await freshBattle(1);
  const attacker = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  const target = battle.getHostiles().find((entry) => entry.tag === 'B-01');
  placeTarget(battle, attacker, target);
  const base = battle.getAttackProfile(attacker, target).chance;

  attacker.missStreak = 3;
  assert.equal(
    battle.getAttackProfile(attacker, target).chance,
    Math.min(RULES.maxHitChance, base + RULES.badLuckCap),
  );

  battle.rng = () => 0.99;
  const miss = await battle.attack(attacker, target);
  assert.equal(miss.ok, true, JSON.stringify(miss));
  assert.equal(miss.hit, false);
  assert.equal(miss.profile.badLuckBonus, RULES.badLuckCap);
  assert.equal(attacker.missStreak, 4);

  attacker.hasAttacked = false;
  attacker.ap = 2;
  battle.rng = () => 0;
  const hit = await battle.attack(attacker, target);
  assert.equal(hit.ok, true);
  assert.equal(hit.hit, true);
  assert.equal(attacker.missStreak, 0);
});

test('suppression resistance scales suppression from hits and near misses', async () => {
  const battle = await freshMission(4);
  const gunner = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  const rifleman = battle.getHostiles().find((entry) => entry.typeId === 'ash_rifleman');
  const lancer = battle.getHostiles().find((entry) => entry.typeId === 'ash_lancer');
  const shield = battle.getHostiles().find((entry) => entry.typeId === 'ash_shieldbearer');
  assert.ok(rifleman && lancer && shield, 'mission hostiles expected');
  assert.equal(rifleman.suppressionResistance, 0);
  assert.equal(lancer.suppressionResistance, 1);
  assert.equal(shield.suppressionResistance, 3);

  battle.rng = () => 0;
  placeTarget(battle, gunner, rifleman);
  const hitResult = await battle.attack(gunner, rifleman);
  assert.equal(hitResult.ok, true, JSON.stringify(hitResult));
  assert.equal(hitResult.suppressionApplied, 2);
  assert.equal(rifleman.suppressed, 2);

  gunner.hasAttacked = false;
  gunner.ap = 2;
  placeTarget(battle, gunner, lancer);
  const lancerResult = await battle.attack(gunner, lancer);
  assert.equal(lancerResult.suppressionApplied, 1);
  assert.equal(lancer.suppressed, 1);

  gunner.hasAttacked = false;
  gunner.ap = 2;
  placeTarget(battle, gunner, shield);
  const shieldResult = await battle.attack(gunner, shield);
  assert.equal(shieldResult.suppressionApplied, 0);
  assert.equal(shield.suppressed, 0);
  assert.ok(shieldResult.damage > 0, 'resistance only softens suppression');

  gunner.hasAttacked = false;
  gunner.ap = 2;
  rifleman.suppressed = 0;
  battle.rng = () => 0.99;
  placeTarget(battle, gunner, rifleman);
  const nearMiss = await battle.attack(gunner, rifleman);
  assert.equal(nearMiss.ok, true, JSON.stringify(nearMiss));
  assert.equal(nearMiss.hit, false);
  assert.equal(nearMiss.nearMissSuppression, 1);
  assert.equal(rifleman.suppressed, 1);

  gunner.hasAttacked = false;
  gunner.ap = 2;
  lancer.suppressed = 0;
  battle.rng = () => 0.99;
  placeTarget(battle, gunner, lancer);
  const lancerMiss = await battle.attack(gunner, lancer);
  assert.equal(lancerMiss.hit, false);
  assert.equal(lancerMiss.nearMissSuppression, 0);
  assert.equal(lancer.suppressed, 0);
});

test('suppress fire cannot pin heavily resistant targets', async () => {
  const battle = await freshMission(2);
  const gunner = battle.getPlayerUnits().find((entry) => entry.tag === 'H-02');
  const rifleman = battle.getHostiles().find((entry) => entry.typeId === 'ash_rifleman');
  const shield = battle.getHostiles().find((entry) => entry.typeId === 'ash_shieldbearer');
  placeTarget(battle, gunner, rifleman, 7);
  shield.x = rifleman.x;
  shield.y = Math.min(rifleman.y + 1, battle.level.map.height - 1);
  shield.suppressed = 0;

  const result = await battle.useAbility(gunner, rifleman);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.kind, 'suppress_fire');
  assert.ok(result.victims.includes(rifleman));
  assert.equal(rifleman.suppressed, 2);
  assert.equal(shield.suppressed, 0);
  assert.equal(result.victims.includes(shield), false);
});

test('snapshot keeps miss streak and defaults missing fields to zero', async () => {
  const battle = await freshBattle();
  const squad = battle.getPlayerUnits().find((entry) => entry.tag === 'H-01');
  squad.missStreak = 3;
  const snapshot = battle.createSnapshot();
  const restored = new Battle(LEVEL_01, { seed: snapshot.seed, snapshot });
  assert.equal(restored.getPlayerUnits().find((entry) => entry.tag === 'H-01').missStreak, 3);

  delete snapshot.units.find((entry) => entry.tag === 'H-01').missStreak;
  const legacy = new Battle(LEVEL_01, { seed: snapshot.seed, snapshot });
  assert.equal(legacy.getPlayerUnits().find((entry) => entry.tag === 'H-01').missStreak, 0);
});
