export const ARENA_RADIUS = 12;

export function buildWaveConfig(wave) {
  const spawnCount = Math.min(3 + (wave - 1), 12);
  const eliteCount = wave % 4 === 0 ? Math.max(1, Math.floor(spawnCount / 4)) : 0;
  const spawnIntervalMs = Math.max(240, 750 - wave * 20);
  return { wave, spawnCount, eliteCount, spawnIntervalMs };
}

export function randomSpawnOnRing(random = Math.random, radius = ARENA_RADIUS - 0.8) {
  const theta = random() * Math.PI * 2;
  return {
    x: Math.cos(theta) * radius,
    z: Math.sin(theta) * radius
  };
}

export function startWaveProgress(wave) {
  const config = buildWaveConfig(wave);
  return {
    config,
    toSpawn: config.spawnCount,
    spawned: 0,
    eliteSpawned: 0,
    spawnTimerMs: 0
  };
}
