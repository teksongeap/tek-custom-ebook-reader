/**
 * @license BSD-3-Clause
 * Copyright (c) 2026, ッツ Reader Authors
 * All rights reserved.
 */

// Shared D major pitch palette, in Hz.
export const notes = {
  A3: 220,
  D4: 293.665,
  E4: 329.628,
  Fs4: 369.994,
  A4: 440,
  B4: 493.883,
  D5: 587.33,
  E5: 659.255,
  Fs5: 739.989,
  A5: 880
};

// Relative strengths of the fundamental and its overtones. Keep the high end
// sparse so even the shortest taps have a rounded edge on headphones.
const spectra = {
  felt: [1, 0.21, 0.075, 0.029, 0.009],
  glass: [1, 0.06, 0.11, 0.016, 0.024],
  tap: [1, 0.36, 0.21, 0.12, 0.065, 0.028, 0.01]
};
type Timbre = keyof typeof spectra;
const waves = new WeakMap<BaseAudioContext, Partial<Record<Timbre, PeriodicWave>>>();

export interface SoundPoint {
  time: number;
  value: number;
  curve?: 'exponential';
}

export interface SoundVoice {
  timbre: Timbre;
  frequency: SoundPoint[];
  gain: SoundPoint[];
  pan?: SoundPoint[];
  offset: number;
  duration: number;
}

export function voice(
  timbre: Timbre,
  frequency: number | SoundPoint[],
  gain: SoundPoint[],
  offset = 0,
  pan?: SoundPoint[]
): SoundVoice {
  return {
    timbre,
    frequency: typeof frequency === 'number' ? [{ time: 0, value: frequency }] : frequency,
    gain,
    offset,
    duration: gain[gain.length - 1].time,
    pan
  };
}

/** Round the attack, then let the initial strike fall away faster than the ring. */
export function strike(
  timbre: Timbre,
  frequency: number,
  level: number,
  duration: number,
  offset = 0,
  pan = 0
) {
  const attack = Math.min(duration * 0.12, timbre === 'glass' ? 0.012 : 0.008);
  const gain: SoundPoint[] = [
    { time: 0, value: 0 },
    { time: attack * 0.25, value: level * 0.15 },
    { time: attack * 0.75, value: level * 0.85 },
    { time: attack, value: level },
    { time: duration * 0.25, value: level * 0.55, curve: 'exponential' },
    { time: duration * 0.7, value: level * 0.094, curve: 'exponential' },
    { time: duration * 0.96, value: level * 0.002, curve: 'exponential' },
    { time: duration, value: 0 }
  ];
  return voice(timbre, frequency, gain, offset, pan ? [{ time: 0, value: pan }] : undefined);
}

/** Use the same instrument and stereo routing for previews and live gestures. */
export function createVoice(context: BaseAudioContext, destination: AudioNode, score: SoundVoice) {
  const bank = waves.get(context) ?? {};
  const { timbre } = score;
  if (!bank[timbre]) {
    const partials = new Float32Array([0, ...spectra[timbre]]);
    bank[timbre] = context.createPeriodicWave(new Float32Array(partials.length), partials);
    waves.set(context, bank);
  }
  const source = context.createOscillator();
  source.setPeriodicWave(bank[timbre]);
  source.frequency.value = score.frequency[0].value;
  const gain = context.createGain();
  gain.gain.value = 0;
  const pan = score.pan && context.createStereoPanner?.();
  source.connect(gain);
  if (pan && score.pan) {
    pan.pan.value = score.pan[0].value;
    gain.connect(pan);
    pan.connect(destination);
  } else gain.connect(destination);
  const disconnect = () => {
    source.disconnect();
    gain.disconnect();
    pan?.disconnect();
  };
  return { source, gain, pan, disconnect };
}

function automate(parameter: AudioParam, points: SoundPoint[], at: number) {
  points.forEach((point, index) => {
    const time = at + point.time;
    if (index === 0) parameter.setValueAtTime(point.value, time);
    else if (point.curve === 'exponential')
      parameter.exponentialRampToValueAtTime(point.value, time);
    else parameter.linearRampToValueAtTime(point.value, time);
  });
}

// Keep the same scheduling lead in both paths, including fractional sample offsets.
export const soundLeadTime = 0.005;

/** Both live and offline playback use the authored curves and offsets. */
export function scheduleVoice(
  { source, gain, pan }: ReturnType<typeof createVoice>,
  voice: SoundVoice,
  at: number
) {
  const start = at + voice.offset;
  automate(source.frequency, voice.frequency, start);
  automate(gain.gain, voice.gain, start);
  if (pan && voice.pan) automate(pan.pan, voice.pan, start);
  source.start(start);
  source.stop(start + voice.duration + 0.005);
}

export async function renderSoundBuffer(score: SoundVoice[], sampleRate: number) {
  const duration = soundLeadTime + Math.max(...score.map((voice) => voice.offset + voice.duration));
  const context = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  for (const voice of score) {
    scheduleVoice(createVoice(context, context.destination, voice), voice, soundLeadTime);
  }
  return context.startRendering();
}
