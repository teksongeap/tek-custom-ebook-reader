/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import type { SoundCue } from './sound-engine.ts';
import { notes, strike, type SoundVoice } from './sound-voice.ts';

// D major with an open fifth in the lower register. Reserve the upper octave
// for accents so repeated controls sit below the confirmation sounds.
const { A3, D4, E4, Fs4, A4, B4, D5, E5, Fs5, A5 } = notes;

type InterfaceCue = Exclude<SoundCue, 'page' | 'collapse' | 'expand'>;

// A slightly stretched octave and a delayed, softer unison decay at different
// rates. A little separation gives the note width without a long reverb tail.
function chime(frequency: number, level: number, duration: number, offset: number, pan: number) {
  return [
    strike('glass', frequency, level, duration, offset, pan),
    strike('felt', frequency * 2.008, level * 0.27, duration * 0.45, offset, -pan),
    strike('glass', frequency * 0.994, level * 0.32, duration, offset + 0.024, -pan)
  ];
}

export const interfaceSounds: Record<InterfaceCue, SoundVoice[]> = {
  click: [strike('tap', A4, 0.17, 0.029), strike('glass', A4 * 2.68, 0.043, 0.014)],
  grab: [strike('tap', D5, 0.12, 0.033), strike('glass', A5, 0.053, 0.044, 0.005)],
  drop: [
    strike('tap', D4, 0.148, 0.094),
    strike('felt', A3, 0.067, 0.11, 0.009),
    strike('glass', D5 * 1.01, 0.04, 0.034)
  ],
  compact: [strike('felt', Fs4, 0.13, 0.075), strike('tap', D5, 0.046, 0.032)],
  toggle: [strike('tap', A4, 0.114, 0.071), strike('glass', D5, 0.076, 0.109, 0.026)],
  // The same stopwatch plunger clicks in both directions. The latch rings
  // higher on start and lands against felt on pause.
  trackerStart: [
    strike('tap', D5, 0.108, 0.024),
    strike('glass', D5 * 2.68, 0.023, 0.012),
    strike('tap', A5, 0.073, 0.028, 0.043),
    strike('glass', A5, 0.041, 0.084, 0.043)
  ],
  trackerPause: [
    strike('tap', D5, 0.108, 0.024),
    strike('glass', D5 * 2.68, 0.023, 0.012),
    strike('tap', D4, 0.11, 0.044, 0.036),
    strike('felt', A3, 0.063, 0.075, 0.036)
  ],
  open: [strike('felt', D4, 0.118, 0.204, 0, -0.12), ...chime(A4, 0.079, 0.27, 0.049, 0.23)],
  close: [strike('glass', A4, 0.08, 0.168, 0, 0.1), strike('felt', D4, 0.1, 0.202, 0.039, -0.06)],
  navigate: [strike('felt', Fs4, 0.112, 0.155), strike('glass', B4, 0.062, 0.173, 0.031, 0.12)],
  book: [
    strike('felt', A3, 0.124, 0.46, 0, -0.12),
    strike('felt', D4, 0.095, 0.4, 0.018, 0.14),
    strike('glass', Fs4, 0.082, 0.36, 0.072, -0.21),
    ...chime(E5, 0.058, 0.417, 0.177, 0.28),
    strike('felt', A4, 0.066, 0.43, 0.184, 0.05)
  ],
  save: [strike('felt', Fs4, 0.115, 0.23, 0, -0.1), ...chime(D5, 0.085, 0.373, 0.081, 0.21)],
  remove: [strike('felt', E4, 0.108, 0.16), strike('felt', A3, 0.105, 0.2, 0.06)],
  success: [
    strike('felt', D4, 0.11, 0.32, 0, -0.15),
    strike('glass', A4, 0.086, 0.26, 0.054, 0.14),
    ...chime(Fs5, 0.058, 0.382, 0.148, -0.25),
    strike('felt', D5, 0.05, 0.32, 0.142, 0.22)
  ],
  complete: [
    strike('felt', D4, 0.13, 0.48, 0, -0.15),
    strike('felt', A4, 0.095, 0.385, 0.028, 0.17),
    strike('glass', B4, 0.073, 0.31, 0.124, -0.2),
    ...chime(Fs5, 0.06, 0.394, 0.216, 0.28),
    ...chime(D5, 0.085, 0.475, 0.392, -0.22),
    strike('glass', A5, 0.033, 0.455, 0.401, 0.25)
  ],
  error: [
    strike('felt', D4, 0.12, 0.2),
    strike('tap', E4, 0.045, 0.13, 0.014),
    strike('felt', A3, 0.134, 0.255, 0.143)
  ]
};
