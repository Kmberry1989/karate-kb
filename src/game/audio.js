export class AudioSystem {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  async ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  async beep({ frequency = 440, duration = 0.08, type = 'triangle', gain = 0.07 } = {}) {
    if (!this.enabled) return;
    const ctx = await this.ensureContext();
    if (!ctx) return;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;

    const now = ctx.currentTime;
    gainNode.gain.setValueAtTime(gain, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  attack() {
    this.beep({ frequency: 460, duration: 0.08, gain: 0.06 });
  }

  hit() {
    this.beep({ frequency: 220, duration: 0.1, type: 'square', gain: 0.06 });
  }

  ko() {
    this.beep({ frequency: 120, duration: 0.22, type: 'sawtooth', gain: 0.08 });
  }

  waveClear() {
    this.beep({ frequency: 620, duration: 0.15, gain: 0.07 });
    setTimeout(() => this.beep({ frequency: 860, duration: 0.16, gain: 0.06 }), 90);
  }
}
