// Synthesized sound engine (no external audio files) — music, SFX, engine, crowd.
import { getState } from './store';

let ctx: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode, duckGain: GainNode, loopBus: GainNode;
let noiseBuf: AudioBuffer;

export function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    duckGain = ctx.createGain();
    musicBus.connect(duckGain).connect(master);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    loopBus = ctx.createGain();
    loopBus.connect(sfxBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function applyVolumes() {
  if (!ctx) return;
  const s = getState().settings;
  master.gain.value = s.master;
  musicBus.gain.value = s.music * 0.5;
  sfxBus.gain.value = s.sfx;
}

/** Lower music while a character speaks. */
export function duck(on: boolean) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [g, low] of [[duckGain, 0.06], [loopBus, 0.2]] as [GainNode, number][]) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(on ? low : 1, t + (on ? 0.15 : 0.6));
  }
}

function env(g: GainNode, t: number, a: number, peak: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, when = 0, bus?: AudioNode) {
  const c = audioCtx();
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  env(g, t, 0.01, vol, dur);
  o.connect(g).connect(bus || sfxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

function noise(dur: number, vol: number, filterFreq: number, type: BiquadFilterType = 'lowpass', when = 0, bus?: AudioNode) {
  const c = audioCtx();
  const t = c.currentTime + when;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = filterFreq;
  const g = c.createGain();
  env(g, t, 0.02, vol, dur);
  s.connect(f).connect(g).connect(bus || sfxBus);
  s.start(t, Math.random());
  s.stop(t + dur + 0.1);
}

export const sfx = {
  click: () => tone(880, 0.06, 'square', 0.08),
  hover: () => tone(1320, 0.03, 'sine', 0.04),
  coin: () => {
    tone(988, 0.08, 'square', 0.12);
    tone(1319, 0.2, 'square', 0.12, 0.07);
  },
  correct: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.22, i * 0.08));
  },
  wrong: () => {
    tone(220, 0.35, 'sawtooth', 0.15);
    tone(165, 0.5, 'sawtooth', 0.15, 0.15);
  },
  jump: () => {
    const o = tone(300, 0.2, 'square', 0.1);
    o.frequency.exponentialRampToValueAtTime(700, audioCtx().currentTime + 0.18);
  },
  kick: () => {
    const o = tone(150, 0.15, 'sine', 0.6);
    o.frequency.exponentialRampToValueAtTime(50, audioCtx().currentTime + 0.12);
    noise(0.05, 0.3, 2000);
  },
  whistle: () => {
    const o = tone(2800, 0.5, 'sine', 0.2);
    const l = audioCtx().createOscillator();
    const lg = audioCtx().createGain();
    l.frequency.value = 30;
    lg.gain.value = 120;
    l.connect(lg).connect(o.frequency);
    l.start();
    l.stop(audioCtx().currentTime + 0.6);
  },
  crash: () => noise(0.18, 0.25, 600),
  laser: () => {
    const o = tone(1600, 0.18, 'sawtooth', 0.1);
    o.frequency.exponentialRampToValueAtTime(200, audioCtx().currentTime + 0.17);
  },
  boom: () => {
    tone(80, 0.5, 'sine', 0.5);
  },
  applause: (dur = 2) => {
    for (let i = 0; i < 24; i++) noise(0.04 + Math.random() * 0.04, 0.06 + Math.random() * 0.06, 2500 + Math.random() * 2000, 'bandpass', Math.random() * dur);
  },
  cheer: () => {
    [523, 659, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, i * 0.1));
    sfx.applause(1.5);
  },
  nitro: () => {
    const o = tone(200, 0.8, 'sawtooth', 0.12);
    o.frequency.exponentialRampToValueAtTime(900, audioCtx().currentTime + 0.7);
  },
  tick: () => tone(1500, 0.04, 'square', 0.06),
  splash: () => noise(0.25, 0.15, 1200, 'bandpass'),
  wheelTick: () => tone(2000 + Math.random() * 200, 0.02, 'square', 0.08),
  door: () => {
    tone(120, 0.4, 'sawtooth', 0.15);
    noise(0.4, 0.2, 500);
  },
  fanfare: () => {
    const seq = [523, 523, 523, 659, 784, 659, 784, 1047];
    seq.forEach((f, i) => {
      tone(f, 0.3, 'square', 0.12, i * 0.14);
      tone(f / 2, 0.3, 'triangle', 0.15, i * 0.14);
    });
  },
  suspense: () => {
    tone(110, 1.5, 'sawtooth', 0.1);
    tone(116.5, 1.5, 'sawtooth', 0.1);
  },
};

// ---------------- Music (procedural loops) ----------------
type MusicStyle = 'menu' | 'race' | 'tension' | 'stadium' | 'arena' | 'mystery' | 'show' | 'calm';
let musicTimer: number | null = null;
let currentStyle: MusicStyle | null = null;
let ambientNodes: AudioScheduledSourceNode[] = [];

