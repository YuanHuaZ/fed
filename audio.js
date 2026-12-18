/**
 * Pure Web Audio API Natural Soundscape & Chime Engine
 * Zero external assets; works 100% offline with warm, non-fatiguing synthesis.
 */
class FocusAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeNodes = [];
    this.crackleTimer = null;
    this.currentMode = 'none';
    this.volume = 0.35;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.06);
    }
  }

  stopAmbient() {
    if (this.crackleTimer) {
      clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
    }
    this.activeNodes.forEach((node) => {
      try {
        if (typeof node.stop === 'function') node.stop();
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch (_) {}
    });
    this.activeNodes = [];
  }

  createNoiseBuffer(type) {
    const bufferSize = this.ctx.sampleRate * 5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.018 * white) / 1.018;
        lastOut = data[i];
        data[i] *= 3.4;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  scheduleCrackle(gainTarget) {
    if (this.currentMode !== 'fire' || !this.ctx) return;
    const delay = 140 + Math.random() * 680;
    this.crackleTimer = setTimeout(() => {
      if (this.currentMode !== 'fire' || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const bufLen = Math.floor(this.ctx.sampleRate * 0.025);
        const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800 + Math.random() * 2400;
        hp.Q.value = 1.6;

        const g = this.ctx.createGain();
        g.gain.value = 0.08 + Math.random() * 0.18;

        src.connect(hp).connect(g).connect(gainTarget);
        src.start(now);
      } catch (_) {}
      this.scheduleCrackle(gainTarget);
    }, delay);
  }

  startAmbient(mode) {
    this.currentMode = mode;
    this.stopAmbient();
    if (mode === 'none') return;

    this.ensureContext();
    const now = this.ctx.currentTime;

    if (mode === 'brown') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer('brown');
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.85, now + 0.7);

      src.connect(lp).connect(gain).connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, lp, gain);
      return;
    }

    if (mode === 'ocean') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer('pink');
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 460;
      lp.Q.value = 0.7;

      const waveLfo = this.ctx.createOscillator();
      waveLfo.type = 'sine';
      waveLfo.frequency.value = 0.11; // ~9s gentle ocean swell

      const filterDepth = this.ctx.createGain();
      filterDepth.gain.value = 260;
      waveLfo.connect(filterDepth).connect(lp.frequency);

      const waveGain = this.ctx.createGain();
      waveGain.gain.value = 0.45;
      const ampDepth = this.ctx.createGain();
      ampDepth.gain.value = 0.22;
      waveLfo.connect(ampDepth).connect(waveGain.gain);

      const fade = this.ctx.createGain();
      fade.gain.setValueAtTime(0.001, now);
      fade.gain.exponentialRampToValueAtTime(0.9, now + 0.8);

      src.connect(lp).connect(waveGain).connect(fade).connect(this.masterGain);
      src.start();
      waveLfo.start();
      this.activeNodes.push(src, lp, waveLfo, filterDepth, waveGain, ampDepth, fade);
      return;
    }

    if (mode === 'rain') {
      // Warm distant rain body + soft droplet band
      const bodySrc = this.ctx.createBufferSource();
      bodySrc.buffer = this.createNoiseBuffer('brown');
      bodySrc.loop = true;
      const bodyLp = this.ctx.createBiquadFilter();
      bodyLp.type = 'lowpass';
      bodyLp.frequency.value = 280;
      const bodyGain = this.ctx.createGain();
      bodyGain.gain.value = 0.42;

      const dropSrc = this.ctx.createBufferSource();
      dropSrc.buffer = this.createNoiseBuffer('pink');
      dropSrc.loop = true;
      const dropBp = this.ctx.createBiquadFilter();
      dropBp.type = 'bandpass';
      dropBp.frequency.value = 1150;
      dropBp.Q.value = 0.5;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain).connect(dropBp.frequency);

      const dropGain = this.ctx.createGain();
      dropGain.gain.value = 0.36;

      const fade = this.ctx.createGain();
      fade.gain.setValueAtTime(0.001, now);
      fade.gain.exponentialRampToValueAtTime(0.95, now + 0.7);

      bodySrc.connect(bodyLp).connect(bodyGain).connect(fade);
      dropSrc.connect(dropBp).connect(dropGain).connect(fade);
      fade.connect(this.masterGain);

      bodySrc.start();
      dropSrc.start();
      lfo.start();
      this.activeNodes.push(bodySrc, bodyLp, bodyGain, dropSrc, dropBp, lfo, lfoGain, dropGain, fade);
      return;
    }

    if (mode === 'fire') {
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = this.createNoiseBuffer('brown');
      rumbleSrc.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 190;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.35;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 45;
      lfo.connect(lfoGain).connect(lp.frequency);

      const fireBus = this.ctx.createGain();
      fireBus.gain.setValueAtTime(0.001, now);
      fireBus.gain.exponentialRampToValueAtTime(0.85, now + 0.7);

      rumbleSrc.connect(lp).connect(fireBus).connect(this.masterGain);
      rumbleSrc.start();
      lfo.start();
      this.activeNodes.push(rumbleSrc, lp, lfo, lfoGain, fireBus);
      this.scheduleCrackle(fireBus);
      return;
    }

    if (mode === 'binaural') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer('brown');
      src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 300;
      const nGain = this.ctx.createGain();
      nGain.gain.value = 0.42;
      src.connect(lp).connect(nGain).connect(this.masterGain);
      src.start();

      const oscL = this.ctx.createOscillator();
      const oscR = this.ctx.createOscillator();
      oscL.frequency.value = 176;
      oscR.frequency.value = 186; // 10Hz Alpha
      oscL.type = 'sine';
      oscR.type = 'sine';

      const panL = this.ctx.createStereoPanner();
      const panR = this.ctx.createStereoPanner();
      panL.pan.value = -0.82;
      panR.pan.value = 0.82;

      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.001, now);
      tGain.gain.exponentialRampToValueAtTime(0.075, now + 0.9);

      oscL.connect(panL).connect(tGain);
      oscR.connect(panR).connect(tGain);
      tGain.connect(this.masterGain);
      oscL.start();
      oscR.start();
      this.activeNodes.push(src, lp, nGain, oscL, oscR, panL, panR, tGain);
    }
  }

  playChime(type = 'complete') {
    try {
      this.ensureContext();
      const now = this.ctx.currentTime;
      const notes = type === 'complete' ? [523.25, 659.25, 783.99, 1046.5] : [440, 392];

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const startAt = now + idx * 0.12;
        const duration = type === 'complete' ? 1.25 : 0.42;

        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(type === 'complete' ? 0.14 : 0.09, startAt + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration + 0.05);
      });
    } catch (_) {}
  }
}

window.focusAudio = new FocusAudioEngine();
