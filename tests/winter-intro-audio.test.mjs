import test from 'node:test';
import assert from 'node:assert/strict';
import { createWinterIntroAudio } from '../src/js/winter-intro-audio.mjs';

class FakeAudioParam {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
}
class FakeNode {
  constructor() { this.connections = []; this.disconnected = false; }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; }
}
class FakeGain extends FakeNode { constructor() { super(); this.gain = new FakeAudioParam(); } }
class FakeFilter extends FakeNode {
  constructor() { super(); this.frequency = new FakeAudioParam(); this.Q = new FakeAudioParam(); this.type = ''; }
}
class FakeBufferSource extends FakeNode {
  constructor() { super(); this.loop = false; this.started = false; this.stopped = false; }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class FakeBuffer {
  constructor(frames) { this.data = new Float32Array(frames); }
  getChannelData() { return this.data; }
}
class FakeAudioContext {
  static instances = [];
  constructor() {
    this.sampleRate = 8000;
    this.currentTime = 3;
    this.state = 'suspended';
    this.destination = new FakeNode();
    this.nodes = [];
    FakeAudioContext.instances.push(this);
  }
  createBuffer(_channels, frames) { return new FakeBuffer(frames); }
  createGain() { const node = new FakeGain(); this.nodes.push(node); return node; }
  createBiquadFilter() { const node = new FakeFilter(); this.nodes.push(node); return node; }
  createBufferSource() { const node = new FakeBufferSource(); this.nodes.push(node); return node; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
}

test('winter intro audio stays silent and creates no graph until the visitor lights the match', () => {
  FakeAudioContext.instances.length = 0;
  const audio = createWinterIntroAudio({ AudioContextCtor: FakeAudioContext });
  assert.deepEqual(audio.getState(), {
    supported: true, unlocked: false, disposed: false,
    contextState: 'not-created', fuseActive: false, fuseCracklesActive: false
  });
  assert.equal(FakeAudioContext.instances.length, 0);
});

test('lighting the match unlocks audio and produces a short ignition strike', () => {
  FakeAudioContext.instances.length = 0;
  const audio = createWinterIntroAudio({ AudioContextCtor: FakeAudioContext });
  audio.matchLit();
  const state = audio.getState();
  assert.equal(state.unlocked, true);
  assert.equal(state.contextState, 'running');
  const context = FakeAudioContext.instances[0];
  const strike = context.nodes.filter(node => node instanceof FakeBufferSource);
  assert.equal(strike.length, 1);
  assert.equal(strike[0].started, true);
  assert.equal(strike[0].stopped, true);
  assert.ok(context.nodes.filter(node => node instanceof FakeFilter).length >= 2);
});

test('the fuse crackles at ignition, hisses continuously, then fades when the rockets launch', () => {
  FakeAudioContext.instances.length = 0;
  const audio = createWinterIntroAudio({ AudioContextCtor: FakeAudioContext });
  audio.igniteFuse();
  assert.equal(audio.getState().fuseActive, true);
  assert.equal(audio.getState().fuseCracklesActive, true);
  const context = FakeAudioContext.instances[0];
  const loop = context.nodes.filter(node => node instanceof FakeBufferSource && node.loop);
  assert.equal(loop.length, 1);
  assert.equal(loop[0].started, true);
  audio.launch(0);
  assert.equal(audio.getState().fuseActive, false);
  assert.equal(audio.getState().fuseCracklesActive, false);
  assert.equal(loop[0].stopped, true);
});

test('rocket launches play the licensed whistle sample with a small spatially readable stagger', () => {
  const calls = [];
  const audio = createWinterIntroAudio({
    AudioContextCtor: FakeAudioContext,
    playSample: (kind, options) => calls.push({ kind, options }),
  });
  audio.launch(0);
  audio.launch(1);
  audio.launch(2);
  audio.launch(3);
  assert.deepEqual(calls.map(call => call.kind), ['whistle', 'whistle', 'whistle', 'whistle']);
  assert.deepEqual(calls.map(call => call.options.delayMs), [0, 85, 170, 255]);
  assert.ok(calls.every(call => call.options.volume === 0.43));
});

test('each rocket burst is followed by a quieter echo sample', () => {
  const calls = [];
  const audio = createWinterIntroAudio({
    AudioContextCtor: FakeAudioContext,
    playSample: (kind, options) => calls.push({ kind, options }),
  });
  audio.burst(2);
  assert.deepEqual(calls.map(call => call.kind), ['burst', 'echo']);
  assert.deepEqual(calls.map(call => call.options.delayMs), [124, 279]);
  assert.ok(calls[0].options.volume > calls[1].options.volume);
});

test('disposal stops the fuse and closes the audio graph permanently', async () => {
  FakeAudioContext.instances.length = 0;
  const audio = createWinterIntroAudio({ AudioContextCtor: FakeAudioContext });
  audio.igniteFuse();
  const context = FakeAudioContext.instances[0];
  await audio.dispose();
  assert.equal(audio.getState().disposed, true);
  assert.equal(audio.getState().contextState, 'not-created');
  assert.equal(context.state, 'closed');
  assert.ok(context.nodes.filter(node => node instanceof FakeBufferSource).every(node => node.stopped));
  audio.matchLit();
  assert.equal(FakeAudioContext.instances.length, 1);
});

test('unsupported Web Audio still permits the existing sample effects to be used', () => {
  const calls = [];
  const audio = createWinterIntroAudio({
    AudioContextCtor: null,
    playSample: (kind) => calls.push(kind),
  });
  audio.matchLit();
  audio.igniteFuse();
  audio.launch(0);
  audio.burst(0);
  assert.deepEqual(calls, ['whistle', 'burst', 'echo']);
  assert.equal(audio.getState().supported, false);
});