const STYLES: Record<MusicStyle, { bpm: number; bass: number[]; lead: number[]; wave: OscillatorType; drums: boolean }> = {
  menu: { bpm: 112, bass: [45, 45, 52, 50], lead: [69, 72, 76, 74, 72, 69, 67, 69], wave: 'sawtooth', drums: true },
  race: { bpm: 140, bass: [40, 40, 43, 45], lead: [64, 67, 71, 72, 71, 67, 64, 62], wave: 'square', drums: true },
  tension: { bpm: 72, bass: [45, 46, 45, 44], lead: [0, 81, 0, 80, 0, 81, 0, 76], wave: 'sine', drums: false },
  stadium: { bpm: 120, bass: [48, 48, 53, 55], lead: [72, 72, 76, 79, 77, 76, 74, 72], wave: 'triangle', drums: true },
  arena: { bpm: 128, bass: [38, 38, 41, 43], lead: [74, 0, 77, 0, 81, 79, 77, 74], wave: 'square', drums: true },
  mystery: { bpm: 80, bass: [41, 41, 40, 39], lead: [0, 65, 68, 0, 72, 0, 71, 68], wave: 'triangle', drums: false },
  show: { bpm: 116, bass: [43, 43, 48, 47], lead: [67, 71, 74, 79, 78, 74, 71, 74], wave: 'triangle', drums: true },
  calm: { bpm: 96, bass: [48, 45, 41, 43], lead: [72, 0, 76, 0, 79, 0, 76, 74], wave: 'sine', drums: false },
};

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export function playMusic(style: MusicStyle | null) {
  if (style === currentStyle) return;
  stopMusic();
  if (!style) return;
  currentStyle = style;
  const c = audioCtx();
  const st = STYLES[style];
  const step = 60 / st.bpm / 2;
  let i = 0;
  let next = c.currentTime + 0.1;
  const sched = () => {
    while (next < c.currentTime + 0.4) {
      const bar = Math.floor(i / 8) % st.bass.length;
      if (i % 2 === 0) tone(midi(st.bass[bar]), step * 1.8, 'triangle', 0.22, next - c.currentTime, musicBus);
      const l = st.lead[i % st.lead.length];
      if (l && (i % 16 < 12 || style === 'tension')) tone(midi(l), step * 0.9, st.wave, 0.05, next - c.currentTime, musicBus);
      if (st.drums) {
        if (i % 4 === 0) {
          const o = tone(120, 0.15, 'sine', 0.45, next - c.currentTime, musicBus);
          o.frequency.exponentialRampToValueAtTime(40, next + 0.12);
        }
        if (i % 4 === 2) tone(220, 0.06, 'triangle', 0.08, next - c.currentTime, musicBus);
      }
      next += step;
      i++;
    }
  };
  sched();
  musicTimer = window.setInterval(sched, 100);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  currentStyle = null;
}

/** Continuous ambience: crowd / sea / city / wind. */
export function ambient(kind: 'crowd' | 'sea' | 'city' | 'wind' | null, vol = 0.15) {
  // Background noise beds were removed on request: only stop any running nodes.
  kind = null;
  void vol;
  ambientNodes.forEach((n) => {
    try {
      n.stop();
    } catch {
      /* already stopped */
    }
  });
  ambientNodes = [];
  if (!kind) return;
  const c = audioCtx();
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = c.createBiquadFilter();
  f.type = kind === 'crowd' ? 'bandpass' : 'lowpass';
  f.frequency.value = kind === 'crowd' ? 900 : kind === 'sea' ? 500 : kind === 'wind' ? 300 : 700;
  const g = c.createGain();
  g.gain.value = vol;
  if (kind === 'sea' || kind === 'crowd') {
    const lfo = c.createOscillator();
    lfo.frequency.value = kind === 'sea' ? 0.12 : 0.3;
    const lg = c.createGain();
    lg.gain.value = vol * 0.6;
    lfo.connect(lg).connect(g.gain);
    lfo.start();
    ambientNodes.push(lfo);
  }
  s.connect(f).connect(g).connect(sfxBus);
  s.start();
  ambientNodes.push(s);
}

// ---------------- Engine sound ----------------
export class EngineSound {
  private o1?: OscillatorNode;
  private o2?: OscillatorNode;
  private g?: GainNode;
  private f?: BiquadFilterNode;
  constructor(private kind: 'car' | 'moto' | 'jet' | 'plane' = 'car') {}
  start() {
    const c = audioCtx();
    this.o1 = c.createOscillator();
    this.o2 = c.createOscillator();
    this.o1.type = 'triangle';
    this.o2.type = 'sine';
    this.f = c.createBiquadFilter();
    this.f.type = 'lowpass';
    this.f.frequency.value = 600;
    this.g = c.createGain();
    this.g.gain.value = 0.06;
    this.o1.connect(this.f);
    this.o2.connect(this.f);
    this.f.connect(this.g).connect(loopBus);
    this.o1.start();
    this.o2.start();
    this.set(0, false);
  }
  set(speed01: number, boost: boolean) {
    if (!this.o1 || !this.o2 || !this.f || !this.g || !ctx) return;
    const base = this.kind === 'moto' ? 70 : this.kind === 'jet' ? 55 : this.kind === 'plane' ? 90 : 45;
    const rpm = base + speed01 * (this.kind === 'moto' ? 220 : 160) + (boost ? 40 : 0);
    const t = ctx.currentTime;
    this.o1.frequency.setTargetAtTime(rpm, t, 0.05);
    this.o2.frequency.setTargetAtTime(rpm * 1.502, t, 0.05);
    this.f.frequency.setTargetAtTime(300 + speed01 * 900 + (boost ? 400 : 0), t, 0.05);
    this.g.gain.setTargetAtTime(0.03 + speed01 * 0.035, t, 0.1);
  }
  stop() {
    try {
      this.o1?.stop();
      this.o2?.stop();
    } catch {
      /* ignore */
    }
  }
}
