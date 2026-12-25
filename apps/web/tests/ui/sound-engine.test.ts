/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SoundEngine, type SoundCue } from '../../src/lib/functions/sound-engine.ts';
import { interfaceSounds } from '../../src/lib/functions/interface-sounds.ts';
import { getShelfSoundVoices } from '../../src/lib/functions/collapse-sound.ts';
import { getPageSoundVoices, pageSoundOptions } from '../../src/lib/functions/page-sounds.ts';

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

function fixture(initialState = 'running') {
  type FakeSource = {
    buffer?: AudioBuffer;
    frequency: ReturnType<typeof parameter>;
    setPeriodicWave: (wave: Float32Array) => void;
    onended: (() => void) | undefined;
    starts: number[];
    stops: (number | undefined)[];
    disconnected: boolean;
    connect: () => void;
    disconnect: () => void;
    start: (at: number) => void;
    stop: (at?: number) => void;
  };
  const sources: FakeSource[] = [];
  const waves: Float32Array[] = [];
  const instruments: Float32Array[] = [];
  const gains: ReturnType<typeof parameter>[] = [];
  const panners: {
    pan: ReturnType<typeof parameter>;
    disconnected: boolean;
    connect: () => void;
    disconnect: () => void;
  }[] = [];
  let created = 0;
  let visible = true;
  let closed = false;
  let resume: () => Promise<void> = async () => {
    context.state = 'running';
  };

  function parameter() {
    return {
      value: 0,
      targets: [] as { value: number; at: number }[],
      ramps: [] as { value: number; at: number }[],
      cancellations: [] as number[],
      cancelScheduledValues(at: number) {
        this.cancellations.push(at);
      },
      setValueAtTime(value: number) {
        this.value = value;
      },
      linearRampToValueAtTime(value: number, at: number) {
        this.ramps.push({ value, at });
        this.value = value;
      },
      exponentialRampToValueAtTime(value: number) {
        this.value = value;
      },
      setTargetAtTime(value: number, at = 0) {
        this.value = value;
        this.targets.push({ value, at });
      }
    };
  }
  function source(): FakeSource {
    const node = {
      frequency: parameter(),
      setPeriodicWave(wave: Float32Array) {
        instruments.push(wave);
      },
      onended: undefined as (() => void) | undefined,
      starts: [] as number[],
      stops: [] as (number | undefined)[],
      disconnected: false,
      connect() {},
      disconnect() {
        this.disconnected = true;
      },
      start(at: number) {
        this.starts.push(at);
      },
      stop(at?: number) {
        this.stops.push(at);
      }
    };
    sources.push(node);
    return node;
  }
  const context = {
    state: initialState,
    currentTime: 0,
    destination: {},
    resume: () => resume(),
    suspend: async () => {
      context.state = 'suspended';
    },
    close: async () => {
      context.state = 'closed';
      closed = true;
    },
    createGain: () => {
      const gain = parameter();
      gains.push(gain);
      return { gain, connect() {}, disconnect() {} };
    },
    createPeriodicWave(_real: Float32Array, imaginary: Float32Array) {
      waves.push(imaginary);
      return imaginary;
    },
    createOscillator: source,
    createBufferSource: source,
    createStereoPanner: () => {
      const panner = {
        pan: parameter(),
        disconnected: false,
        connect() {},
        disconnect() {
          this.disconnected = true;
        }
      };
      panners.push(panner);
      return panner;
    }
  };
  const engine = new SoundEngine(
    () => {
      created += 1;
      return context as unknown as AudioContext;
    },
    () => visible,
    async () => ({ duration: 0.48 }) as AudioBuffer
  );
  return {
    engine,
    context,
    sources,
    waves,
    instruments,
    gains,
    panners,
    get created() {
      return created;
    },
    get closed() {
      return closed;
    },
    hide() {
      visible = false;
    },
    setResume(next: () => Promise<void>) {
      resume = next;
    },
    advance() {
      context.currentTime += 1;
      sources.forEach((node) => node.onended?.());
    }
  };
}

