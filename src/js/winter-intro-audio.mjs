const FUSE_NOISE_SECONDS = 2.4;
const FUSE_HISS_LEVEL = 0.082;

function createNoiseBuffer(context) {
  const sampleRate = context.sampleRate || 44100;
  const frameCount = Math.max(1, Math.round(sampleRate * FUSE_NOISE_SECONDS));
  const buffer = context.createBuffer(1, frameCount, sampleRate);
  const samples = buffer.getChannelData(0);
  let lowFrequency = 0;

  for (let index = 0; index < frameCount; index += 1) {
    const white = Math.random() * 2 - 1;
    lowFrequency = lowFrequency * 0.975 + white * 0.025;
    samples[index] = white * 0.38 + lowFrequency * 0.62;
  }

  return buffer;
}

function playSampleSafely(playSample, kind, options) {
  try {
    playSample(kind, options);
  } catch (error) {
    console.warn('Winter intro sound effect could not play:', error);
  }
}

/**
 * Sound design for the interactive winter ignition.
 * The match and fuse are generated locally; launch and explosion samples
 * reuse the project's already-licensed firework recordings.
 */
export function createWinterIntroAudio({
  AudioContextCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  playSample = () => {},
} = {}) {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let fuseSource = null;
  let fuseGain = null;
  let fuseCrackleTimer = null;
  let disposed = false;
  let unlocked = false;

  function buildGraph() {
    if (disposed || context || typeof AudioContextCtor !== 'function') return false;
    try {
      context = new AudioContextCtor();
      master = context.createGain();
      master.gain.value = 0.78;
      master.connect(context.destination);
      noiseBuffer = createNoiseBuffer(context);
      return true;
    } catch (error) {
      console.warn('Procedural winter intro audio is unavailable:', error);
      context = null;
      master = null;
      return false;
    }
  }

  function unlock() {
    if (disposed) return false;
    buildGraph();
    if (!context) return false;
    unlocked = true;
    if (context.state === 'suspended') {
      try {
        const resume = context.resume();
        resume?.catch?.((error) => console.warn('Winter intro audio could not resume:', error));
      } catch (error) {
        console.warn('Winter intro audio could not resume:', error);
      }
    }
    return true;
  }

  function playNoiseBurst(level, duration, centerFrequency) {
    if (!context || !master || !noiseBuffer || disposed) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter();
    const envelope = context.createGain();

    source.buffer = noiseBuffer;
    source.loop = false;
    highpass.type = 'highpass';
    highpass.frequency.value = Math.max(240, centerFrequency * 0.34);
    lowpass.type = 'lowpass';
    lowpass.frequency.value = centerFrequency * 2.1;
    envelope.gain.setValueAtTime(level, now);
    envelope.gain.setTargetAtTime(0.0001, now + duration * 0.32, Math.max(0.012, duration * 0.17));

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(envelope);
    envelope.connect(master);
    source.start(now);
    source.stop(now + duration);
  }

  function scheduleFuseCrackle() {
    if (!fuseSource || disposed) return;
    playNoiseBurst(0.026 + Math.random() * 0.025, 0.035 + Math.random() * 0.035, 2600 + Math.random() * 2500);
    fuseCrackleTimer = setTimeout(scheduleFuseCrackle, 74 + Math.random() * 168);
  }

  function startFuse() {
    if (!context || !master || !noiseBuffer || fuseSource || disposed) return;
    const source = context.createBufferSource();
    const highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = noiseBuffer;
    source.loop = true;
    highpass.type = 'highpass';
    highpass.frequency.value = 820;
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 6100;
    gain.gain.setTargetAtTime(FUSE_HISS_LEVEL, context.currentTime, 0.12);

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(master);
    source.start();
    fuseSource = source;
    fuseGain = gain;
    scheduleFuseCrackle();
  }

  function stopFuse() {
    if (fuseCrackleTimer !== null) clearTimeout(fuseCrackleTimer);
    fuseCrackleTimer = null;
    if (!fuseSource) return;
    const source = fuseSource;
    fuseSource = null;
    if (fuseGain && context) {
      fuseGain.gain.setTargetAtTime(0.0001, context.currentTime, 0.16);
      try { source.stop(context.currentTime + 0.72); } catch { /* already stopped */ }
    } else {
      try { source.stop(); } catch { /* already stopped */ }
    }
    fuseGain = null;
  }

  function matchLit() {
    unlock();
    playNoiseBurst(0.13, 0.13, 3100);
  }

  function igniteFuse() {
    unlock();
    playNoiseBurst(0.23, 0.29, 2450);
    startFuse();
  }

  function launch(index = 0) {
    stopFuse();
    playSampleSafely(playSample, 'whistle', {
      volume: 0.43,
      delayMs: Math.max(0, Number(index) || 0) * 85,
    });
  }

  function burst(index = 0) {
    const offset = Math.max(0, Number(index) || 0) * 62;
    playSampleSafely(playSample, 'burst', { volume: 0.68, delayMs: offset });
    playSampleSafely(playSample, 'echo', { volume: 0.24, delayMs: 155 + offset });
  }

  async function dispose() {
    if (disposed) return;
    disposed = true;
    stopFuse();
    if (context && context.state !== 'closed') {
      try { await context.close(); } catch { /* browser may already have closed it */ }
    }
    context = null;
    master = null;
    noiseBuffer = null;
  }

  function getState() {
    return {
      supported: typeof AudioContextCtor === 'function',
      unlocked,
      disposed,
      contextState: context?.state ?? 'not-created',
      fuseActive: Boolean(fuseSource),
      fuseCracklesActive: fuseCrackleTimer !== null,
    };
  }

  return { matchLit, igniteFuse, launch, burst, dispose, getState };
}
