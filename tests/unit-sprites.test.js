import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UNIT_SPRITE_GROUPS,
  UNIT_SPRITE_IDS,
  UNIT_SPRITE_LIBRARY,
  drawUnitSprite,
  unitSpriteId,
  unitSpritePlan,
  unitSpriteStage,
} from '../src/render/unitSprites.js';
import { UNIT_TYPES } from '../src/content/mission01.js';

const LIVE_IDS = Object.keys(UNIT_TYPES).filter((id) => id !== 'beacon');
const NEW_CONCORD = ['lark', 'lynx', 'marten'];
const NEW_ASH = ['ash_shieldbearer', 'ash_lancer', 'ash_raider'];

test('unit sprite library exposes eighteen unique live silhouettes', () => {
  assert.equal(UNIT_SPRITE_IDS.length, 18);
  assert.equal(new Set(UNIT_SPRITE_IDS).size, 18);
  assert.equal(UNIT_SPRITE_LIBRARY.beacon, undefined);
  assert.deepEqual(
    UNIT_SPRITE_GROUPS.map((group) => group.ids.length),
    [7, 8, 3],
  );
});

test('every live combat unit resolves to a sprite', () => {
  assert.ok(LIVE_IDS.length >= 18);
  for (const id of LIVE_IDS) {
    assert.equal(unitSpriteId({ typeId: id }), id, id);
    assert.ok(UNIT_SPRITE_LIBRARY[id], `missing sprite for ${id}`);
  }
  for (const id of [...NEW_CONCORD, ...NEW_ASH]) {
    assert.ok(UNIT_SPRITE_LIBRARY[id], `missing new unit sprite for ${id}`);
  }
});

test('sprite metadata carries role, family and gear', () => {
  for (const id of UNIT_SPRITE_IDS) {
    const entry = UNIT_SPRITE_LIBRARY[id];
    assert.equal(entry.id, id);
    assert.ok(entry.name.length > 0, id);
    assert.ok(entry.callsign.length > 0, id);
    assert.ok(entry.role.length > 0, id);
    assert.ok(['concord', 'ashfront', 'brood'].includes(entry.family), id);
    assert.ok(entry.gear.length > 0, id);
    assert.ok(entry.tags.length >= 2, id);
  }
});

test('every icon plan is deterministic, non-empty and distinct', () => {
  const signatures = new Set();
  for (const id of UNIT_SPRITE_IDS) {
    const first = unitSpritePlan(id, { selected: false });
    const second = unitSpritePlan(id, { selected: false });
    assert.equal(first.length, 1, id);
    assert.deepEqual(first, second);
    assert.equal(first[0].id, id);
    signatures.add(JSON.stringify(first));
  }
  assert.equal(signatures.size, UNIT_SPRITE_IDS.length);
});

test('sprite stage sits inside the card face', () => {
  const metrics = { left: 10, top: 20, width: 44, height: 52 };
  const stage = unitSpriteStage(metrics);
  assert.equal(stage.cx, 32);
  assert.equal(stage.cy, 20 + 52 * 0.44);
  assert.equal(stage.width, stage.height);
  assert.ok(stage.width <= 44);
  assert.ok(stage.height <= 52);
  assert.ok(stage.width > 0 && stage.height > 0);
});

test('unknown combatants fall back by side while objectives stay blank', () => {
  assert.equal(unitSpriteId({ typeId: 'unknown', side: 'enemy' }), 'ash_rifleman');
  assert.equal(unitSpriteId({ typeId: 'unknown', side: 'player' }), 'vale');
  assert.equal(unitSpriteId({ typeId: 'unknown', side: 'enemy', faction: 'brood' }), 'riftclaw');
  assert.equal(unitSpriteId({ typeId: 'beacon', objective: true }), null);
  assert.equal(drawUnitSprite(null, null, null), false);
});
