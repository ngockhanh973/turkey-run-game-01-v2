// Second Helping — every sound is cooked up with WebAudio, no audio files.
// One job: gobbles, footsteps, alarms, oven hiss and a small bass loop.

export function makeAudio() {
  let ac = null;
  let muted = false;
  let loopId = null;
  let loopStep = 0;

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function blip(freq, dur, shape, gain, glide) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = shape || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t0 + dur);
    amp.gain.setValueAtTime(gain || 0.12, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function hiss(dur, gain, cutoff) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 1200;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.15;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  }

  // A lazy bass walk: A, C, G, D, A, E, C, G, one note per beat.
  const bassWalk = [110, 0, 131, 0, 98, 0, 147, 0, 110, 0, 165, 0, 131, 0, 98, 0];

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    footstep() { hiss(0.05, 0.05, 700); },
    gobble() {
      blip(520, 0.09, 'square', 0.09, 340);
      setTimeout(() => blip(620, 0.1, 'square', 0.09, 380), 90);
      setTimeout(() => blip(480, 0.12, 'square', 0.08, 300), 190);
    },
    alarm() {
      blip(880, 0.16, 'sawtooth', 0.1, 660);
      setTimeout(() => blip(880, 0.16, 'sawtooth', 0.1, 660), 200);
    },
    thud() { hiss(0.18, 0.25, 500); blip(140, 0.2, 'triangle', 0.16, 70); },
    clatter() { hiss(0.12, 0.2, 2400); blip(1900, 0.06, 'square', 0.05, 1400); },
    chime() {
      blip(660, 0.14, 'sine', 0.12);
      setTimeout(() => blip(880, 0.18, 'sine', 0.12), 130);
      setTimeout(() => blip(990, 0.24, 'sine', 0.12), 280);
    },
    sizzle() { hiss(0.3, 0.08, 4000); },
    creak() { blip(90, 0.5, 'sawtooth', 0.1, 60); hiss(0.4, 0.06, 900); },
    whoosh() { hiss(0.22, 0.12, 1800); },
    startLoop() {
      if (loopId) return;
      loopId = setInterval(() => {
        if (muted) return;
        const f = bassWalk[loopStep % bassWalk.length];
        loopStep += 1;
        if (f) blip(f, 0.22, 'triangle', 0.05);
      }, 240);
    },
    stopLoop() {
      if (loopId) { clearInterval(loopId); loopId = null; }
    },
  };
}
