/**
 * Procedural sound for BLACK RELAY.
 *
 * No audio files and no network requests: every cue is synthesised with the
 * Web Audio API. The context stays locked until the first real gesture, which
 * keeps the opening screen quiet and avoids autoplay warnings.
 */

const STORAGE_KEY = 'black-relay.muted';

function readMuted() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export class AudioKit {
  constructor() {
    this.muted = readMuted();
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.volume = 0.55;
  }

  /** Create or resume the context. Call from a pointerdown/keydown handler. */
  async unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return this.ctx.state === 'running';
    } catch (error) {
      console.warn('[black-relay] audio unavailable', error);
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.02);
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      /* Storage is optional. */
    }
  }

  start() {
    this._tone({ freq: 196, endFreq: 294, type: 'sine', dur: 0.22, gain: 0.05, when: 0.02 });
    this._tone({ freq: 392, type: 'sine', dur: 0.14, gain: 0.035, when: 0.16 });
    this._tone({ freq: 587.33, type: 'triangle', dur: 0.28, gain: 0.025, when: 0.27 });
  }

  click() {
    this._tone({ freq: 330, endFreq: 246, type: 'square', dur: 0.035, gain: 0.018 });
    this._noise({ dur: 0.025, gain: 0.012, freq: 2400, q: 1.1 });
  }

  select() {
    this._tone({ freq: 880, endFreq: 1174, type: 'sine', dur: 0.055, gain: 0.028 });
    this._tone({ freq: 1760, type: 'triangle', dur: 0.03, gain: 0.012, when: 0.035 });
  }

  move() {
    this._noise({ dur: 0.09, gain: 0.018, freq: 520, q: 0.8 });
    this._tone({ freq: 120, endFreq: 90, type: 'sine', dur: 0.08, gain: 0.028 });
  }

  endTurn() {
    this._tone({ freq: 440, type: 'triangle', dur: 0.1, gain: 0.028 });
    this._tone({ freq: 330, type: 'triangle', dur: 0.18, gain: 0.026, when: 0.11 });
  }

  weapon(side, detail = {}) {
    const hit = detail.hit !== false;
    const crit = Boolean(detail.crit);
    const killed = Boolean(detail.killed);
    if (side === 'player') {
      this._tone({
        freq: 1250,
        endFreq: 210,
        type: 'sawtooth',
        dur: 0.13,
        gain: hit ? 0.07 : 0.045,
        filter: 2600,
      });
      this._noise({ dur: 0.11, gain: hit ? 0.05 : 0.025, freq: hit ? 1600 : 900, q: 0.9 });
      if (crit) {
        this._tone({ freq: 95, endFreq: 44, type: 'sine', dur: 0.3, gain: 0.1 });
      }
    } else {
      this._tone({
        freq: 230,
        endFreq: 62,
        type: 'sawtooth',
        dur: 0.2,
        gain: hit ? 0.055 : 0.03,
        filter: 900,
      });
      this._noise({ dur: 0.16, gain: hit ? 0.035 : 0.018, freq: 340, q: 1.3 });
      if (crit) {
        this._tone({ freq: 70, endFreq: 36, type: 'square', dur: 0.36, gain: 0.06 });
      }
    }
    if (killed) {
      this._noise({ dur: 0.42, gain: 0.03, freq: 180, q: 0.6, when: 0.08 });
    }
  }

  mark() {
    this._tone({ freq: 988, type: 'sine', dur: 0.4, gain: 0.036 });
    this._tone({ freq: 1480, type: 'sine', dur: 0.32, gain: 0.02, when: 0.03 });
    this._tone({ freq: 1976, type: 'sine', dur: 0.2, gain: 0.011, when: 0.06 });
  }

  aegis() {
    [523.25, 659.25, 783.99].forEach((freq, index) => {
      this._tone({
        freq,
        type: 'triangle',
        dur: 0.6,
        gain: 0.022,
        when: index * 0.035,
      });
    });
    this._noise({ dur: 0.35, gain: 0.012, freq: 3200, q: 1.8 });
  }

  phase() {
    this._tone({ freq: 240, endFreq: 1300, type: 'sine', dur: 0.24, gain: 0.04 });
    this._tone({ freq: 1500, endFreq: 430, type: 'triangle', dur: 0.28, gain: 0.024, when: 0.2 });
    this._noise({ dur: 0.3, gain: 0.018, freq: 2400, q: 2.2, when: 0.04 });
  }

  spawn() {
    this._tone({ freq: 54, endFreq: 88, type: 'sawtooth', dur: 0.55, gain: 0.05, filter: 240 });
    this._noise({ dur: 0.65, gain: 0.04, freq: 260, q: 0.7 });
    this._tone({ freq: 164, endFreq: 74, type: 'square', dur: 0.3, gain: 0.02, when: 0.2 });
  }

  alert() {
    this._tone({ freq: 392, type: 'square', dur: 0.12, gain: 0.024 });
    this._tone({ freq: 311, type: 'square', dur: 0.2, gain: 0.024, when: 0.15 });
  }

  round(number = 1) {
    this._tone({ freq: 165, endFreq: 110, type: 'sine', dur: 0.5, gain: 0.05 });
    this._tone({ freq: 220, type: 'triangle', dur: 0.15, gain: 0.016, when: 0.24 });
    this._tone({ freq: 330, type: 'triangle', dur: 0.1, gain: 0.012, when: 0.36 });
    if (number >= 7) {
      this._tone({ freq: 440, type: 'square', dur: 0.08, gain: 0.01, when: 0.46 });
    }
  }

  radio() {
    for (let i = 0; i < 4; i += 1) {
      this._noise({
        dur: 0.035 + Math.random() * 0.03,
        gain: 0.014,
        freq: 1200 + Math.random() * 1200,
        q: 3,
        when: i * 0.075,
      });
    }
    this._tone({ freq: 620, type: 'square', dur: 0.07, gain: 0.009, when: 0.12 });
  }

  death() {
    this._tone({ freq: 320, endFreq: 48, type: 'sawtooth', dur: 0.5, gain: 0.035, filter: 700 });
    this._noise({ dur: 0.45, gain: 0.034, freq: 220, q: 0.7 });
  }

  error() {
    this._tone({ freq: 118, type: 'square', dur: 0.11, gain: 0.03 });
    this._tone({ freq: 92, type: 'square', dur: 0.15, gain: 0.026, when: 0.12 });
  }

  end(outcome) {
    const victory = outcome === 'victory';
    const notes = victory ? [392, 493.88, 587.33, 783.99] : [329.63, 293.66, 246.94, 196];
    notes.forEach((freq, index) => {
      this._tone({
        freq,
        type: victory ? 'triangle' : 'sine',
        dur: victory ? 0.65 : 0.5,
        gain: 0.03,
        when: index * 0.16,
      });
    });
    this._noise({ dur: 0.8, gain: 0.012, freq: victory ? 3000 : 240, q: 1.2, when: 0.1 });
  }

  _context() {
    if (!this.ctx || this.muted) return null;
    return this.ctx;
  }

  _gain(destination, when, attack, dur, peak) {
    const gain = this.ctx.createGain();
    const start = when;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    gain.connect(destination);
    return gain;
  }

  _tone({ freq, endFreq, type = 'sine', dur = 0.1, gain = 0.03, when = 0, filter = 0 }) {
    const ctx = this._context();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
    }
    let node = osc;
    if (filter > 0) {
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(filter, start);
      lowpass.Q.value = 0.7;
      node.connect(lowpass);
      node = lowpass;
    }
    node.connect(this._gain(this.master, start, 0.006, dur, gain));
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  _noise({ dur = 0.1, gain = 0.02, freq = 900, q = 1, when = 0 }) {
    const ctx = this._context();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const source = ctx.createBufferSource();
    source.buffer = this._noiseBuffer(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(freq, start);
    band.Q.value = q;
    source.connect(band);
    band.connect(this._gain(this.master, start, 0.004, dur, gain));
    source.start(start);
    source.stop(start + dur + 0.02);
  }

  _noiseBuffer(ctx) {
    if (this.noise) return this.noise;
    const length = Math.floor(ctx.sampleRate * 0.75);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noise = buffer;
    return buffer;
  }
}
