const AMBIENCE_MASTER_LEVEL = 0.72;
const NOISE_DURATION_SECONDS = 12;

function createNoiseBuffer(context) {
  const sampleRate = context.sampleRate || 44100;
  const frameCount = Math.max(1, Math.round(sampleRate * NOISE_DURATION_SECONDS));
  const buffer = context.createBuffer(1, frameCount, sampleRate);
  const samples = buffer.getChannelData(0);
  let lowFrequency = 0;

  for (let index = 0; index < frameCount; index += 1) {
    const white = Math.random() * 2 - 1;
    lowFrequency = lowFrequency * 0.986 + white * 0.014;
    samples[index] = white * 0.24 + lowFrequency * 0.76;
  }

  return buffer;
}

function connectFilter(context, input, type, frequency, q = 0.707) {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  input.connect(filter);
  return filter;
}

function connectLayer(context, input, filters, level, destination) {
  let current = input;
  for (const [type, frequency, q] of filters) {
    current = connectFilter(context, current, type, frequency, q);
  }
  const gain = context.createGain();
  gain.gain.value = level;
  current.connect(gain);
  gain.connect(destination);
  return gain;
}

function addModulation(context, target, frequency, depth, oscillators) {
  const oscillator = context.createOscillator();
  const depthGain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  depthGain.gain.value = depth;
  oscillator.connect(depthGain);
  depthGain.connect(target);
  oscillator.start();
  oscillators.push(oscillator);
}

/**
 * Creates a quiet, procedural waterfront sound bed.
 * Nothing is played until setEnabled(true), normally from the sound button click.
 */
export function createWaterfrontAmbience({ AudioContextCtor } = {}) {
  const Context = AudioContextCtor
    ?? globalThis.AudioContext
    ?? globalThis.webkitAudioContext;

  let context = null;
  let master = null;
  let waterSource = null;
  let windSource = null;
  let oscillators = [];
  let enabled = false;
  let supported = typeof Context === 'function';
  let disposed = false;
  let layerNames = [];

  function buildGraph() {
    if (!supported || context || disposed) return;

    context = new Context();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    const waterNoise = createNoiseBuffer(context);
    const windNoise = createNoiseBuffer(context);
    waterSource = context.createBufferSource();
    windSource = context.createBufferSource();
    waterSource.buffer = waterNoise;
    windSource.buffer = windNoise;
    waterSource.loop = true;
    windSource.loop = true;

    // Low, slow water wash — the main audible ambience layer.
    const water = connectLayer(context, waterSource, [
      ['highpass', 48],
      ['lowpass', 520]
    ], 0.105, master);
    addModulation(context, water.gain, 0.047, 0.038, oscillators);
    addModulation(context, water.gain, 0.113, 0.014, oscillators);

    // Fine foam and little lapping edges, kept quieter than the body of the water.
    const foam = connectLayer(context, waterSource, [
      ['highpass', 760],
      ['lowpass', 3400]
    ], 0.022, master);
    addModulation(context, foam.gain, 0.061, 0.009, oscillators);
    addModulation(context, foam.gain, 0.157, 0.004, oscillators);

    // Soft night breeze, with very gentle stereo drift.
    const wind = connectLayer(context, windSource, [
      ['highpass', 115],
      ['lowpass', 720]
    ], 0.018, master);
    addModulation(context, wind.gain, 0.024, 0.005, oscillators);
    const panner = context.createStereoPanner?.();
    if (panner) {
      wind.disconnect();
      wind.connect(panner);
      panner.connect(master);
      addModulation(context, panner.pan, 0.013, 0.13, oscillators);
    }

    // A distant, low harbour air tone: no voices or synthetic crowd sounds.
    connectLayer(context, windSource, [
      ['bandpass', 245, 0.55],
      ['lowpass', 560]
    ], 0.0055, master);

    waterSource.start();
    windSource.start();
    layerNames = ['water-wash', 'water-foam', 'night-wind', 'distant-harbour'];
  }

  async function setEnabled(nextEnabled) {
    if (disposed || !supported) return false;
    const requested = Boolean(nextEnabled);
    enabled = requested;

    try {
      buildGraph();
      if (!context || !master) return false;
      if (requested && context.state === 'suspended') await context.resume();
      if (enabled !== requested) return true;

      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(
        requested ? AMBIENCE_MASTER_LEVEL : 0,
        now,
        requested ? 0.9 : 0.42
      );
      return true;
    } catch (error) {
      enabled = false;
      console.warn('Waterfront ambience is unavailable:', error);
      return false;
    }
  }

  async function dispose() {
    if (disposed) return;
    disposed = true;
    enabled = false;
    for (const oscillator of oscillators) {
      try { oscillator.stop(); } catch { /* already stopped */ }
      oscillator.disconnect();
    }
    oscillators = [];
    for (const source of [waterSource, windSource]) {
      if (!source) continue;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
    if (context && context.state !== 'closed') await context.close();
    context = null;
    master = null;
  }

  function getState() {
    return {
      supported,
      enabled,
      disposed,
      contextState: context?.state ?? 'not-created',
      masterLevel: master?.gain.value ?? 0,
      layers: [...layerNames]
    };
  }

  return { setEnabled, dispose, getState };
}