test('audio stays lazy and disabled sound never creates a context', async () => {
  const f = fixture();
  f.engine.play('click');
  await flush();
  assert.equal(f.created, 0);
  f.engine.configure(false, 0.4, true);
  f.engine.unlock();
  assert.equal(f.created, 0);
  f.engine.configure(true, 0.4, true);
  f.engine.unlock();
  f.engine.unlock();
  assert.equal(f.created, 1);
  f.engine.play('click');
  await flush();
  assert.equal(f.sources.length, 2);
});

test('a semantic cue replaces its ordinary click and bursts are limited', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('click');
  f.engine.play('open');
  f.engine.play('complete');
  f.engine.play('click');
  await flush();
  assert.equal(
    f.sources.length,
    interfaceSounds.complete.length,
    'only the completion melody is scheduled'
  );
  for (let index = 0; index < 20; index += 1) {
    f.engine.play('click');
    await flush();
  }
  assert.equal(f.sources.length, interfaceSounds.complete.length);
});

test('an async save is audible even immediately after a button click', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('click');
  await flush();
  f.context.currentTime += 0.01;
  f.engine.play('save');
  await flush();
  assert.equal(f.sources.length, interfaceSounds.click.length + interfaceSounds.save.length);
  const end = f.context.currentTime + 0.005;
  assert.deepEqual(f.gains[1].ramps, [{ value: 0, at: end }], 'the click fades before it stops');
  assert.equal(f.sources[0].stops.at(-1), end);
  assert.equal(f.sources[1].stops.at(-1), end);
});

test('cold and warm toggles start with the same attack and spacing', async () => {
  const f = fixture();
  const createWave = f.context.createPeriodicWave;
  f.context.createPeriodicWave = (real, imaginary) => {
    f.context.currentTime += 0.02;
    return createWave(real, imaginary);
  };
  f.engine.unlock();
  for (const start of [0, 2]) {
    f.engine.play('toggle');
    await flush();
    const at = f.context.currentTime + 0.005;
    assert.deepEqual(
      f.sources.slice(start).map((node) => node.starts[0]),
      interfaceSounds.toggle.map((voice) => at + voice.offset)
    );
    f.advance();
  }
});

test('controls and navigation each play a single buffer with the original note timing', async (t) => {
  const renders: { offline: ReturnType<typeof fixture>; buffer: AudioBuffer }[] = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'OfflineAudioContext');
  let complete!: () => void;
  const rendered = new Promise<void>((resolve) => (complete = resolve));
  Object.defineProperty(globalThis, 'OfflineAudioContext', {
    configurable: true,
    value: function () {
      const offline = fixture();
      const buffer = {} as AudioBuffer;
      renders.push({ offline, buffer });
      return { ...offline.context, startRendering: () => rendered.then(() => buffer) };
    }
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'OfflineAudioContext', original);
    else Reflect.deleteProperty(globalThis, 'OfflineAudioContext');
  });

  const f = fixture();
  f.engine.unlock();
  f.engine.play('toggle');
  await flush();
  assert.equal(f.sources.length, 0, 'does not layer live voices over a pending render');
  const findBuffer = (cue: 'toggle' | 'navigate' | 'click' | 'open' | 'close') => {
    const starts = interfaceSounds[cue].map((voice) => voice.offset + 0.005);
    const render = renders.find(
      ({ offline }) =>
        offline.sources.length === starts.length &&
        offline.sources.every((source, i) => source.starts[0] === starts[i])
    );
    assert.ok(render);
    assert.equal(render.offline.sources.length, starts.length);
    return render.buffer;
  };
  const toggle = findBuffer('toggle');
  const navigation = findBuffer('navigate');
  assert.notEqual(toggle, navigation);
  complete();
  await flush();
  await flush();
  assert.equal(f.sources.length, 1);
  f.advance();
  f.advance();
  f.engine.play('toggle');
  await flush();
  assert.equal(f.sources.length, 2);
  assert.ok(f.sources.every((node) => node.buffer === toggle && node.starts.length === 1));
  f.advance();
  f.engine.play('navigate');
  f.engine.play('click');
  await flush();
  assert.equal(f.sources.length, 3);
  assert.equal(f.sources[2].buffer, navigation);
  assert.equal(f.sources[2].starts.length, 1);
  assert.equal(f.gains[0].value, 0.24);
  assert.equal(f.waves.length, 0);
  f.engine.hush();
  assert.equal(f.sources[2].stops.at(-1), 3.005);

  f.engine.unlock();
  await flush();
  for (const cue of ['click', 'click', 'open', 'close', 'open'] as const) {
    f.context.currentTime += 0.1;
    const count: number = f.sources.length;
    f.engine.play(cue);
    await flush();
    assert.equal(f.sources.length, count + 1);
    assert.equal(f.sources[count].buffer, findBuffer(cue));
    assert.equal(f.sources[count].starts.length, 1);
  }
  assert.equal(f.waves.length, 0, 'no live oscillator layered over the dropdown');
});

