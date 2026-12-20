/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import { readable } from 'svelte/store';
import { observeDictionaryPopups } from '../dictionary-popups';
import type { BooksDbStatistic } from '$lib/data/database/books-db/versions/books-db';
import { writableSubject } from '$lib/functions/svelte/store';

export const isTrackerMenuOpen$ = writableSubject<boolean>(false);

export const isTrackerPaused$ = writableSubject<boolean>(true);

export enum TrackerAutoPause {
  OFF = 'off',
  MODERATE = 'moderate',
  STRICT = 'strict'
}

export const maxTrackerIdleMinutes = 12 * 60;

export function dictionaryVisibility(doc: Document, mode: TrackerAutoPause, enabled: boolean) {
  return readable(false, (set) => {
    if (mode === TrackerAutoPause.OFF || !enabled) return;
    return observeDictionaryPopups(doc, set);
  });
}

export function shouldPauseTracker(
  mode: TrackerAutoPause,
  hidden: boolean,
  focused: boolean,
  dictionaryVisible: boolean
) {
  return (
    mode !== TrackerAutoPause.OFF &&
    (hidden || dictionaryVisible || (mode === TrackerAutoPause.STRICT && !focused))
  );
}

export function reachedSkipThreshold(change: number, forward: number, backward: number) {
  return (forward > 0 && change >= forward) || (backward > 0 && change <= -backward);
}

export enum TrackerSkipThresholdAction {
  IGNORE = 'ignore',
  PAUSE = 'pause'
}

export enum ReadingGoalFrequency {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly'
}

export interface TrackingHistory {
  id: number;
  dateKey: string;
  dateTimeKey: string;
  timeDiff: number;
  characterDiff: number;
  saved: boolean;
}

export function getDefaultStatistic(title: string, dateKey: string): BooksDbStatistic {
  return {
    title,
    dateKey,
    charactersRead: 0,
    readingTime: 0,
    minReadingSpeed: 0,
    altMinReadingSpeed: 0,
    lastReadingSpeed: 0,
    maxReadingSpeed: 0,
    lastStatisticModified: Date.now()
  };
}
