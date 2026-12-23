/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

import {
  getPageSoundVoices,
  defaultPageSoundStyle,
  normalizePageSoundStyle,
  type PageSoundStyle
} from './page-sounds.ts';
import {
  createPageMotionSound,
  silentPageMotion,
  type PageMotionSound
} from './page-motion-sound.ts';
import { getShelfSoundVoices } from './collapse-sound.ts';
import { createCarouselMotion, loadCarouselBuffer, type CarouselMotion } from './carousel-sound.ts';
import { interfaceSounds } from './interface-sounds.ts';
import { createVoice, type SoundPoint } from './sound-voice.ts';

export type SoundCue =
  | 'click'
  | 'grab'
  | 'drop'
  | 'collapse'
  | 'expand'
  | 'compact'
  | 'toggle'
  | 'trackerStart'
  | 'trackerPause'
  | 'open'
  | 'close'
  | 'navigate'
  | 'book'
  | 'page'
  | 'save'
  | 'remove'
  | 'success'
  | 'complete'
  | 'error';

const priority: Record<SoundCue, number> = {
  click: 0,
  grab: 1,
  drop: 2,
  collapse: 2,
  expand: 2,
  compact: 2,
  toggle: 1,
  trackerStart: 4,
  trackerPause: 4,
  navigate: 2,
  open: 3,
  close: 3,
  book: 4,
  page: 4,
  save: 5,
  remove: 5,
  success: 6,
  complete: 7,
  error: 8
};

interface PlayingCue {
  cue: SoundCue;
  output: GainNode;
  sources: Set<OscillatorNode>;
}

/** Small, offline sound palette. The context is created only from a user gesture. */
export class SoundEngine {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private playing = new Set<PlayingCue>();
  private enabled = true;
  private volume = 0.4;
  private pageTurns = true;
  private pageSoundStyle: PageSoundStyle = defaultPageSoundStyle;
  private pending: { cue: SoundCue; pageStyle: PageSoundStyle } | undefined;
  private lastPlayed = -Infinity;
  private lastPriority = -1;
  private lastCue: SoundCue | undefined;
  private resuming: Promise<void> | undefined;
  private generation = 0;
  private disposed = false;
  private instantCarousel?: CarouselMotion;
  private pageMotions = new Set<PageMotionSound>();

  constructor(
    private createContext: () => AudioContext | undefined,
    private isVisible: () => boolean = () => true,
    private loadCarousel = loadCarouselBuffer
  ) {}

