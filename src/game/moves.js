export const DOUBLE_TAP_WINDOW_MS = 280;
export const HOLD_THRESHOLD_MS = 400;
export const HOLD_SWIPE_UP_THRESHOLD_MS = 550;
export const SWIPE_MIN_DISTANCE_PX = 40;

export const MOVE_DEFINITIONS = {
  light_jab: {
    id: 'light_jab',
    clip: 'light_jab',
    startupMs: 90,
    activeMs: 120,
    recoveryMs: 140,
    damage: 15,
    range: 1.6,
    aoe: 1.2,
    knockback: 2.5,
    iFramesMs: 0,
    scoreValue: 25
  },
  heavy_cross: {
    id: 'heavy_cross',
    clip: 'heavy_cross',
    startupMs: 140,
    activeMs: 120,
    recoveryMs: 200,
    damage: 28,
    range: 1.9,
    aoe: 1.35,
    knockback: 3.5,
    iFramesMs: 0,
    scoreValue: 45
  },
  launcher: {
    id: 'launcher',
    clip: 'launcher',
    startupMs: 150,
    activeMs: 110,
    recoveryMs: 200,
    damage: 22,
    range: 1.8,
    aoe: 1.25,
    knockback: 4.3,
    iFramesMs: 0,
    scoreValue: 55,
    launches: true
  },
  sweep_kick: {
    id: 'sweep_kick',
    clip: 'sweep_kick',
    startupMs: 130,
    activeMs: 150,
    recoveryMs: 190,
    damage: 24,
    range: 2.1,
    aoe: 2.6,
    knockback: 3.4,
    iFramesMs: 60,
    scoreValue: 60,
    cleave: true
  },
  flying_kick: {
    id: 'flying_kick',
    clip: 'flying_kick',
    startupMs: 170,
    activeMs: 140,
    recoveryMs: 210,
    damage: 34,
    range: 2.8,
    aoe: 1.8,
    knockback: 4.8,
    iFramesMs: 120,
    scoreValue: 75,
    gapCloser: true
  },
  drop_kick: {
    id: 'drop_kick',
    clip: 'drop_kick',
    startupMs: 180,
    activeMs: 130,
    recoveryMs: 220,
    damage: 38,
    range: 2.4,
    aoe: 1.7,
    knockback: 4.9,
    iFramesMs: 100,
    scoreValue: 85,
    armorBreak: true
  },
  hurricane: {
    id: 'hurricane',
    clip: 'hurricane',
    startupMs: 210,
    activeMs: 380,
    recoveryMs: 220,
    damage: 16,
    range: 2.4,
    aoe: 3.1,
    knockback: 3.2,
    iFramesMs: 200,
    scoreValue: 100,
    cooldownMs: 6000,
    hits: 3,
    crowdControlMs: 250
  },
  spin_flip_ultimate: {
    id: 'spin_flip_ultimate',
    clip: 'spin_flip_ultimate',
    startupMs: 250,
    activeMs: 420,
    recoveryMs: 280,
    damage: 32,
    range: 3,
    aoe: 3.3,
    knockback: 6.4,
    iFramesMs: 330,
    scoreValue: 180,
    cooldownMs: 10000,
    hits: 2,
    crowdControlMs: 400
  }
};

export function getMoveFromGesture(gesture) {
  if (!gesture) return null;
  if (gesture.kind === 'tap') {
    if (gesture.tapCount >= 3) return MOVE_DEFINITIONS.launcher;
    if (gesture.tapCount === 2) return MOVE_DEFINITIONS.heavy_cross;
    return MOVE_DEFINITIONS.light_jab;
  }

  if (gesture.kind === 'hold_release') {
    return MOVE_DEFINITIONS.hurricane;
  }

  if (gesture.kind === 'swipe') {
    if (gesture.heldBeforeSwipe && gesture.durationMs >= HOLD_SWIPE_UP_THRESHOLD_MS && gesture.direction === 'up') {
      return MOVE_DEFINITIONS.spin_flip_ultimate;
    }

    if (gesture.direction === 'left' || gesture.direction === 'right') {
      return MOVE_DEFINITIONS.sweep_kick;
    }

    if (gesture.direction === 'up') {
      return MOVE_DEFINITIONS.flying_kick;
    }

    if (gesture.direction === 'down') {
      return MOVE_DEFINITIONS.drop_kick;
    }
  }

  return null;
}
