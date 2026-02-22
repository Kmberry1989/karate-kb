import { animationManifest } from './assets/animationManifest.js';
import { modelManifest } from './assets/modelManifest.js';
import { AudioSystem } from './game/audio.js';
import { InputGestureSystem } from './game/gesture.js';
import { MOVE_DEFINITIONS } from './game/moves.js';
import { GameRenderer } from './game/renderer.js';
import { GameSimulation } from './game/simulation.js';

const canvas = document.getElementById('game-canvas');
const overlayStart = document.getElementById('overlay-start');
const overlayGameOver = document.getElementById('overlay-gameover');
const gameOverStats = document.getElementById('gameover-stats');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const pauseBtn = document.getElementById('pause-btn');
const muteBtn = document.getElementById('mute-btn');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudPlayerHp = document.getElementById('hud-player-hp');
const hudBest = document.getElementById('hud-best');
const comboBanner = document.getElementById('combo-banner');

const audio = new AudioSystem();
const renderer = new GameRenderer(canvas);

let comboBannerTimeout = null;
const simulation = new GameSimulation({
  audio,
  onComboBanner(payload) {
    comboBanner.textContent = `${payload.move.replaceAll('_', ' ').toUpperCase()} x${payload.combo}`;
    comboBanner.classList.add('visible');
    if (comboBannerTimeout) window.clearTimeout(comboBannerTimeout);
    comboBannerTimeout = window.setTimeout(() => comboBanner.classList.remove('visible'), 650);
  },
  onWaveStarted(payload) {
    comboBanner.textContent = `WAVE ${payload.wave}`;
    comboBanner.classList.add('visible');
    if (comboBannerTimeout) window.clearTimeout(comboBannerTimeout);
    comboBannerTimeout = window.setTimeout(() => comboBanner.classList.remove('visible'), 780);
  },
  onGameOver(payload) {
    overlayGameOver.classList.add('visible');
    gameOverStats.textContent = `Wave ${payload.wave} | Score ${payload.score} | Best ${payload.best}`;
  }
});

simulation.setViewport(window.innerWidth, window.innerHeight);

const gestures = new InputGestureSystem(canvas, {
  getEnemyScreenTargets: () => renderer.getEnemyScreenTargets(),
  onGesture(gesture) {
    simulation.enqueueGestureMove(gesture);
  }
});

function updateHud() {
  const state = simulation.state;
  hudWave.textContent = `Wave: ${state.wave}`;
  hudScore.textContent = `Score: ${state.score}`;
  hudCombo.textContent = `Combo: x${state.combo}`;
  hudPlayerHp.textContent = `HP: ${state.player.hp}`;
  hudBest.textContent = `Best: ${simulation.bestScore}`;
  pauseBtn.textContent = state.mode === 'paused' ? 'Resume' : 'Pause';
}

function hideGameOver() {
  overlayGameOver.classList.remove('visible');
}

function startRun() {
  overlayStart.classList.remove('visible');
  hideGameOver();
  simulation.startRun();
  audio.ensureContext();
}

startBtn.addEventListener('click', () => {
  startRun();
});

restartBtn.addEventListener('click', () => {
  startRun();
});

pauseBtn.addEventListener('click', () => {
  const mode = simulation.togglePause();
  pauseBtn.textContent = mode === 'paused' ? 'Resume' : 'Pause';
});

let muted = false;
muteBtn.addEventListener('click', () => {
  muted = !muted;
  audio.setEnabled(!muted);
  muteBtn.textContent = muted ? 'Unmute' : 'Mute';
});

window.addEventListener('resize', () => {
  renderer.resize();
  simulation.setViewport(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    if (simulation.state.mode === 'start') {
      startRun();
    }
    event.preventDefault();
  }

  if (event.code === 'KeyP') {
    simulation.togglePause();
    event.preventDefault();
  }

  // Keyboard fallback for desktop testing and automated runs.
  if (simulation.state.mode !== 'playing') return;
  if (event.code === 'KeyA') simulation.queueKeyboardMove('light_jab');
  if (event.code === 'KeyS' || event.code === 'KeyB') simulation.queueKeyboardMove('heavy_cross');
  if (event.code === 'KeyD' || event.code === 'ArrowRight') simulation.queueKeyboardMove('launcher');
  if (event.code === 'KeyQ' || event.code === 'ArrowLeft') simulation.queueKeyboardMove('sweep_kick');
  if (event.code === 'KeyW' || event.code === 'ArrowUp') simulation.queueKeyboardMove('flying_kick');
  if (event.code === 'KeyE' || event.code === 'ArrowDown') simulation.queueKeyboardMove('drop_kick');
  if (event.code === 'KeyR' || event.code === 'Enter') simulation.queueKeyboardMove('hurricane');
  if (event.code === 'KeyF') simulation.queueKeyboardMove('spin_flip_ultimate');
});

let lastTs = performance.now();
function frame(ts) {
  const deltaSec = (ts - lastTs) / 1000;
  lastTs = ts;
  simulation.step(deltaSec);
  renderer.render(simulation);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.render_game_to_text = () => simulation.renderTextSnapshot();

window.advanceTime = async (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) {
    simulation.step(1 / 60);
  }
  renderer.render(simulation);
  updateHud();
};

window.__karate_kb = {
  simulation,
  renderer,
  audio,
  gestures,
  MOVE_DEFINITIONS,
  animationManifest,
  modelManifest
};

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const isLocalDevHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (isLocalDevHost) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((reg) => reg.unregister()));
    return;
  }

  try {
    await navigator.serviceWorker.register('/public/sw.js');
  } catch (error) {
    console.warn('Service worker registration failed', error);
  }
}
registerServiceWorker();

async function preflightAssetAvailability() {
  const checks = [
    modelManifest.player.file,
    ...modelManifest.enemies.map((enemy) => enemy.file)
  ];

  const missing = [];
  for (const path of checks) {
    try {
      const res = await fetch(path, { method: 'HEAD' });
      if (!res.ok) missing.push(path);
    } catch {
      missing.push(path);
    }
  }

  if (missing.length > 0) {
    console.warn('Missing or not-yet-converted assets detected:', missing);
  }
}
preflightAssetAvailability();

updateHud();
