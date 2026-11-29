import * as THREE from 'three';

export type Theme = 'city' | 'night' | 'mountain' | 'coast' | 'desert' | 'drift' | 'water' | 'motocross';
export type Vehicle = 'car' | 'moto' | 'jetski';
export type RaceKind = 'race' | 'time' | 'drift' | 'obstacles';

export interface TrackDef {
  id: string;
  es: string;
  hy: string;
  theme: Theme;
  vehicle: Vehicle;
  kind: RaceKind;
  laps: number;
  seed: number;
  radius: number;
  hills?: number;
  ramps?: number;
  rivals: number;
  time: number; // 0..1 time of day
  price?: number;
}

export const TRACKS: TrackDef[] = [
  { id: 'ciudad', es: 'Carrera por la ciudad', hy: 'Մրցավազք քաղաքում', theme: 'city', vehicle: 'car', kind: 'race', laps: 2, seed: 3, radius: 160, rivals: 5, time: 0.38 },
  { id: 'noche', es: 'Carrera nocturna', hy: 'Գիշերային մրցավազք', theme: 'night', vehicle: 'car', kind: 'race', laps: 2, seed: 8, radius: 150, rivals: 5, time: 0.97 },
  { id: 'montana', es: 'Carrera en las montañas', hy: 'Մրցավազք լեռներում', theme: 'mountain', vehicle: 'car', kind: 'race', laps: 2, seed: 5, radius: 170, hills: 8, rivals: 5, time: 0.32 },
  { id: 'costa', es: 'Carrera por la costa', hy: 'Մրցավազք ծովափով', theme: 'coast', vehicle: 'car', kind: 'race', laps: 2, seed: 11, radius: 180, rivals: 5, time: 0.62 },
  { id: 'desierto', es: 'Carrera en el desierto', hy: 'Մրցավազք անապատում', theme: 'desert', vehicle: 'car', kind: 'race', laps: 2, seed: 17, radius: 190, hills: 5, rivals: 5, time: 0.45 },
  { id: 'obstaculos', es: 'Carrera con obstáculos', hy: 'Մրցավազք խոչընդոտներով', theme: 'city', vehicle: 'car', kind: 'obstacles', laps: 2, seed: 21, radius: 150, rivals: 3, time: 0.5 },
  { id: 'crono', es: 'Contrarreloj', hy: 'Ժամանակի դեմ', theme: 'coast', vehicle: 'car', kind: 'time', laps: 2, seed: 13, radius: 160, rivals: 0, time: 0.4 },
  { id: 'derrape', es: 'Desafío de derrape', hy: 'Դրիֆթի մարտահրավեր', theme: 'drift', vehicle: 'car', kind: 'drift', laps: 99, seed: 29, radius: 110, rivals: 0, time: 0.9 },
  { id: 'campeonato', es: 'Gran campeonato RAZ 7', hy: 'RAZ 7-ի մեծ առաջնություն', theme: 'city', vehicle: 'car', kind: 'race', laps: 2, seed: 3, radius: 160, rivals: 5, time: 0.38 },
  // motos
  { id: 'moto-montana', es: 'Moto: carretera de montaña', hy: 'Մոտո․ լեռնային ճանապարհ', theme: 'mountain', vehicle: 'moto', kind: 'race', laps: 2, seed: 31, radius: 160, hills: 9, ramps: 3, rivals: 5, time: 0.35 },
  { id: 'moto-cross', es: 'Moto: motocross con saltos', hy: 'Մոտո․ մոտոկրոս ցատկերով', theme: 'motocross', vehicle: 'moto', kind: 'race', laps: 3, seed: 37, radius: 110, hills: 6, ramps: 6, rivals: 5, time: 0.5 },
  { id: 'moto-desierto', es: 'Moto: rally del desierto', hy: 'Մոտո․ անապատի ռալի', theme: 'desert', vehicle: 'moto', kind: 'race', laps: 2, seed: 41, radius: 180, hills: 6, ramps: 4, rivals: 5, time: 0.58 },
  // jet ski
  { id: 'jet-bahia', es: 'Jet Ski: la bahía', hy: 'Ջեթ սքի․ ծովածոց', theme: 'water', vehicle: 'jetski', kind: 'race', laps: 2, seed: 43, radius: 140, ramps: 3, rivals: 5, time: 0.42 },
  { id: 'jet-islas', es: 'Jet Ski: entre islas', hy: 'Ջեթ սքի․ կղզիների միջև', theme: 'water', vehicle: 'jetski', kind: 'race', laps: 2, seed: 47, radius: 180, ramps: 5, rivals: 5, time: 0.6 },
  { id: 'jet-crono', es: 'Jet Ski: contrarreloj', hy: 'Ջեթ սքի․ ժամանակի դեմ', theme: 'water', vehicle: 'jetski', kind: 'time', laps: 2, seed: 53, radius: 150, ramps: 4, rivals: 0, time: 0.3 },
];