test('fast dropdown reversals fade the earlier chime before the next attack', async () => {
  const f = fixture();
  f.engine.unlock();
  for (const cue of ['open', 'close', 'open'] as const) {
    const previous = f.sources.length;
    f.engine.play(cue);
    await flush();
    const next = f.sources.slice(previous);
    assert.equal(next.length, interfaceSounds[cue].length);
    const start = next[0].starts[0];
    assert.ok(f.sources.slice(0, previous).every((source) => source.stops.at(-1)! <= start));
    f.context.currentTime += 0.1;
  }
});

test('button clicks stay brief and drop has more body than pickup', async () => {
  const duration = async (cue: SoundCue) => {
    const f = fixture();
    f.engine.unlock();
    f.engine.play(cue);
    await flush();
    return (
      Math.max(...f.sources.map((source) => source.stops.at(-1)!)) -
      Math.min(...f.sources.map((source) => source.starts[0]))
    );
  };
  assert.ok((await duration('click')) < 0.04);
  assert.ok((await duration('drop')) > (await duration('grab')));
});

test('stopwatch clicks rise on start and fall on pause, even on a fast reversal', async () => {
  const f = fixture();
  f.engine.unlock();
  for (const cue of ['trackerStart', 'trackerPause', 'trackerStart'] as const) {
    const score = interfaceSounds[cue];
    const count = f.sources.length;
    f.engine.play(cue);
    f.engine.play('close');
    await flush();
    assert.equal(f.sources.length - count, score.length, 'the stopwatch replaces panel close');
    const taps = score.filter((voice) => voice.timbre === 'tap');
    const [press, latch] = taps;
    assert.ok(latch.offset > press.offset);
    const change = latch.frequency[0].value - press.frequency[0].value;
    assert.ok(cue === 'trackerStart' ? change > 0 : change < 0);
    assert.ok(score.every((voice) => voice.offset + voice.duration < 0.15));
    f.context.currentTime += 0.05;
  }
});

test('quick pickup/drop pairs stay audible without accumulating overlapping voices', async () => {
  const f = fixture();
  f.engine.unlock();
  for (const cue of ['grab', 'drop', 'grab', 'drop'] as const) {
    const previousCount = f.sources.length;
    f.engine.play(cue);
    await flush();
    assert.ok(f.sources.length > previousCount, `${cue} is not lost to burst limiting`);
    assert.ok(
      f.sources
        .slice(0, previousCount)
        .every((source) => source.stops.at(-1)! <= f.context.currentTime + 0.005)
    );
    f.context.currentTime += 0.01;
  }
});

test('mute cancels queued and already scheduled sounds immediately', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('complete');
  f.engine.configure(false, 0.4, true);
  await flush();
  assert.equal(f.sources.length, 0);
  f.engine.configure(true, 0.4, true);
  f.engine.play('complete');
  await flush();
  assert.equal(f.sources.length, interfaceSounds.complete.length);
  f.engine.configure(false, 0.4, true);
  assert.ok(f.sources.every((node) => node.stops.at(-1) === 0.005));
  f.advance();
  assert.ok(f.sources.every((node) => node.disconnected));
});

