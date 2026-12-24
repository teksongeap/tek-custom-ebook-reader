/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import coverage from '$lib/assets/fonts/previews/coverage.json';
import type samples from '$lib/data/font-samples.json';
import { getReaderFontFamilyCssValue } from './reader-typography';

type Sample = (typeof samples)[number];
export type PreviewRole = 'primary' | 'secondary' | 'upload';
type Coverage = 'full' | 'partial' | 'fallback' | 'unknown';

const bundled = new Map(Object.entries(coverage));

function classify(text: string, supports: (character: string) => boolean): Coverage {
  let missing = false;
  let hasLetters = false;
  for (const character of new Set(text)) {
    if (/\s/u.test(character)) continue;
    if (!supports(character)) missing = true;
    else if (/\p{Letter}/u.test(character)) hasLetters = true;
    if (missing && hasLetters) return 'partial';
  }
  return missing ? 'fallback' : 'full';
}

export function checkFontCoverage(
  name: string,
  sample: Sample,
  role: PreviewRole
): Coverage | Promise<Coverage> {
  const text =
    role === 'upload'
      ? sample.opening
      : sample.word +
        (role === 'secondary' ? sample.chapter : sample.swatch + sample.opening + sample.closing);
  // Generated from the full faces. The tiny menu subsets only contain sample words.
  const characters = bundled.get(name);
  if (characters !== undefined) return classify(text, (char) => characters.includes(char));
  if (typeof document === 'undefined') return 'unknown';
  return measureCoverage(name, text, sample.value);
}

async function measureCoverage(name: string, text: string, language: string): Promise<Coverage> {
  // FontFaceSet.check alone can't distinguish an installed font from system fallback.
  // Insert a private three-em fallback before the system gets to choose one.
  const family = getReaderFontFamilyCssValue(name);
  const probe = '"Reader Coverage Probe"';
  const size = 32;
  try {
    const [faces] = await Promise.all([
      document.fonts.load(`${size}px ${probe}`, text),
      document.fonts.load(`${size}px ${family}`, text)
    ]);
    if (!faces.length) return 'unknown';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    canvas.lang = language;
    const context = canvas.getContext('2d');
    if (!context) return 'unknown';
    context.font = `${size}px ${family}, ${probe}`;
    return classify(text, (char) => context.measureText(char).width < size * 2.5);
  } catch {
    return 'unknown';
  }
}
