// Gentle sounds, made on the spot with the Web Audio API, so there are no sound files to download.
// Kept quiet and short: a soft tock for a move, a swish for turning cards over or dealing, a low
// bump for a move that isn't allowed, a little tune for a win, and Veg Patch's pop (a line picked) and
// soft bang (a line that explodes). Switched off in Settings.

export type SoundName = 'place' | 'flip' | 'deal' | 'nope' | 'win' | 'pop' | 'burst' | 'peck' | 'hot';

/** Overall loudness, 0 to 1. Every sound is well below this. */
const VOLUME = 0.4;

interface Audio {
  readonly ctx: AudioContext;
  readonly out: GainNode;
  readonly noise: AudioBuffer;
}

let audio: Audio | null = null;
let enabled = true;

export function setSoundOn(on: boolean): void {
  enabled = on;
}

/** The audio graph, made the first time a sound plays (browsers allow that only after a tap). */
function ready(): Audio | null {
  if (!enabled) {
    return null;
  }
  if (!audio) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) {
      return null;
    }
    try {
      const ctx = new Context();
      const out = ctx.createGain();
      out.gain.value = VOLUME;
      out.connect(ctx.destination);
      audio = { ctx, out, noise: makeNoise(ctx) };
    } catch {
      return null;
    }
  }
  if (audio.ctx.state === 'suspended') {
    void audio.ctx.resume();
  }
  return audio;
}

/** Half a second of soft random hiss, the raw material of the swishes. */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate / 2), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** A gain that rises quickly to `peak` at `start` and dies away over `length` seconds. */
function envelope(a: Audio, start: number, length: number, peak: number): GainNode {
  const gain = a.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(a.out);
  return gain;
}

/** One note, gliding from `from` to `to` Hz. */
function tone(a: Audio, delay: number, length: number, peak: number, from: number, to: number, type: OscillatorType): void {
  const start = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  osc.connect(envelope(a, start, length, peak));
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** A short brush of hiss around `pitch` Hz, like a card sliding. */
function swish(a: Audio, delay: number, length: number, peak: number, pitch: number): void {
  const start = a.ctx.currentTime + delay;
  const source = a.ctx.createBufferSource();
  source.buffer = a.noise;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = 0.9;
  source.connect(filter).connect(envelope(a, start, length, peak));
  source.start(start, Math.random() * 0.3);
  source.stop(start + length + 0.02);
}

/** C major, rising: C5 E5 G5 C6. */
const WIN_NOTES = [523.25, 659.25, 783.99, 1046.5];

export function playSound(name: SoundName): void {
  const a = ready();
  if (!a) {
    return;
  }
  switch (name) {
    case 'place':
      swish(a, 0, 0.05, 0.35, 2400);
      tone(a, 0, 0.08, 0.3, 330, 220, 'sine');
      break;
    case 'flip':
      swish(a, 0, 0.09, 0.3, 3800);
      break;
    case 'deal':
      for (let i = 0; i < 6; i++) {
        swish(a, i * 0.055, 0.07, 0.28, 3200 + (i % 3) * 400);
      }
      break;
    case 'nope':
      tone(a, 0, 0.16, 0.35, 190, 130, 'triangle');
      break;
    case 'win':
      WIN_NOTES.forEach((note, i) => tone(a, i * 0.13, 0.45, 0.22, note, note, 'triangle'));
      tone(a, WIN_NOTES.length * 0.13, 0.9, 0.18, WIN_NOTES[3], WIN_NOTES[3], 'sine');
      break;
    case 'pop':
      tone(a, 0, 0.09, 0.26, 520, 980, 'sine');
      tone(a, 0.035, 0.08, 0.16, 880, 1320, 'sine');
      break;
    case 'burst':
      swish(a, 0, 0.32, 0.42, 700);
      tone(a, 0, 0.26, 0.38, 180, 55, 'sine');
      tone(a, 0.02, 0.1, 0.2, 620, 1100, 'sine');
      break;
    case 'peck':
      tone(a, 0, 0.035, 0.1, 2200, 1500, 'triangle');
      break;
    case 'hot':
      swish(a, 0, 0.35, 0.3, 2600);
      tone(a, 0, 0.3, 0.22, 330, 990, 'triangle');
      tone(a, 0.08, 0.25, 0.12, 660, 1320, 'sine');
      break;
  }
}