export const CHAMPIONSHIP = ['ciudad', 'costa', 'montana'];

export interface Track {
  def: TrackDef;
  N: number;
  pts: THREE.Vector3[];
  tan: THREE.Vector3[];
  right: THREE.Vector3[];
  len: number;
  width: number;
  curvature: number[];
  ramps: number[]; // sample indices
  obstacles: { i: number; lat: number }[];
  pickups: { i: number; lat: number }[];
}

function rng(seed: number) {
  let s = seed * 9973;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export function buildTrack(def: TrackDef): Track {
  const r = rng(def.seed);
  const K = 14;
  const a1 = 0.18 + r() * 0.12,
    a2 = 0.1 + r() * 0.1,
    p1 = r() * 6,
    p2 = r() * 6;
  const ctrl: THREE.Vector3[] = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2;
    const rad = def.radius * (1 + a1 * Math.sin(2 * a + p1) + a2 * Math.sin(3 * a + p2));
    const y = def.hills ? def.hills * (0.5 + 0.5 * Math.sin(2 * a + p2)) : 0;
    ctrl.push(new THREE.Vector3(Math.cos(a) * rad * 1.25, y, Math.sin(a) * rad));
  }
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const N = 900;
  const pts = curve.getSpacedPoints(N).slice(0, N);
  const tan: THREE.Vector3[] = [];
  const right: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const t = pts[(i + 1) % N].clone().sub(pts[(i - 1 + N) % N]).setY(0).normalize();
    tan.push(t);
    right.push(new THREE.Vector3(-t.z, 0, t.x));
  }
  const curvature: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = tan[i],
      b = tan[(i + 12) % N];
    curvature.push(Math.acos(Math.max(-1, Math.min(1, a.dot(b)))));
  }
  const len = curve.getLength();
  const ramps: number[] = [];
  if (def.ramps) {
    // place ramps on the straightest segments
    const cand = curvature.map((c, i) => ({ c, i })).filter((x) => x.i > 60 && x.i < N - 40).sort((a, b) => a.c - b.c);
    for (const c of cand) {
      if (ramps.length >= def.ramps) break;
      if (ramps.every((r0) => Math.abs(r0 - c.i) > N / (def.ramps! + 1))) ramps.push(c.i);
    }
  }
  const width = def.vehicle === 'jetski' ? 26 : def.vehicle === 'moto' ? 15 : 18;
  const obstacles: Track['obstacles'] = [];
  if (def.kind === 'obstacles' || def.theme === 'motocross') {
    for (let i = 80; i < N - 20; i += 38) obstacles.push({ i, lat: (r() - 0.5) * (width - 6) });
  }
  const pickups: Track['pickups'] = [];
  for (let i = 70; i < N - 20; i += 65) pickups.push({ i, lat: (r() - 0.5) * (width - 6) });
  return { def, N, pts, tan, right, len, width, curvature, ramps, obstacles, pickups };
}

/** Nearest sample index around a guess, plus lateral offset. */
export function project(tr: Track, x: number, z: number, guess: number) {
  let best = guess,
    bd = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (guess + k + tr.N) % tr.N;
    const p = tr.pts[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  if (bd > 900) {
    // lost: global search
    for (let i = 0; i < tr.N; i++) {
      const p = tr.pts[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  }
  const p = tr.pts[best],
    rt = tr.right[best];
  const lat = (x - p.x) * rt.x + (z - p.z) * rt.z;
  return { i: best, lat };
}

export function heightAt(tr: Track, i: number) {
  return tr.pts[i].y;
}
