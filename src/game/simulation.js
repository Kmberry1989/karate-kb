import { modelManifest } from '../assets/modelManifest.js';
import { MOVE_DEFINITIONS, getMoveFromGesture } from './moves.js';
import { ARENA_RADIUS, randomSpawnOnRing, startWaveProgress } from './waves.js';

const PLAYER_MAX_HP = 100;
const PLAYER_SPEED = 6.5;
const PLAYER_APPROACH_PADDING = 0.18;
const PLAYER_RADIUS = 0.62;
const ENEMY_ATTACK_RANGE = 1.58;
const ENEMY_BASE_DAMAGE = 8;
const ENEMY_ATTACK_COOLDOWN_MS = 1050;
const ENEMY_ATTACK_WINDUP_MS = 220;
const CAMERA_LERP = 0.09;
const MAX_PARTICLES = 160;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.hypot(dx, dz);
}

function normalize(dx, dz) {
  const mag = Math.hypot(dx, dz) || 1;
  return { x: dx / mag, z: dz / mag };
}

function findNearestEnemy(enemies, point) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const d = distance(enemy, point);
    if (d < bestDist) {
      best = enemy;
      bestDist = d;
    }
  }
  return best;
}

function adjustInsideArena(entity, padding = 0.5) {
  const maxRadius = ARENA_RADIUS - padding;
  const len = Math.hypot(entity.x, entity.z);
  if (len <= maxRadius) return;
  const scale = maxRadius / len;
  entity.x *= scale;
  entity.z *= scale;
}

function makeParticle(x, z, color, random = Math.random) {
  const theta = random() * Math.PI * 2;
  const speed = 0.8 + random() * 2.3;
  const life = 140 + random() * 170;
  return {
    x,
    z,
    vx: Math.cos(theta) * speed,
    vz: Math.sin(theta) * speed,
    size: 1.2 + random() * 1.8,
    color,
    lifeMs: life,
    maxLifeMs: life
  };
}

function createPlayer() {
  return {
    id: 'player',
    modelId: modelManifest.player.id,
    modelFile: modelManifest.player.file,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    alive: true,
    tint: '#c8d8ff',
    radius: PLAYER_RADIUS,
    hitFlashMs: 0,
    attack: null,
    queuedMove: null,
    facingX: 1,
    facingZ: 0,
    iFramesMs: 0,
    cooldowns: {
      hurricane: 0,
      spin_flip_ultimate: 0
    },
    animationClipId: 'idle'
  };
}

function createEnemy(id, archetype, spawn, elite) {
  const hpBoost = elite ? 1.55 : 1;
  return {
    id,
    modelId: archetype.id,
    modelFile: archetype.file,
    x: spawn.x,
    z: spawn.z,
    vx: 0,
    vz: 0,
    hp: Math.round(archetype.hp * hpBoost),
    maxHp: Math.round(archetype.hp * hpBoost),
    alive: true,
    elite,
    speed: archetype.speed * (elite ? 1.18 : 1),
    damage: Math.round(ENEMY_BASE_DAMAGE * (elite ? 1.28 : 1)),
    attackCooldownMs: 420 + Math.random() * 400,
    attackWindupMs: 0,
    hitFlashMs: 0,
    stunMs: 0,
    tint: elite ? '#ffe58f' : archetype.tint,
    radius: elite ? 0.7 : 0.62,
    animationClipId: 'idle'
  };
}

export class GameSimulation {
  constructor({ audio, onComboBanner, onWaveStarted, onGameOver, random = Math.random }) {
    this.audio = audio;
    this.random = random;
    this.onComboBanner = onComboBanner || (() => {});
    this.onWaveStarted = onWaveStarted || (() => {});
    this.onGameOver = onGameOver || (() => {});
    this.storage = typeof localStorage !== 'undefined'
      ? localStorage
      : { getItem: () => null, setItem: () => {} };

    this.bestScore = Number.parseInt(this.storage.getItem('karate-kb-best-score') || '0', 10) || 0;
    this.viewport = { width: 1280, height: 720 };
    this.reset();
  }

  reset() {
    this.enemyCounter = 0;
    this.state = {
      mode: 'start',
      timeSec: 0,
      score: 0,
      combo: 0,
      comboTimerMs: 0,
      wave: 1,
      waveProgress: startWaveProgress(1),
      player: createPlayer(),
      enemies: [],
      damagePopups: [],
      particles: [],
      freezeFramesMs: 0,
      cameraShake: { x: 0, y: 0, strength: 0 },
      camera: { x: 0, z: 0, scale: 32 },
      kills: 0,
      debugLastMove: null
    };
    this.recomputeCameraScale();
  }