test('page-turn preference affects pages while other interface sounds remain available', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('page');
  f.engine.configure(true, 0.4, false);
  await flush();
  assert.equal(f.sources.length, 0, 'queued page turns also respect the preference');
  f.engine.play('page');
  f.engine.play('open');
  await flush();
  assert.equal(f.sources.length, interfaceSounds.open.length);
});

test('volume clamps invalid ranges and zero volume cancels playback', async () => {
  const f = fixture();
  f.engine.configure(true, 5, true);
  f.engine.unlock();
  assert.equal(f.gains[0].value, 0.6);
  f.engine.configure(true, NaN, true);
  assert.equal(f.gains[0].value, 0.24);
  f.engine.configure(true, -1, true);
  f.engine.play('click');
  await flush();
  assert.equal(f.sources.length, 0);
  assert.equal(f.gains[0].value, 0);
});

test('rapid page turns retrigger within the interface cooldown', async () => {
  const f = fixture();
  f.engine.configure(true, 0.4, true, 'fold');
  f.engine.unlock();
  for (let turn = 1; turn <= 3; turn++) {
    f.engine.play('page');
    await flush();
    assert.equal(f.sources.length, turn * 2);
    f.context.currentTime += 0.04;
  }
});

test('auditioning a page sample does not replace the configured reading sound', async () => {
  const f = fixture();
  f.engine.configure(true, 0.4, true, 'fold');
  f.engine.unlock();
  f.engine.play('page', 'scan');
  await flush();
  assert.equal(f.sources.length, 4, 'the audition plays the requested sample');
  f.advance();
  f.engine.play('page');
  await flush();
  assert.equal(f.sources.length, 6, 'reading still uses the two-voice Fold sound');
});

test('rapid Carousel turns interrupt each skipped slide before the seating click', async () => {
  const f = fixture();
  f.engine.configure(true, 0.4, true, 'reel');
  f.engine.unlock();
  for (const gap of [0, 0.33, 0.09, 0.05, 0.31]) {
    f.context.currentTime += gap;
    f.engine.play('page');
    await flush();
  }
  assert.equal(f.sources.length, 5);
  for (const source of f.sources.slice(0, -1)) {
    assert.ok(source.stops.at(-1)! - source.starts[0] < 0.35);
    source.onended?.();
    assert.ok(source.disconnected);
  }
  const last = f.sources.at(-1)!;
  assert.equal(last.stops.at(-1), last.starts[0] + 0.48);
  f.advance();
  assert.ok(last.disconnected);
});

test('Carousel coalesces skipped slides while the sample is loading', async () => {
  const f = fixture();
  f.engine.unlock();
  const motion = f.engine.beginPageMotion('reel');
  assert.ok(motion.advance);
  motion.update(0.1, 2, 1);
  motion.advance();
  motion.advance();
  await flush();
  assert.equal(f.sources.length, 1);
  motion.cancel();
});

test('Carousel plays once per glide target, including reversals, without replaying at finish', async () => {
  const f = fixture();
  f.engine.unlock();
  const motion = f.engine.beginPageMotion('reel');
  assert.ok(motion.advance);
  motion.update(0, 0, 1);
  await flush();
  assert.equal(f.sources.length, 0);
  motion.update(0.1, 2, 1);
  await flush();
  motion.update(0.5, 4, 1);
  await flush();
  assert.equal(f.sources.length, 1);
  f.context.currentTime = 0.12;
  motion.advance();
  motion.update(0.6, -3, -1);
  await flush();
  assert.equal(f.sources.length, 2);
  assert.equal(f.sources[0].stops.at(-1), 0.12 + 0.005);
  motion.finish();
  motion.finish();
  motion.advance();
  await flush();
  assert.equal(f.sources.length, 2);
  assert.equal(f.sources[1].stops.length, 1);
});

