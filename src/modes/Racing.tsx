import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun, useChaseCamera } from '../three/Stage';
import { Car, CARS, MOTOS, JetSki, Moto, PAINTS, newVehicleState, type CarStyle, type VehicleState } from '../three/Vehicles';
import { Person, RAZ_LOOK, newAnim, OUTFITS, type PersonLook } from '../three/Person';
import { TRACKS, CHAMPIONSHIP, buildTrack, project, type Track, type TrackDef } from './race/track';
import { TrackScene, Pickups, waveY } from './race/TrackScene';
import { newBody, stepCar, clamp, type Body } from '../core/physics';
import { input } from '../core/input';
import { useStore, getState, reward, addTrophy, completeDaily, setRecord, addLeaderboard, unlockAchievement, updateProgress } from '../core/store';
import { EngineSound, playMusic, sfx, ambient } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion } from '../data/questions';
import { GameShell, Countdown, Celebration } from '../ui/Shell';
import { QuestionPanel, RandomQuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

const RIVALS = [
  { name: 'Rodrigo', color: '#1a62ff' },
  { name: 'Pablo', color: '#e01a3c' },
  { name: 'Diego', color: '#2bd47d' },
  { name: 'Lucía', color: '#b44dff' },
  { name: 'Marta', color: '#ffcc00' },
];

interface Racer {
  name: string;
  color: string;
  body: Body;
  idx: number;
  lap: number;
  progress: number; // total distance
  lane: number;
  skill: number;
  finished: number; // time or 0
  state: React.MutableRefObject<VehicleState>;
  look: PersonLook;
  anim: React.MutableRefObject<ReturnType<typeof newAnim>>;
  air: number; // y
  vy: number;
}

interface RaceRT {
  phase: 'countdown' | 'race' | 'finished';
  t: number;
  nitro: number;
  player: Racer;
  rivals: Racer[];
  cp: number; // next checkpoint
  lastIdx: number;
  wrongWay: number;
  drift: number;
  driftCombo: number;
  pickups: { current: boolean[] };
  paused: boolean;
  freeze: boolean;
  onFinish: () => void;
  msg: (es: string, hy?: string) => void;
  points: number;
  onPickup: () => void;
}

// Words shown (with Armenian translation + voice) when Raz catches a bonus on the road
export const RACE_WORDS: { es: string; hy: string }[] = [
  { es: '¡Acelera!', hy: 'Արագացրո՛ւ' },
  { es: 'el coche — la carretera', hy: 'մեքենա — ճանապարհ' },
  { es: '¡Gira a la derecha!', hy: 'Թեքվի՛ր աջ' },
  { es: '¡Gira a la izquierda!', hy: 'Թեքվի՛ր ձախ' },
  { es: 'rápido ↔ lento', hy: 'արագ ↔ դանդաղ' },
  { es: 'el volante', hy: 'ղեկ' },
  { es: 'el freno', hy: 'արգելակ' },
  { es: 'la rueda', hy: 'անիվ' },
  { es: 'la meta', hy: 'վերջնագիծ' },
  { es: 'la vuelta', hy: 'շրջան' },
  { es: 'el ganador', hy: 'հաղթող' },
  { es: 'Voy muy rápido.', hy: 'Ես շատ արագ եմ գնում։' },
  { es: 'Ayer gané una carrera.', hy: 'Երեկ հաղթեցի մրցավազքում։' },
  { es: 'Mañana correré otra vez.', hy: 'Վաղը նորից կմրցեմ։' },
  { es: 'Estoy conduciendo.', hy: 'Ես մեքենա եմ վարում (հիմա)։' },
  { es: 'Tengo que frenar.', hy: 'Պետք է արգելակեմ։' },
  { es: 'Hay que tener cuidado.', hy: 'Պետք է զգույշ լինել։' },
  { es: '¡Qué curva tan peligrosa!', hy: 'Ի՜նչ վտանգավոր շրջադարձ է։' },
  { es: 'el primero, el segundo, el tercero', hy: 'առաջինը, երկրորդը, երրորդը' },
  { es: 'la gasolina', hy: 'բենզին' },
  { es: 'el puente', hy: 'կամուրջ' },
  { es: 'la montaña', hy: 'լեռ' },
  { es: 'el mar — la playa', hy: 'ծով — լողափ' },
  { es: 'el desierto', hy: 'անապատ' },
  { es: 'de noche', hy: 'գիշերը' },
  { es: 'Me gusta conducir.', hy: 'Ինձ դուր է գալիս վարել։' },
  { es: '¡Eres el campeón!', hy: 'Դու չեմպիոն ես։' },
  { es: 'la moto', hy: 'մոտոցիկլ' },
  { es: 'el casco', hy: 'սաղավարտ' },
  { es: 'la ola', hy: 'ալիք' },
];

const CP = 6;

function RaceScene({ tr, rt, vehicle, color, carStyle, look }: { tr: Track; rt: RaceRT; vehicle: TrackDef['vehicle']; color: string; carStyle: CarStyle; look: PersonLook }) {
  const quality = useStore((s) => s.settings.quality);
  const prog = getState().progress;
  const chase = useChaseCamera();
  const { camera } = useThree();
  const pG = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const rGs = useRef<(THREE.Group | null)[]>([]);
  const engine = useRef<EngineSound | null>(null);
  const follow = useRef<THREE.Object3D | null>(null);
  const def = CARS.find((c) => c.id === prog.selectedCar) || CARS[0];
  const up = prog.upgrades;
  const mdef = MOTOS.find((m) => m.id === prog.selectedMoto) || MOTOS[0];
  const params = useMemo(() => {
    if (vehicle === 'moto') return { maxSpeed: 40 + mdef.speed * 14 + up.engine * 2, accel: 22 + up.engine * 1.5, brake: 34, turn: 2.3, grip: 9 + up.grip, boostMul: 1.3 + up.nitro * 0.05 };
    if (vehicle === 'jetski') return { maxSpeed: 34 + up.engine * 2, accel: 16, brake: 14, turn: 1.9, grip: 3.2, boostMul: 1.35 + up.nitro * 0.05 };
    return { maxSpeed: 38 + def.speed * 22 + up.engine * 3, accel: 14 + def.accel * 12 + up.engine * 1.5, brake: 32, turn: 1.7 + def.grip * 0.6, grip: 5 + def.grip * 5 + up.grip, boostMul: 1.35 + up.nitro * 0.05 };
  }, []);
  const playerState = rt.player.state;

  useEffect(() => {
    engine.current = new EngineSound(vehicle === 'moto' ? 'moto' : vehicle === 'jetski' ? 'jet' : 'car');
    engine.current.start();
    return () => engine.current?.stop();
  }, []);

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const time = clock.elapsedTime;
    if (rt.paused) {
      engine.current?.set(0, false);
      return;
    }
    const pl = rt.player;
    const b = pl.body;
    const racing = rt.phase === 'race' && !rt.freeze;
    if (rt.phase === 'race' && !rt.freeze) rt.t += dt;
    // ---- player physics
    const boosting = racing && input.boost && rt.nitro > 0;
    const air = pl.air > 0.05;
    const inp = racing
      ? { throttle: input.y, steer: -input.x * (air ? 0.3 : 1), brake: input.brake, boost: boosting, handbrake: input.brake && Math.abs(b.speed) > 10 }
      : { throttle: 0, steer: 0, brake: true, boost: false };
    const pr = project(tr, b.x, b.z, pl.idx);
    const off = Math.abs(pr.lat) > tr.width / 2;
    const surface = vehicle === 'jetski' ? (off ? 0.8 : 1) : off ? 0.55 : 1;
    const slip = stepCar(b, inp, { ...params, maxSpeed: params.maxSpeed * (off && vehicle !== 'jetski' ? 0.6 : 1) }, dt, surface);
    if (boosting) rt.nitro = Math.max(0, rt.nitro - dt * 22);
    // walls
    const wall = tr.width / 2 + 2;
    if (vehicle !== 'jetski' && Math.abs(pr.lat) > wall) {
      const rr = tr.right[pr.i];
      const push = Math.abs(pr.lat) - wall;
      const sgn = Math.sign(pr.lat);
      b.x -= rr.x * sgn * push;
      b.z -= rr.z * sgn * push;
      const vn = b.vx * rr.x * sgn + b.vz * rr.z * sgn;
      if (vn > 0) {
        b.vx -= rr.x * sgn * vn * 1.4;
        b.vz -= rr.z * sgn * vn * 1.4;
        if (vn > 6) sfx.crash();
      }
    }
    if (vehicle === 'jetski' && Math.abs(pr.lat) > tr.width / 2 + 30) {
      const rr = tr.right[pr.i];
      const sgn = Math.sign(pr.lat);
      b.vx -= rr.x * sgn * 20 * dt;
      b.vz -= rr.z * sgn * 20 * dt;
    }
    // obstacles
    for (const o of tr.obstacles) {
      const p = tr.pts[o.i],
        r = tr.right[o.i];
      const ox = p.x + r.x * o.lat,
        oz = p.z + r.z * o.lat;
      const d = Math.hypot(b.x - ox, b.z - oz);
      if (d < 2 && pl.air < 0.5) {
        b.x += ((b.x - ox) / d) * (2 - d);
        b.z += ((b.z - oz) / d) * (2 - d);
        b.vx *= 0.4;
        b.vz *= 0.4;
        sfx.crash();
      }
    }
    // pickups
    tr.pickups.forEach((pk, i) => {
      if (rt.pickups.current[i]) return;
      const p = tr.pts[pk.i],
        r = tr.right[pk.i];
      if (Math.hypot(b.x - (p.x + r.x * pk.lat), b.z - (p.z + r.z * pk.lat)) < 2.6) {
        rt.pickups.current[i] = true;
        rt.nitro = Math.min(100, rt.nitro + 25);
        rt.points += 50;
        sfx.coin();
        rt.onPickup();
        setTimeout(() => (rt.pickups.current[i] = false), 20000);
      }
    });
    // ramps & vertical
    const groundY = vehicle === 'jetski' ? waveY(b.x, b.z, time) * 0.8 : tr.pts[pr.i].y;
    for (const ri of tr.ramps) {
      const dd = (pr.i - ri + tr.N) % tr.N;
      if (dd >= 0 && dd < 3 && pl.air <= groundY + 0.05 && Math.abs(pr.lat) < 4 && b.speed > 12) {
        pl.vy = b.speed * 0.32;
        sfx.jump();
        rt.msg('¡Salta!');
        if (vehicle !== 'car') unlockAchievement('volador');
      }
    }
    pl.vy -= 22 * dt;
    pl.air += pl.vy * dt;
    if (pl.air < groundY) {
      if (pl.vy < -8) {
        sfx.crash();
        if (vehicle === 'jetski') sfx.splash();
      }
      pl.air = groundY;
      pl.vy = 0;
    }
    // progress / laps / checkpoints
    const prevIdx = pl.idx;
    pl.idx = pr.i;
    let di = pr.i - prevIdx;
    if (di < -tr.N / 2) di += tr.N;
    if (di > tr.N / 2) di -= tr.N;
    pl.progress += (di / tr.N) * tr.len;
    const cpIdx = Math.floor(((rt.cp % CP) * tr.N) / CP);
    const near = (pr.i - cpIdx + tr.N) % tr.N;
    if (near < 25 && racing) {
      if (rt.cp % CP === 0 && rt.cp > 0) {
        pl.lap++;
        if (pl.lap >= tr.def.laps && tr.def.kind !== 'drift') {
          pl.finished = rt.t;
          rt.phase = 'finished';
          rt.onFinish();
        } else {
          sfx.correct();
          rt.msg(`Vuelta ${pl.lap + 1}`, `Շրջան ${pl.lap + 1}`);
          speak(pl.lap + 1 === tr.def.laps ? '¡Última vuelta!' : `Vuelta ${pl.lap + 1}`, 'commentator');
        }
      } else if (rt.cp > 0) {
        sfx.tick();
        rt.msg('¡Punto de control!');
      }
      rt.cp++;
    }
    // wrong way
    const fwdDot = b.vx * tr.tan[pr.i].x + b.vz * tr.tan[pr.i].z;
    rt.wrongWay = fwdDot < -5 ? rt.wrongWay + dt : 0;
    if (rt.wrongWay > 1.5) {
      rt.msg('¡Ve por el camino correcto!');
      rt.wrongWay = -3;
    }
    // drift scoring
    if (tr.def.kind === 'drift' && racing) {
      if (slip > 2.5 && Math.abs(b.speed) > 10) {
        rt.driftCombo += slip * Math.abs(b.speed) * dt * 0.6;
      } else if (rt.driftCombo > 0) {
        rt.drift += Math.round(rt.driftCombo);
        if (rt.driftCombo > 200) speak('¡Excelente derrape!', 'commentator');
        rt.driftCombo = 0;
      }
      if (rt.t >= 75) {
        rt.drift += Math.round(rt.driftCombo);
        rt.phase = 'finished';
        rt.onFinish();
      }
    }
    // ---- rivals (AI)
    rt.rivals.forEach((r, k) => {
      if (rt.phase === 'countdown' || rt.freeze) return;
      if (r.finished) {
        r.body.speed *= 0.98;
      }
      const ahead = (r.idx + 18) % tr.N;
      const curv = tr.curvature[ahead];
      const lead = r.progress - pl.progress;
      const rubber = lead > 60 ? 0.86 : lead < -60 ? 1.12 : 1;
      const target = params.maxSpeed * r.skill * (1 - Math.min(0.45, curv * 1.6)) * rubber * (rt.phase === 'finished' && !r.finished ? 1.2 : 1);
      r.body.speed += (target - r.body.speed) * Math.min(1, dt * 0.9);
      r.progress += r.body.speed * dt;
      const s = ((r.progress % tr.len) + tr.len) % tr.len;
      const fi = (s / tr.len) * tr.N;
      const i0 = Math.floor(fi) % tr.N,
        i1 = (i0 + 1) % tr.N;
      const f = fi - Math.floor(fi);
      r.lane += (Math.sin(time * 0.3 + k * 2) * (tr.width / 2 - 3) * 0.6 - r.lane) * dt * 0.5;
      const px = tr.pts[i0].x + (tr.pts[i1].x - tr.pts[i0].x) * f + tr.right[i0].x * r.lane;
      const pz = tr.pts[i0].z + (tr.pts[i1].z - tr.pts[i0].z) * f + tr.right[i0].z * r.lane;
      r.body.x = px;
      r.body.z = pz;
      r.body.heading = Math.atan2(tr.tan[i0].x, tr.tan[i0].z);
      r.idx = i0;
      // ramps
      let gy = vehicle === 'jetski' ? waveY(px, pz, time) * 0.8 : tr.pts[i0].y;
      for (const ri of tr.ramps) if ((i0 - ri + tr.N) % tr.N < 2 && r.air <= gy + 0.05) r.vy = r.body.speed * 0.3;
      r.vy -= 22 * dt;
      r.air += r.vy * dt;
      if (r.air < gy) {
        r.air = gy;
        r.vy = 0;
      }
      const lap = Math.floor(r.progress / tr.len);
      if (lap >= tr.def.laps && !r.finished && tr.def.kind === 'race') r.finished = rt.t || 0.01;
      r.lap = lap;
      r.state.current.speed = r.body.speed;
      // collision with player
      const d = Math.hypot(b.x - px, b.z - pz);
      const minD = vehicle === 'car' ? 3.4 : 2.2;
      if (d < minD && Math.abs(pl.air - r.air) < 1.5) {
        const nx = (b.x - px) / d,
          nz = (b.z - pz) / d;
        b.x += nx * (minD - d);
        b.z += nz * (minD - d);
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          b.vx -= vn * nx * 1.3;
          b.vz -= vn * nz * 1.3;
        }
        r.body.speed *= 0.97;
        if (Math.abs(vn) > 4) sfx.crash();
      }
      const g = rGs.current[k];
      if (g) {
        g.position.set(px, r.air, pz);
        g.rotation.y = r.body.heading;
      }
    });
    // ---- player transform
    playerState.current.speed = b.speed;
    playerState.current.steer = inp.steer;
    playerState.current.brake = inp.brake || inp.throttle < 0;
    playerState.current.boost = !!boosting;
    if (pG.current) {
      pG.current.position.set(b.x, pl.air, b.z);
      pG.current.rotation.y = b.heading;
      follow.current = pG.current;
    }
    if (tilt.current) {
      const lean = vehicle === 'car' ? 0 : -inp.steer * Math.min(1, Math.abs(b.speed) / 20) * 0.45;
      tilt.current.rotation.z += (lean - tilt.current.rotation.z) * dt * 6;
      const pitch = air ? -pl.vy * 0.02 : vehicle === 'jetski' ? Math.sin(time * 3) * 0.04 - Math.min(0.12, b.speed / 300) : 0;
      tilt.current.rotation.x += (pitch - tilt.current.rotation.x) * dt * 5;
    }
    engine.current?.set(Math.min(1, Math.abs(b.speed) / params.maxSpeed), !!boosting);
    // ---- camera with speed FOV
    const cam = camera as THREE.PerspectiveCamera;
    const sp01 = Math.min(1, Math.abs(b.speed) / params.maxSpeed);
    const targetFov = 62 + sp01 * 14 + (boosting ? 8 : 0);
    cam.fov += (targetFov - cam.fov) * dt * 3;
    cam.updateProjectionMatrix();
    const dist = vehicle === 'car' ? 8.5 : 6.5;
    const tgt = new THREE.Vector3(b.x, pl.air, b.z);
    chase(tgt, b.heading, dist - sp01 * 1.2, vehicle === 'car' ? 3.2 : 2.6, dt, 4, 7, 1.1);
  });

  const shadows = quality !== 'low';
  return (
    <>
      <SkyAndSun time={tr.def.time} follow={follow} shadowRange={50} fogNear={tr.def.theme === 'night' ? 60 : 150} fogFar={tr.def.theme === 'night' ? 420 : 900} turbidity={tr.def.theme === 'desert' ? 12 : 6} />
      {tr.def.theme === 'night' && <ambientLight intensity={0.3} color="#7a5cff" />}
      <TrackScene tr={tr} lowDetail={quality === 'low'} />
      <Pickups tr={tr} taken={rt.pickups} />
      <group ref={pG}>
        <group ref={tilt}>
          {vehicle === 'car' && <Car color={color} style={carStyle} state={playerState} castShadow={shadows} />}
          {vehicle === 'moto' && (
            <>
              <Moto color={color} state={playerState} />
              <group position={[0, 0.25, -0.15]}>
                <Person look={look} anim={rt.player.anim} />
              </group>
            </>
          )}
          {vehicle === 'jetski' && (
            <>
              <JetSki color={color} state={playerState} />
              <group position={[0, 0.05, -0.3]}>
                <Person look={look} anim={rt.player.anim} />
              </group>
            </>
          )}
        </group>
      </group>
      {rt.rivals.map((r, k) => (
        <group key={k} ref={(g) => (rGs.current[k] = g)}>
          {vehicle === 'car' && <Car color={r.color} style={(['sport', 'muscle', 'super', 'sport', 'super'] as CarStyle[])[k]} state={r.state} castShadow={quality === 'high'} />}
          {vehicle === 'moto' && (
            <>
              <Moto color={r.color} state={r.state} />
              <group position={[0, 0.25, -0.15]}>
                <Person look={r.look} anim={r.anim} castShadow={false} />
              </group>
            </>
          )}
          {vehicle === 'jetski' && (
            <>
              <JetSki color={r.color} state={r.state} />
              <group position={[0, 0.05, -0.3]}>
                <Person look={r.look} anim={r.anim} castShadow={false} />
              </group>
            </>
          )}
        </group>
      ))}
    </>
  );
}

