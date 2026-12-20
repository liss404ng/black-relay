import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cellsInRange,
  inBounds,
  keyOf,
  lineClear,
  manhattan,
  pathFrom,
  reachableCells,
} from '../src/core/grid.js';

test('grid bounds and distance', () => {
  assert.equal(inBounds(0, 0, 3, 2), true);
  assert.equal(inBounds(3, 0, 3, 2), false);
  assert.equal(manhattan({ x: 1, y: 1 }, { x: 4, y: 3 }), 5);
  assert.equal(keyOf(2, 7), '2,7');
});

test('lineClear excludes both endpoints from blockers', () => {
  assert.equal(lineClear(0, 0, 2, 0, (x) => x === 1), false);
  assert.equal(lineClear(0, 0, 2, 0, (x) => x === 2), true);
  assert.equal(lineClear(0, 0, 0, 0, () => true), true);
});

test('reachableCells finds shortest paths around a wall', () => {
  const nodes = reachableCells({
    width: 3,
    height: 3,
    start: { x: 0, y: 1 },
    maxCost: 4,
    passable: (x, y) => !(x === 1 && y === 1),
  });
  assert.equal(nodes.get('2,1').cost, 4);
  const path = pathFrom(nodes, 2, 1);
  assert.deepEqual(path[0], { x: 0, y: 1 });
  assert.deepEqual(path.at(-1), { x: 2, y: 1 });
  assert.equal(path.length, 5);
});

test('cellsInRange excludes the origin and respects range', () => {
  const cells = cellsInRange({ x: 1, y: 1 }, 1, 3, 3);
  assert.equal(cells.length, 4);
  assert.ok(cells.every((cell) => cell.distance === 1));
});
