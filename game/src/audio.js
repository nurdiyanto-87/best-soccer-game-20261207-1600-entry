// All sound is synthesised with the Web Audio API — oscillators and filtered noise,
// no audio files at all, so the game loads nothing over the network.
// The sound engine is created lazily on the first user gesture (browsers require it).
export function createSound() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Resume the context after a user gesture; call from keydown / pointerdown. */
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    /** A soft thump when a foot meets the ball. */
    kick(hard) {
      tone(hard ? 150 : 190, 0.09, 'sine', hard ? 0.5 : 0.32, 0, 55);
      noiseBurst(0.05, hard ? 0.22 : 0.12, 900);
    },
    /** The referee's whistle: one short blast, or three for full time. */
    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        const when = i * 0.28;
        tone(2350, 0.2, 'square', 0.12, when);
        tone(2480, 0.2, 'square', 0.07, when);
      }
    },
    /** Crowd roar + a little rising cheer when the ball crosses the line. */
    goal() {
      noiseBurst(1.6, 0.5, 700);
      noiseBurst(1.2, 0.3, 1400, 0.08);
      tone(523, 0.16, 'triangle', 0.2, 0.05);
      tone(659, 0.16, 'triangle', 0.2, 0.2);
      tone(784, 0.3, 'triangle', 0.24, 0.35);
    },
    /** A low murmur that swells while the ball is near a goal. */
    crowd(excited) {
      if (!ensure()) return;
      if (!crowdNodes) {
        const len = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        crowdGain = ctx.createGain();
        crowdGain.gain.value = 0.0;
        src.connect(filter);
        filter.connect(crowdGain);
        crowdGain.connect(master);
        src.start();
        crowdNodes = { src };
      }
      const target = excited ? 0.11 : 0.035;
      crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    },
    stopCrowd() {
      if (crowdGain && ctx) crowdGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    },
  };
}
