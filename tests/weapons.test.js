import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WEAPON_FALLBACK,
  WEAPON_FALLBACK_ID,
  WEAPON_FAMILIES,
  WEAPON_ICON_IDS,
  WEAPON_LIBRARY,
  hydrateWeaponIcons,
  resolveWeaponIconId,
  weaponIcon,
  weaponIconFor,
  weaponIconMeta,
} from '../src/content/weapons.js';
import { UNIT_TYPES as LEGACY_TYPES } from '../src/content/level01.js';
import { UNIT_TYPES as MISSION_TYPES } from '../src/content/mission01.js';

const EXPECTED_IDS = [
  'k4-shrike', 'k9-anvil', 'k11-longbow', 'k20-bulwark',
  'r12-cinder', 'r6-grinder', 'r4-breacher', 'r8-vulture', 'r5-wasp',
  'bone-claws', 'larval-fangs', 'spore-siphon', 'deep-space-beacon',
];

test('weapon marks catalogue exposes thirteen unique, ordered marks', () => {
  assert.equal(WEAPON_ICON_IDS.length, 13);
  assert.deepEqual([...WEAPON_ICON_IDS], EXPECTED_IDS);
  assert.equal(new Set(WEAPON_ICON_IDS).size, 13);
  assert.deepEqual(
    Object.values(WEAPON_LIBRARY).map((entry) => entry.index),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  );
  assert.equal(WEAPON_LIBRARY['k4-shrike'].name, 'K-4 SHRIKE');
  assert.equal(WEAPON_LIBRARY['k11-longbow'].code, 'K-11 // 7.8×54');
  assert.equal(WEAPON_LIBRARY['deep-space-beacon'].family, 'brood');
  assert.equal(WEAPON_FALLBACK_ID, 'unknown');
  assert.equal(WEAPON_FALLBACK.index, 0);
  assert.equal(WEAPON_LIBRARY.unknown, undefined);
});

