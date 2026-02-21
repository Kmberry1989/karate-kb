import { ARENA_RADIUS } from './waves.js';

const PLAYER_COLOR = '#f1f5ff';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.enemyScreenTargets = [];

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight || window.innerHeight));
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = width;
    this.height = height;
  }

  worldToScreen(x, z, camera, shakeX = 0, shakeY = 0) {
    const scale = camera.scale;
    return {
      x: this.width * 0.5 + (x - camera.x) * scale + shakeX,
      y: this.height * 0.56 + (z - camera.z) * scale * 0.58 + shakeY
    };
  }

  drawBackground(timeSec) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, this.height);
    const pulse = Math.sin(timeSec * 0.8) * 0.04 + 0.06;
    g.addColorStop(0, `rgba(17, 29, 46, ${0.98 - pulse})`);
    g.addColorStop(1, 'rgba(36, 67, 98, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.width, this.height);

    for (let i = 0; i < 8; i++) {
      const alpha = 0.03 + i * 0.008;
      const radius = (Math.min(this.width, this.height) * 0.2) + i * 70;
      ctx.beginPath();
      ctx.arc(this.width * 0.5, this.height * 0.48, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawArena(camera, shakeX, shakeY) {
    const ctx = this.ctx;
    const center = this.worldToScreen(0, 0, camera, shakeX, shakeY);
    const radius = ARENA_RADIUS * camera.scale;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 16, 25, 0.7)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 221, 141, 0.45)';
    ctx.stroke();

    const rings = [0.25, 0.5, 0.75];
    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius * ring, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  drawEntity(entity, camera, shakeX, shakeY, isPlayer = false) {
    const ctx = this.ctx;
    const pos = this.worldToScreen(entity.x, entity.z, camera, shakeX, shakeY);
    const radius = (isPlayer ? 0.7 : 0.64) * camera.scale;

    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + radius * 0.75, radius * 0.95, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = isPlayer ? PLAYER_COLOR : entity.tint;
    ctx.fill();

    if (entity.hitFlashMs > 0) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = isPlayer ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 120, 120, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const hpRatio = Math.max(0, entity.hp) / entity.maxHp;
    const barWidth = radius * 1.9;
    const barHeight = 6;
    const barX = pos.x - barWidth / 2;
    const barY = pos.y - radius - 13;

    ctx.fillStyle = 'rgba(13, 16, 25, 0.8)';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = isPlayer ? 'rgba(110, 255, 182, 0.95)' : 'rgba(255, 108, 108, 0.92)';
    ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);

    ctx.font = `${Math.max(10, radius * 0.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = isPlayer ? '#10243a' : '#151018';
    const label = isPlayer ? 'KYLE' : entity.modelId.toUpperCase();
    ctx.fillText(label, pos.x, pos.y + 3);

    return { x: pos.x, y: pos.y, radius: radius + 12 };
  }

  drawDamagePopups(popups, camera, shakeX, shakeY) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    for (const popup of popups) {
      const pos = this.worldToScreen(popup.x, popup.z, camera, shakeX, shakeY);
      const alpha = Math.max(0, popup.ttlMs / popup.maxTtlMs);
      const offsetY = (1 - alpha) * -18;
      ctx.fillStyle = `rgba(255, 236, 168, ${alpha.toFixed(3)})`;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(String(popup.damage), pos.x, pos.y - 16 + offsetY);
    }
  }

  drawParticles(particles, camera, shakeX, shakeY) {
    const ctx = this.ctx;
    for (const particle of particles) {
      const pos = this.worldToScreen(particle.x, particle.z, camera, shakeX, shakeY);
      const alpha = Math.max(0, particle.lifeMs / particle.maxLifeMs);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, particle.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${particle.color.r}, ${particle.color.g}, ${particle.color.b}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  render(sim) {
    if (!this.ctx) return;
    const { state } = sim;
    const shakeX = state.cameraShake.x;
    const shakeY = state.cameraShake.y;

    this.drawBackground(state.timeSec);
    this.drawArena(state.camera, shakeX, shakeY);

    const renderables = [...state.enemies.filter((e) => e.alive), state.player].sort((a, b) => a.z - b.z);
    this.enemyScreenTargets.length = 0;
    for (const entity of renderables) {
      if (entity.id === 'player') {
        this.drawEntity(entity, state.camera, shakeX, shakeY, true);
      } else {
        const target = this.drawEntity(entity, state.camera, shakeX, shakeY, false);
        this.enemyScreenTargets.push({ ...target, id: entity.id });
      }
    }

    this.drawParticles(state.particles, state.camera, shakeX, shakeY);
    this.drawDamagePopups(state.damagePopups, state.camera, shakeX, shakeY);
  }

  getEnemyScreenTargets() {
    return this.enemyScreenTargets;
  }
}
