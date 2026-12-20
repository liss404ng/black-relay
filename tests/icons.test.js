import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ICON_LIBRARY,
  ICON_NAMES,
  ROLE_LIBRARY,
  ROLE_NAMES,
  icon,
  iconMark,
  roleForUnit,
  roleIcon,
  roleMeta,
} from '../src/content/icons.js';
import { UNIT_TYPES } from '../src/content/level01.js';

test('field marks catalog exposes ten unique, ordered marks', () => {
  assert.equal(ICON_NAMES.length, 10);
  assert.deepEqual([...ICON_NAMES], [
    'command', 'strike', 'armor', 'optics', 'relay',
    'barrage', 'reload', 'verify', 'navigate', 'cancel',
  ]);
  assert.equal(new Set(ICON_NAMES).size, 10);
  assert.equal(ICON_LIBRARY.length, 10);
  assert.deepEqual(ICON_LIBRARY.map((mark) => mark.index), [
    '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
  ]);
  assert.equal(iconMark('command')?.code, 'CMD/TRI');
});

test('field marks are solid 32-unit SVGs with catalog metadata', () => {
  for (const mark of ICON_LIBRARY) {
    const svg = icon(mark.id);
    assert.match(svg, /viewBox="0 0 32 32"/);
    assert.match(svg, /fill="currentColor"/);
    assert.match(svg, new RegExp(`mark-${mark.id}`));
    assert.match(svg, /data-mark=/);
    assert.ok(mark.body.length > 40, `${mark.id} should have geometry`);
    assert.ok(mark.aliases.length > 0, `${mark.id} should have at least one alias`);
    assert.equal(iconMark(mark.id)?.name, mark.name);
  }
});

test('legacy and combat aliases resolve to the intended marks', () => {
  const expected = {
    squad: 'command',
    attack: 'strike',
    brace: 'armor',
    mark: 'optics',
    overwatch: 'optics',
    suppress: 'barrage',
    brood: 'barrage',
    restart: 'reload',
    check: 'verify',
    move: 'navigate',
    close: 'cancel',
    help: 'command',
    audio: 'audio',
    audio_off: 'audio',
    zoom_in: 'zoom_in',
    zoom_out: 'zoom_out',
  };
  for (const [alias, mark] of Object.entries(expected)) {
    assert.match(icon(alias), new RegExp(`mark-${mark}`), alias);
  }
});

test('variants retain their base mark and unknown names fall back to optics', () => {
  const audioOff = icon('audio_off');
  assert.match(audioOff, /mark-audio/);
  assert.match(audioOff, /2\.7L7\.8/);

  const zoomIn = icon('zoom_in');
  const zoomOut = icon('zoom_out');
  assert.match(zoomIn, /mark-zoom_in/);
  assert.match(zoomOut, /mark-zoom_out/);
  assert.match(zoomIn, /M14 9h4v5h5v4h-5v5h-4v-5H9v-4h5z/);
  assert.match(zoomOut, /M9 14h14v4H9z/);
  assert.match(icon('not-a-real-mark'), /mark-optics/);
});

test('icon class names are additive and sanitized only by the caller contract', () => {
  const svg = icon('strike', 'button-mark');
  assert.match(svg, /class="icon mark-strike icon-button-mark"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /focusable="false"/);
});

test('role marks catalog exposes the eight squad and bioform billets', () => {
  assert.equal(ROLE_NAMES.length, 8);
  assert.deepEqual([...ROLE_NAMES], [
    'assault', 'support', 'recon', 'armor',
    'brood', 'spitter', 'spawn', 'beacon',
  ]);
  assert.equal(ROLE_LIBRARY.length, 8);
  assert.deepEqual(ROLE_LIBRARY.map((role) => role.index), [
    '01', '02', '03', '04', '05', '06', '07', '08',
  ]);
  assert.equal(roleMeta('delta')?.name, 'LIGHT ARMOR');
});

test('role marks are rendered in their own SVG namespace', () => {
  for (const role of ROLE_LIBRARY) {
    const svg = roleIcon(role.id);
    assert.match(svg, /viewBox="0 0 32 32"/);
    assert.match(svg, new RegExp(`role-${role.id}`));
    assert.match(svg, new RegExp(`data-role="${role.id}"`));
    assert.ok(role.body.length > 40, `${role.id} should have geometry`);
    assert.ok(role.aliases.length > 0, `${role.id} should have at least one alias`);
    assert.equal(roleMeta(role.id)?.name, role.name);
  }
  assert.match(icon('brood'), /mark-barrage/);
  assert.match(roleIcon('brood'), /role-brood/);
});

test('every unit type maps to a real billet mark', () => {
  const known = new Set(ROLE_NAMES);
  for (const [typeId, type] of Object.entries(UNIT_TYPES)) {
    assert.ok(known.has(type.corps), `${typeId} should declare a known corps`);
    assert.equal(roleForUnit({ corps: type.corps }), type.corps);
  }
  assert.equal(roleForUnit({ race: 'brood' }), 'brood');
  assert.equal(roleForUnit({}), 'assault');
  assert.match(roleIcon('unknown-billet'), /role-assault/);
});