test('every weapon mark is a self-contained two-tone SVG fragment', () => {
  const allowedTags = new Set([
    'path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'g',
  ]);
  for (const id of WEAPON_ICON_IDS) {
    const entry = WEAPON_LIBRARY[id];
    const family = WEAPON_FAMILIES[entry.family];
    assert.ok(family, `${id} should belong to a known family`);
    assert.equal(entry.accent, family.accent, `${id} accent should match its family`);
    assert.match(entry.accent, /^#[0-9a-f]{6}$/i);
    assert.ok(entry.body.length > 120, `${id} should carry real geometry`);
    assert.ok(entry.aliases.length > 0, `${id} should expose aliases`);
    assert.ok(entry.name && entry.cn && entry.code && entry.class, `${id} metadata should be complete`);

    // The body is embedded inside an existing <svg>; it must not open its own
    // document, carry scripts, inline styles, ids or external references.
    assert.doesNotMatch(entry.body, /<\/?svg\b/i, `${id} must not nest an svg element`);
    assert.doesNotMatch(entry.body, /<script\b/i, `${id} must not contain scripts`);
    assert.doesNotMatch(entry.body, /\son[a-z]+\s*=/i, `${id} must not contain event handlers`);
    assert.doesNotMatch(entry.body, /\s(?:id|style|class)\s*=/i, `${id} must not leak ids, classes or styles`);
    assert.doesNotMatch(entry.body, /(?:href|url\s*\(|xlink|data:)/i, `${id} must not reference external resources`);
    assert.match(entry.body, /currentColor/, `${id} silhouette should inherit currentColor`);
    assert.match(entry.body, /var\(--weapon-accent\)/, `${id} should use the single accent variable`);
    assert.doesNotMatch(entry.body, /#[0-9a-f]{3,8}\b/i, `${id} must not hard-code colours`);

    for (const [, tag] of entry.body.matchAll(/<([a-zA-Z][\w:-]*)\b/g)) {
      assert.ok(allowedTags.has(tag), `${id} uses unexpected element <${tag}>`);
    }
    for (const [, fill] of entry.body.matchAll(/fill="([^"]+)"/g)) {
      assert.ok(
        ['currentColor', 'none', 'var(--weapon-accent)'].includes(fill),
        `${id} uses an off-palette fill "${fill}"`,
      );
    }
  }
});

test('weaponIcon renders a 96x48 inline SVG with accent and accessibility options', () => {
  const svg = weaponIcon('k4-shrike');
  assert.match(svg, /^<svg class="weapon-icon weapon-icon--k4-shrike"/);
  assert.match(svg, /viewBox="0 0 96 48"/);
  assert.match(svg, /width="96" height="48"/);
  assert.match(svg, /fill="none"/);
  assert.match(svg, /style="--weapon-accent:#ffd27d"/);
  assert.match(svg, /data-weapon-icon="k4-shrike"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /focusable="false"/);
  assert.ok(svg.includes(WEAPON_LIBRARY['k4-shrike'].body));

  const labelled = weaponIcon('r6-grinder', 'weapon-icon--card', { labelled: true });
  assert.match(labelled, /class="weapon-icon weapon-icon--r6-grinder weapon-icon--card"/);
  assert.match(labelled, /role="img" aria-label="R-6 GRINDER 通用机枪 武器图标"/);
  assert.doesNotMatch(labelled, /aria-hidden/);

  const brood = weaponIcon('bone-claws');
  assert.match(brood, /style="--weapon-accent:#ff8a6b"/);
});

test('unknown weapon ids fall back to the generic mark', () => {
  const svg = weaponIcon('not-a-real-weapon', 'extra');
  assert.match(svg, /weapon-icon--unknown extra/);
  assert.match(svg, /data-weapon-icon="unknown"/);
  assert.match(svg, /style="--weapon-accent:#ffd27d"/);
  assert.equal(weaponIconMeta('not-a-real-weapon'), WEAPON_FALLBACK);
  assert.equal(weaponIconMeta('r6-grinder'), WEAPON_LIBRARY['r6-grinder']);
  assert.match(weaponIconFor(null), /data-weapon-icon="unknown"/);
});

test('aliases, weapon objects, units and unit types resolve to catalogue ids', () => {
  assert.equal(resolveWeaponIconId('K-4 SHRIKE'), 'k4-shrike');
  assert.equal(resolveWeaponIconId('  K-11   LONGBOW  '), 'k11-longbow');
  assert.equal(resolveWeaponIconId('K-11 // 7.8×54'), 'k11-longbow');
  assert.equal(resolveWeaponIconId('R-5 黄蜂'), 'r5-wasp');
  assert.equal(resolveWeaponIconId('R12'), 'r12-cinder');
  assert.equal(resolveWeaponIconId('K-20 壁垒'), 'k20-bulwark');
  assert.equal(resolveWeaponIconId('CHITIN CLAWS'), 'bone-claws');
  assert.equal(resolveWeaponIconId('spore-siphon'), 'spore-siphon');
  assert.equal(resolveWeaponIconId('not-a-real-weapon'), null);
  assert.equal(resolveWeaponIconId(null), null);
  assert.equal(resolveWeaponIconId(42), null);

  // Explicit icon wins over a conflicting name; name/code/type are fallbacks.
  assert.equal(resolveWeaponIconId({ icon: 'k9-anvil', name: 'K-4 SHRIKE 卡宾枪' }), 'k9-anvil');
  assert.equal(resolveWeaponIconId({ name: 'R-4 BREACHER' }), 'r4-breacher');
  assert.equal(resolveWeaponIconId({ code: 'R-8 // 7.0×54R' }), 'r8-vulture');
  assert.equal(resolveWeaponIconId({ type: 'acid' }), 'spore-siphon');
  assert.equal(resolveWeaponIconId({ weapon: { name: 'R-6 GRINDER' } }), 'r6-grinder');
  assert.equal(resolveWeaponIconId({ type: { weapon: { icon: 'r5-wasp' } } }), 'r5-wasp');
  assert.equal(resolveWeaponIconId({ icon: 'missing', name: 'unknown thing' }), null);

  assert.match(weaponIconFor({ name: 'K-9 ANVIL' }, 'rail'), /weapon-icon--k9-anvil rail/);
  assert.match(weaponIconFor({ name: 'mystery gun' }), /weapon-icon--unknown/);
});

test('every live unit type resolves to its declared weapon mark', () => {
  for (const [label, types] of [['legacy', LEGACY_TYPES], ['mission', MISSION_TYPES]]) {
    for (const [typeId, type] of Object.entries(types)) {
      const weapon = type.weapon;
      assert.ok(weapon, `${label}/${typeId} should carry a weapon`);
      assert.ok(WEAPON_LIBRARY[weapon.icon], `${label}/${typeId} should declare a catalogue icon`);
      assert.equal(resolveWeaponIconId(type), weapon.icon, `${label}/${typeId} should resolve via its type`);
      assert.equal(resolveWeaponIconId(weapon), weapon.icon, `${label}/${typeId} should resolve via its weapon`);
      assert.match(weaponIconFor(type), new RegExp(`data-weapon-icon="${weapon.icon}"`));
    }
  }
  assert.equal(LEGACY_TYPES.vale.weapon.icon, 'k4-shrike');
  assert.equal(MISSION_TYPES.ash_leader.weapon.icon, 'r5-wasp');
  assert.equal(MISSION_TYPES.spawnling.weapon.icon, 'larval-fangs');
});

test('hydrateWeaponIcons fills declared slots and reports the count', () => {
  const slots = [
    {
      attrs: { 'data-weapon-icon-slot': 'k4-shrike', 'data-weapon-icon-class': 'weapon-icon--card' },
      innerHTML: '',
      getAttribute(name) { return this.attrs[name] ?? null; },
      setAttribute(name, value) { this.attrs[name] = value; },
      removeAttribute(name) { delete this.attrs[name]; },
    },
    {
      attrs: { 'data-weapon-icon-slot': 'not-real' },
      innerHTML: '',
      getAttribute(name) { return this.attrs[name] ?? null; },
      setAttribute(name, value) { this.attrs[name] = value; },
      removeAttribute(name) { delete this.attrs[name]; },
    },
  ];
  const root = { querySelectorAll: (selector) => (selector === '[data-weapon-icon-slot]' ? slots : []) };
  assert.equal(hydrateWeaponIcons(root), 2);
  assert.match(slots[0].innerHTML, /weapon-icon--k4-shrike weapon-icon--card/);
  assert.equal(slots[0].attrs['data-weapon-icon-slot'], undefined);
  assert.match(slots[1].innerHTML, /weapon-icon--unknown/);
  assert.equal(hydrateWeaponIcons(null), 0);
});