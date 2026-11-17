import assert from 'node:assert/strict';
import test from 'node:test';
import { hitsPendulum, pendulumGeometry, READOUT_BOTTOM } from '../lib/pendulum-geometry.ts';

test('mass stays visible below readouts and within the scene for supported sizes and parameters', () => {
  for (const width of [680, 960, 1024, 1306, 1680]) {
    const height = Math.max(560, Math.round(width * .56));
    for (const length of [.25, 1, 2.5]) for (const mass of [.2, 1, 5]) {
      for (const theta of [-1.25, -.3, 0, .3, 1.25]) {
        const shape = pendulumGeometry(width, height, length, mass, theta);
        assert.ok(shape.bobY - shape.bobRadius >= READOUT_BOTTOM - 1e-10);
        assert.ok(shape.bobX - shape.bobRadius >= 24 - 1e-10);
        assert.ok(shape.bobX + shape.bobRadius <= shape.sceneWidth - 24 + 1e-10);
        assert.ok(shape.rodLength > 0);
      }
    }
  }
});

test('both the mass and the visible rod can start a drag', () => {
  const shape = pendulumGeometry(1024, 573, 1, 1, -.3);
  assert.ok(hitsPendulum({ x: shape.bobX, y: shape.bobY }, shape));
  assert.ok(hitsPendulum({
    x: shape.pivotX + .5 * (shape.bobX - shape.pivotX),
    y: shape.pivotY + .5 * (shape.bobY - shape.pivotY),
  }, shape));
});

test('readouts, plots, outside-canvas areas and the fixed cart do not start a drag', () => {
  const shape = pendulumGeometry(1024, 573, 1, 1, .1);
  for (const point of [
    { x: 36, y: 92 }, { x: 800, y: 300 }, { x: -10, y: 400 },
    { x: 100, y: 600 }, { x: shape.pivotX, y: shape.groundY },
  ]) assert.equal(hitsPendulum(point, shape), false);
});