  recomputeCameraScale() {
    const shortest = Math.min(this.viewport.width, this.viewport.height);
    this.state.camera.scale = clamp(shortest * 0.042, 24, 46);
  }

  setViewport(width, height) {
    this.viewport.width = Math.max(1, width);
    this.viewport.height = Math.max(1, height);
    this.recomputeCameraScale();
  }

  getPlayer() {
    return this.state.player;
  }

  startRun() {
    this.reset();
    this.state.mode = 'playing';
    this.state.waveProgress = startWaveProgress(1);
    this.onWaveStarted({ wave: 1, config: this.state.waveProgress.config });
  }

  restartRun() {
    this.startRun();
  }

  togglePause() {
    if (this.state.mode !== 'playing' && this.state.mode !== 'paused') return this.state.mode;
    this.state.mode = this.state.mode === 'paused' ? 'playing' : 'paused';
    return this.state.mode;
  }

  resolveTargetEnemy(targetId) {
    if (targetId) {
      const explicit = this.state.enemies.find((enemy) => enemy.id === targetId && enemy.alive);
      if (explicit) return explicit;
    }
    return findNearestEnemy(this.state.enemies, this.state.player);
  }

  enqueueGestureMove(gesture) {
    if (this.state.mode !== 'playing') return false;
    if (!gesture.overrideMoveId && (gesture.kind === 'tap' || gesture.kind === 'hold_release') && !gesture.targetId) {
      return false;
    }

    const move = gesture.overrideMoveId ? MOVE_DEFINITIONS[gesture.overrideMoveId] : getMoveFromGesture(gesture);
    if (!move) return false;

    const target = this.resolveTargetEnemy(gesture.targetId);
    if (!target) return false;

    const cooldown = this.state.player.cooldowns[move.id] || 0;
    if (cooldown > 0) return false;

    this.state.player.queuedMove = {
      moveId: move.id,
      targetId: target.id,
      requestedAt: this.state.timeSec,
      gesture
    };
    this.state.debugLastMove = move.id;
    return true;
  }

  queueKeyboardMove(moveId) {
    const move = MOVE_DEFINITIONS[moveId];
    if (!move) return false;
    const target = this.resolveTargetEnemy(null);
    if (!target) return false;
    return this.enqueueGestureMove({ kind: 'tap', targetId: target.id, tapCount: 1, durationMs: 0, start: { x: 0, y: 0 }, end: { x: 0, y: 0 }, overrideMoveId: move.id });
  }

  getMoveForQueue(player) {
    if (!player.queuedMove) return null;
    if (player.queuedMove.gesture && player.queuedMove.gesture.overrideMoveId) {
      return MOVE_DEFINITIONS[player.queuedMove.gesture.overrideMoveId];
    }
    return MOVE_DEFINITIONS[player.queuedMove.moveId] || null;
  }

  beginPlayerAttack(target, move) {
    const player = this.state.player;
    player.attack = {
      moveId: move.id,
      targetId: target.id,
      phase: 'startup',
      phaseMs: move.startupMs,
      hasHitThisPhase: false,
      multiHitCount: 0,
      nextHitTimerMs: move.hits ? move.activeMs / move.hits : 0
    };
    player.queuedMove = null;
    player.animationClipId = move.clip;
    player.iFramesMs = Math.max(player.iFramesMs, move.iFramesMs || 0);

    if (move.cooldownMs) {
      player.cooldowns[move.id] = move.cooldownMs;
    }

    this.audio.attack();
  }

  updateQueuedPlayerMove(dt) {
    const player = this.state.player;
    if (!player.queuedMove || player.attack || !player.alive) return;

    const move = this.getMoveForQueue(player);
    if (!move) {
      player.queuedMove = null;
      return;
    }

    const target = this.resolveTargetEnemy(player.queuedMove.targetId);
    if (!target) {
      player.queuedMove = null;
      return;
    }

    const dx = target.x - player.x;
    const dz = target.z - player.z;
    const toTarget = normalize(dx, dz);
    const dist = Math.hypot(dx, dz);

    player.facingX = toTarget.x;
    player.facingZ = toTarget.z;

    const desiredRange = Math.max(0.8, move.range - PLAYER_APPROACH_PADDING);
    if (dist > desiredRange) {
      const speedScale = move.gapCloser ? 1.25 : 1;
      player.x += toTarget.x * PLAYER_SPEED * speedScale * dt;
      player.z += toTarget.z * PLAYER_SPEED * speedScale * dt;
      player.animationClipId = dist > 3 ? 'run' : 'walk';
      adjustInsideArena(player, player.radius);
      return;
    }

    this.beginPlayerAttack(target, move);
  }

