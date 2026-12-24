/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { isNodeGaiji } from './is-node-gaiji';

type SegmenterConstructor = new (
  locale: string | string[] | undefined,
  options: { granularity: 'grapheme' }
) => {
  segment: (input: string) => Iterable<{ segment: string }>;
};

const intlSegmenter = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter
  ? new (Intl as unknown as { Segmenter: SegmenterConstructor }).Segmenter(undefined, {
      granularity: 'grapheme'
    })
  : undefined;
const readingUnitRegex = /[\p{Letter}\p{Mark}\p{Number}\p{Radical}\p{Unified_Ideograph}]/u;
const japaneseReadingMarkRegex = /[○◯々〻ー]/u;

export function getCharacterCount(node: Node) {
  return isNodeGaiji(node) ? 1 : getRawCharacterCount(node);
}

function getRawCharacterCount(node: Node) {
  const text = node.textContent?.normalize('NFC');
  if (!text) return 0;

  let count = 0;
  if (intlSegmenter) {
    for (const { segment } of intlSegmenter.segment(text)) {
      if (isReadingUnit(segment)) count++;
    }
  } else {
    for (const character of text) {
      if (isReadingUnit(character)) count++;
    }
  }
  return count;
}

function isReadingUnit(segment: string) {
  return readingUnitRegex.test(segment) || japaneseReadingMarkRegex.test(segment);
}
