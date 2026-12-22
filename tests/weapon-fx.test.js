import test from 'node:test';
import assert from 'node:assert/strict';
import { UNIT_TYPES as CITY_TYPES } from '../src/content/level01.js';
import { UNIT_TYPES as ASH_TYPES } from '../src/content/mission01.js';
import {
  classifyWeapon,
  resolveWeaponFx,
  tracerLayout,
} from '../src/render/weaponFx.js';

const WEAPONS = {
  k4: CITY_TYPES.vale.weapon,
  k9: CITY_TYPES.rook.weapon,
  k11: CITY_TYPES.harrow.weapon,
  k20: CITY_TYPES.badger.weapon,
  r4: ASH_TYPES.ash_breacher.weapon,
  r12: ASH_TYPES.ash_rifleman.weapon,
  r6: ASH_TYPES.ash_gunner.weapon,
  r8: ASH_TYPES.ash_marksman.weapon,
};

const profile = (key, { rounds = 1 } = {}) => ({
  weapon: WEAPONS[key],
  rounds,
});

test('weapon families map to the expected FX category', () => {
  assert.equal(classifyWeapon(profile('k4')), 'rifle');
  assert.equal(classifyWeapon(profile('k9')), 'lmg');
  assert.equal(classifyWeapon(profile('k11')), 'marksman');
  assert.equal(classifyWeapon(profile('k20')), 'autocannon');
  assert.equal(classifyWeapon(profile('r4')), 'shotgun');
  assert.equal(classifyWeapon(profile('r12')), 'rifle');
  assert.equal(classifyWeapon(profile('r6')), 'lmg');
  assert.equal(classifyWeapon(profile('r8')), 'marksman');
  // Raw weapon definitions classify the same way as whole attack profiles.
  assert.equal(classifyWeapon(WEAPONS.k20), 'autocannon');
});

test('rifles fire one tracer per aimed shot and three for a burst', () => {
  const single = resolveWeaponFx(profile('k4'));
  assert.equal(single.category, 'rifle');
  assert.equal(single.tracers, 1);
  assert.ok(single.dust > 0 && single.dust < 1.5);
  assert.ok(single.shake >= 3 && single.shake <= 4);

  const burst = resolveWeaponFx(profile('k4', { rounds: 3 }));
  assert.equal(burst.tracers, 3);
  assert.equal(burst.stagger, single.stagger);
  // Even a malformed high round count cannot turn one small arm into a wall
  // of tracers.
  assert.ok(resolveWeaponFx(profile('k4', { rounds: 12 })).tracers <= 3);
});

test('LMG single shots stay one tracer while bursts get three or four', () => {
  const rifle = resolveWeaponFx(profile('k4'));
  const single = resolveWeaponFx(profile('k9'));
  assert.equal(single.category, 'lmg');
  assert.equal(single.tracers, 1);
  assert.ok(single.shake >= 5 && single.shake <= 6);

  const burst = resolveWeaponFx(profile('k9', { rounds: 5 }));
  assert.ok(burst.tracers >= 3 && burst.tracers <= 4);
  assert.ok(burst.dust > rifle.dust);
  assert.ok(burst.smoke > rifle.smoke);
  assert.ok(burst.tracers <= burst.rounds);
});

test('marksman rifles send a single tight tracer', () => {
  const marksman = resolveWeaponFx(profile('k11'));
  const lmg = resolveWeaponFx(profile('k9'));
  assert.equal(marksman.category, 'marksman');
  assert.equal(marksman.tracers, 1);
  assert.ok(marksman.spread < lmg.spread);
  assert.ok(marksman.shake >= 3 && marksman.shake <= 4);
});

test('autocannons have the widest tracer, heaviest dust and strongest shake', () => {
  const rifle = resolveWeaponFx(profile('k4'));
  const cannon = resolveWeaponFx(profile('k20'));
  assert.equal(cannon.category, 'autocannon');
  assert.ok(cannon.width >= 4 && cannon.width <= 6);
  assert.ok(cannon.tracers >= 1 && cannon.tracers <= 2);
  assert.ok(
    resolveWeaponFx(profile('k20', { rounds: 3 })).tracers <= 2,
  );
  assert.ok(cannon.dust > rifle.dust * 2);
  assert.ok(cannon.shake >= 9 && cannon.shake <= 11);
  assert.equal(cannon.heavy, true);
  assert.ok(cannon.smoke > rifle.smoke * 2);
});

test('shotguns throw four or five short pellet trails and a big dust cloud', () => {
  const rifle = resolveWeaponFx(profile('k4'));
  const shotgun = resolveWeaponFx(profile('r4'));
  assert.equal(shotgun.category, 'shotgun');
  assert.ok(shotgun.tracers >= 4 && shotgun.tracers <= 5);
  assert.ok(shotgun.duration < rifle.duration);
  assert.equal(shotgun.heavy, true);
  assert.ok(shotgun.dust > resolveWeaponFx(profile('k11')).dust);
  assert.equal(shotgun.shake, 6);
});

test('malformed profiles fall back to a safe rifle profile', () => {
  for (const bad of [null, undefined, {}, { weapon: null }]) {
    const fx = resolveWeaponFx(bad);
    assert.equal(fx.category, 'rifle');
    assert.equal(fx.tracers, 1);
    for (const key of [
      'width',
      'smoke',
      'dust',
      'shake',
      'shakeDuration',
      'duration',
      'stagger',
      'spread',
    ]) {
      assert.ok(Number.isFinite(fx[key]), `${key} should be finite`);
    }
  }
  const weird = resolveWeaponFx({ weapon: { name: '实验武器' }, rounds: -3 });
  assert.equal(weird.rounds, 1);
  assert.equal(weird.tracers, 1);
  const huge = resolveWeaponFx({ rounds: 999 });
  assert.ok(huge.rounds <= 12);
  assert.ok(huge.tracers <= 5);
});

test('tracerLayout produces deterministic, staggered shots inside the spread', () => {
  const fx = resolveWeaponFx(profile('k9', { rounds: 5 }));
  const layout = tracerLayout(fx);
  assert.equal(layout.length, fx.tracers);
  assert.deepEqual(layout, tracerLayout(fx));
  assert.equal(layout[0].delay, 0);
  for (let index = 1; index < layout.length; index += 1) {
    assert.ok(layout[index].delay >= layout[index - 1].delay);
  }
  for (const shot of layout) {
    const radius = Math.hypot(shot.toJitter.x, shot.toJitter.y);
    assert.ok(radius <= fx.spread * 1.01);
    assert.ok(shot.duration > 0);
    assert.ok(shot.width > 0);
  }

  const single = tracerLayout(resolveWeaponFx(profile('k4')));
  assert.equal(single.length, 1);
  assert.deepEqual(single[0].toJitter, { x: 0, y: 0 });
  assert.deepEqual(single[0].fromJitter, { x: 0, y: 0 });
  assert.equal(single[0].delay, 0);
});