test('Carousel drops queued advances when cancelled and stops on mute or hiding', async () => {
  for (const end of ['cancel', 'mute', 'hidden']) {
    const f = fixture();
    f.engine.unlock();
    const motion = f.engine.beginPageMotion('reel');
    motion.update(0.1, 2, 1);
    if (end === 'cancel') motion.cancel();
    await flush();
    if (end === 'mute') f.engine.configure(true, 0.4, false);
    if (end === 'hidden') f.hide();
    motion.update(0.3, 3, 1);
    motion.finish();
    await flush();
    assert.equal(f.sources.length, end === 'cancel' ? 0 : 1);
    assert.ok(f.sources.every((source) => source.stops.at(-1)! <= 0.005));
    f.advance();
    assert.ok(f.sources.every((node) => node.disconnected));
  }
});

test('every page sample respects mute and releases its audio and stereo nodes', async () => {
  for (const { id: style } of pageSoundOptions) {
    const f = fixture();
    f.engine.unlock();
    f.engine.play('page', style);
    f.engine.configure(false, 0.4, true, style);
    await flush();
    assert.equal(f.sources.length, 0, `${style}: mute cancels a queued audition`);
    f.engine.configure(true, 0.4, true, style);
    f.engine.play('page');
    await flush();
    assert.ok(f.sources.length > 0, `${style}: audio is scheduled`);
    assert.ok(
      f.sources.every((source) => source.starts.length === 1),
      `${style}: every voice starts`
    );
    assert.ok(f.sources.every((source) => source.stops.at(-1)! - source.starts[0] < 0.5));
    f.engine.configure(false, 0.4, true, style);
    assert.ok(
      f.sources.every(
        (source) =>
          source.stops.at(-1) === undefined || source.stops.at(-1)! <= f.context.currentTime + 0.005
      )
    );
    f.advance();
    assert.ok(f.sources.every((source) => source.disconnected));
    assert.ok(f.panners.every((panner) => panner.disconnected));
  }
});

test('background tabs cancel queued cues and hush suspends the device', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('save');
  f.hide();
  await flush();
  assert.equal(f.sources.length, 0);
  f.engine.hush();
  assert.equal(f.context.state, 'suspended');
  f.engine.unlock();
  await flush();
  assert.equal(f.context.state, 'suspended');
});

test('page motion follows animation phase and only ends when the animation settles', () => {
  const f = fixture();
  f.engine.configure(true, 0.4, true, 'ribbon');
  f.engine.unlock();
  const motion = f.engine.beginPageMotion();
  motion.update(0.1, 3, 1);
  const earlyFrequency = f.sources[0].frequency.value;
  f.context.currentTime = 0.4;
  motion.update(0.7, 0.8, 1);
  assert.ok(f.sources[0].frequency.value > earlyFrequency);
  assert.ok(
    f.gains[1].targets.at(-2)!.value > 0,
    'audio remains tied to motion beyond the old clip duration'
  );
  assert.ok(f.sources.every((source) => source.stops.at(-1)! > 0.4));
  f.context.currentTime = 0.63;
  motion.finish();
  assert.ok(f.sources.every((source) => source.stops.at(-1) === f.context.currentTime + 0.035));
  const stopCounts = f.sources.map((source) => source.stops.length);
  motion.update(0.8, 1, 1);
  assert.deepEqual(
    f.sources.map((source) => source.stops.length),
    stopCounts
  );
});

test('Fold preserves initial silence even when multiple frames share one audio timestamp', () => {
  const f = fixture();
  f.engine.unlock();
  const motion = f.engine.beginPageMotion('fold');
  const voices = f.gains.slice(1);
  assert.equal(voices.length, 2);
  assert.ok(voices.every((gain) => gain.value === 0));
  motion.update(0, 0, 1);
  motion.update(0.04, 4, 1);
  for (const gain of voices) {
    assert.deepEqual(gain.cancellations, [0.06], 'only the stall fade can be replaced');
  }
  assert.ok(voices[0].targets.at(-2)!.value > 0);
  assert.equal(voices[1].targets.at(-2)!.value, 0, 'the delayed accent stays silent');
  f.context.currentTime = 0.1;
  motion.update(0.5, 3, 1);
  assert.deepEqual(voices[0].cancellations, [0.06], 'an already running fade is left intact');
  assert.equal(voices[0].targets.at(-1)!.at, 0.16);
  motion.cancel();
});

