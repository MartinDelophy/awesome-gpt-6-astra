import test from 'node:test';
import assert from 'node:assert/strict';
import {
  orderCovers,
  rowStride,
  measureSheet,
  visibleTiles,
  tileMatrix,
  speeds,
  defaultSpeed,
  parseSpeed,
  stepFlight,
} from '../src/flight.js';

test('only supported saved speeds override the 2× default', () => {
  assert.deepEqual(speeds, [1, 1.5, 2, 3]);
  assert.equal(defaultSpeed, 2);
  for (const speed of speeds) assert.equal(parseSpeed(String(speed)), speed);
  for (const value of [null, '', '0', '-1', '2x', '2.5', 'Infinity']) {
    assert.equal(parseSpeed(value), defaultSpeed);
  }
});

test('automatic travel scales with elapsed time and playback speed', () => {
  for (const speed of [0, ...speeds]) {
    for (const dt of [1 / 30, 1 / 120]) {
      const step = stepFlight(0, dt, speed, false);
      assert.ok(Math.abs(step.distance - 0.09 * speed * dt) < 1e-12);
      assert.equal(step.remaining, 0);
    }
  }
});

test('paused flight eases through the full manual input in either direction', () => {
  for (const input of [-3.25, 3.25]) {
    let remaining = input;
    let total = 0;
    for (let i = 0; i < 600 && remaining !== 0; i++) {
      const step = stepFlight(remaining, 1 / 60, 0, false);
      assert.equal(Math.sign(step.distance), Math.sign(input));
      assert.ok(Math.abs(step.remaining) < Math.abs(remaining));
      if (i === 0) assert.notEqual(step.remaining, 0);
      total += step.distance;
      remaining = step.remaining;
    }
    assert.equal(remaining, 0);
    assert.ok(Math.abs(total - input) < 1e-9);
  }
});

test('manual travel takes priority even when moving against the fastest cruise', () => {
  for (const delta of [-3, -0.008, 0.008, 3]) {
    assert.deepEqual(stepFlight(delta, 1 / 60, 3, false), stepFlight(delta, 1 / 60, 0, false));
  }
});

test('reduced motion applies manual input immediately and respects explicit playback', () => {
  for (const speed of [0, 2]) {
    const step = stepFlight(-3, 1 / 60, speed, true);
    assert.equal(step.remaining, 0);
    assert.equal(step.distance, -3);
    assert.ok(Math.abs(stepFlight(0, 1 / 60, speed, true).distance - (0.09 * speed) / 60) < 1e-12);
  }
});

const counts = [1, 4, 11, 132, 185, 186];
const screens = [
  [390, 844],
  [1440, 900],
  [3440, 1080],
];

test('opening placements survive a reshuffle and only include current works', () => {
  const center = { id: 'work-cb563d0db550a8bb' };
  const below = { id: 'work-40a06315c99ee523' };
  const rest = Array.from({ length: 183 }, (_, i) => ({ id: 'work-' + i }));
  const works = [...rest, center, below];
  const ordered = orderCovers(works);
  assert.equal(ordered[0], center);
  assert.equal(ordered[rowStride(185)], below);
  assert.deepEqual(orderCovers([...works].reverse()), ordered);
  const changed = [...rest, center, { id: 'work-new' }, { id: 'work-other' }];
  const updated = orderCovers(changed);
  assert.equal(updated[0], center);
  assert.equal(updated.length, changed.length);
  assert.deepEqual(new Set(updated), new Set(changed));
  assert.deepEqual(orderCovers([]), []);
});

test('each vertical tour reaches every work once, including short catalogs', () => {
  const layout = measureSheet(1440, 900);
  for (const count of counts) {
    const stride = rowStride(count);
    const size = count * Math.ceil((stride * 12) / count);
    const seen = new Set();
    for (let y = 0; y < count; y++) {
      const tiles = visibleTiles(layout, { x: 0, y }, stride, size);
      const center = tiles.find((tile) => tile.x === 0 && tile.y === 0);
      assert.ok(center?.focusable);
      seen.add(center.index % count);
    }
    assert.equal(seen.size, count);
  }
});