  applyMoveDamage(move, targetId) {
    const player = this.state.player;
    const attackCenterX = player.x + player.facingX * 0.6;
    const attackCenterZ = player.z + player.facingZ * 0.6;

    const targetEnemy = this.state.enemies.find((enemy) => enemy.id === targetId && enemy.alive) || null;
    const hits = [];
    const aoe = move.aoe || move.range;

    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;

      const dist = Math.hypot(enemy.x - attackCenterX, enemy.z - attackCenterZ);
      if (dist > aoe + enemy.radius) continue;

      if (!move.cleave && targetEnemy && enemy.id !== targetEnemy.id && dist > move.range * 0.85) {
        continue;
      }

      hits.push(enemy);
      if (!move.cleave && !move.hits && hits.length >= 1) break;
    }

    if (hits.length === 0) return;

    let knockedOut = 0;
    for (const enemy of hits) {
      const damage = move.hits ? Math.round(move.damage / move.hits) : move.damage;
      enemy.hp -= damage;
      enemy.hitFlashMs = 120;
      enemy.stunMs = Math.max(enemy.stunMs, move.crowdControlMs || 140);
      const away = normalize(enemy.x - player.x, enemy.z - player.z);
      enemy.vx += away.x * (move.knockback || 2.5);
      enemy.vz += away.z * (move.knockback || 2.5);

      this.state.damagePopups.push({
        x: enemy.x,
        z: enemy.z,
        damage,
        ttlMs: 430,
        maxTtlMs: 430
      });

      const particleColor = enemy.elite ? { r: 255, g: 230, b: 140 } : { r: 255, g: 110, b: 110 };
      for (let i = 0; i < 6; i++) {
        if (this.state.particles.length >= MAX_PARTICLES) break;
        this.state.particles.push(makeParticle(enemy.x, enemy.z, particleColor, this.random));
      }

      if (enemy.hp <= 0) {
        enemy.alive = false;
        enemy.animationClipId = 'knocked_out';
        this.state.kills += 1;
        knockedOut += 1;
        this.state.score += move.scoreValue + (enemy.elite ? 70 : 35);
      } else {
        this.state.score += Math.round(move.scoreValue * 0.45);
      }
    }

    this.state.combo += hits.length;
    this.state.comboTimerMs = 2400;
    this.onComboBanner({ combo: this.state.combo, move: move.id });

    if (knockedOut > 0) {
      this.audio.ko();
    } else {
      this.audio.hit();
    }