test('ending in the first audio block never holds the default gain of one', async () => {
  for (const { id } of pageSoundOptions) {
    for (const action of ['cancel', 'finish'] as const) {
      const f = fixture();
      f.engine.unlock();
      const motion = f.engine.beginPageMotion(id);
      motion.update(0.15, 4, 1);
      await flush();
      if (id === 'reel') {
        motion.advance?.();
        await flush();
        assert.equal(f.sources[0].stops.at(-1), 0);
        motion[action]();
        if (action === 'cancel') assert.equal(f.sources[1].stops.at(-1), 0);
        continue;
      }
      const starts: number[] = [];
      for (const gain of f.gains.slice(1)) {
        gain.value = 1;
        gain.setValueAtTime = (value) => starts.push(value);
      }
      motion[action]();
      assert.deepEqual(
        starts,
        f.sources.map(() => 0),
        id + ' ' + action
      );
    }
  }
});

test('Fold is the default page sound', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('page');
  await flush();
  assert.equal(f.sources.length, 2, 'default playback uses the two Fold voices');
  f.advance();
  const motion = f.engine.beginPageMotion();
  assert.equal(f.sources.length, 4, 'animated playback also defaults to Fold');
  motion.cancel();
});

test('collapse schedules the preview envelopes once for the shelf duration', () => {
  const f = fixture();
  assert.equal(f.engine.beginShelfMotion('collapse', 0.44), undefined);
  assert.equal(f.created, 0);
  f.engine.configure(true, 0.4, false);
  f.engine.unlock();
  f.engine.beginShelfMotion('collapse', 0.44);
  const score = getShelfSoundVoices('collapse', 0.44);
  assert.equal(f.sources.length, score.length);
  score.forEach((voice, index) => {
    const source = f.sources[index];
    const gain = f.gains[index + 2];
    assert.deepEqual(source.starts, [0.005]);
    assert.deepEqual(gain.targets, []);
    assert.deepEqual(
      gain.ramps,
      voice.gain.slice(1).map(({ time, value }) => ({
        at: time + 0.005,
        value
      }))
    );
    assert.equal(source.stops[0], 0.005 + voice.duration + 0.005);
  });
});

test('expanding a shelf reverses the glide and brings the glass note in late', () => {
  const [down, glass] = getShelfSoundVoices('collapse', 0.44);
  const [up, accent] = getShelfSoundVoices('expand', 0.44);
  assert.equal(up.frequency[0].value, down.frequency.at(-1)!.value);
  assert.equal(up.frequency.at(-1)!.value, down.frequency[0].value);
  assert.ok(accent.offset > 0);
  assert.equal(accent.offset + accent.duration, up.duration);
  assert.deepEqual(
    accent.gain.map((point) => point.value),
    glass.gain.map((point) => point.value).reverse()
  );
});

test('reversing a collapse or muting cancels held voices without another cue', () => {
  const f = fixture();
  f.engine.unlock();
  const cancel = f.engine.beginShelfMotion('collapse', 0.44);
  f.context.currentTime = 0.1;
  f.engine.beginShelfMotion('expand', 0.3);
  assert.ok(f.sources.slice(0, 2).every((source) => source.stops.at(-1) === 0.1 + 0.005));
  f.context.currentTime = 0.2;
  cancel?.();
  assert.ok(f.sources.slice(0, 2).every((source) => source.stops.length === 2));
  f.engine.configure(false, 0.4, true);
  assert.equal(f.sources.length, 4);
  assert.ok(f.sources.slice(2).every((source) => source.stops.at(-1) === 0.2 + 0.005));
  f.advance();
  assert.ok(f.sources.every((source) => source.disconnected));
});

