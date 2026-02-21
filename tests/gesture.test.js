import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifySwipeDirection,
  lineIntersectsCircle,
  resolveGesture,
  updateTapChain
} from '../src/game/gesture.js';
import {
  HOLD_SWIPE_UP_THRESHOLD_MS,
  HOLD_THRESHOLD_MS,
  getMoveFromGesture
} from '../src/game/moves.js';

test('tap chain increments for same target inside double-tap window', () => {
  let chain = null;
  chain = updateTapChain(chain, 100, 'enemy-a');
  chain = updateTapChain(chain, 280, 'enemy-a');
  chain = updateTapChain(chain, 450, 'enemy-a');
  assert.equal(chain.count, 3);
});

test('tap chain resets when timing or target changes', () => {
  let chain = null;
  chain = updateTapChain(chain, 100, 'enemy-a');
  chain = updateTapChain(chain, 410, 'enemy-a');
  assert.equal(chain.count, 1);
  chain = updateTapChain(chain, 560, 'enemy-b');
  assert.equal(chain.count, 1);
});

test('hold threshold honors 399ms vs 400ms', () => {
  const shortHold = resolveGesture({
    start: { x: 0, y: 0 },
    end: { x: 1, y: 0 },
    durationMs: HOLD_THRESHOLD_MS - 1,
    tapChain: { count: 1 },
    targetId: 'enemy-a',
    swipeIntersectsEnemy: false
  });
  const hold = resolveGesture({
    start: { x: 0, y: 0 },
    end: { x: 1, y: 0 },
    durationMs: HOLD_THRESHOLD_MS,
    tapChain: { count: 1 },
    targetId: 'enemy-a',
    swipeIntersectsEnemy: false
  });

  assert.equal(shortHold.kind, 'tap');
  assert.equal(hold.kind, 'hold_release');
});

test('swipe direction classification and enemy intersection gating', () => {
  assert.equal(classifySwipeDirection({ x: 0, y: 0 }, { x: 90, y: 8 }), 'right');
  assert.equal(classifySwipeDirection({ x: 0, y: 0 }, { x: -10, y: 120 }), 'down');

  const missSwipe = resolveGesture({
    start: { x: 0, y: 0 },
    end: { x: 80, y: 0 },
    durationMs: 120,
    tapChain: { count: 1 },
    targetId: null,
    swipeIntersectsEnemy: false
  });
  assert.equal(missSwipe, null);

  const hitSwipe = resolveGesture({
    start: { x: 0, y: 0 },
    end: { x: 80, y: -2 },
    durationMs: HOLD_SWIPE_UP_THRESHOLD_MS + 10,
    tapChain: { count: 1 },
    targetId: 'enemy-a',
    swipeIntersectsEnemy: true
  });

  assert.equal(hitSwipe.kind, 'swipe');
  assert.equal(hitSwipe.heldBeforeSwipe, true);
});

test('line-circle intersection helper catches crossing swipes', () => {
  assert.equal(lineIntersectsCircle({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 10 }, 12), true);
  assert.equal(lineIntersectsCircle({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 20 }, 8), false);
});

test('hold swipe up maps to spin flip ultimate move', () => {
  const move = getMoveFromGesture({
    kind: 'swipe',
    direction: 'up',
    heldBeforeSwipe: true,
    durationMs: HOLD_SWIPE_UP_THRESHOLD_MS
  });
  assert.equal(move.id, 'spin_flip_ultimate');
});
