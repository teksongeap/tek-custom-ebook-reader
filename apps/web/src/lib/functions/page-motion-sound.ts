/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { gatherLandingTime, getPageSoundVoices, type PageSoundStyle } from './page-sounds.ts';
import { createVoice, type SoundPoint } from './sound-voice.ts';

export interface PageMotionSound {
  /** Retarget an in-flight page sound without layering another full cue. */
  advance?(): void;
  update(progress: number, speed: number, direction: 1 | -1, remainingSeconds?: number): void;
  finish(): void;
  cancel(): void;
}

export const silentPageMotion: PageMotionSound = {
  update() {},
  finish() {},
  cancel() {}
};

function sample(points: SoundPoint[], time: number) {
  if (time <= points[0].time) return points[0].value;
  for (let index = 1; index < points.length; index += 1) {
    const next = points[index];
    const previous = points[index - 1];
    if (time <= next.time) {
      const fraction = (time - previous.time) / (next.time - previous.time);
      return next.curve === 'exponential'
        ? previous.value * (next.value / previous.value) ** fraction
        : previous.value + (next.value - previous.value) * fraction;
    }
  }
  return points[points.length - 1].value;
}

/** The animation supplies the clock; no fixed-duration page clip runs underneath it. */
export function createPageMotionSound(
  context: AudioContext,
  destination: AudioNode,
  style: PageSoundStyle,
  isAudible: () => boolean,
  onClose: () => void
): PageMotionSound {
  const score = getPageSoundVoices(style);
  const duration = Math.max(...score.map((voice) => voice.offset + voice.duration));
  const voices: ReturnType<typeof createVoice>[] = [];
  let closed = false;
  let finishing = false;
  const gather = style === 'gather' || style === 'current';
  let endedVoices = 0;
  let fadeAt = -Infinity;
  let firstUpdate: number | undefined;

  function holdLevel(gain: AudioParam, now: number) {
    // Before the first audio block is rendered, .value can still report the
    // default gain of 1. No sound has reached the output yet in that case.
    const held = firstUpdate === undefined || now <= firstUpdate ? 0 : gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(held, now);
  }

  const close = (release = 0.005) => {
    if (closed) return;
    closed = true;
    for (const { source, gain } of voices) {
      try {
        const now = context.currentTime;
        holdLevel(gain.gain, now);
        gain.gain.setTargetAtTime(0, now, release / 7);
        source.stop(now + release);
      } catch (_) {
        /* A device interruption may already have ended the voice. */
      }
    }
    onClose();
  };

  try {
    for (const voice of score) {
      const nodes = createVoice(context, destination, voice);
      voices.push(nodes);
      const { source, disconnect } = nodes;
      source.onended = () => {
        disconnect();
        endedVoices += 1;
        if (endedVoices === voices.length && !closed) {
          closed = true;
          onClose();
        }
      };
      source.start(context.currentTime);
      source.stop(context.currentTime + 2);
    }
  } catch (_) {
    close();
    return silentPageMotion;
  }

  return {
    update(progress, speed, direction, remainingSeconds) {
      if (closed || finishing) return;
      if (!isAudible() || context.state !== 'running') {
        close();
        return;
      }
      if (![progress, speed].every(Number.isFinite)) {
        close();
        return;
      }
      const phase = Math.min(1, Math.max(0, progress));
      const remaining =
        remainingSeconds !== undefined && Number.isFinite(remainingSeconds)
          ? Math.max(0, remainingSeconds)
          : (1 - phase) * 0.6;
      const scoreTime = gather ? gatherLandingTime - remaining : phase * duration;
      const energy = Math.min(1, Math.sqrt(Math.abs(speed) / 4));
      const now = context.currentTime;
      firstUpdate ??= now;
      const nextFade = now + 0.06;
      try {
        score.forEach((voice, index) => {
          const { source, gain, pan } = voices[index];
          const time = scoreTime - voice.offset;
          const active = time >= 0 && time < voice.duration && phase < 1;
          const level = active ? sample(voice.gain, time) * (gather ? 1 : energy) : 0;
          // Smooth across animation frames, especially when the spring reverses.
          source.frequency.setTargetAtTime(sample(voice.frequency, time), now, 0.012);
          if (pan && voice.pan)
            pan.pan.setTargetAtTime(sample(voice.pan, time) * direction, now, 0.012);
          // Cancel only the pending stall fade. On the first frame, cancelling at
          // 'now' can erase the initial zero gain and expose the default gain of 1.
          if (fadeAt > now) gain.gain.cancelScheduledValues(fadeAt);
          gain.gain.setTargetAtTime(level, now, gather ? 0.006 : 0.01);
          // A second target fades from the current level even if frames stall.
          gain.gain.setTargetAtTime(0, nextFade, 0.009);
          source.stop(now + 2);
        });
        fadeAt = nextFade;
      } catch (_) {
        close();
      }
    },
    finish() {
      if (!gather) {
        close(0.035);
        return;
      }
      if (closed || finishing) return;
      if (!isAudible() || context.state !== 'running') {
        close();
        return;
      }
      finishing = true;
      const now = context.currentTime;
      firstUpdate ??= now;
      try {
        score.forEach((voice, index) => {
          const { source, gain } = voices[index];
          const localTime = gatherLandingTime - voice.offset;
          holdLevel(gain.gain, now);
          if (localTime >= 0)
            gain.gain.linearRampToValueAtTime(sample(voice.gain, localTime), now + 0.006);
          for (const point of voice.gain) {
            const offset = point.time - localTime;
            if (offset <= (localTime >= 0 ? 0.006 : 0)) continue;
            if (point.curve === 'exponential')
              gain.gain.exponentialRampToValueAtTime(point.value, now + offset);
            else gain.gain.linearRampToValueAtTime(point.value, now + offset);
          }
          source.stop(now + Math.max(0, voice.duration - localTime) + 0.01);
        });
      } catch (_) {
        close();
      }
    },
    cancel: () => close()
  };
}
