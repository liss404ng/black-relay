import test from 'node:test';
import assert from 'node:assert/strict';
import MISSION_01 from '../src/content/mission01.js';
import { Battle } from '../src/game/battle.js';

async function cityBattle() {
  const battle = new Battle(MISSION_01, { seed: 11 });
  await battle.start();
  return battle;
}

test('city mission starts with four squads, eight hostiles, and three nodes', async () => {
  const battle = await cityBattle();
  assert.equal(battle.getPlayerUnits().length, 4);
  assert.equal(battle.getHostiles().length, 8);
  assert.equal(battle.getDevices().length, 3);
  assert.equal(battle.level.objectiveKind, 'eliminate');
  assert.equal(battle.level.maxTurns, undefined);
  assert.ok(battle.getPlayerUnits().every((unit) => unit.squad?.designation));
  assert.ok(battle.getHostiles().every((unit) => unit.faction?.id === 'ashfront'));
  assert.ok(MISSION_01.dialogue.length >= 8);
});

test('city hostiles are recognized by the configured enemy side', async () => {
  const battle = await cityBattle();
  const hostile = battle.getHostiles()[0];
  const squad = battle.getPlayerUnits()[0];
  assert.equal(battle.enemySide, 'ashfront');
  assert.equal(battle.isEnemyUnit(hostile), true);
  assert.equal(battle.isEnemyUnit(squad), false);
  assert.equal(battle.isEnemyUnit(null), false);
});

test('a squad adjacent to a city node can capture it and spend one AP', async () => {
  const battle = await cityBattle();
  const squad = battle.getPlayerUnits().find((unit) => unit.tag === 'H-03');
  const node = battle.getDevice('drone_dock');
  // Place the squad on one of the node's open approaches.
  squad.x = node.x - 1;
  squad.y = node.y;
  const check = battle.canCapture(squad, node);
  assert.equal(check.ok, true);
  const apBefore = squad.ap;
  const result = battle.captureDevice(squad, node);
  assert.equal(result.ok, true);
  assert.equal(node.captured, true);
  assert.equal(node.capturedBy, 'H-03');
  assert.equal(squad.ap, apBefore - 1);
});

test('broadcast capture restores squad morale and is counted', async () => {
  const battle = await cityBattle();
  const squad = battle.getPlayerUnits().find((unit) => unit.tag === 'H-03');
  const node = battle.getDevice('broadcast');
  squad.x = node.x - 1;
  squad.y = node.y;
  for (const unit of battle.getPlayerUnits()) unit.morale = 40;
  // Clear the Ash Front screen so the node is not contested.
  for (const hostile of battle.getHostiles()) hostile.alive = false;

  const result = battle.captureDevice(squad, node);
  assert.equal(result.ok, true);
  assert.ok(battle.getPlayerUnits().every((unit) => unit.morale === 52));
  assert.equal(battle.stats.moraleRestores, 1);
});

test('eliminating all hostiles ends the city mission in victory', async () => {
  const battle = await cityBattle();
  for (const hostile of battle.getHostiles()) hostile.alive = false;
  await battle._checkBattleState();
  assert.equal(battle.endState?.outcome, 'victory');
  assert.equal(battle.phase, 'ended');
  assert.equal(battle.endState.secondary, false);
});
