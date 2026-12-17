// Original BCRYPTO Christmas theme, synthesized locally with Web Audio.
// No external recording, copyrighted melody, or streaming dependency is used.

type MusicEngine = {
  context: AudioContext;
  master: GainNode;
  timer: number | null;
  stopped: boolean;
};

let engine: MusicEngine | null = null;

const BPM = 72;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const LOOP = BAR * 4;
const VOLUME = 0.2;

// Original four-bar harmonic bed in G major, with a newly written bell motif.
const chords = [
  [55, 59, 62, 67], // G
  [50, 54, 57, 62], // D
  [52, 55, 59, 64], // Em
  [48, 52, 55, 60], // C
];

const melody: Array<[number, number, number]> = [
  [0, 79, 0.72], [1, 74, 0.52], [2, 71, 0.65], [3, 74, 0.5],
  [4, 78, 0.7], [5, 74, 0.48], [6, 69, 0.72], [7, 74, 0.48],
  [8, 76, 0.7], [9, 71, 0.5], [10, 67, 0.72], [11, 71, 0.48],
  [12, 72, 0.7], [13, 69, 0.5], [14, 67, 0.72], [15, 71, 0.5],
];

function frequency(note: number) {
  return 440 * Math.pow(2, (note - 69) / 12);
}

function envelope(gain: GainNode, at: number, peak: number, attack: number, decay: number, release: number) {
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.42), at + attack + decay);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay + release);
}

function pianoNote(ctx: AudioContext, destination: AudioNode, note: number, at: number, duration: number, volume: number) {
  const fundamental = frequency(note);
  const voice = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(3600, at);
  tone.Q.value = 0.55;
  voice.connect(tone).connect(destination);
  envelope(voice, at, volume, 0.012, 0.22, duration);

  [1, 2, 3].forEach((partial, index) => {
    const oscillator = ctx.createOscillator();
    const partialGain = ctx.createGain();
    oscillator.type = index === 0 ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(fundamental * partial, at);
    partialGain.gain.value = index === 0 ? 0.72 : index === 1 ? 0.2 : 0.055;
    oscillator.connect(partialGain).connect(voice);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.28);
  });
}

function bellNote(ctx: AudioContext, destination: AudioNode, note: number, at: number, volume: number) {
  const fundamental = frequency(note);
  const voice = ctx.createGain();
  envelope(voice, at, volume, 0.004, 0.12, 1.65);
  voice.connect(destination);

  [1, 2.01, 2.72, 4.08].forEach((partial, index) => {
    const oscillator = ctx.createOscillator();
    const partialGain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(fundamental * partial, at);
    partialGain.gain.value = [0.8, 0.24, 0.1, 0.035][index] ?? 0;
    oscillator.connect(partialGain).connect(voice);
    oscillator.start(at);
    oscillator.stop(at + 1.95);
  });
}

function stringChord(ctx: AudioContext, destination: AudioNode, notes: number[], at: number) {
  const pad = ctx.createGain();
  pad.gain.setValueAtTime(0.0001, at);
  pad.gain.linearRampToValueAtTime(0.012, at + 0.65);
  pad.gain.setValueAtTime(0.009, at + BAR - 0.55);
  pad.gain.linearRampToValueAtTime(0.0001, at + BAR);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1250;
  pad.connect(filter).connect(destination);

  notes.slice(0, 3).forEach((note, index) => {
    const oscillator = ctx.createOscillator();
    const partialGain = ctx.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(frequency(note + 12), at);
    oscillator.detune.value = index === 0 ? -4 : index === 2 ? 4 : 0;
    partialGain.gain.value = 0.12;
    oscillator.connect(partialGain).connect(pad);
    oscillator.start(at);
    oscillator.stop(at + BAR + 0.03);
  });
}

function scheduleLoop(current: MusicEngine, startAt: number) {
  const { context, master } = current;
  chords.forEach((chord, barIndex) => {
    const barAt = startAt + barIndex * BAR;
    stringChord(context, master, chord, barAt);
    // Soft broken-chord piano, leaving space between phrases.
    [0, 1.5, 2.5].forEach((beat, index) => {
      const note = (chord[(index + barIndex) % chord.length] ?? 0) + 12;
      pianoNote(context, master, note, barAt + beat * BEAT, 0.24, 0.022);
    });
  });

  melody.forEach(([beat, note, length], index) => {
    const at = startAt + beat * BEAT;
    if (index % 2 === 0) bellNote(context, master, note, at, 0.018);
    else pianoNote(context, master, note, at, length * BEAT, 0.014);
  });
}

function scheduleNext(current: MusicEngine, startAt: number) {
  if (current.stopped) return;
  scheduleLoop(current, startAt);
  current.timer = window.setTimeout(() => {
    scheduleNext(current, startAt + LOOP);
  }, Math.max(250, (LOOP - 0.45) * 1000));
}

export async function startChristmasMusic() {
  if (typeof window === "undefined") return;
  if (engine && !engine.stopped) {
    if (engine.context.state === "suspended") await engine.context.resume();
    return;
  }

  const AudioContextConstructor = window.AudioContext;
  if (!AudioContextConstructor) return;

  try {
    const context = new AudioContextConstructor();
    await context.resume();
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.linearRampToValueAtTime(VOLUME, context.currentTime + 1.8);
    master.connect(context.destination);

    const current: MusicEngine = { context, master, timer: null, stopped: false };
    engine = current;
    scheduleNext(current, context.currentTime + 0.12);
  } catch {
    engine = null;
  }
}

export function stopChristmasMusic() {
  const current = engine;
  if (!current) return;
  current.stopped = true;
  if (current.timer !== null) window.clearTimeout(current.timer);
  try {
    const now = current.context.currentTime;
    current.master.gain.cancelScheduledValues(now);
    current.master.gain.setValueAtTime(Math.max(0.0001, current.master.gain.value), now);
    current.master.gain.linearRampToValueAtTime(0.0001, now + 0.28);
    window.setTimeout(() => { void current.context.close().catch(() => undefined); }, 360);
  } catch {
    void current.context.close().catch(() => undefined);
  }
  engine = null;
}
