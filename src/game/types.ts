export type Vec2 = { x: number; y: number };

export type GestureEvent = {
  kind: 'tap' | 'double_tap' | 'triple_tap' | 'hold_release' | 'swipe';
  start: Vec2;
  end?: Vec2;
  durationMs: number;
  targetId?: string;
};

export type MoveDefinition = {
  id: string;
  clip: string;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  damage: number;
  cooldownMs?: number;
  range: number;
  aoe?: number;
};

export type WaveConfig = {
  wave: number;
  spawnCount: number;
  eliteCount: number;
  spawnIntervalMs: number;
};
