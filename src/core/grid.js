/**
 * Grid primitives. All gameplay distances are measured in grid cells.
 * World coordinates only exist inside the renderer.
 */

export const DIRECTIONS = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]);

export const keyOf = (x, y) => `${x},${y}`;

export function inBounds(x, y, width, height) {
  return x >= 0 && y >= 0 && x < width && y < height;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function neighbors4(x, y) {
  return DIRECTIONS.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
}

/**
 * Bresenham line check. Both endpoints are excluded from the blocker test.
 */
export function lineClear(x0, y0, x1, y1, isBlocking) {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;

  for (let guard = 0; guard < 256; guard += 1) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && isBlocking(x, y)) return false;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return false;
}

/**
 * Breadth-first reachability over four-neighbour cells.
 * `passable(x, y)` must reject occupied or blocked cells, but the start cell is
 * always accepted. Returns Map<"x,y", {x, y, cost, prev}>.
 */
export function reachableCells({ width, height, start, maxCost, passable }) {
  const startKey = keyOf(start.x, start.y);
  const nodes = new Map([
    [startKey, { x: start.x, y: start.y, cost: 0, prev: null }],
  ]);
  const queue = [{ x: start.x, y: start.y }];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    const node = nodes.get(keyOf(current.x, current.y));
    if (!node || node.cost >= maxCost) continue;

    for (const [dx, dy] of DIRECTIONS) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (!inBounds(nx, ny, width, height)) continue;
      const nextKey = keyOf(nx, ny);
      if (nodes.has(nextKey)) continue;
      if (!passable(nx, ny)) continue;

      nodes.set(nextKey, {
        x: nx,
        y: ny,
        cost: node.cost + 1,
        prev: keyOf(current.x, current.y),
      });
      queue.push({ x: nx, y: ny });
    }
  }

  return nodes;
}

export function pathFrom(nodes, x, y) {
  const endKey = keyOf(x, y);
  if (!nodes.has(endKey)) return null;
  const path = [];
  let cursor = endKey;
  while (cursor) {
    const node = nodes.get(cursor);
    if (!node) return null;
    path.push({ x: node.x, y: node.y });
    cursor = node.prev;
  }
  return path.reverse();
}

export function cellsInRange(origin, range, width, height) {
  const cells = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.abs(x - origin.x) + Math.abs(y - origin.y);
      if (distance > 0 && distance <= range) cells.push({ x, y, distance });
    }
  }
  return cells;
}