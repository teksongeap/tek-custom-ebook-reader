/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import type { PageMotionSound } from './page-motion-sound.ts';

const buffers = new WeakMap<AudioContext, Promise<AudioBuffer>>();

export function loadCarouselBuffer(context: AudioContext) {
  let buffer = buffers.get(context);
  if (!buffer) {
    buffer = fetch(new URL('../assets/carousel.wav', import.meta.url))
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    buffers.set(context, buffer);
    buffer.catch(() => buffers.delete(context));
  }
  return buffer;
}

export interface CarouselMotion extends PageMotionSound {
  advance(): void;
}

/** One stroke lifts the slide, moves the tray, then seats the next slide. */
export function createCarouselMotion(
  context: AudioContext,
  destination: AudioNode,
  sample: Promise<AudioBuffer>,
  isAudible: () => boolean,
  onClose: () => void,
  instant: boolean
): CarouselMotion {
  let active: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let closed = false;
  let finished = false;
  let revision = 0;
  let lastAdvance = -Infinity;

  function release() {
    if (!active) return;
    const now = context.currentTime;
    const { source, gain } = active;
    active = undefined;
    // A stroke superseded in the same audio block has no audible tail to fade.
    if (now <= lastAdvance) {
      source.stop(now);
      return;
    }
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.001);
    source.stop(now + 0.005);
  }

  function cancel() {
    if (closed) return;
    closed = true;
    release();
    onClose();
  }

  function advance() {
    if (closed || finished) return;
    const request = ++revision;
    const at = context.currentTime;
    void sample
      .then((buffer) => {
        // A cold load should never replay a backlog of skipped slides.
        if (closed || request !== revision) return;
        const now = context.currentTime;
        if (!isAudible() || context.state !== 'running' || now - at > 0.2) return cancel();

        // Interrupt the previous stroke before its landing. While flipping
        // quickly, ease past the lift so the tray stays in the foreground.
        release();
        const source = context.createBufferSource();
        const gain = context.createGain();
        if (now - lastAdvance < 0.35) {
          gain.gain.setValueAtTime(0.05, now);
          gain.gain.setTargetAtTime(1, now + 0.012, 0.075);
        }
        lastAdvance = now;
        source.buffer = buffer;
        source.connect(gain);
        gain.connect(destination);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          if (active?.source !== source) return;
          active = undefined;
          if (instant || finished) cancel();
        };
        source.start(now);
        active = { source, gain };
        source.stop(now + buffer.duration);
      })
      .catch(cancel);
  }

  return {
    advance,
    update(progress, speed) {
      if (!isAudible() || context.state !== 'running' || !Number.isFinite(progress))
        return cancel();
      if (!revision && (progress > 0 || speed)) advance();
    },
    finish() {
      finished = true;
      if (!active) cancel();
    },
    cancel
  };
}