function Speedometer({ kmh, gear, nitro, max }: { kmh: number; gear: number; nitro: number; max: number }) {
  const a0 = Math.PI * 0.75,
    a1 = Math.PI * 2.25;
  const f = Math.min(1, kmh / max);
  const ang = a0 + (a1 - a0) * f;
  const arc = (r: number, from: number, to: number) => {
    const x0 = 85 + Math.cos(from) * r,
      y0 = 85 + Math.sin(from) * r,
      x1 = 85 + Math.cos(to) * r,
      y1 = 85 + Math.sin(to) * r;
    return `M ${x0} ${y0} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
  };
  return (
    <svg className="speedo" viewBox="0 0 170 170">
      <circle cx="85" cy="85" r="80" fill="rgba(5,8,20,.75)" stroke="#00e5ff" strokeWidth="2" />
      <path d={arc(70, a0, a1)} stroke="rgba(255,255,255,.15)" strokeWidth="8" fill="none" />
      <path d={arc(70, a0, Math.max(a0 + 0.01, ang))} stroke="url(#sg)" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d={arc(58, a0, a0 + (a1 - a0) * (nitro / 100))} stroke="#2ff3ff" strokeWidth="4" fill="none" opacity=".9" />
      <defs>
        <linearGradient id="sg">
          <stop offset="0" stopColor="#00e5ff" />
          <stop offset=".7" stopColor="#ff7a00" />
          <stop offset="1" stopColor="#ff2030" />
        </linearGradient>
      </defs>
      <line x1="85" y1="85" x2={85 + Math.cos(ang) * 62} y2={85 + Math.sin(ang) * 62} stroke="#ff4d5e" strokeWidth="3" strokeLinecap="round" />
      <circle cx="85" cy="85" r="6" fill="#ff4d5e" />
      <text x="85" y="72" textAnchor="middle" fill="#fff" fontFamily="Russo One" fontSize="26">
        {gear}
      </text>
      <text x="85" y="122" textAnchor="middle" fill="#fff" fontFamily="Russo One" fontSize="30">
        {kmh}
      </text>
      <text x="85" y="138" textAnchor="middle" fill="#9ab" fontSize="10">
        km/h · NITRO
      </text>
    </svg>
  );
}

function TrackMap({ tr, rt }: { tr: Track; rt: RaceRT }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    let minX = 1e9,
      maxX = -1e9,
      minZ = 1e9,
      maxZ = -1e9;
    tr.pts.forEach((p) => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    });
    const sc = 140 / Math.max(maxX - minX, maxZ - minZ);
    const X = (x: number) => 85 - (x - (minX + maxX) / 2) * sc;
    const Z = (z: number) => 85 - (z - (minZ + maxZ) / 2) * sc;
    const draw = () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 170, 170);
      ctx.fillStyle = 'rgba(5,8,20,.7)';
      ctx.fillRect(0, 0, 170, 170);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      tr.pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Z(p.z)) : ctx.moveTo(X(p.x), Z(p.z))));
      ctx.closePath();
      ctx.stroke();
      rt.rivals.forEach((r) => {
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(X(r.body.x), Z(r.body.z), 4, 0, 7);
        ctx.fill();
      });
      ctx.fillStyle = '#ff7a00';
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.arc(X(rt.player.body.x), Z(rt.player.body.z), 6, 0, 7);
      ctx.fill();
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [tr]);
  return (
    <div className="minimap" style={{ borderRadius: 16 }}>
      <canvas ref={ref} width={170} height={170} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

type Phase = 'select' | 'countdown' | 'race' | 'results' | 'postq';

export default function Racing({ onExit, params, onFinish }: ModeProps) {
  const screen = (params?.screen as string) || 'racing';
  const vehicle: TrackDef['vehicle'] = screen === 'moto' ? 'moto' : screen === 'jetski' ? 'jetski' : 'car';
  const prog = useStore((s) => s.progress);
  const tracks = TRACKS.filter((t) => t.vehicle === vehicle);
  const [trackId, setTrackId] = useState<string>((params?.track as string) || tracks[0].id);
  const [champ, setChamp] = useState<{ round: number; points: Record<string, number> } | null>(null);
  const [phase, setPhase] = useState<Phase>(onFinish ? 'countdown' : 'select');
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ kmh: 0, gear: 1, nitro: 50, pos: 1, lap: 1, t: 0, msg: null as null | { es: string; hy?: string }, standings: [] as { name: string; me: boolean }[], drift: 0, combo: 0 });
  const [results, setResults] = useState<{ name: string; time: number; me: boolean }[]>([]);
  const [celebrate, setCelebrate] = useState<null | { title: string; voice: string }>(null);
  const [raceKey, setRaceKey] = useState(0);
  const [color, setColor] = useState(vehicle === 'car' ? prog.carColor : vehicle === 'moto' ? '#ff7a00' : '#00b4ff');
  const def = TRACKS.find((t) => t.id === (champ ? CHAMPIONSHIP[champ.round] : trackId))!;
  const tr = useMemo(() => buildTrack(def), [def.id]);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}), hairStyle: 'cap' as const, hair: '#ff7a00' }), []);
  const carDef = CARS.find((c) => c.id === prog.selectedCar) || CARS[0];
  const msgTimer = useRef<number>();
  const startNitro = useRef(50);
  const [word, setWord] = useState<{ es: string; hy: string } | null>(null);
  const wordTimer = useRef<number>();

  const makeRacer = (name: string, color: string, lane: number, skill: number, back: number, rlook: PersonLook): Racer => {
    const i = (tr.N - back * 6 + tr.N) % tr.N;
    const p = tr.pts[i],
      r = tr.right[i];
    const body = newBody(p.x + r.x * lane, p.z + r.z * lane, Math.atan2(tr.tan[i].x, tr.tan[i].z));
    return { name, color, body, idx: i, lap: 0, progress: -back * 6 * (tr.len / tr.N), lane, skill, finished: 0, state: { current: newVehicleState() }, look: rlook, anim: { current: newAnim('ride') }, air: p.y, vy: 0 };
  };

  const rt = useMemo<RaceRT>(() => {
    const n = def.rivals;
    const lw = tr.width / 2 - 3;
    const rivals = RIVALS.slice(0, n).map((rv, k) => makeRacer(rv.name, rv.color, (k % 2 ? 1 : -1) * lw * 0.6, 0.82 + k * 0.035 + (champ ? champ.round * 0.02 : 0), Math.floor(k / 2) + (k % 2 ? 0 : 1), { ...RAZ_LOOK, shirt: rv.color, name: '', num: String(k + 2), hairStyle: 'cap', hair: rv.color }));
    const player = makeRacer('RAZ 7', color, n ? lw * 0.3 : 0, 1, Math.ceil(n / 2) + 1, look);
    player.anim.current.pose = 'ride';
    return {
      phase: 'countdown',
      t: 0,
      nitro: startNitro.current,
      player,
      rivals,
      cp: 1,
      lastIdx: 0,
      wrongWay: 0,
      drift: 0,
      driftCombo: 0,
      pickups: { current: tr.pickups.map(() => false) },
      paused: false,
      freeze: true,
      onFinish: () => {},
      msg: () => {},
      points: 0,
      onPickup: () => {},
    };
  }, [tr, raceKey]);

  rt.paused = paused;
  rt.freeze = phase !== 'race';
  rt.msg = (es, hy) => {
    clearTimeout(msgTimer.current);
    setHud((h) => ({ ...h, msg: { es, hy } }));
    msgTimer.current = window.setTimeout(() => setHud((h) => ({ ...h, msg: null })), 1800);
  };
  rt.onFinish = () => {
    setTimeout(() => finishRace(), 50);
  };
  rt.onPickup = () => {
    const w = RACE_WORDS[Math.floor(Math.random() * RACE_WORDS.length)];
    clearTimeout(wordTimer.current);
    setWord(w);
    speak(w.es, 'commentator');
    wordTimer.current = window.setTimeout(() => setWord(null), 3500);
  };

  useEffect(() => {
    playMusic(def.theme === 'night' ? 'arena' : 'race');
    ambient(vehicle === 'jetski' || def.theme === 'coast' ? 'sea' : 'wind', 0.08);
    return () => ambient(null);
  }, [def.id]);

  useEffect(() => {
    if (phase === 'select') speak(vehicle === 'jetski' ? 'Elige la carrera de Jet Ski.' : vehicle === 'moto' ? 'Elige la carrera de motos.' : 'Elige la carrera y tu coche.');
  }, [phase]);

  // HUD polling
  useEffect(() => {
    if (phase !== 'race' && phase !== 'countdown') return;
    const id = setInterval(() => {
      const all = [rt.player, ...rt.rivals].sort((a, b) => (b.finished && a.finished ? a.finished - b.finished : b.finished ? 1 : a.finished ? -1 : b.progress - a.progress));
      const kmh = Math.round(Math.abs(rt.player.body.speed) * 3.6);
      setHud((h) => ({
        ...h,
        kmh,
        gear: Math.min(6, 1 + Math.floor(kmh / 40)),
        nitro: Math.round(rt.nitro),
        pos: all.indexOf(rt.player) + 1,
        lap: Math.min(def.laps, rt.player.lap + 1),
        t: rt.t,
        standings: all.map((r) => ({ name: r.name, me: r === rt.player })),
        drift: rt.drift,
        combo: Math.round(rt.driftCombo),
      }));
    }, 150);
    return () => clearInterval(id);
  }, [phase, rt]);

  function finishRace() {
    setPhase('results');
    const all = [rt.player, ...rt.rivals];
    // estimate remaining rivals' times
    all.forEach((r) => {
      if (!r.finished) {
        const remain = def.laps * tr.len - r.progress;
        r.finished = rt.t + Math.max(0.5, remain / Math.max(10, r.body.speed || 20));
      }
    });
    const order = all.sort((a, b) => a.finished - b.finished);
    setResults(order.map((r) => ({ name: r.name, time: r.finished, me: r === rt.player })));
    const pos = order.findIndex((r) => r === rt.player) + 1;
    const key = `race-${def.id}`;
    if (def.kind === 'drift') {
      const best = setRecord('drift', rt.drift);
      speak(best ? `¡Nuevo récord de derrape! ${rt.drift} puntos.` : `¡Bien hecho! ${rt.drift} puntos de derrape.`, 'commentator');
      reward(50 + rt.drift / 20, 40);
      addLeaderboard('Derrape', rt.drift);
    } else if (def.kind === 'time') {
      const best = setRecord(key, Math.round(rt.t * 100) / 100, false);
      speak(best ? '¡Nuevo récord! ¡Qué velocidad!' : '¡Buen tiempo, Raz!', 'commentator');
      reward(60, 40);
      addLeaderboard(def.es, Math.round(10000 / rt.t));
    } else {
      sfx.cheer();
      if (pos === 1) {
        speak('¡Has ganado la carrera! ¡RAZ 7 es el campeón!', 'commentator');
        addTrophy(key);
        completeDaily('race');
        updateProgress((p) => ({ medals: [...p.medals, `oro-${def.id}`] }));
      } else speak(`Has terminado en la posición ${pos}. ¡Muy bien, Raz!`, 'commentator');
      reward([200, 120, 80, 50, 40, 30][pos - 1] || 30, [120, 80, 60, 40, 30, 20][pos - 1] || 20);
      addLeaderboard(def.es, Math.max(0, 7 - pos) * 100);
      if (champ) {
        const pts = [25, 18, 15, 12, 10, 8];
        const np = { ...champ.points };
        order.forEach((r, k) => (np[r.name] = (np[r.name] || 0) + pts[k]));
        setChamp({ ...champ, points: np });
      }
    }
  }

  function afterRace() {
    const myPos = results.findIndex((r) => r.me) + 1;
    if (onFinish) {
      const score = def.kind === 'race' || def.kind === 'obstacles' ? Math.round(((def.rivals + 1 - myPos + 1) / (def.rivals + 1)) * 100) : 70;
      onFinish({ score, won: myPos === 1 });
      return;
    }
    if (champ) {
      if (champ.round < 2) {
        setChamp({ ...champ, round: champ.round + 1 });
        startRace();
      } else {
        const ranking = Object.entries(champ.points).sort((a, b) => b[1] - a[1]);
        if (ranking[0][0] === 'RAZ 7') {
          addTrophy('campeonato-coches');
          unlockAchievement('campeon-carreras');
          reward(500, 300);
          setCelebrate({ title: '¡Campeón!', voice: '¡Enhorabuena, Raz! ¡Eres un verdadero campeón!' });
        } else {
          speak('¡Gran campeonato, Raz! La próxima vez ganarás.', 'commentator');
          setChamp(null);
          setPhase('select');
        }
      }
    } else if (myPos === 1 && def.kind === 'race') {
      setCelebrate({ title: '¡Victoria!', voice: '¡Enhorabuena, Raz! ¡Has ganado la carrera!' });
    } else setPhase('select');
  }

  const startRace = () => {
    setRaceKey((k) => k + 1);
    setPhase('countdown');
  };

  // --------------- UI ---------------
  if (phase === 'select') {
    return (
      <div className="screen fade-in">
        <GameShell title={vehicle === 'jetski' ? 'Jet Ski' : vehicle === 'moto' ? 'Moto Extreme' : 'Carreras'} onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <h2>
          <T es="Elige la carrera" />
        </h2>
        <div className="grid-cards">
          {tracks.map((t) => {
            const won = prog.trophies.includes(`race-${t.id}`);
            const rec = prog.records[`race-${t.id}`];
            return (
              <button key={t.id} className={`card ${trackId === t.id ? 'sel' : ''}`} style={{ textAlign: 'left', color: 'white' }} onClick={() => setTrackId(t.id)}>
                <div className="title-xl" style={{ fontSize: 16 }}>
                  <T es={t.es} hy={t.hy} />
                </div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {t.kind === 'race' ? `${t.laps} vueltas · ${t.rivals} rivales` : t.kind === 'time' ? 'Contrarreloj' : t.kind === 'drift' ? '75 s · puntos de derrape' : 'Obstáculos'}
                  {t.id === 'campeonato' && ' · 3 carreras'}
                </div>
                <div className="row" style={{ marginTop: 6 }}>
                  {won && <span className="badge">🏆 1º</span>}
                  {rec !== undefined && <span className="badge">Récord: {rec}</span>}
                  {t.id === 'drift' && prog.records.drift && <span className="badge">{prog.records.drift}</span>}
                </div>
              </button>
            );
          })}
        </div>
        <h2 style={{ marginTop: 18 }}>
          <T es="Color" />
        </h2>
        <div className="row">
          {PAINTS.map((c) => (
            <button key={c} onClick={() => setColor(c)} style={{ width: 38, height: 38, borderRadius: 10, background: c, border: color === c ? '3px solid white' : '2px solid #333' }} />
          ))}
          {vehicle === 'car' && (
            <span className="muted" style={{ marginLeft: 10 }}>
              <T es="Coche" hy="Մեքենա" />: <b>{carDef.es}</b> · <T es="Garaje" /> → <T es="Mejorar" />
            </span>
          )}
        </div>
        <div style={{ marginTop: 20 }}>
          <button
            className="btn"
            style={{ fontSize: 20, padding: '14px 30px' }}
            onClick={() => {
              if (vehicle === 'car') updateProgress(() => ({ carColor: color }));
              if (trackId === 'campeonato') setChamp({ round: 0, points: {} });
              startRace();
            }}
          >
            <T es="Empezar" /> ▶
          </button>
        </div>
      </div>
    );
  }

  const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

  return (
    <div className="app">
      <GameCanvas fov={62} far={2600}>
        <RaceScene key={`${def.id}-${raceKey}`} tr={tr} rt={rt} vehicle={vehicle} color={color} carStyle={carDef.style} look={look} />
      </GameCanvas>
      {hud.nitro > 0 && phase === 'race' && <BoostLines />}
      <GameShell
        title={champ ? `Campeonato ${champ.round + 1}/3 · ${def.es}` : def.es}
        titleHy={def.hy}
        onExit={onExit}
        onRestart={() => startRace()}
        paused={paused}
        setPaused={setPaused}
        touchButtons={[
          { id: 'boost', label: 'NITRO' },
          { id: 'brake', label: 'FRENO' },
        ]}
        hint="W / ↑ acelerar · S / ↓ frenar · A D / ← → girar · Shift: nitro · Espacio: freno de mano (derrape)"
        right={
          <>
            <span className="chip" style={{ color: '#ffcc33' }}>★ {rt.points}</span>
            <span className="chip">⏱ {fmt(hud.t)}</span>
          </>
        }
      >
        {(phase === 'race' || phase === 'countdown') && (
          <>
            <Speedometer kmh={hud.kmh} gear={hud.gear} nitro={hud.nitro} max={vehicle === 'car' ? 320 : 260} />
            <TrackMap tr={tr} rt={rt} />
            {def.kind === 'race' || def.kind === 'obstacles' ? (
              <div className="standings panel">
                <div style={{ fontWeight: 900, fontSize: 22, color: '#ff7a00' }} className="title-xl">
                  {hud.pos}/{hud.standings.length}
                </div>
                <div className="muted">
                  <T es="Vuelta" /> {hud.lap}/{def.laps}
                </div>
                {hud.standings.map((s, i) => (
                  <div key={s.name} className={s.me ? 'me' : ''}>
                    <span>{i + 1}.</span> <span>{s.name}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="standings panel">
                {def.kind === 'drift' ? (
                  <>
                    <div className="title-xl" style={{ fontSize: 24, color: '#ff7a00' }}>
                      {hud.drift}
                    </div>
                    <div className="muted">
                      <T es="Puntos" /> · {Math.max(0, 75 - Math.floor(hud.t))} s
                    </div>
                    {hud.combo > 0 && <div style={{ color: '#2ff3ff', fontWeight: 900 }}>+{hud.combo}</div>}
                  </>
                ) : (
                  <div className="muted">
                    <T es="Vuelta" /> {hud.lap}/{def.laps} · <T es="Récord" />: {prog.records[`race-${def.id}`] ?? '—'}
                  </div>
                )}
              </div>
            )}
            {word && (
              <div className="hud-msg" style={{ top: 64 }}>
                <div className="panel glow" style={{ padding: '10px 18px', textAlign: 'center' }}>
                  <div className="title-xl" style={{ fontSize: 24, color: '#ffcc33' }}>
                    +50 · <T es={word.es} hy={word.hy} speakBtn />
                  </div>
                  <div style={{ fontSize: 18, marginTop: 4 }}>{word.hy}</div>
                </div>
              </div>
            )}
            {hud.msg && !word && (
              <div className="hud-msg">
                <div className="big">
                  <T es={hud.msg.es} hy={hud.msg.hy} />
                </div>
              </div>
            )}
          </>
        )}
        {phase === 'countdown' && (
          <Countdown
            onDone={() => {
              rt.phase = 'race';
              setPhase('race');
              speak('¡Vamos, Raz!', 'commentator');
            }}
          />
        )}
        {phase === 'results' && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 20, minWidth: 320, maxWidth: 520 }}>
              <h2 className="title-xl" style={{ margin: 0, color: '#ff7a00' }}>
                <T es="Resultados" />
              </h2>
              {def.kind === 'drift' ? (
                <div className="title-xl" style={{ fontSize: 40, margin: '10px 0' }}>
                  {rt.drift} pts
                </div>
              ) : def.kind === 'time' ? (
                <div className="title-xl" style={{ fontSize: 40, margin: '10px 0' }}>
                  {fmt(rt.t)}
                </div>
              ) : (
                <table className="t" style={{ margin: '10px 0' }}>
                  <tbody>
                    {results.map((r, i) => (
                      <tr key={r.name} style={{ color: r.me ? '#ff9a3c' : undefined, fontWeight: r.me ? 900 : 400 }}>
                        <td>{i + 1}º</td>
                        <td>{r.name}</td>
                        <td>{fmt(r.time)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {champ && (
                <div className="muted" style={{ marginBottom: 8 }}>
                  <T es="Clasificación" />: {Object.entries(champ.points)
                    .sort((a, b) => b[1] - a[1])
                    .map(([n, p]) => `${n} ${p}`)
                    .join(' · ')}
                </div>
              )}
              <div className="row">
                <button className="btn" onClick={afterRace}>
                  <T es="Continuar" /> ▶
                </button>
                <button className="btn dark" onClick={() => setPhase('postq')}>
                  <T es="Pregunta extra (+30)" hy="Լրացուցիչ հարց (+30)" />
                </button>
              </div>
            </div>
          </div>
        )}
        {phase === 'postq' && (
          <div className="center-modal">
            <RandomQuestionPanel
              
              mode="racing"
              title="Parada en boxes"
              onNext={(ok) => {
                if (ok) {
                  reward(30, 10);
                  updateProgress((p) => ({ upgrades: { ...p.upgrades, nitro: Math.min(5, p.upgrades.nitro + (Math.random() < 0.25 ? 1 : 0)) } }));
                }
                afterRace();
              }}
            />
          </div>
        )}
      </GameShell>
      {celebrate && (
        <Celebration
          title={celebrate.title}
          voice={celebrate.voice}
          onClose={() => {
            setCelebrate(null);
            setChamp(null);
            setPhase('select');
          }}
        />
      )}
    </div>
  );
}

function BoostLines() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setOn(input.boost), 100);
    return () => clearInterval(id);
  }, []);
  if (!on) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 4,
        background: 'repeating-conic-gradient(from 0deg at 50% 55%, rgba(255,255,255,0.0) 0deg 4deg, rgba(160,240,255,0.14) 4.5deg 5deg)',
        maskImage: 'radial-gradient(circle at 50% 55%, transparent 28%, black 70%)',
        WebkitMaskImage: 'radial-gradient(circle at 50% 55%, transparent 28%, black 70%)',
      }}
    />
  );
}