test('Swell retains its authored swell and landing as a selectable alternative', () => {
  const f = fixture();
  f.engine.configure(true, 0.4, true, 'gather');
  f.engine.unlock();
  const motion = f.engine.beginPageMotion();
  assert.equal(f.sources.length, 3);
  motion.update(0.7, 1, 1, 0.2);
  assert.equal(f.gains[1].targets.at(-2)!.value, 0);
  f.context.currentTime = 0.5;
  motion.update(0.98, 0.1, 1, 0.02);
  assert.ok(f.gains[1].targets.at(-2)!.value > 0);
  f.context.currentTime = 0.52;
  motion.finish();
  assert.ok(Math.abs(f.sources[0].stops.at(-1)! - 0.665) < 0.00001);
  assert.ok(f.sources[1].stops.at(-1)! < f.sources[0].stops.at(-1)!);
  const sourceCount = f.sources.length;
  motion.finish();
  assert.equal(f.sources.length, sourceCount, 'settling cannot retrigger the cue');
  f.engine.configure(false, 0.4, true, 'gather');
  assert.ok(f.sources.every((source) => source.stops.at(-1) === 0.525));
});

test('muting page motion or hiding the reader cancels its held voices without a finish cue', () => {
  for (const cancel of ['page-toggle', 'mute', 'hidden', 'dispose']) {
    const f = fixture();
    f.engine.configure(true, 0.4, true, 'ribbon');
    f.engine.unlock();
    const motion = f.engine.beginPageMotion();
    motion.update(0.2, 2, 1);
    if (cancel === 'page-toggle') f.engine.configure(true, 0.4, false);
    if (cancel === 'mute') f.engine.configure(false, 0.4, true);
    if (cancel === 'hidden') f.hide();
    if (cancel === 'dispose') f.engine.dispose();
    motion.update(0.5, 1, 1);
    assert.ok(
      f.sources.every((source) => source.stops.at(-1) === 0.005),
      cancel
    );
    assert.equal(f.sources.length, 2, 'cancellation cannot trigger another tone');
    f.advance();
    assert.ok(f.sources.every((source) => source.disconnected));
    assert.ok(f.panners.every((panner) => panner.disconnected));
  }
});

test('page motion remains silent before a gesture and changes stereo direction with visual travel', () => {
  const f = fixture();
  f.engine.beginPageMotion().update(0.2, 1, 1);
  assert.equal(f.created, 0);
  f.engine.configure(true, 0.4, true, 'ribbon');
  f.engine.unlock();
  const motion = f.engine.beginPageMotion();
  motion.update(0.2, 1, 1);
  const forwardPan = f.panners[0].pan.value;
  motion.update(0.2, 1, -1);
  assert.equal(f.panners[0].pan.value, -forwardPan);
  motion.cancel();
});

test('the first keyboard cue waits for resume and muting cancels a pending resume cue', async () => {
  for (const muted of [false, true]) {
    const f = fixture('suspended');
    let resolve!: () => void;
    f.setResume(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        })
    );
    f.engine.unlock();
    f.engine.play('toggle');
    if (muted) f.engine.configure(false, 0.4, true);
    f.context.state = 'running';
    resolve();
    await flush();
    await flush();
    assert.equal(f.sources.length, muted ? 0 : 2);
  }
});

test('unsupported audio, blocked resume, and disposal cannot break an interaction', async () => {
  for (const create of [
    () => undefined,
    () => {
      throw new Error('Audio unavailable');
    }
  ]) {
    const engine = new SoundEngine(create);
    assert.doesNotThrow(() => engine.unlock());
    assert.doesNotThrow(() => engine.play('error'));
    engine.dispose();
  }
  const f = fixture('suspended');
  f.setResume(async () => {
    throw new Error('Autoplay blocked');
  });
  f.engine.unlock();
  f.engine.play('click');
  await flush();
  assert.equal(f.sources.length, 0);
  f.engine.dispose();
  assert.equal(f.closed, true);
  f.engine.unlock();
  assert.equal(f.created, 1);
});