test('wrapping in either direction preserves staggered positions and distinct buttons', () => {
  for (const [width, height] of screens) {
    const layout = measureSheet(width, height);
    for (const count of counts) {
      const stride = rowStride(count);
      const size = count * Math.ceil((stride * 12) / count);
      const at = (x, y) => visibleTiles(layout, { x: x - 0.375, y: y + 0.25 }, stride, size);
      const tiles = at(0, 0);
      assert.equal(new Set(tiles.map((t) => t.index)).size, tiles.length);
      assert.ok(tiles.every((t) => t.index >= 0 && t.index < size));
      assert.ok(tiles.some((t) => t.focusable));
      assert.ok(tiles.some((t) => !t.focusable));
      for (const { x, y, focusable } of tiles) {
        assert.ok(Math.abs(x) <= width / 2 + layout.w && Math.abs(y) <= height / 2 + layout.h);
        if (Math.abs(x) > width / 2 || Math.abs(y) > height / 2) assert.equal(focusable, false);
      }
      for (const direction of [-1, 1]) {
        assert.deepEqual(at(2 * size * direction, 0), tiles);
        assert.deepEqual(at(0, size * direction), tiles);
      }
    }
  }
});

test('keyboard navigation excludes a tile whose center bends beyond the right edge', () => {
  const layout = measureSheet(1440, 900);
  const tiles = visibleTiles(layout, { x: 0.55, y: -0.5 }, rowStride(185), 185);
  const tile = tiles.find((t) => t.index === 3);
  assert.ok(tile.x < layout.width / 2);
  const m = tileMatrix(layout, tile.x, tile.y);
  const u = layout.w / 2,
    v = layout.h / 2;
  const projectedX = (m[0] * u + m[4] * v + m[12]) / (m[3] * u + m[7] * v + m[15]);
  assert.ok(projectedX > layout.width);
  assert.equal(tile.focusable, false);
});

test('CSS matrices center the opening cover and bend opposite edges symmetrically', () => {
  for (const [width, height] of screens) {
    const layout = measureSheet(width, height);
    const { w, h, dx } = layout;
    assert.ok(Math.abs(w / h - 0.93 / 0.58) < 1e-9);
    const point = (x, u, v) => {
      const m = tileMatrix(layout, x, 0);
      assert.equal(m.length, 16);
      assert.ok(m.every(Number.isFinite));
      const d = m[3] * u + m[7] * v + m[15];
      return [(m[0] * u + m[4] * v + m[12]) / d, (m[1] * u + m[5] * v + m[13]) / d];
    };
    const [cx, cy] = point(0, w / 2, h / 2);
    assert.ok(Math.abs(cx - width / 2) < 1e-9 && Math.abs(cy - height / 2) < 1e-9);
    const [left, top] = point(-dx, 0, 0);
    const [right, bottom] = point(dx, w, h);
    assert.ok(left < cx - dx - w / 2 && top < cy - h / 2);
    assert.ok(Math.abs(left + right - width) < 1e-9 && Math.abs(top + bottom - height) < 1e-9);
  }
});

test('mixed gallery shapes follow source dimensions and leave space between rows', () => {
  const works = Array.from({ length: 185 }, (_, i) => ({ aspectRatio: [3840 / 1695, 1, 9 / 16][i % 3] }));
  for (const [width, height] of screens) {
    const layout = measureSheet(width, height);
    const tiles = visibleTiles(layout, { x: 0.25, y: 0.7 }, rowStride(185), 185, works);
    const bottom = new Map();
    for (const tile of tiles.sort((a, b) => a.y - b.y)) {
      assert.ok(Math.abs(tile.w / tile.h - works[tile.index].aspectRatio) < 1e-6);
      assert.ok(tile.y - tile.h / 2 > (bottom.get(tile.x) ?? -Infinity));
      bottom.set(tile.x, tile.y + tile.h / 2);
    }
  }
});
