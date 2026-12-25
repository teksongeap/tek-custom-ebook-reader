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
import { createVoice, renderSoundBuffer, scheduleVoice, soundLeadTime } from './sound-voice.ts';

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
  sources: Set<AudioScheduledSourceNode>;
}

/** Small, offline sound palette. The context is created only from a user gesture. */
export class SoundEngine {
  private context: AudioContext | undefined;
  private master: GainNode | undefined;
  private buffers = new Map<SoundCue, AudioBuffer | Promise<AudioBuffer | undefined>>();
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
        // A dropdown's shortest attack lasts under 2 ms. Render it ahead of
        // layout so the audio thread always gets the complete attack from silence.
        // The master still applies the user's volume at playback time.
        if (typeof OfflineAudioContext !== 'undefined') {
          for (const cue of ['click', 'toggle', 'navigate', 'open', 'close'] as const) {
            const pending = renderSoundBuffer(interfaceSounds[cue], this.context.sampleRate).catch(
              () => undefined
            );
            this.buffers.set(cue, pending);
            void pending.then((buffer) => {
              if (this.disposed) return;
              if (buffer) this.buffers.set(cue, buffer);
              else this.buffers.delete(cue);
            });
          }
        }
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
          this.render(next.cue, next.pageStyle);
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
      const group = this.render(cue, this.pageSoundStyle, duration);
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
    this.buffers.clear();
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

  private render(cue: SoundCue, pageStyle: PageSoundStyle, shelfDuration?: number) {
    const context = this.context!;
    const score =
      cue === 'page'
        ? getPageSoundVoices(pageStyle)
        : cue === 'collapse' || cue === 'expand'
          ? getShelfSoundVoices(cue, shelfDuration)
          : interfaceSounds[cue];
    if (cue === 'toggle' || cue === 'navigate') {
      for (const group of this.playing) if (group.cue === cue) this.release(group);
    }
    // The menu chimes outlast the click cooldown. Fade the previous state
    // before the next attack, including when a pending render is still loading.
    if (cue === 'open' || cue === 'close') {
      for (const group of this.playing) {
        if (group.cue === 'open' || group.cue === 'close') this.release(group);
      }
    }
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
    const track = (source: AudioScheduledSourceNode, disconnect: () => void) => {
      group.sources.add(source);
      source.onended = () => {
        disconnect();
        group.sources.delete(source);
        if (!group.sources.size) {
          group.output.disconnect();
          this.playing.delete(group);
        }
      };
    };
    const start = (buffer?: AudioBuffer) => {
      if (buffer) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(group.output);
        track(source, () => source.disconnect());
        source.start();
        return;
      }
      // Choose a common start after potentially slow waveform creation.
      const voices = score.map((voice) => createVoice(context, group.output, voice));
      const at = context.currentTime + soundLeadTime;
      voices.forEach((nodes, index) => {
        track(nodes.source, nodes.disconnect);
        scheduleVoice(nodes, score[index], at);
      });
    };
    const buffer = this.buffers.get(cue);
    if (buffer instanceof Promise) {
      const requestedAt = performance.now();
      void buffer
        .then((result) => {
          if (!this.playing.has(group)) return;
          if (
            !this.isVisible() ||
            context.state !== 'running' ||
            performance.now() - requestedAt > 200
          )
            return this.release(group);
          start(result);
        })
        .catch(() => this.release(group));
    } else start(buffer);
    return group;
  }
}
