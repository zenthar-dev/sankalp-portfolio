// Procedural zero-asset Web Audio foley for the discrete post-7.50 s parcel shake beats.
// Stays silent unless ?sound is enabled or explicitly unlocked by user interaction.

export class ParcelShakeAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = true;
  }

  unlock(enable = true) {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const len = Math.floor(this.ctx.sampleRate * 0.45);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let s = 0x9e3779b9;
      for (let i = 0; i < len; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        data[i] = (s / 4294967296) * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.muted = !enable;
  }

  handleEvent(ev) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (ev.type === 'thud' || ev.type === 'doubleThud') {
      this._triggerThud(now, ev.pitchHz || 95, ev.gain || 0.7);
      if (ev.type === 'doubleThud') this._triggerThud(now + 0.055, 62, 0.85);
    } else if (ev.type === 'tapeCreak' || ev.type === 'tapeRip') {
      this._triggerFilteredNoise(now, ev.type === 'tapeRip' ? 3200 : 2600, 0.09, ev.level * 0.25);
    } else if (ev.type === 'clatter') {
      this._triggerFilteredNoise(now, 1400, 0.05, 0.32);
      this._triggerFilteredNoise(now + 0.045, 1150, 0.04, 0.22);
    } else if (ev.type === 'rustle' || ev.type === 'settleBreath') {
      this._triggerFilteredNoise(now, 420, 0.14, ev.level * 0.16);
    }
  }

  _triggerThud(startTime, freqHz, gainPeak) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz * 1.4, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, freqHz * 0.55), startTime + 0.11);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak * 0.4, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.14);

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }

  _triggerFilteredNoise(startTime, centerHz, duration, peakGain) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = this.noiseBuffer;

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, startTime);
    filter.Q.setValueAtTime(3.2, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }
}