  configure(
    enabled: boolean,
    volume: number,
    pageTurns: boolean,
    pageStyle: PageSoundStyle = defaultPageSoundStyle
  ) {
    this.enabled = enabled;
    this.volume = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.4;
    this.pageTurns = pageTurns;
    this.pageSoundStyle = normalizePageSoundStyle(pageStyle);
    if (!enabled || this.volume === 0) this.stop();
    if (!pageTurns) {
      for (const motion of this.pageMotions) motion.cancel();
      for (const group of this.playing) if (group.cue === 'page') this.release(group);
    }
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(this.volume * 0.6, this.context.currentTime, 0.015);
    }
  }

  unlock() {
    if (this.disposed || !this.enabled || !this.volume || !this.isVisible()) return;
    try {
      if (!this.context) {
        this.context = this.createContext();
        if (!this.context) return;
        this.master = this.context.createGain();
        this.master.gain.value = this.volume * 0.6;
        this.master.connect(this.context.destination);
      }
      if (this.context.state !== 'running' && this.context.state !== 'closed' && !this.resuming) {
        this.resuming = this.context
          .resume()
          .catch(() => {})
          .finally(() => {
            this.resuming = undefined;
          });
      }
    } catch (_) {
      // Audio is decoration; unsupported or blocked audio must never interrupt reading.
    }
  }

  /** Settings previews play in isolation, even when comparing long cues quickly. */
  preview(cue: SoundCue, pageStyle: PageSoundStyle = this.pageSoundStyle) {
    this.stop();
    this.unlock();
    this.play(cue, pageStyle);
  }

  play(cue: SoundCue, pageStyle: PageSoundStyle = this.pageSoundStyle) {
    if (
      this.disposed ||
      !this.enabled ||
      !this.volume ||
      !this.isVisible() ||
      !this.context ||
      (cue === 'page' && !this.pageTurns)
    )
      return;

    if (this.context.state !== 'running') {
      // The first keyboard click can arrive before the gesture's resume has settled.
      // Discard slow unlocks instead of surprising the reader with delayed audio.
      const requestedAt = performance.now();
      const generation = this.generation;
      void this.resuming?.then(() => {
        if (generation === this.generation && performance.now() - requestedAt < 200)
          this.play(cue, pageStyle);
      });
      return;
    }

    // A menu opening or save replaces its ordinary click in the same interaction.
    if (this.pending) {
      if (priority[cue] > priority[this.pending.cue]) this.pending = { cue, pageStyle };
      return;
    }
    this.pending = { cue, pageStyle };
    queueMicrotask(() => {
      const next = this.pending;
      this.pending = undefined;
      if (
        !next ||
        !this.context ||
        this.context.state !== 'running' ||
        !this.enabled ||
        !this.volume ||
        !this.isVisible() ||
        (next.cue === 'page' && !this.pageTurns)
      )
        return;
      const now = this.context.currentTime;
      if (now - this.lastPlayed < 0.07) {
        const nextDragGesture = this.lastCue === 'drop' && next.cue === 'grab';
        const nextPage = this.lastCue === 'page' && next.cue === 'page';
        const trackerReversed =
          (this.lastCue === 'trackerStart' && next.cue === 'trackerPause') ||
          (this.lastCue === 'trackerPause' && next.cue === 'trackerStart');
        if (
          !nextDragGesture &&
          !nextPage &&
          !trackerReversed &&
          priority[next.cue] <= this.lastPriority
        )
          return;
        for (const group of this.playing) this.release(group);
      }
      this.lastPlayed = now;
      this.lastPriority = priority[next.cue];
      this.lastCue = next.cue;
      try {
        if (next.cue === 'page' && next.pageStyle === 'reel') {
          this.instantCarousel ??= this.startCarousel(true);
          this.instantCarousel.advance();
        } else {
          this.render(next.cue, now + 0.005, next.pageStyle);
        }
      } catch (_) {
        // A device disconnect or browser interruption should remain silent.
        this.stop();
      }
    });
  }

  hush() {
    this.stop();
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
  }

  beginPageMotion(pageStyle: PageSoundStyle = this.pageSoundStyle): PageMotionSound {
    if (
      this.disposed ||
      !this.enabled ||
      !this.volume ||
      !this.pageTurns ||
      !this.isVisible() ||
      !this.context ||
      !this.master ||
      this.context.state !== 'running'
    )
      return silentPageMotion;
    for (const previous of this.pageMotions) previous.cancel();
    if (pageStyle === 'reel') return this.startCarousel(false);
    let motion: PageMotionSound = silentPageMotion;
    motion = createPageMotionSound(
      this.context,
      this.master,
      pageStyle,
      () => this.enabled && !!this.volume && this.pageTurns && this.isVisible(),
      () => this.pageMotions.delete(motion)
    );
    if (motion !== silentPageMotion) this.pageMotions.add(motion);
    return motion;
  }

  private startCarousel(instant: boolean) {
    const context = this.context!;
    const carousel = createCarouselMotion(
      context,
      this.master!,
      this.loadCarousel(context),
      () => this.enabled && !!this.volume && this.pageTurns && this.isVisible(),
      () => {
        this.pageMotions.delete(carousel);
        if (this.instantCarousel === carousel) this.instantCarousel = undefined;
      },
      instant
    );
    this.pageMotions.add(carousel);
    return carousel;
  }

  beginShelfMotion(cue: 'collapse' | 'expand', duration: number) {
    for (const group of this.playing) {
      if (group.cue === 'collapse' || group.cue === 'expand') this.release(group);
    }
    if (
      this.disposed ||
      !this.enabled ||
      !this.volume ||
      !this.isVisible() ||
      this.context?.state !== 'running' ||
      !this.master
    )
      return;

    try {
      const group = this.render(
        cue,
        this.context.currentTime + 0.005,
        this.pageSoundStyle,
        duration
      );
      return () => {
        if (this.playing.has(group)) this.release(group);
      };
    } catch (_) {
      this.stop();
      return undefined;
    }
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.master?.disconnect();
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {});
    this.context = undefined;
    this.master = undefined;
  }

  private stop() {
    for (const motion of this.pageMotions) motion.cancel();
    this.lastPlayed = -Infinity;
    this.generation += 1;
    this.pending = undefined;
    for (const group of this.playing) this.release(group);
  }

  private release(group: PlayingCue) {
    this.playing.delete(group);
    if (!group.sources.size) {
      group.output.disconnect();
      return;
    }
    // Fade independently of the notes' automation, including notes scheduled
    // to start later. Stopping a live oscillator mid-cycle produces a click.
    const now = this.context!.currentTime;
    const end = now + 0.005;
    group.output.gain.setValueAtTime(1, now);
    group.output.gain.linearRampToValueAtTime(0, end);
    for (const source of group.sources) {
      try {
        source.stop(end);
      } catch (_) {
        // The device may already have ended this source.
      }
    }
  }

  private render(cue: SoundCue, at: number, pageStyle: PageSoundStyle, shelfDuration?: number) {
    const context = this.context!;
    const score =
      cue === 'page'
        ? getPageSoundVoices(pageStyle)
        : cue === 'collapse' || cue === 'expand'
          ? getShelfSoundVoices(cue, shelfDuration)
          : interfaceSounds[cue];
    let count = score.length;
    for (const group of this.playing) count += group.sources.size;
    // Keep the newest gesture audible even while a chord is ringing out.
    for (const group of this.playing) {
      if (count <= 12) break;
      count -= group.sources.size;
      this.release(group);
    }

    const group: PlayingCue = { cue, output: context.createGain(), sources: new Set() };
    group.output.connect(this.master!);
    this.playing.add(group);
    for (const voice of score) {
      const start = at + voice.offset;
      const { source, gain, pan, disconnect } = createVoice(context, group.output, voice);
      this.automate(source.frequency, voice.frequency, start);
      this.automate(gain.gain, voice.gain, start);
      if (pan && voice.pan) this.automate(pan.pan, voice.pan, start);
      source.onended = () => {
        disconnect();
        group.sources.delete(source);
        if (!group.sources.size) {
          group.output.disconnect();
          this.playing.delete(group);
        }
      };
      source.start(start);
      group.sources.add(source);
      source.stop(start + voice.duration + 0.005);
    }
    return group;
  }

  private automate(parameter: AudioParam, points: SoundPoint[], at: number) {
    points.forEach((point, index) => {
      const time = at + point.time;
      if (index === 0) parameter.setValueAtTime(point.value, time);
      else if (point.curve === 'exponential')
        parameter.exponentialRampToValueAtTime(point.value, time);
      else parameter.linearRampToValueAtTime(point.value, time);
    });
  }
}
