import { useSyncExternalStore } from 'react';
import type { Question } from '../data/questions';

export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  master: number;
  music: number;
  voice: number;
  sfx: number;
  quality: Quality;
  voiceName: string;
  hostVoiceName: string;
  rate: number;
  autoSpeak: boolean;
}

export interface TeacherCfg {
  topics: string[]; // empty = all
  count: number;
  level: 'A1' | 'A2';
  timer: boolean;
  hints: boolean;
  custom: Question[];
}

export interface MistakeEntry {
  qid: string;
  q: string;
  given: string;
  correct: string;
  topic: string;
  mode: string;
  at: number;
}

export interface Progress {
  coins: number;
  xp: number;
  trophies: string[];
  medals: string[];
  achievements: string[];
  records: Record<string, number>;
  carsOwned: string[];
  selectedCar: string;
  carColor: string;
  motosOwned: string[];
  selectedMoto: string;
  upgrades: { engine: number; nitro: number; grip: number };
  outfits: string[];
  outfit: string;
  daily: { date: string; tasks: { id: string; done: boolean }[]; correct?: number };
  stats: { answered: number; correct: number; byTopic: Record<string, { c: number; w: number }> };
  mistakes: MistakeEntry[];
  leaderboard: { name: string; mode: string; score: number; at: number }[];
  secrets: string[];
}

export interface State {
  progress: Progress;
  settings: Settings;
  teacher: TeacherCfg;
}

const KEY = 'raz7-save-v1';

const todayStr = () => new Date().toISOString().slice(0, 10);

export const DAILY_POOL = [
  { id: 'race', es: 'Gana una carrera', hy: 'Հաղթիր մեկ մրցավազքում' },
  { id: 'goal3', es: 'Marca 3 goles', hy: 'Խփիր 3 գոլ' },
  { id: 'q10', es: 'Responde bien 10 preguntas', hy: 'Ճիշտ պատասխանիր 10 հարցի' },
  { id: 'million', es: 'Llega a la pregunta 5 en El Gran Millón', hy: 'Հասիր 5-րդ հարցին «Մեծ միլիոնում»' },
  { id: 'parkour', es: 'Termina un circuito de parkour', hy: 'Ավարտիր պարկուրի մեկ ուղի' },
  { id: 'laser', es: 'Consigue un combo x5 en Laser Arena', hy: 'Հավաքիր x5 կոմբո Լազերային արենայում' },
  { id: 'delivery', es: 'Haz una entrega a tiempo', hy: 'Կատարիր մեկ առաքում ժամանակին' },
  { id: 'ruleta', es: 'Adivina una palabra en la Ruleta', hy: 'Գուշակիր մեկ բառ Ռուլետկայում' },
];

function pickDaily() {
  const d = new Date();
  const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
  const ids = [...DAILY_POOL].sort((a, b) => ((a.id.charCodeAt(0) * seed) % 7) - ((b.id.charCodeAt(1) * seed) % 7)).slice(0, 3);
  return { date: todayStr(), tasks: ids.map((t) => ({ id: t.id, done: false })) };
}

const defaults: State = {
  progress: {
    coins: 150,
    xp: 0,
    trophies: [],
    medals: [],
    achievements: [],
    records: {},
    carsOwned: ['rayo'],
    selectedCar: 'rayo',
    carColor: '#ff7a00',
    motosOwned: ['trueno'],
    selectedMoto: 'trueno',
    upgrades: { engine: 0, nitro: 0, grip: 0 },
    outfits: ['naranja'],
    outfit: 'naranja',
    daily: pickDaily(),
    stats: { answered: 0, correct: 0, byTopic: {} },
    mistakes: [],
    leaderboard: [],
    secrets: [],
  },
  settings: {
    master: 0.9,
    music: 0.25,
    voice: 1,
    sfx: 0.8,
    quality: 'medium',
    voiceName: '',
    hostVoiceName: '',
    rate: 0.92,
    autoSpeak: true,
  },
  teacher: { topics: [], count: 10, level: 'A2', timer: true, hints: true, custom: [] },
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(defaults);
    const s = JSON.parse(raw) as Partial<State>;
    const st: State = {
      progress: { ...defaults.progress, ...(s.progress || {}) },
      settings: { ...defaults.settings, ...(s.settings || {}) },
      teacher: { ...defaults.teacher, ...(s.teacher || {}) },
    };
    if (st.progress.daily?.date !== todayStr()) st.progress.daily = pickDaily();
    return st;
  } catch {
    return structuredClone(defaults);
  }
}

let state: State = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage may be unavailable */
  }
}

