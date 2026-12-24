/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { map } from 'rxjs';
import samples from './font-samples.json';
import { writableStringLocalStorageSubject } from './internal/writable-string-local-storage-subject';

export const sampleLanguage = writableStringLocalStorageSubject()('fontSampleLanguage', 'ja');
export const fontSample = sampleLanguage.pipe(
  map((language) => samples.find((sample) => sample.value === language) ?? samples[0])
);
