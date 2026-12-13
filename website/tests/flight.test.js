import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFlight, frameDepth, project, visibleDepth, canFocus } from '../src/flight.js';

test('the flight includes only current works and is independent of catalog order', () => {
  const club = { id: 'work-899d5c56921df426' };
  const stroll = { id: 'work-cb563d0db550a8bb' };
  const added = { id: 'work-new' },
    existing = { id: 'work-other' };
  const before = buildFlight([existing, stroll, club]);
  assert.deepEqual(
    before.map((f) => f.work),
    [club, stroll, existing],
  );
  const after = buildFlight([existing, stroll, added]);
  assert.deepEqual(
    after.map((f) => f.work),
    [stroll, added, existing],
  );
  assert.deepEqual(after, buildFlight([added, existing, stroll]));
  assert.deepEqual(buildFlight([]), []);
});

test('fractional travel wraps in both directions across the last frame', () => {
  assert.equal(frameDepth(0, 5.25, 185), 184.75);
  assert.equal(frameDepth(180, -0.25, 185), 0.25);
  assert.equal(frameDepth(1, 0, 16), 9);
});

test('a short fallback catalog moves both ways without disappearing', () => {
  for (const count of [1, 4, 9]) {
    assert.ok(frameDepth(0, -3, count) > frameDepth(0, 0, count));
    assert.ok(frameDepth(0, 3, count) < frameDepth(0, 0, count));
    for (let index = 0; index < count; index++) {
      for (let position = -16; position <= 16; position += 0.25) {
        const depth = frameDepth(index, position, count);
        assert.ok(depth >= 9 && depth <= 15);
      }
    }
  }
});

test('cropped edge slivers and distant covers stay out of keyboard navigation', () => {
  const frame = { x: 0, y: 0, ratio: 1 };
  for (const [width, height] of [
    [390, 683],
    [1440, 850],
  ]) {
    const near = project(frame, 7, width, height, 0, 0);
    assert.ok(canFocus(near, 7, width, height));
    for (const patch of [
      { x: width - 3 },
      { x: -near.w + 3 },
      { y: height - 3 },
      { y: -near.h + 3 },
      { opacity: 0.1 },
    ]) {
      assert.equal(canFocus({ ...near, ...patch }, 7, width, height), false);
    }
    assert.equal(canFocus(near, 30, width, height), false);
  }
});

test('doubling depth halves size and distance from center on mobile and desktop', () => {
  const frame = { x: 1, y: -1, ratio: 1.5 };
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const at = (depth) => project(frame, depth, width, height, 0.25, 0.5);
    const near = at(8),
      far = at(16);
    assert.ok(Math.abs(near.w / near.h - frame.ratio) < 1e-9);
    assert.equal(near.w, 2 * far.w);
    assert.equal(near.h, 2 * far.h);
    assert.ok(Math.abs(near.x + width / 2 - 2 * far.x) < 1e-9);
    assert.ok(Math.abs(near.y + height / 2 - 2 * far.y) < 1e-9);
  }
});

test('covers fade at both ends of the visible depth range', () => {
  const [frame] = buildFlight([{ id: 'work-new' }]);
  const opacity = (depth) => project(frame, depth, 1440, 900, 0, 0).opacity;
  assert.equal(opacity(1.6), 0);
  assert.ok(opacity(2) > 0 && opacity(2) < 1);
  assert.equal(opacity(8), 1);
  assert.ok(opacity(visibleDepth - 1) > 0 && opacity(visibleDepth - 1) < 1);
  assert.equal(opacity(visibleDepth), 0);
});
