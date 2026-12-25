import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RULES,
  attackProfile,
  coverAt,
  damageAfterArmor,
  describeReason,
  hasLineOfSight,
  hitChance,
  isBlockingSight,
  isCrouched,
  maxApFor,
} from '../src/core/rules.js';
import { LEVEL_01 } from '../src/content/level01.js';

function makeLevel(rows) {
  const height = rows.length;
  const width = rows[0].length;
  const tiles = rows.map((row, y) =>
    [...row].map((char, x) => {
      if (char === '#') {
        return {
          x,
          y,
          elevation: 0,
          passable: false,
          prop: { type: 'rock', blocksSight: true, cover: 10 },
        };
      }
      if (char === '^') {
        return { x, y, elevation: 1, passable: true, prop: null };
      }
      if (char === ',') {
        return {
          x,
          y,
          elevation: 0,
          passable: false,
          prop: { type: 'crate', blocksSight: false, cover: 15 },
        };
      }
      return { x, y, elevation: 0, passable: true, prop: null };
    }),
  );
  return { map: { width, height, tiles } };
}

test('cover is taken from adjacent props', () => {
  const level = makeLevel([
    '...',
    '.,.',
    '...',
  ]);
  assert.equal(coverAt(level, 1, 0), 15);
  assert.equal(coverAt(level, 0, 0), 0);
});

test('line of sight is blocked by sight-blocking props only', () => {
  const level = makeLevel([
    '...',
    '.#.',
    '...',
  ]);
  assert.equal(hasLineOfSight(level, { x: 0, y: 1 }, { x: 2, y: 1 }), false);
  const crate = makeLevel([
    '...',
    '.,.',
    '...',
  ]);
  assert.equal(hasLineOfSight(crate, { x: 0, y: 1 }, { x: 2, y: 1 }), true);
});

test('the expanded map exposes rubble cover and sight-blocking vents', () => {
  const tiles = LEVEL_01.map.tiles.flat();
  assert.equal(LEVEL_01.map.width, 18);
  assert.equal(LEVEL_01.map.height, 12);
  const rubble = tiles.find((tile) => tile.terrain === 'rubble');
  const vent = tiles.find((tile) => tile.terrain === 'vent');
  const spire = tiles.find((tile) => tile.prop?.type === 'spire');
  assert.ok(rubble);
  assert.ok(vent);
  assert.ok(spire);
  assert.equal(coverAt(LEVEL_01, rubble.x, rubble.y), 10);
  assert.equal(isBlockingSight(LEVEL_01, vent.x, vent.y), true);
  assert.equal(isBlockingSight(LEVEL_01, spire.x, spire.y), true);
  assert.equal(
    hasLineOfSight(
      LEVEL_01,
      { x: vent.x - 1, y: vent.y },
      { x: vent.x + 1, y: vent.y },
    ),
    false,
  );
});

test('hit chance combines cover, elevation, marks and pack pressure', () => {
  assert.equal(
    hitChance({
      accuracy: 80,
      evasion: 10,
      cover: 15,
      elevationDelta: 1,
      marked: true,
      packBonus: 8,
    }),
    86,
  );
  assert.equal(hitChance({ accuracy: 150, evasion: 0, cover: 0 }), RULES.maxHitChance);
  assert.equal(hitChance({ accuracy: 0, evasion: 0, cover: 0 }), RULES.minHitChance);
});

test('marked damage is applied after armor and always chips at least one', () => {
  assert.equal(damageAfterArmor({ damage: 6, armor: 2, marked: true }), 6);
  assert.equal(damageAfterArmor({ damage: 1, armor: 9 }), 1);
});

test('attackProfile reports range, cover and high ground', () => {
  const level = makeLevel([
    '^..',
    '...',
    '...',
  ]);
  const attacker = {
    x: 0,
    y: 0,
    range: 3,
    accuracy: 80,
    damage: 5,
  };
  const defender = {
    x: 1,
    y: 1,
    evasion: 10,
    armor: 0,
    marked: 0,
  };
  const profile = attackProfile({ level, attacker, defender });
  assert.equal(profile.distance, 2);
  assert.equal(profile.inRange, true);
  assert.equal(profile.los, true);
  assert.equal(profile.elevationDelta, 1);
  assert.equal(profile.valid, true);
  assert.equal(profile.chance, 78);
  assert.equal(profile.damage, 5);
});