    this.state.freezeFramesMs = 45;
    this.state.cameraShake.strength = Math.max(this.state.cameraShake.strength, 6 + hits.length * 1.3);
  }

  updatePlayerAttack(dt, dtMs) {
    const player = this.state.player;
    if (!player.attack) {
      player.animationClipId = player.queuedMove ? 'run' : 'idle';
      return;
    }

    const move = MOVE_DEFINITIONS[player.attack.moveId];
    if (!move) {
      player.attack = null;
      player.animationClipId = 'idle';
      return;
    }

    if (player.attack.phase === 'startup') {
      player.attack.phaseMs -= dtMs;
      if (player.attack.phaseMs <= 0) {
        player.attack.phase = 'active';
        player.attack.phaseMs = move.activeMs;
        player.attack.hasHitThisPhase = false;
        player.attack.multiHitCount = 0;
        player.attack.nextHitTimerMs = move.hits ? move.activeMs / move.hits : 0;
      }
      return;
    }

    if (player.attack.phase === 'active') {
      player.attack.phaseMs -= dtMs;

      if (move.hits) {
        player.attack.nextHitTimerMs -= dtMs;
        if (player.attack.nextHitTimerMs <= 0 && player.attack.multiHitCount < move.hits) {
          this.applyMoveDamage(move, player.attack.targetId);
          player.attack.multiHitCount += 1;
          player.attack.nextHitTimerMs += move.activeMs / move.hits;
        }
      } else if (!player.attack.hasHitThisPhase) {
        this.applyMoveDamage(move, player.attack.targetId);
        player.attack.hasHitThisPhase = true;
      }

      if (player.attack.phaseMs <= 0) {
        player.attack.phase = 'recovery';
        player.attack.phaseMs = move.recoveryMs;
      }
      return;
    }

    player.attack.phaseMs -= dtMs;
    if (player.attack.phaseMs <= 0) {
      player.attack = null;
      player.animationClipId = 'idle';
    }
  }

  updatePlayer(dt, dtMs) {
    const player = this.state.player;
    player.hitFlashMs = Math.max(0, player.hitFlashMs - dtMs);
    player.iFramesMs = Math.max(0, player.iFramesMs - dtMs);

    for (const key of Object.keys(player.cooldowns)) {
      player.cooldowns[key] = Math.max(0, player.cooldowns[key] - dtMs);
    }

    this.updateQueuedPlayerMove(dt);
    this.updatePlayerAttack(dt, dtMs);

    player.x += player.vx * dt;
    player.z += player.vz * dt;
    player.vx *= 0.84;
    player.vz *= 0.84;
    adjustInsideArena(player, player.radius);
  }

  applyEnemyAttack(enemy) {
    const player = this.state.player;
    if (!player.alive || player.iFramesMs > 0) return;

    const damage = enemy.damage;
    player.hp = Math.max(0, player.hp - damage);
    player.hitFlashMs = 130;

    const push = normalize(player.x - enemy.x, player.z - enemy.z);
    player.vx += push.x * 2.5;
    player.vz += push.z * 2.5;
    this.state.cameraShake.strength = Math.max(this.state.cameraShake.strength, 5.2);

    this.state.damagePopups.push({
      x: player.x,
      z: player.z,
      damage,
      ttlMs: 440,
      maxTtlMs: 440
    });

    const hurtColor = { r: 115, g: 180, b: 255 };
    for (let i = 0; i < 5; i++) {
      if (this.state.particles.length >= MAX_PARTICLES) break;
      this.state.particles.push(makeParticle(player.x, player.z, hurtColor, this.random));
    }

    this.audio.hit();

    if (player.hp <= 0) {
      player.alive = false;
      player.animationClipId = 'knocked_out';
      this.state.mode = 'gameover';
      this.bestScore = Math.max(this.bestScore, this.state.score);
      this.storage.setItem('karate-kb-best-score', String(this.bestScore));
      this.onGameOver({
        score: this.state.score,
        wave: this.state.wave,
        best: this.bestScore
      });
    }
  }

  updateEnemies(dt, dtMs) {
    const player = this.state.player;

    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;

      enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dtMs);
      enemy.stunMs = Math.max(0, enemy.stunMs - dtMs);
      enemy.attackCooldownMs = Math.max(0, enemy.attackCooldownMs - dtMs);

      enemy.x += enemy.vx * dt;
      enemy.z += enemy.vz * dt;
      enemy.vx *= 0.84;
      enemy.vz *= 0.84;

      if (enemy.stunMs > 0) {
        enemy.animationClipId = 'stunned';
        adjustInsideArena(enemy, enemy.radius);
        continue;
      }

      const dx = player.x - enemy.x;
      const dz = player.z - enemy.z;
      const dist = Math.hypot(dx, dz);
      const toward = normalize(dx, dz);

      if (dist > ENEMY_ATTACK_RANGE) {
        enemy.x += toward.x * enemy.speed * dt;
        enemy.z += toward.z * enemy.speed * dt;
        enemy.animationClipId = 'run';
      } else if (enemy.attackWindupMs > 0) {
        enemy.attackWindupMs -= dtMs;
        enemy.animationClipId = 'enemy_punch';
        if (enemy.attackWindupMs <= 0) {
          this.applyEnemyAttack(enemy);
          enemy.attackCooldownMs = ENEMY_ATTACK_COOLDOWN_MS + this.random() * 300;
        }
      } else if (enemy.attackCooldownMs <= 0) {
        enemy.attackWindupMs = ENEMY_ATTACK_WINDUP_MS;
        enemy.animationClipId = this.random() > 0.45 ? 'enemy_punch' : 'enemy_kick';
      } else {
        enemy.animationClipId = 'idle';
      }

      adjustInsideArena(enemy, enemy.radius);
    }

    this.state.enemies = this.state.enemies.filter((enemy) => enemy.alive);
  }

  spawnEnemy() {
    const archetypes = modelManifest.enemies;
    const progress = this.state.waveProgress;
    if (progress.toSpawn <= 0) return;
    if (this.state.enemies.length >= 12) return;

    const remaining = progress.toSpawn;
    const elitesRemaining = progress.config.eliteCount - progress.eliteSpawned;
    const mustElite = elitesRemaining > 0 && remaining <= elitesRemaining;
    const randomElite = elitesRemaining > 0 && this.random() < 0.18;
    const elite = mustElite || randomElite;

    const archetype = archetypes[Math.floor(this.random() * archetypes.length)];
    const spawn = randomSpawnOnRing(this.random);

    const enemy = createEnemy(`enemy-${++this.enemyCounter}`, archetype, spawn, elite);
    this.state.enemies.push(enemy);
    progress.toSpawn -= 1;
    progress.spawned += 1;
    if (elite) progress.eliteSpawned += 1;
  }

  updateWaves(dtMs) {
    const progress = this.state.waveProgress;
    if (progress.toSpawn > 0) {
      progress.spawnTimerMs -= dtMs;
      if (progress.spawnTimerMs <= 0) {
        this.spawnEnemy();
        progress.spawnTimerMs = progress.config.spawnIntervalMs;
      }
    }

    if (progress.toSpawn <= 0 && this.state.enemies.length === 0 && this.state.mode === 'playing') {
      this.audio.waveClear();
      this.state.wave += 1;
      this.state.waveProgress = startWaveProgress(this.state.wave);
      this.onWaveStarted({ wave: this.state.wave, config: this.state.waveProgress.config });
      this.state.score += 120 + this.state.wave * 10;
    }
  }

  updatePresentation(dt, dtMs) {
    const camera = this.state.camera;
    const player = this.state.player;
    const nearest = findNearestEnemy(this.state.enemies, player);
    const focusX = nearest ? (player.x + nearest.x) * 0.5 : player.x;
    const focusZ = nearest ? (player.z + nearest.z) * 0.5 : player.z;
    camera.x += (focusX - camera.x) * CAMERA_LERP;
    camera.z += (focusZ - camera.z) * CAMERA_LERP;

    this.state.cameraShake.strength = Math.max(0, this.state.cameraShake.strength - dtMs * 0.03);
    if (this.state.cameraShake.strength > 0) {
      this.state.cameraShake.x = (this.random() * 2 - 1) * this.state.cameraShake.strength;
      this.state.cameraShake.y = (this.random() * 2 - 1) * this.state.cameraShake.strength * 0.65;
    } else {
      this.state.cameraShake.x = 0;
      this.state.cameraShake.y = 0;
    }

    this.state.comboTimerMs = Math.max(0, this.state.comboTimerMs - dtMs);
    if (this.state.comboTimerMs <= 0) {
      this.state.combo = 0;
    }

    for (const popup of this.state.damagePopups) {
      popup.ttlMs -= dtMs;
    }
    this.state.damagePopups = this.state.damagePopups.filter((popup) => popup.ttlMs > 0);

    for (const p of this.state.particles) {
      p.lifeMs -= dtMs;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vx *= 0.86;
      p.vz *= 0.86;
    }
    this.state.particles = this.state.particles.filter((p) => p.lifeMs > 0).slice(-MAX_PARTICLES);
  }

  step(dtSec) {
    const dt = clamp(dtSec, 1 / 120, 1 / 20);
    const dtMs = dt * 1000;

    if (this.state.mode !== 'playing') {
      this.state.timeSec += dt;
      this.updatePresentation(dt, dtMs);
      return;
    }

    this.state.timeSec += dt;

    if (this.state.freezeFramesMs > 0) {
      this.state.freezeFramesMs = Math.max(0, this.state.freezeFramesMs - dtMs);
      this.updatePresentation(dt, dtMs);
      return;
    }

    this.updateWaves(dtMs);
    this.updatePlayer(dt, dtMs);
    this.updateEnemies(dt, dtMs);
    this.updatePresentation(dt, dtMs);
  }

  renderTextSnapshot() {
    const player = this.state.player;
    const enemies = this.state.enemies.map((enemy) => ({
      id: enemy.id,
      model: enemy.modelId,
      x: Number(enemy.x.toFixed(2)),
      z: Number(enemy.z.toFixed(2)),
      hp: enemy.hp,
      elite: enemy.elite
    }));

    return JSON.stringify({
      coordinate_system: 'x right, z down-screen, origin arena center',
      mode: this.state.mode,
      wave: this.state.wave,
      score: this.state.score,
      combo: this.state.combo,
      player: {
        x: Number(player.x.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        hp: player.hp,
        clip: player.animationClipId,
        queued_move: player.queuedMove?.moveId || null,
        active_move: player.attack?.moveId || null,
        cooldowns_ms: {
          hurricane: Math.round(player.cooldowns.hurricane || 0),
          spin_flip_ultimate: Math.round(player.cooldowns.spin_flip_ultimate || 0)
        }
      },
      enemies,
      wave_spawn_remaining: this.state.waveProgress.toSpawn,
      particles: this.state.particles.length,
      debug_last_move: this.state.debugLastMove
    });
  }
}
