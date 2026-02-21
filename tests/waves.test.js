import test from 'node:test';
import assert from 'node:assert/strict';

import { buildWaveConfig, startWaveProgress } from '../src/game/waves.js';

test('wave config scales and caps spawn count', () => {
  const wave1 = buildWaveConfig(1);
  const wave10 = buildWaveConfig(10);
  const wave20 = buildWaveConfig(20);

  assert.equal(wave1.spawnCount, 3);
  assert.equal(wave10.spawnCount, 12);
  assert.equal(wave20.spawnCount, 12);
  assert.equal(wave20.spawnIntervalMs >= 240, true);
});

test('elite count appears every 4th wave', () => {
  assert.equal(buildWaveConfig(3).eliteCount, 0);
  assert.equal(buildWaveConfig(4).eliteCount > 0, true);
  assert.equal(buildWaveConfig(8).eliteCount > 0, true);
});

test('startWaveProgress reflects config data', () => {
  const progress = startWaveProgress(6);
  assert.equal(progress.config.wave, 6);
  assert.equal(progress.toSpawn, progress.config.spawnCount);
  assert.equal(progress.spawned, 0);
});
