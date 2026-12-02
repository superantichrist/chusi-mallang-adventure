/* Hyper-tactile Multi-Layer Slime & Squishy ASMR Web Audio Synthesizer */
(() => {
  'use strict';

  let ctx;
  let master;
  let noiseBuf;
  let pinkBuf;
  let muted = false;
  let volume = 0.65;
  let lastSlimeAt = -Infinity;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => min + Math.random() * (max - min);

  function syncLevel() {
    if (!ctx || !master) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
  }

  async function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : volume;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -15;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.16;
        master.connect(comp);
        comp.connect(ctx.destination);

        const len = ctx.sampleRate * 2;
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const w = noiseBuf.getChannelData(0);
        const p = pinkBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          w[i] = white;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          p[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14, -1, 1);
          b6 = white * 0.115926;
        }
      }
      if (ctx.state !== 'running') await ctx.resume();
      return ctx.state === 'running';
    } catch (_) {
      return false;
    }
  }

  function ready() {
    return !muted && ctx && ctx.state === 'running';
  }

  function makeBus(energy = 1, panVal = 0) {
    const bus = ctx.createGain();
    bus.gain.value = energy;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = clamp(panVal, -0.8, 0.8);
      bus.connect(pan);
      pan.connect(master);
    } else {
      bus.connect(master);
    }
    setTimeout(() => {
      bus.disconnect();
      if (pan) pan.disconnect();
    }, 1700);
    return bus;
  }

  function addNoise(bus, now, {
    delay = 0, duration = 0.18, level = 0.2, type = 'bandpass',
    freq = 1200, endFreq = null, q = 1.2, attack = 0.008, pink = false
  }) {
    const src = ctx.createBufferSource();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const t0 = now + delay;
    src.buffer = pink ? pinkBuf : noiseBuf;
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, freq), t0);
    if (endFreq != null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + Math.min(attack, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(flt);
    flt.connect(g);
    g.connect(bus);
    src.start(t0, rand(0, 0.9), duration + 0.01);
    src.stop(t0 + duration + 0.02);
    src.onended = () => { src.disconnect(); flt.disconnect(); g.disconnect(); };
  }

  function addTone(bus, now, {
    delay = 0, duration = 0.16, freq = 260, endFreq = 120,
    type = 'sine', level = 0.14, wobbleHz = 0, wobbleDepth = 0
  }) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t0 = now + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq != null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), t0 + Math.min(0.01, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(bus);

    let lfo, depth;
    if (wobbleHz > 0 && wobbleDepth > 0) {
      lfo = ctx.createOscillator();
      depth = ctx.createGain();
      lfo.frequency.setValueAtTime(wobbleHz, t0);
      lfo.frequency.exponentialRampToValueAtTime(Math.max(4, wobbleHz * 0.45), t0 + duration);
      depth.gain.setValueAtTime(wobbleDepth, t0);
      depth.gain.exponentialRampToValueAtTime(0.5, t0 + duration);
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + duration + 0.02);
    }

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
      if (lfo) { lfo.disconnect(); depth.disconnect(); }
    };
  }

  // Play tactile Slime / Squishy ASMR sound on every jump/bounce or studio squeeze!
  function playSlime(materialId, intensity = 0.72, isSlam = false) {
    if (!ready()) return false;
    const now = ctx.currentTime;
    if (now - lastSlimeAt < 0.03) return false;
    lastSlimeAt = now;

    const pwr = clamp(Number(intensity) || 0.72, 0.2, 1.25) * (isSlam ? 1.25 : 1);
    const v = rand(0.93, 1.08);
    const bus = makeBus(0.75 + pwr * 0.35, rand(-0.22, 0.22));

    if (isSlam) {
      // Deep squishy impact cushion underneath the texture!
      addTone(bus, now, { duration: 0.14, freq: 145 * v, endFreq: 52, level: 0.22 });
    }

    if (materialId === 'clear') {
      // Wet glossy slime squish + crisp staggered bubble pops (쫀득, 뽀글뽀글!)
      addNoise(bus, now, { duration: 0.19, level: 0.26, type: 'bandpass', freq: 520 * v, endFreq: 1950 * v, q: 3.4, pink: true });
      addTone(bus, now, { duration: 0.14, freq: 210 * v, endFreq: 390 * v, level: 0.14 });
      const pops = isSlam ? 9 : 5;
      for (let i = 0; i < pops; i++) {
        const d = 0.02 + i * rand(0.018, 0.036);
        const f = rand(620, 1480) * v;
        const pBus = makeBus(0.75, rand(-0.55, 0.55));
        addTone(pBus, now, { delay: d, duration: 0.034, freq: f * 0.65, endFreq: f * 1.45, level: rand(0.08, 0.15) });
        addNoise(pBus, now, { delay: d, duration: 0.022, level: 0.14, type: 'bandpass', freq: f * 1.6, q: 4.5 });
      }
      return true;
    }

    if (materialId === 'butter') {
      // Thick silky butter-slime press & cream spread (폭신, 사르르~)
      addNoise(bus, now, { duration: 0.32, level: 0.32, type: 'lowpass', freq: 1150 * v, endFreq: 360 * v, q: 1.5, attack: 0.03, pink: true });
      addNoise(bus, now, { delay: 0.05, duration: 0.26, level: 0.16, type: 'bandpass', freq: 2100 * v, endFreq: 980 * v, q: 2.2, pink: true });
      addTone(bus, now, { duration: 0.22, freq: 175 * v, endFreq: 86 * v, level: 0.15 });
      return true;
    }

    if (materialId === 'floam') {
      // Ultra-crispy crunchy foam-bead ASMR crackles (바삭바삭, 빠드득!)
      addNoise(bus, now, { duration: 0.12, level: 0.18, type: 'bandpass', freq: 1400 * v, endFreq: 650, q: 1.8 });
      const cracks = isSlam ? 17 : 11;
      for (let i = 0; i < cracks; i++) {
        const d = i * rand(0.011, 0.024);
        const cBus = makeBus(0.82, rand(-0.65, 0.65));
        addNoise(cBus, now, {
          delay: d,
          duration: rand(0.014, 0.028),
          level: rand(0.14, 0.28),
          type: 'bandpass',
          freq: rand(2400, 5600) * v,
          q: rand(2.2, 4.8)
        });
      }
      return true;
    }

    if (materialId === 'jelly') {
      // Super-bouncy wobbly pudding jelly spring (탱글, 뽀이잉~!)
      addTone(bus, now, {
        duration: isSlam ? 0.38 : 0.3,
        freq: 210 * v,
        endFreq: 560 * v,
        level: 0.2,
        wobbleHz: 24,
        wobbleDepth: 42
      });
      addTone(bus, now, { delay: 0.03, duration: 0.22, freq: 420 * v, endFreq: 740 * v, level: 0.09, wobbleHz: 18, wobbleDepth: 20 });
      addNoise(bus, now, { duration: 0.1, level: 0.14, type: 'bandpass', freq: 900 * v, endFreq: 1800 * v, q: 2.8, pink: true });
      return true;
    }

    if (materialId === 'beads') {
      // Crystal water-beads rolling splash & droplet chimes (찰박, 또르르~)
      addNoise(bus, now, { duration: 0.22, level: 0.2, type: 'bandpass', freq: 1650 * v, endFreq: 3200 * v, q: 2.5 });
      const drops = isSlam ? 10 : 7;
      const scale = [740, 880, 988, 1175, 1318, 1568];
      for (let i = 0; i < drops; i++) {
        const d = i * rand(0.02, 0.034);
        const f = scale[Math.floor(Math.random() * scale.length)] * rand(0.96, 1.06);
        const dBus = makeBus(0.72, rand(-0.6, 0.6));
        addTone(dBus, now, { delay: d, duration: 0.065, freq: f * 0.78, endFreq: f * 1.28, level: rand(0.08, 0.14) });
      }
      return true;
    }

    // Cloud dough: cozy airy cushion puff (보송, 몰랑 후우~)
    addNoise(bus, now, { duration: 0.36, level: 0.28, type: 'lowpass', freq: 1900 * v, endFreq: 420 * v, q: 0.75, attack: 0.04, pink: true });
    addNoise(bus, now, { delay: 0.04, duration: 0.28, level: 0.12, type: 'highpass', freq: 2800, q: 0.8, attack: 0.05 });
    addTone(bus, now, { duration: 0.2, freq: 155 * v, endFreq: 74 * v, level: 0.13 });
    return true;
  }

  function cue(name) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const bus = makeBus(0.9, 0);

    if (name === 'slam') {
      addTone(bus, now, { duration: 0.12, freq: 520, endFreq: 180, type: 'triangle', level: 0.11 });
    } else if (name === 'star') {
      addTone(bus, now, { duration: 0.09, freq: 987, endFreq: 1318, level: 0.09 });
    } else if (name === 'kingblade') {
      addNoise(bus, now, { duration: 0.024, level: 0.24, type: 'highpass', freq: 2600, q: 2 });
      addTone(bus, now, { delay: 0.03, duration: 0.15, freq: 660, endFreq: 1180, type: 'triangle', level: 0.12 });
    } else if (name === 'uo') {
      addNoise(bus, now, { duration: 0.04, level: 0.32, type: 'bandpass', freq: 3100, endFreq: 1300, q: 2.2 });
      [440, 554, 659, 880, 1108].forEach((f, i) => {
        addTone(bus, now, { delay: 0.03 + i * 0.03, duration: 0.34, freq: f, endFreq: f * 1.15, type: 'sawtooth', level: 0.065 });
      });
    } else if (name === 'cheki') {
      addNoise(bus, now, { duration: 0.025, level: 0.24, type: 'bandpass', freq: 3000, q: 1.8 });
      addTone(bus, now, { delay: 0.05, duration: 0.2, freq: 250, endFreq: 320, type: 'sawtooth', level: 0.035 });
      addTone(bus, now, { delay: 0.04, duration: 0.12, freq: 880, endFreq: 1175, level: 0.09 });
    } else if (name === 'otaku' || name === 'buddy') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        addTone(bus, now, { delay: i * 0.04, duration: 0.2, freq: f, endFreq: f * 1.03, type: 'triangle', level: 0.11 });
      });
    } else if (name === 'fever') {
      [587.33, 739.99, 880, 1174.66, 1318.5].forEach((f, i) => {
        addTone(bus, now, { delay: i * 0.035, duration: 0.26, freq: f, endFreq: f * 1.04, type: 'triangle', level: 0.11 });
      });
    } else if (name === 'cushion') {
      addTone(bus, now, { duration: 0.28, freq: 240, endFreq: 680, level: 0.16, wobbleHz: 18, wobbleDepth: 25 });
    } else if (name === 'fall') {
      addTone(bus, now, { duration: 0.28, freq: 340, endFreq: 120, type: 'sine', level: 0.12 });
    }
  }

  window.SlimeAsmrAudio = {
    unlock,
    playSlime,
    cue,
    setMuted(v) {
      muted = Boolean(v);
      syncLevel();
    },
    setVolume(v) {
      volume = clamp(Number(v) || 0.65, 0, 1);
      syncLevel();
    }
  };
})();