test('every cue uses short, finite envelopes and disconnects ended sources', async () => {
  const f = fixture();
  f.engine.unlock();
  const cues: SoundCue[] = [
    'click',
    'grab',
    'drop',
    'collapse',
    'expand',
    'compact',
    'toggle',
    'trackerStart',
    'trackerPause',
    'open',
    'close',
    'navigate',
    'book',
    'page',
    'save',
    'remove',
    'success',
    'complete',
    'error'
  ];
  for (const cue of cues) {
    f.advance();
    const previousCount = f.sources.length;
    f.engine.play(cue);
    await flush();
    assert.ok(f.sources.length > previousCount, `${cue} schedules audio`);
    for (const node of f.sources.slice(previousCount)) {
      assert.ok(node.starts[0] >= f.context.currentTime);
      assert.ok(node.stops.at(-1)! > node.starts[0]);
      assert.ok(node.stops.at(-1)! - node.starts[0] < 0.5);
    }
  }
  f.advance();
  assert.ok(f.sources.every((node) => node.disconnected));
});

test('the instrument bank is lazy and shares waveforms between previews and motion', async () => {
  const f = fixture();
  f.engine.unlock();
  assert.equal(f.waves.length, 0);
  f.engine.play('page', 'fold');
  await flush();
  assert.equal(f.waves.length, 2);
  f.advance();
  f.engine.beginPageMotion('fold');
  assert.equal(f.waves.length, 2);
  assert.equal(f.instruments.length, 4);
  assert.equal(f.instruments[0], f.instruments[2]);
  assert.equal(f.instruments[1], f.instruments[3]);
  assert.ok(f.waves.every((wave) => wave[0] === 0 && wave[1] === 1 && wave[2] > 0));
});

test('every voice starts and ends at silence with valid, ordered automation', () => {
  const scores = [
    ...Object.values(interfaceSounds),
    ...pageSoundOptions.map(({ id }) => getPageSoundVoices(id)),
    getShelfSoundVoices('collapse'),
    getShelfSoundVoices('expand')
  ];
  for (const score of scores) {
    for (const voice of score) {
      assert.equal(voice.gain[0].value, 0);
      assert.equal(voice.gain.at(-1)!.value, 0);
      assert.ok(voice.gain.some((point) => point.value > 0));
      for (const points of [voice.frequency, voice.gain, voice.pan ?? []]) {
        points.forEach((point, index) => {
          assert.ok(Number.isFinite(point.value));
          assert.ok(index ? point.time > points[index - 1].time : point.time === 0);
          if (point.curve === 'exponential')
            assert.ok(points[index - 1].value > 0 && point.value > 0);
        });
      }
    }
  }
});

test('disabling page cues fades an active preview without stopping an interface cue', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('open');
  await flush();
  const count = f.sources.length;
  f.context.currentTime = 0.1;
  f.engine.play('page');
  await flush();
  assert.ok(f.sources.length > count);
  f.context.currentTime = 0.13;
  f.engine.configure(true, 0.4, false);
  const end = f.context.currentTime + 0.005;
  assert.ok(f.sources.slice(0, count).every((node) => node.stops.at(-1)! > end));
  assert.ok(f.sources.slice(count).every((node) => node.stops.at(-1) === end));
});

test('rapid previews fade the previous chord and bypass the ordinary click cooldown', async () => {
  const f = fixture();
  f.engine.preview('complete');
  await flush();
  const count = f.sources.length;
  f.context.currentTime = 0.05;
  f.engine.preview('click');
  await flush();
  assert.equal(f.sources.length, count + interfaceSounds.click.length);
  assert.ok(f.sources.slice(0, count).every((node) => node.stops.at(-1) === 0.055));
});

test('a full voice budget fades the oldest cue to make room for a new one', async () => {
  const f = fixture();
  f.engine.unlock();
  f.engine.play('book');
  await flush();
  f.context.currentTime = 0.1;
  f.engine.play('complete');
  await flush();
  const count = interfaceSounds.book.length;
  assert.equal(f.sources.length, count + interfaceSounds.complete.length);
  assert.ok(
    f.sources.slice(0, count).every((node) => node.stops.at(-1) === f.context.currentTime + 0.005)
  );
});
