import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSION_01 } from '../src/content/mission01.js';
import { makeRng } from '../src/core/rng.js';
import { Battle } from '../src/game/battle.js';
import {
  SAVE_KEY,
  SAVE_VERSION,
  SaveRepository,
  createSaveEnvelope,
  decodeSave,
  encodeSave,
} from '../src/game/save.js';

async function activeBattle(seed = 71) {
  const battle = new Battle(MISSION_01, { seed });
  await battle.start();
  return battle;
}

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    values,
  };
}

test('RNG resumes from a saved state without changing the next roll', () => {
  const first = makeRng(1234);
  first();
  first();
  const restored = makeRng(1234, first.getState());
  assert.equal(restored(), first());
});

test('battle snapshot restores full tactical state, nodes, statistics, logs and RNG', async () => {
  const battle = await activeBattle();
  const squad = battle.getPlayerUnits().find((unit) => unit.tag === 'H-01');
  const node = battle.getDevice('drone_dock');
  squad.x = node.x - 1;
  squad.y = node.y;
  assert.equal(battle.captureDevice(squad, node).ok, true);
  squad.hp -= 7;
  squad.morale = 53;
  squad.shield = 4;
  squad.ammo.standard.mag -= 1;
  const snapshot = battle.createSnapshot();
  const expectedNextRoll = battle.rng();
  const restored = new Battle(MISSION_01, { seed: snapshot.seed, snapshot });

  const copy = restored.getPlayerUnits().find((unit) => unit.tag === squad.tag);
  assert.deepEqual(
    [copy.x, copy.y, copy.hp, copy.morale, copy.shield, copy.ap, copy.ammo.standard.mag],
    [squad.x, squad.y, squad.hp, squad.morale, squad.shield, squad.ap, squad.ammo.standard.mag],
  );
  assert.equal(restored.getDevice(node.id).captured, true);
  assert.equal(restored.getDevice(node.id).capturedBy, squad.tag);
  assert.equal(restored.stats.devicesCaptured, battle.stats.devicesCaptured);
  assert.deepEqual(restored.logs, battle.logs);
  assert.equal(restored.rng(), expectedNextRoll);
});

test('save envelope round-trips and rejects corrupt, mismatched or future versions', async () => {
  const battle = await activeBattle();
  const envelope = createSaveEnvelope(MISSION_01.id, battle, {
    selectedId: battle.getPlayerUnits()[0].id,
    mode: 'attack',
    view: { rotation: 2, zoom: 1.4, originX: 0.2, originY: 0.8, manual: true },
  });
  const decoded = decodeSave(encodeSave(envelope), MISSION_01.id);
  assert.equal(decoded.version, SAVE_VERSION);
  assert.equal(decoded.battle.seed, battle.seed);
  assert.deepEqual(decoded.ui.view, envelope.ui.view);
  assert.equal(decodeSave('{broken', MISSION_01.id), null);
  assert.equal(decodeSave(encodeSave(envelope), 'another-mission'), null);
  assert.equal(
    decodeSave(encodeSave({ ...envelope, version: SAVE_VERSION + 1 }), MISSION_01.id),
    null,
  );
  const invalidStorage = memoryStorage();
  invalidStorage.setItem(SAVE_KEY, '{broken');
  assert.equal(new SaveRepository(invalidStorage).read(MISSION_01.id), null);
  assert.equal(invalidStorage.values.has(SAVE_KEY), false);
});

test('save repository handles writes, reads, clearing and restricted storage safely', async () => {
  const battle = await activeBattle();
  const envelope = createSaveEnvelope(MISSION_01.id, battle);
  const storage = memoryStorage();
  const repository = new SaveRepository(storage);
  assert.equal(repository.write(envelope), true);
  assert.equal(storage.values.has(SAVE_KEY), true);
  assert.equal(repository.read(MISSION_01.id).battle.round, 1);
  assert.equal(repository.read('wrong-mission'), null);
  assert.equal(repository.clear(), true);
  assert.equal(repository.read(MISSION_01.id), null);
  assert.equal(new SaveRepository(null).write(envelope), false);

  const throwingStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() { throw new Error('blocked'); },
  };
  const restricted = new SaveRepository(throwingStorage);
  assert.equal(restricted.read(MISSION_01.id), null);
  assert.equal(restricted.write(envelope), false);
  assert.equal(restricted.clear(), false);
});

test('snapshot creation is refused mid enemy phase and restore rejects invalid positions', async () => {
  const battle = await activeBattle();
  battle.phase = 'enemy';
  assert.throws(() => battle.createSnapshot(), /Cannot save during an unresolved enemy phase/);
  battle.phase = 'player';
  const snapshot = battle.createSnapshot();
  snapshot.units[0].x = -100;
  assert.throws(
    () => new Battle(MISSION_01, { seed: snapshot.seed, snapshot }),
    /Invalid unit state in snapshot/,
  );

  const badUnitSnapshot = battle.createSnapshot();
  badUnitSnapshot.units[0].alive = 'yes';
  assert.throws(
    () => new Battle(MISSION_01, { seed: badUnitSnapshot.seed, snapshot: badUnitSnapshot }),
    /Invalid unit snapshot/,
  );

  const missingUnitSnapshot = battle.createSnapshot();
  missingUnitSnapshot.units.pop();
  assert.throws(
    () => new Battle(MISSION_01, { seed: missingUnitSnapshot.seed, snapshot: missingUnitSnapshot }),
    /Invalid battle snapshot/,
  );

  const badDeviceSnapshot = battle.createSnapshot();
  badDeviceSnapshot.devices[0].id = 'UNKNOWN';
  assert.throws(
    () => new Battle(MISSION_01, { seed: badDeviceSnapshot.seed, snapshot: badDeviceSnapshot }),
    /Invalid device snapshot/,
  );
});
