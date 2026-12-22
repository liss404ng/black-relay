import test from 'node:test';
import assert from 'node:assert/strict';

import { IsometricRenderer } from '../src/render/renderer.js';

const close = (actual, expected, epsilon = 1e-9) => {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} != ${expected}`);
};

function fakeRenderer() {
  const renderer = Object.create(IsometricRenderer.prototype);
  renderer.width = 900;
  renderer.height = 640;
  renderer.level = { map: { width: 6, height: 4, tiles: [] } };
  renderer.camera = { zoom: 1.2, originX: 280, originY: 150 };
  renderer.viewRotation = 0;
  renderer.viewAngle = 0;
  renderer._manualView = false;
  renderer._framed = true;
  renderer.fit = () => {};
  renderer.tileElevation = () => 0;
  return renderer;
}

test('view rotation round-trips screen coordinates around map center', () => {
  const renderer = fakeRenderer();
  const pivot = renderer.mapCenterScreen();
  renderer.viewAngle = Math.PI / 4;
  renderer.viewRotation = 1;

  const point = { x: 410, y: 290 };
  const viewed = renderer.viewPoint(point);
  const restored = renderer.unviewPoint(viewed);
  close(restored.x, point.x);
  close(restored.y, point.y);

  const center = renderer.viewPoint(pivot);
  close(center.x, pivot.x);
  close(center.y, pivot.y);
});

test('Q/E style rotation steps wrap across four quarter-turn headings', () => {
  const renderer = fakeRenderer();
  assert.equal(renderer.rotate(1), 2);
  close(renderer.viewAngle, Math.PI / 2);
  assert.equal(renderer.rotate(-1), 0);
  close(renderer.viewAngle, 0);

  for (let index = 0; index < 4; index += 1) renderer.rotate(1);
  assert.equal(renderer.viewRotation, 0);
  close(renderer.viewAngle, 0);
});

test('terrain picking inverse-rotates the pointer before the diamond test', () => {
  const renderer = fakeRenderer();
  renderer.viewRotation = 2;
  renderer.viewAngle = Math.PI / 2;
  renderer.tilesByDepth = [{ x: 3, y: 2, elevation: 0 }];
  const screen = renderer.screenPoint(3, 2);
  const picked = renderer.cellAtScreen(screen.x, screen.y);
  assert.ok(picked, 'rotated terrain point should hit a tile');
  assert.equal(picked.x, 3);
  assert.equal(picked.y, 2);
});

test('rotated board bounds contain all four transformed corners', () => {
  const renderer = fakeRenderer();
  renderer.viewRotation = 3;
  renderer.viewAngle = (3 * Math.PI) / 4;
  const corners = renderer.boardCorners().map((point) => renderer.viewPoint(point));
  const bounds = renderer.boardBounds();
  assert.ok(bounds.right > bounds.left);
  assert.ok(bounds.bottom > bounds.top);
  for (const point of corners) {
    assert.ok(point.x >= bounds.left - 1e-9);
    assert.ok(point.x <= bounds.right + 1e-9);
    assert.ok(point.y >= bounds.top - 1e-9);
    assert.ok(point.y <= bounds.bottom + 1e-9);
  }
});
