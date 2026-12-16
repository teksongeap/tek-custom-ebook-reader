/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import type { PageMotionSound } from './page-motion-sound.ts';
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

/** Follow the rendered height so CSS easing, interruption, and reduced motion stay congruent. */
export function followCollapseAnimation(
  element: HTMLElement,
  begin: () => PageMotionSound,
  instant: () => void
) {
  let frame: number | undefined;
  let motion: PageMotionSound | undefined;
  let stopped = false;
  const cancel = () => {
    if (stopped) return;
    stopped = true;
    if (frame !== undefined) cancelAnimationFrame(frame);
    motion?.cancel();
  };
  frame = requestAnimationFrame(() => {
    if (stopped) return;
    if (!element.isConnected) {
      cancel();
      return;
    }
    const animation = element
      .getAnimations?.()
      .find((item) => (item as CSSTransition).transitionProperty === 'height');
    if (!animation?.effect) {
      stopped = true;
      instant();
      return;
    }
    const effect = animation.effect as KeyframeEffect;
    const keyframes = effect.getKeyframes();
    const start = parseFloat(String(keyframes[0]?.height));
    const end = parseFloat(String(keyframes.at(-1)?.height));
    motion = begin();
    const sample = () => {
      if (stopped) return;
      if (!element.isConnected) {
        cancel();
        return;
      }
      const progress =
        Number.isFinite(start) && Number.isFinite(end) && start > end
          ? (start - element.getBoundingClientRect().height) / (start - end)
          : (effect.getComputedTiming().progress ?? 0);
      motion?.update(Math.min(1, Math.max(0, progress)), 4, 1);
      frame = requestAnimationFrame(sample);
    };
    sample();
    void animation.finished.then(() => {
      if (stopped) return;
      stopped = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      motion?.update(1, 0, 1);
      motion?.finish();
    }, cancel);
  });
  return cancel;
}
