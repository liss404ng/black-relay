import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_CORE_TEMPLATE,
  HARBOR_TEMPLATE,
  MAP_TEMPLATES,
  buildCityCore,
  buildHarbor,
  getMapTemplate,
} from '../src/content/maps/index.js';

function passable(map, x, y) {
  const tile = map.tiles[y]?.[x];
  return Boolean(tile?.passable && !tile.prop?.blocksMove);
}

function reachable(map, start) {
  const seen = new Set();
  const queue = [start];
  seen.add(`${start.x},${start.y}`);
  while (queue.length) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !passable(map, nx, ny)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function deviceApproaches(map, slots) {
  return Object.values(slots).flatMap(({ x, y }) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter((cell) => passable(map, cell.x, cell.y)),
  );
}

function validateTemplate(label, result, width, height, minimumTerrains = 8) {
  const { map, deploy, hostileSlots, deviceSlots } = result;
  assert.equal(map.width, width, `${label}: width`);
  assert.equal(map.height, height, `${label}: height`);
  assert.equal(map.tiles.length, height, `${label}: row count`);
  assert.ok(map.tiles.every((row) => row.length === width), `${label}: row width`);
  assert.equal(map.meta.template.id, result.template.id, `${label}: template metadata`);

  const slots = [...deploy, ...hostileSlots];
  assert.equal(new Set(slots.map(({ x, y }) => `${x},${y}`)).size, slots.length);
  for (const cell of slots) {
    assert.ok(passable(map, cell.x, cell.y), `${label}: occupied slot ${cell.x},${cell.y} is passable`);
  }
  for (const [id, cell] of Object.entries(deviceSlots)) {
    const tile = map.tiles[cell.y]?.[cell.x];
    assert.equal(tile?.prop?.type, 'device', `${label}: ${id} has a device prop`);
    assert.equal(tile?.passable, false, `${label}: ${id} blocks movement`);
  }

  const reached = reachable(map, deploy[0]);
  for (const cell of slots) {
    assert.ok(reached.has(`${cell.x},${cell.y}`), `${label}: slot ${cell.x},${cell.y} reachable`);
  }
  for (const cell of deviceApproaches(map, deviceSlots)) {
    assert.ok(reached.has(`${cell.x},${cell.y}`), `${label}: device approach ${cell.x},${cell.y} reachable`);
  }

  const terrains = new Set(map.tiles.flat().map((tile) => tile.terrain));
  const props = map.tiles.flat().filter((tile) => tile.prop);
  assert.ok(terrains.size >= minimumTerrains, `${label}: terrain variety (${terrains.size})`);
  assert.ok(props.length >= 20, `${label}: prop density (${props.length})`);
  return new Set(props.map((tile) => tile.prop.type));
}

test('city core is a deterministic, connected 22x14 urban template', () => {
  const first = buildCityCore();
  const second = buildCityCore();
  assert.equal(first.map.rows.join('|'), second.map.rows.join('|'));
  const propTypes = validateTemplate('city-core', first, 22, 14);
  for (const landmark of ['monument', 'helipad', 'neon_sign', 'checkpoint']) {
    assert.ok(propTypes.has(landmark), `city-core: missing landmark ${landmark}`);
  }
  assert.equal(first.template.id, CITY_CORE_TEMPLATE.id);
});

test('harbor is a connected 24x14 terminal template', () => {
  const result = buildHarbor();
  const propTypes = validateTemplate('harbor', result, 24, 14, 5);
  assert.ok(propTypes.has('helipad'), 'harbor: missing rooftop helipad');
  assert.ok(propTypes.has('checkpoint'), 'harbor: missing quay checkpoint');
  assert.equal(result.template.id, HARBOR_TEMPLATE.id);
  assert.ok(result.map.tiles.flat().some((tile) => tile.terrain === 'water'));
  assert.ok(result.map.tiles.flat().some((tile) => tile.terrain === 'dock'));
});

test('the template registry exposes reusable builders and rejects unknown ids', () => {
  assert.equal(Object.isFrozen(MAP_TEMPLATES), true);
  assert.equal(typeof CITY_CORE_TEMPLATE.build, 'function');
  assert.equal(typeof HARBOR_TEMPLATE.build, 'function');
  assert.equal(getMapTemplate('city-core').id, 'city-core');
  assert.equal(getMapTemplate('harbor').id, 'harbor');
  assert.throws(() => getMapTemplate('nope'), /Unknown map template/);
});