export function getState() {
  return state;
}

export function setState(fn: (s: State) => State) {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

export function updateProgress(fn: (p: Progress) => Partial<Progress>) {
  setState((s) => ({ ...s, progress: { ...s.progress, ...fn(s.progress) } }));
}
export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}
export function updateTeacher(patch: Partial<TeacherCfg>) {
  setState((s) => ({ ...s, teacher: { ...s.teacher, ...patch } }));
}

export function resetProgress() {
  setState((s) => ({ ...s, progress: structuredClone(defaults.progress) }));
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}

// ---------- ranks ----------
export const RANKS = [
  { xp: 0, es: 'Principiante', hy: 'Սկսնակ' },
  { xp: 300, es: 'Aventurero', hy: 'Արկածախնդիր' },
  { xp: 900, es: 'Competidor', hy: 'Մրցակից' },
  { xp: 1800, es: 'Campeón', hy: 'Չեմպիոն' },
  { xp: 3200, es: 'Capitán', hy: 'Ավագ' },
  { xp: 5200, es: 'Leyenda', hy: 'Լեգենդ' },
  { xp: 8000, es: 'RAZ 7 — El Gran Campeón', hy: 'RAZ 7 — Մեծ Չեմպիոն' },
];

export function rankOf(xp: number) {
  let i = 0;
  RANKS.forEach((r, k) => {
    if (xp >= r.xp) i = k;
  });
  const next = RANKS[i + 1];
  return { index: i, rank: RANKS[i], next, pct: next ? (xp - RANKS[i].xp) / (next.xp - RANKS[i].xp) : 1 };
}

export function levelOf(xp: number) {
  return 1 + Math.floor(Math.sqrt(xp / 40));
}

// ---------- reward helpers ----------
export function reward(coins: number, xp: number) {
  updateProgress((p) => ({ coins: p.coins + Math.round(coins), xp: p.xp + Math.round(xp) }));
}

export function addTrophy(id: string) {
  updateProgress((p) => ({ trophies: p.trophies.includes(id) ? p.trophies : [...p.trophies, id] }));
}
export function addMedal(id: string) {
  updateProgress((p) => ({ medals: [...p.medals, id].slice(-200) }));
}
export function unlockAchievement(id: string) {
  updateProgress((p) => ({ achievements: p.achievements.includes(id) ? p.achievements : [...p.achievements, id] }));
}

export function setRecord(key: string, value: number, higherIsBetter = true) {
  let improved = false;
  updateProgress((p) => {
    const old = p.records[key];
    if (old === undefined || (higherIsBetter ? value > old : value < old)) {
      improved = true;
      return { records: { ...p.records, [key]: value } };
    }
    return {};
  });
  return improved;
}

export function addLeaderboard(mode: string, score: number, name = 'RAZ 7') {
  updateProgress((p) => ({
    leaderboard: [...p.leaderboard, { name, mode, score, at: Date.now() }].sort((a, b) => b.score - a.score).slice(0, 100),
  }));
}

export function completeDaily(id: string) {
  const p = getState().progress;
  const t = p.daily.tasks.find((x) => x.id === id);
  if (!t || t.done) return;
  updateProgress((p) => ({
    daily: { ...p.daily, tasks: p.daily.tasks.map((x) => (x.id === id ? { ...x, done: true } : x)) },
    coins: p.coins + 100,
    xp: p.xp + 60,
  }));
}

export function recordAnswer(q: Question, given: string, correct: boolean, mode: string) {
  updateProgress((p) => {
    const bt = { ...p.stats.byTopic };
    const t = bt[q.topic] || { c: 0, w: 0 };
    bt[q.topic] = correct ? { c: t.c + 1, w: t.w } : { c: t.c, w: t.w + 1 };
    const mistakes = correct
      ? p.mistakes
      : [
          ...p.mistakes,
          { qid: q.id, q: q.q, given, correct: q.options[q.answer], topic: q.topic, mode, at: Date.now() },
        ].slice(-300);
    return {
      stats: { answered: p.stats.answered + 1, correct: p.stats.correct + (correct ? 1 : 0), byTopic: bt },
      mistakes,
      xp: p.xp + (correct ? 10 : 2),
      coins: p.coins + (correct ? 5 : 0),
      daily: { ...p.daily, correct: (p.daily.correct || 0) + (correct ? 1 : 0) },
    };
  });
  if (correct) {
    if ((getState().progress.daily.correct || 0) >= 10) completeDaily('q10');
    const c = getState().progress.stats.correct;
    if (c >= 50) unlockAchievement('sabio50');
  }
}
