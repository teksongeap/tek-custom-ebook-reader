/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { notes, strike, voice, type SoundVoice } from './sound-voice.ts';

export type PageSoundStyle = 'gather' | 'current' | 'ribbon' | 'fold' | 'scan' | 'reel';

export const defaultPageSoundStyle: PageSoundStyle = 'fold';

export const gatherLandingTime = 0.085;

export const pageSoundOptions: { id: PageSoundStyle; label: string; description: string }[] = [
  { id: 'fold', label: 'A · Fold', description: 'A soft dip and a higher answering tone' },
  {
    id: 'gather',
    label: 'B · Swell',
    description: 'A gentle swell that settles on a low note'
  },
  { id: 'ribbon', label: 'C · Ribbon', description: 'Two tones gliding across the stereo field' },
  { id: 'scan', label: 'D · Scan', description: 'Four overlapping notes rising in sequence' },
  // Keep the saved preference when upgrading from Reel.
  { id: 'reel', label: 'E · Carousel', description: 'A slide projector advances with a soft click' }
];

export function normalizePageSoundStyle(value: unknown): PageSoundStyle {
  if (value === 'current') return 'gather';
  return pageSoundOptions.find((option) => option.id === value)?.id ?? defaultPageSoundStyle;
}

const { D4: root, Fs4: third, A4: fifth, D5: octave } = notes;

/** Instant turns and animation-driven turns share the same curves. */
export function getPageSoundVoices(style: PageSoundStyle): SoundVoice[] {
  switch (style) {
    case 'reel':
      return []; // Carousel plays a sampled slide change.
    case 'current':
    case 'gather':
      return [
        voice('felt', fifth, [
          { time: 0, value: 0 },
          { time: 0.025, value: 0.012 },
          { time: 0.06, value: 0.055 },
          { time: gatherLandingTime, value: 0.078 },
          { time: 0.126, value: 0.032, curve: 'exponential' },
          { time: 0.215, value: 0.0003, curve: 'exponential' },
          { time: 0.22, value: 0 }
        ]),
        strike('felt', root, 0.103, 0.127, gatherLandingTime - 0.006),
        strike('glass', octave, 0.029, 0.116, gatherLandingTime + 0.008, 0.1)
      ];
    case 'ribbon': {
      const sweep = [
        { time: 0, value: -0.46 },
        { time: 0.098, value: 0.08 },
        { time: 0.19, value: 0.46 }
      ];
      return [
        voice(
          'felt',
          [
            { time: 0, value: third },
            { time: 0.046, value: 381 },
            { time: 0.122, value: 432 },
            { time: 0.18, value: fifth }
          ],
          [
            { time: 0, value: 0 },
            { time: 0.016, value: 0.031 },
            { time: 0.053, value: 0.087 },
            { time: 0.11, value: 0.067 },
            { time: 0.17, value: 0.008 },
            { time: 0.19, value: 0 }
          ],
          0,
          sweep
        ),
        voice(
          'glass',
          [
            { time: 0, value: octave },
            { time: 0.12, value: notes.E5 }
          ],
          [
            { time: 0, value: 0 },
            { time: 0.058, value: 0.036 },
            { time: 0.11, value: 0.017 },
            { time: 0.16, value: 0 }
          ],
          0.023,
          sweep
        )
      ];
    }
    case 'fold':
      return [
        voice(
          'felt',
          [
            { time: 0, value: third },
            { time: 0.05, value: 314 },
            { time: 0.072, value: 311 },
            { time: 0.135, value: third }
          ],
          [
            { time: 0, value: 0 },
            { time: 0.009, value: 0.04 },
            { time: 0.022, value: 0.082 },
            { time: 0.069, value: 0.043 },
            { time: 0.118, value: 0.067 },
            { time: 0.149, value: 0.029 },
            { time: 0.196, value: 0.001, curve: 'exponential' },
            { time: 0.2, value: 0 }
          ]
        ),
        strike('glass', octave, 0.045, 0.155, 0.071, 0.16)
      ];
    case 'scan':
      return [root, third, fifth, octave].map((frequency, index) =>
        strike(
          'glass',
          frequency,
          0.081 - index * 0.006,
          0.136,
          index * 0.039,
          -0.27 + index * 0.18
        )
      );
  }
}
