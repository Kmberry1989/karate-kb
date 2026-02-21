import test from 'node:test';
import assert from 'node:assert/strict';

import { GameSimulation } from '../src/game/simulation.js';

function makeEnemy(id = 'enemy-test') {
  return {
    id,
    modelId: 'thug1',
    modelFile: 'assets/models/thug1.glb',
    x: 1.2,
    z: 0,
    vx: 0,
    vz: 0,
    hp: 80,
    maxHp: 80,
    alive: true,
    elite: false,
    speed: 0,
    damage: 8,
    attackCooldownMs: 99999,
    attackWindupMs: 0,
    hitFlashMs: 0,
    stunMs: 0,
    tint: '#d66f4d',
    radius: 0.62,
    animationClipId: 'idle'
  };
}

function makeSim() {
  const audioStub = {
    attack() {},
    hit() {},
    ko() {},
    waveClear() {}
  };
  return new GameSimulation({ audio: audioStub, random: () => 0.2 });
}

test('attack damage applies only after startup window', () => {
  const sim = makeSim();
  sim.startRun();

  const enemy = makeEnemy();
  sim.state.enemies = [enemy];
  sim.state.waveProgress.toSpawn = 0;

  const before = enemy.hp;
  assert.equal(sim.queueKeyboardMove('light_jab'), true);

  sim.step(0.05);
  assert.equal(enemy.hp, before);

  for (let i = 0; i < 10; i++) {
    sim.step(1 / 60);
  }
  assert.equal(enemy.hp < before, true);
});

test('special move cooldown prevents immediate reuse', () => {
  const sim = makeSim();
  sim.startRun();

  sim.state.enemies = [makeEnemy('enemy-cd')];
  sim.state.waveProgress.toSpawn = 0;

  assert.equal(sim.queueKeyboardMove('hurricane'), true);
  sim.step(1 / 60);
  assert.equal(sim.state.player.cooldowns.hurricane > 0, true);

  const secondTry = sim.queueKeyboardMove('hurricane');
  assert.equal(secondTry, false);
});

test('wave increments after clear when no queued spawns remain', () => {
  const sim = makeSim();
  sim.startRun();

  sim.state.wave = 1;
  sim.state.waveProgress.toSpawn = 0;
  sim.state.enemies = [];

  sim.step(1 / 60);
  assert.equal(sim.state.wave, 2);
});

test('spawn cap blocks additional enemies beyond 12 active', () => {
  const sim = makeSim();
  sim.startRun();

  sim.state.enemies = Array.from({ length: 12 }, (_, i) => makeEnemy(`enemy-${i}`));
  sim.state.waveProgress.toSpawn = 5;

  sim.spawnEnemy();
  assert.equal(sim.state.enemies.length, 12);
});

test('tap gestures without an enemy target are rejected', () => {
  const sim = makeSim();
  sim.startRun();

  const ok = sim.enqueueGestureMove({
    kind: 'tap',
    tapCount: 1,
    targetId: null,
    durationMs: 120,
    start: { x: 0, y: 0 },
    end: { x: 0, y: 0 }
  });
  assert.equal(ok, false);
});
