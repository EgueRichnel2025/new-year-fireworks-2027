import test from 'node:test';
import assert from 'node:assert/strict';
import { createWaterfrontAmbience } from '../src/js/waterfront-ambience.mjs';

class FakeAudioParam {
  constructor(value = 0) { this.value = value; this.events = []; }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
  cancelScheduledValues(time) { this.events.push(['cancel', time]); }
}

class FakeNode {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
}

class FakeGain extends FakeNode { constructor() { super(); this.gain = new FakeAudioParam(); } }
class FakeFilter extends FakeNode { constructor() { super(); this.frequency = new FakeAudioParam(); this.Q = new FakeAudioParam(); this.type = ''; } }
class FakePanner extends FakeNode { constructor() { super(); this.pan = new FakeAudioParam(); } }
class FakeOscillator extends FakeNode {
  constructor() { super(); this.frequency = new FakeAudioParam(); this.type = ''; this.started = false; this.stopped = false; }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeBufferSource extends FakeNode {
  constructor() { super(); this.loop = false; this.started = false; this.stopped = false; }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeBuffer {
  constructor(channels, frames) { this.data = Array.from({ length: channels }, () => new Float32Array(frames)); }
  getChannelData(channel) { return this.data[channel]; }
}
class FakeAudioContext {
  static instances = [];
  constructor() {
    this.sampleRate = 8000;
    this.currentTime = 4;
    this.state = 'suspended';
    this.destination = new FakeNode();
    this.nodes = [];
    FakeAudioContext.instances.push(this);
  }
  createBuffer(channels, frames) { return new FakeBuffer(channels, frames); }
  createGain() { const node = new FakeGain(); this.nodes.push(node); return node; }
  createBiquadFilter() { const node = new FakeFilter(); this.nodes.push(node); return node; }
  createOscillator() { const node = new FakeOscillator(); this.nodes.push(node); return node; }
  createBufferSource() { const node = new FakeBufferSource(); this.nodes.push(node); return node; }
  createStereoPanner() { const node = new FakePanner(); this.nodes.push(node); return node; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
}

test('waterfront ambience does not create or play audio before it is enabled', () => {
  FakeAudioContext.instances.length = 0;
  const ambience = createWaterfrontAmbience({ AudioContextCtor: FakeAudioContext });
  assert.deepEqual(ambience.getState(), {
    supported: true, enabled: false, disposed: false,
    contextState: 'not-created', masterLevel: 0, layers: []
  });
  assert.equal(FakeAudioContext.instances.length, 0);
});

test('waterfront ambience builds four quiet filtered layers and fades in on activation', async () => {
  FakeAudioContext.instances.length = 0;
  const ambience = createWaterfrontAmbience({ AudioContextCtor: FakeAudioContext });
  assert.equal(await ambience.setEnabled(true), true);
  const state = ambience.getState();
  assert.deepEqual(state.layers, ['water-wash', 'water-foam', 'night-wind', 'distant-harbour']);
  assert.equal(state.enabled, true);
  assert.equal(state.contextState, 'running');
  const context = FakeAudioContext.instances[0];
  const sources = context.nodes.filter(node => node instanceof FakeBufferSource);
  const oscillators = context.nodes.filter(node => node instanceof FakeOscillator);
  assert.equal(sources.length, 2);
  assert.ok(sources.every(source => source.started && source.loop));
  assert.equal(oscillators.length, 6);
  assert.ok(oscillators.every(oscillator => oscillator.started));
  assert.ok(context.nodes.filter(node => node instanceof FakeFilter).length >= 8);
  const master = context.nodes.find(node => node instanceof FakeGain && node.connections.includes(context.destination));
  assert.equal(master.gain.value, 0.72);
  assert.deepEqual(master.gain.events.at(-1), ['target', 0.72, 4, 0.9]);
});

test('muting fades ambience smoothly without destroying the reusable audio graph', async () => {
  FakeAudioContext.instances.length = 0;
  const ambience = createWaterfrontAmbience({ AudioContextCtor: FakeAudioContext });
  await ambience.setEnabled(true);
  assert.equal(await ambience.setEnabled(false), true);
  const state = ambience.getState();
  assert.equal(state.enabled, false);
  assert.equal(state.masterLevel, 0);
  const context = FakeAudioContext.instances[0];
  const master = context.nodes.find(node => node instanceof FakeGain && node.connections.includes(context.destination));
  assert.deepEqual(master.gain.events.at(-1), ['target', 0, 4, 0.2]);
  assert.ok(context.nodes.some(node => node instanceof FakeBufferSource && node.started && !node.stopped));
});

test('disposing ambience stops sources and oscillators and closes the audio context', async () => {
  FakeAudioContext.instances.length = 0;
  const ambience = createWaterfrontAmbience({ AudioContextCtor: FakeAudioContext });
  await ambience.setEnabled(true);
  const context = FakeAudioContext.instances[0];
  await ambience.dispose();
  assert.equal(ambience.getState().disposed, true);
  assert.equal(ambience.getState().contextState, 'not-created');
  assert.ok(context.nodes.filter(node => node instanceof FakeBufferSource || node instanceof FakeOscillator).every(node => node.stopped));
  assert.equal(context.state, 'closed');
  assert.equal(await ambience.setEnabled(true), false);
});

test('unsupported browsers gracefully disable only the procedural ambience', async () => {
  const ambience = createWaterfrontAmbience({ AudioContextCtor: null });
  assert.equal(await ambience.setEnabled(true), false);
  assert.equal(ambience.getState().supported, false);
  assert.equal(ambience.getState().enabled, false);
});

test('a rapid mute during AudioContext resume cannot leave ambience accidentally enabled', async () => {
  FakeAudioContext.instances.length = 0;
  let releaseResume;
  class DelayedResumeContext extends FakeAudioContext {
    async resume() {
      await new Promise(resolve => { releaseResume = resolve; });
      this.state = 'running';
    }
  }
  const ambience = createWaterfrontAmbience({ AudioContextCtor: DelayedResumeContext });
  const enablePromise = ambience.setEnabled(true);
  await ambience.setEnabled(false);
  releaseResume();
  await enablePromise;
  assert.equal(ambience.getState().enabled, false);
  const context = FakeAudioContext.instances[0];
  const master = context.nodes.find(node => node instanceof FakeGain && node.connections.includes(context.destination));
  assert.deepEqual(master.gain.events.at(-1), ['target', 0, 4, 0.2]);
});


test('the water bed remains the dominant ambience layer and fades out promptly', async () => {
  FakeAudioContext.instances.length = 0;
  const ambience = createWaterfrontAmbience({ AudioContextCtor: FakeAudioContext });
  await ambience.setEnabled(true);
  const context = FakeAudioContext.instances[0];
  const gains = context.nodes.filter(node => node instanceof FakeGain).map(node => node.gain.value);
  assert.ok(gains.includes(0.28), 'water wash should be the strongest layer');
  assert.ok(gains.includes(0.06), 'fine foam should sit below the main water wash');
  assert.ok(gains.includes(0.035), 'night wind should remain subtle');
  await ambience.setEnabled(false);
  const master = context.nodes.find(node => node instanceof FakeGain && node.connections.includes(context.destination));
  assert.deepEqual(master.gain.events.at(-1), ['target', 0, 4, 0.2]);
});


test('procedural ambience uses no external sound asset or fake crowd voice', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/js/waterfront-ambience.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /new Audio\(|fetch\(|https?:\/\//);
  assert.match(source, /distant, low harbour air tone: no voices or synthetic crowd sounds/);
  assert.match(source, /createBufferSource\(\)/);
});
