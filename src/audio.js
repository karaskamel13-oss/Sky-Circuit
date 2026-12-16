/* Small Web Audio sound system. Every call is safe: if audio fails, the game still runs. */
export class SoundSystem {
  constructor(muted = false) {
    this.muted = muted;
    this.ctx = null;
    this.master = null;
    this.engine = null;
    this.noiseBuf = null;
  }

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch (err) {
      this.ctx = null;
    }
  }

  resume() {
    try {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (err) {
      /* ignore */
    }
  }

  setMuted(m) {
    this.muted = !!m;
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
      }
    } catch (err) {
      /* ignore */
    }
  }

  get ready() {
    return !!(this.ctx && this.master && !this.muted);
  }

  tone(freq, dur = 0.1, type = 'sine', gain = 0.14, when = 0, slideTo = null) {
    if (!this.ready) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (err) {
      /* ignore */
    }
  }

  noiseBurst(dur = 0.25, gain = 0.2, freq = 600, type = 'lowpass', when = 0) {
    if (!this.ready || !this.noiseBuf) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + when;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch (err) {
      /* ignore */
    }
  }

  startEngine() {
    if (!this.ctx || !this.master || this.engine) return;
    try {
      const ctx = this.ctx;
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 60;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 90;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.8;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(this.master);
      osc1.start();
      osc2.start();

      let windGain = null;
      let windFilter = null;
      let windSrc = null;
      if (this.noiseBuf) {
        windSrc = ctx.createBufferSource();
        windSrc.buffer = this.noiseBuf;
        windSrc.loop = true;
        windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.value = 600;
        windFilter.Q.value = 0.6;
        windGain = ctx.createGain();
        windGain.gain.value = 0.0001;
        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(this.master);
        windSrc.start();
      }
      this.engine = { osc1, osc2, filter, engineGain, windGain, windFilter, windSrc };
    } catch (err) {
      this.engine = null;
    }
  }

  stopEngine() {
    const e = this.engine;
    if (!e) return;
    this.engine = null;
    try {
      const t = this.ctx.currentTime;
      e.engineGain.gain.setTargetAtTime(0.0001, t, 0.05);
      if (e.windGain) e.windGain.gain.setTargetAtTime(0.0001, t, 0.05);
      setTimeout(() => {
        try {
          e.osc1.stop();
          e.osc2.stop();
          if (e.windSrc) e.windSrc.stop();
        } catch (err) {
          /* ignore */
        }
      }, 250);
    } catch (err) {
      /* ignore */
    }
  }

  setEngine({ power = 0, speedPct = 0, airborne = false, paused = false, active = true } = {}) {
    const e = this.engine;
    if (!e || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const p = Math.max(0, Math.min(1, power));
      const s = Math.max(0, Math.min(1.3, speedPct));
      e.osc1.frequency.setTargetAtTime(52 + p * 96 + s * 62, t, 0.08);
      e.osc2.frequency.setTargetAtTime(78 + p * 144 + s * 96, t, 0.08);
      e.filter.frequency.setTargetAtTime(320 + p * 1300 + s * 620, t, 0.1);
      const off = paused || !active;
      e.engineGain.gain.setTargetAtTime(off ? 0.0001 : 0.03 + p * 0.07 + s * 0.02, t, 0.08);
      if (e.windGain) {
        e.windFilter.frequency.setTargetAtTime(480 + s * 900, t, 0.1);
        e.windGain.gain.setTargetAtTime(off || !airborne ? 0.0001 : 0.02 + Math.min(1, s) * 0.1, t, 0.12);
      }
    } catch (err) {
      /* ignore */
    }
  }

  click() {
    this.tone(540, 0.06, 'triangle', 0.11);
  }

  select() {
    this.tone(620, 0.07, 'triangle', 0.1);
    this.tone(880, 0.1, 'triangle', 0.1, 0.06);
  }

  locked() {
    this.tone(150, 0.14, 'square', 0.07);
    this.tone(120, 0.16, 'square', 0.07, 0.12);
  }

  countdown(go = false) {
    if (go) {
      this.tone(880, 0.38, 'square', 0.13);
      this.tone(1320, 0.32, 'triangle', 0.1, 0.02);
    } else {
      this.tone(560, 0.13, 'square', 0.1);
    }
  }

  gate(isFinal = false) {
    this.tone(760, 0.09, 'triangle', 0.13);
    this.tone(isFinal ? 1140 : 1020, 0.16, 'triangle', 0.13, 0.07);
    if (isFinal) this.tone(1520, 0.22, 'triangle', 0.1, 0.15);
  }

  liftoff() {
    this.tone(190, 0.42, 'sawtooth', 0.1, 0, 560);
    this.noiseBurst(0.35, 0.08, 1400, 'bandpass');
  }

  touchdown() {
    this.tone(95, 0.22, 'sine', 0.26, 0, 55);
    this.noiseBurst(0.3, 0.2, 260, 'lowpass');
  }

  crash() {
    this.noiseBurst(0.7, 0.38, 240, 'lowpass');
    this.tone(180, 0.6, 'sawtooth', 0.16, 0, 48);
  }

  reset() {
    this.tone(420, 0.1, 'triangle', 0.1);
    this.tone(300, 0.14, 'triangle', 0.1, 0.08);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.14, i * 0.12));
    this.tone(1319, 0.5, 'triangle', 0.12, 0.5);
  }

  lose() {
    const notes = [392, 330, 262];
    notes.forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.12, i * 0.14));
  }

  unlock() {
    const notes = [784, 988, 1175, 1568, 1976];
    notes.forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.12, i * 0.09));
  }
}
