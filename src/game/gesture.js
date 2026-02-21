import {
  DOUBLE_TAP_WINDOW_MS,
  HOLD_SWIPE_UP_THRESHOLD_MS,
  HOLD_THRESHOLD_MS,
  SWIPE_MIN_DISTANCE_PX
} from './moves.js';

export function classifySwipeDirection(start, end, diagonalBias = 1.15) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx < 1 && ady < 1) return null;
  if (adx > ady * diagonalBias) return dx > 0 ? 'right' : 'left';
  if (ady > adx * diagonalBias) return dy > 0 ? 'down' : 'up';
  if (ady >= adx) return dy > 0 ? 'down' : 'up';
  return dx > 0 ? 'right' : 'left';
}

export function lineIntersectsCircle(start, end, center, radius) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 0.0001) {
    const px = start.x - center.x;
    const py = start.y - center.y;
    return px * px + py * py <= radius * radius;
  }

  let t = ((center.x - start.x) * dx + (center.y - start.y) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const nearestX = start.x + dx * t;
  const nearestY = start.y + dy * t;
  const diffX = nearestX - center.x;
  const diffY = nearestY - center.y;
  return diffX * diffX + diffY * diffY <= radius * radius;
}

export function updateTapChain(previous, nowMs, targetId, windowMs = DOUBLE_TAP_WINDOW_MS) {
  if (!previous) return { count: 1, targetId, atMs: nowMs };
  const sameTarget = previous.targetId && targetId && previous.targetId === targetId;
  const closeEnough = nowMs - previous.atMs <= windowMs;
  if (!sameTarget || !closeEnough) {
    return { count: 1, targetId, atMs: nowMs };
  }
  return { count: Math.min(3, previous.count + 1), targetId, atMs: nowMs };
}

export function resolveGesture(input) {
  const {
    start,
    end,
    durationMs,
    tapChain,
    targetId,
    swipeIntersectsEnemy,
    holdThresholdMs = HOLD_THRESHOLD_MS,
    holdSwipeThresholdMs = HOLD_SWIPE_UP_THRESHOLD_MS,
    swipeMinDistancePx = SWIPE_MIN_DISTANCE_PX
  } = input;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  const isHold = durationMs >= holdThresholdMs;

  if (distance >= swipeMinDistancePx) {
    if (!targetId && !swipeIntersectsEnemy) {
      return null;
    }

    return {
      kind: 'swipe',
      start,
      end,
      durationMs,
      targetId,
      direction: classifySwipeDirection(start, end),
      heldBeforeSwipe: durationMs >= holdSwipeThresholdMs
    };
  }

  if (isHold) {
    return {
      kind: 'hold_release',
      start,
      end,
      durationMs,
      targetId
    };
  }

  return {
    kind: 'tap',
    start,
    end,
    durationMs,
    targetId,
    tapCount: tapChain?.count || 1
  };
}

export class InputGestureSystem {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.getEnemyScreenTargets = options.getEnemyScreenTargets;
    this.onGesture = options.onGesture;
    this.now = options.now || (() => performance.now());

    this.activePointerId = null;
    this.downState = null;
    this.tapChain = null;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);

    canvas.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    canvas.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    canvas.addEventListener('pointerup', this.handlePointerUp, { passive: false });
    canvas.addEventListener('pointercancel', this.handlePointerCancel, { passive: false });
  }

  destroy() {
    const canvas = this.canvas;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerCancel);
  }

  getCanvasPoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  getTargetAt(point) {
    const candidates = this.getEnemyScreenTargets();
    for (const item of candidates) {
      const dx = point.x - item.x;
      const dy = point.y - item.y;
      if (dx * dx + dy * dy <= item.radius * item.radius) {
        return item.id;
      }
    }
    return null;
  }

  swipeHitEnemyId(start, end) {
    const candidates = this.getEnemyScreenTargets();
    for (const enemy of candidates) {
      if (lineIntersectsCircle(start, end, enemy, enemy.radius)) {
        return enemy.id;
      }
    }
    return null;
  }

  handlePointerDown(event) {
    if (this.activePointerId !== null) return;
    this.activePointerId = event.pointerId;
    this.canvas.setPointerCapture(event.pointerId);
    event.preventDefault();

    const point = this.getCanvasPoint(event);
    this.downState = {
      start: point,
      latest: point,
      downAtMs: this.now(),
      targetId: this.getTargetAt(point)
    };
  }

  handlePointerMove(event) {
    if (event.pointerId !== this.activePointerId || !this.downState) return;
    event.preventDefault();
    this.downState.latest = this.getCanvasPoint(event);
  }

  handlePointerUp(event) {
    if (event.pointerId !== this.activePointerId || !this.downState) return;
    event.preventDefault();

    const upPoint = this.getCanvasPoint(event);
    const nowMs = this.now();
    const durationMs = nowMs - this.downState.downAtMs;
    const swipeHitTargetId = this.swipeHitEnemyId(this.downState.start, upPoint);
    const targetId = this.downState.targetId || this.getTargetAt(upPoint) || swipeHitTargetId;
    const swipeIntersectsEnemy = Boolean(swipeHitTargetId);

    this.tapChain = updateTapChain(this.tapChain, nowMs, targetId);

    const gesture = resolveGesture({
      start: this.downState.start,
      end: upPoint,
      durationMs,
      tapChain: this.tapChain,
      targetId,
      swipeIntersectsEnemy
    });

    if (gesture && gesture.kind === 'swipe') {
      this.tapChain = null;
    }

    if (gesture && gesture.kind === 'hold_release') {
      this.tapChain = null;
    }

    if (gesture) {
      this.onGesture(gesture);
    }

    this.clearPointer(event.pointerId);
  }

  handlePointerCancel(event) {
    if (event.pointerId !== this.activePointerId) return;
    this.clearPointer(event.pointerId);
  }

  clearPointer(pointerId) {
    try {
      this.canvas.releasePointerCapture(pointerId);
    } catch {
      // releasePointerCapture can throw if already released.
    }
    this.activePointerId = null;
    this.downState = null;
  }
}