test('describeReason has readable fallbacks', () => {
  assert.equal(describeReason('OUT_OF_RANGE'), '目标超出射程');
  assert.equal(describeReason('NO_LINE_OF_SIGHT'), '视线被遮挡');
  assert.equal(describeReason('ALREADY_MOVED'), '本回合已移动');
  assert.equal(describeReason('???'), '无法执行');
});

test('crouch adds accuracy and evasion without changing damage', () => {
  const level = makeLevel(['.....', '.....', '.....', '.....', '.....']);
  const attacker = {
    x: 0,
    y: 0,
    range: 4,
    optimal: 4,
    accuracy: 80,
    evasion: 10,
    damage: 5,
    armor: 0,
    pierce: 0,
    crit: 0.12,
    morale: 100,
  };
  const defender = {
    x: 1,
    y: 0,
    range: 4,
    accuracy: 80,
    evasion: 10,
    damage: 5,
    armor: 0,
    marked: 0,
    stance: 'standing',
  };

  const baseline = attackProfile({ level, attacker, defender });
  assert.equal(baseline.crouchAccuracy, 0);
  assert.equal(baseline.crouchEvasion, 0);
  assert.equal(baseline.chance, 70);

  attacker.stance = 'crouched';
  const attacking = attackProfile({ level, attacker, defender });
  assert.equal(attacking.crouchAccuracy, RULES.crouchAccuracy);
  assert.equal(attacking.crouchEvasion, 0);
  assert.equal(attacking.chance, baseline.chance + RULES.crouchAccuracy);
  assert.equal(attacking.damage, baseline.damage);
  assert.equal(isCrouched(attacker), true);
  assert.equal(maxApFor(attacker), RULES.baseAp + RULES.crouchApBonus);

  attacker.stance = 'standing';
  defender.stance = 'crouched';
  const defending = attackProfile({ level, attacker, defender });
  assert.equal(defending.crouchAccuracy, 0);
  assert.equal(defending.crouchEvasion, RULES.crouchEvasion);
  assert.equal(defending.chance, baseline.chance - RULES.crouchEvasion);
  assert.equal(isCrouched(attacker), false);
  assert.equal(maxApFor(attacker), RULES.baseAp);
});

test('hit chance folds flank, device and bad-luck bonuses before clamping', () => {
  assert.equal(hitChance({ accuracy: 60, evasion: 0, cover: 0, flankBonus: 10 }), 70);
  assert.equal(
    hitChance({ accuracy: 60, evasion: 0, cover: 0, deviceBonus: 8, badLuckBonus: 9 }),
    77,
  );
  assert.equal(
    hitChance({ accuracy: 95, evasion: 0, cover: 0, flankBonus: 10, deviceBonus: 8 }),
    RULES.maxHitChance,
  );
  assert.equal(
    hitChance({ accuracy: 10, evasion: 0, cover: 0, badLuckBonus: 9 }),
    19,
  );
});

test('attackProfile exposes readable accuracy and evasion breakdowns', () => {
  const level = makeLevel(['.....', '.....', '.....', '.....', '.....']);
  const attacker = {
    x: 0,
    y: 0,
    range: 4,
    optimal: 4,
    accuracy: 80,
    evasion: 10,
    damage: 5,
    armor: 0,
    pierce: 0,
    crit: 0.12,
    morale: 100,
    stance: 'crouched',
  };
  const defender = {
    x: 1,
    y: 0,
    range: 4,
    accuracy: 80,
    evasion: 10,
    damage: 5,
    armor: 0,
    marked: 0,
    stance: 'standing',
  };
  const profile = attackProfile({ level, attacker, defender });
  assert.equal(profile.accuracy, 90);
  assert.equal(profile.evasion, 10);
  assert.equal(profile.flankBonus, 0);
  assert.equal(profile.deviceBonus, 0);
  assert.equal(profile.badLuckBonus, 0);
});
