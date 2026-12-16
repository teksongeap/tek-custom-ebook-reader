/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { notes, voice, type SoundVoice } from './sound-voice.ts';

/** The upper note fades first as the shelf contracts. */
export function getCollapseSoundVoices(duration = 0.19): SoundVoice[] {
  return [
    voice(
      'felt',
      [
        { time: 0, value: notes.Fs4 },
        { time: duration * 0.62, value: 303 },
        { time: duration * 0.84, value: notes.D4 }
      ],
      [
        { time: 0, value: 0 },
        { time: duration * 0.11, value: 0.062 },
        { time: duration * 0.6, value: 0.09 },
        { time: duration * 0.8, value: 0.046 },
        { time: duration * 0.96, value: 0.003 },
        { time: duration, value: 0 }
      ]
    ),
    voice('glass', notes.D5, [
      { time: 0, value: 0 },
      { time: duration * 0.09, value: 0.034 },
      { time: duration * 0.44, value: 0.009 },
      { time: duration * 0.75, value: 0 }
    ])
  ];
}

/** Schedule once on the audio clock so dropped frames cannot retrigger the attack. */
export function followCollapseAnimation(
  element: HTMLElement,
  begin: (duration: number) => (() => void) | undefined,
  instant: () => void
) {
  let stopSound: (() => void) | undefined;
  const cancel = () => {
    cancelAnimationFrame(frame);
    stopSound?.();
    stopSound = undefined;
  };
  const frame = requestAnimationFrame(() => {
    if (!element.isConnected) return;
    const animation = element
      .getAnimations?.()
      .find((item) => (item as CSSTransition).transitionProperty === 'height');
    if (!animation?.effect) {
      instant();
      return;
    }
    const timing = animation.effect.getComputedTiming();
    const remaining = Number(timing.endTime) - Number(timing.localTime);
    if (!Number.isFinite(remaining) || remaining < 60) return;
    stopSound = begin(remaining / 1000);
    void animation.finished.then(cancel, cancel);
  });
  return cancel;
}
