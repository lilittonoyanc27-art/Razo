import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun, useChaseCamera } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type AnimState, type PersonLook } from '../three/Person';
import { Car, CARS, newVehicleState, type CarStyle, type VehicleState } from '../three/Vehicles';
import { City, nightRef, lightPhase } from './world/City';
import { buildCity, PLACES, ROADS, ROAD_W, HALF, NPC_LINES, DELIVERIES, type Place } from './world/cityData';
import { newBody, stepCar, collideBoxes, clamp, type Body } from '../core/physics';
import { input, pressed, touchPressed, keyName } from '../core/input';
import { stepWalker, updateCamYaw } from '../three/controls';
import { useStore, getState, reward, completeDaily, addTrophy, unlockAchievement, updateProgress } from '../core/store';
import { EngineSound, playMusic, ambient, sfx } from '../core/audio';
import { speak, autoSay, onSpeaking, type VoiceRole } from '../core/speech';
import { randomQuestion, shuffleOptions, type Question } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel } from '../ui/QuestionPanel';
import { T, SpeakBtn } from '../ui/T';
import type { ModeProps } from './types';

// ---------------------------------------------------------------- types
interface ParkedCar {
  body: Body;
  color: string;
  style: CarStyle;
  state: React.MutableRefObject<VehicleState>;
  own?: boolean;
}
interface Traffic {
  axis: 'x' | 'z';
  line: number;
  dir: 1 | -1;
  s: number;
  v: number;
  color: string;
  style: CarStyle;
  state: React.MutableRefObject<VehicleState>;
}
interface Ped {
  axis: 'x' | 'z';
  line: number;
  s: number;
  dir: 1 | -1;
  min: number;
  max: number;
  look: PersonLook;
  anim: React.MutableRefObject<AnimState>;
  npc: Npc; // so passers-by can be talked to
}
interface Npc {
  id: string;
  pos: [number, number];
  heading: number;
  look: PersonLook;
  anim: React.MutableRefObject<AnimState>;
  role: VoiceRole;
  name: string;
}
type Near = { kind: 'place'; place: Place } | { kind: 'car'; idx: number } | { kind: 'npc'; npc: Npc } | { kind: 'clue'; id: string } | { kind: 'exit' } | null;

interface World {
  player: Body;
  anim: React.MutableRefObject<AnimState>;
  mode: 'walk' | 'drive';
  carIdx: number;
  cam: { yaw: number; pitch: number };
  target: [number, number] | null;
  near: Near;
  time: { current: number };
  rain: boolean;
  paused: boolean;
  freeze: boolean;
  speed: number;
  boost: number;
  onAction: () => void;
  talkingPed: number;
  clues: { id: string; pos: [number, number]; found: boolean }[];
}

const PED_F = ['Carmen', 'Lucía', 'Sofía', 'Elena', 'Paula', 'Marta'];
const PED_M = ['Javier', 'Hugo', 'Mateo', 'Álvaro', 'Sergio', 'Daniel'];
const SKIN = ['#e7b48f', '#c98d63', '#8a5a3c', '#f6dcc4', '#a8754f'];
const SHIRTS = ['#1a62ff', '#e01a3c', '#2bd47d', '#ffcc33', '#f4f4f4', '#7b2cbf', '#18181c', '#00b4d8'];
const randLook = (i: number, female = false): PersonLook => ({
  shirt: SHIRTS[i % SHIRTS.length],
  shorts: ['#22314d', '#333', '#5a4a3a', '#1f1f1f'][i % 4],
  skin: SKIN[i % SKIN.length],
  hair: ['#1a120c', '#3b2414', '#6b4423', '#111', '#c9a36b'][i % 5],
  hairStyle: female ? 'long' : (['short', 'spiky', 'bald', 'cap'] as const)[i % 4],
  shoes: ['#fff', '#222', '#8a4a20'][i % 3],
  female,
  longPants: !female && i % 2 === 0,
  sleeves: i % 3 === 0 ? 'long' : 'short',
});

// ---------------------------------------------------------------- mission script
const MISSION_STEPS = [
  {
    npc: 'coach',
    place: 'estadio',
    lines: [
      { who: 'Entrenador', role: 'coach' as VoiceRole, es: '¡Raz, menos mal que estás aquí! ¡La copa del campeonato ha desaparecido!', hy: 'Ռազ, լավ է, որ այստեղ ես։ Առաջնության գավաթն անհետացել է։' },
      { who: 'Raz', role: 'narrator' as VoiceRole, es: '¿Cuándo la viste por última vez?', hy: 'Վերջին անգամ ե՞րբ ես այն տեսել։' },
      { who: 'Entrenador', role: 'coach' as VoiceRole, es: 'La vi ayer por la tarde en el vestuario. Pregunta en el restaurante, el camarero lo ve todo.', hy: 'Տեսել եմ երեկ կեսօրից հետո հանդերձարանում։ Հարցրու ռեստորանում, մատուցողը ամեն ինչ տեսնում է։' },
    ],
    q: { q: '¿Adónde tienes que ir ahora?', qHy: 'Հիմա ու՞ր պետք է գնաս։', options: ['Al restaurante', 'Al aeropuerto', 'A la playa', 'Al hotel'], optionsHy: ['Ռեստորան', 'Օդանավակայան', 'Լողափ', 'Հյուրանոց'], answer: 0, expl: 'El entrenador dice: «Pregunta en el restaurante».', explHy: 'Մարզիչն ասում է՝ «Հարցրու ռեստորանում»։' },
    next: 'restaurante',
  },
  {
    npc: 'waiter',
    place: 'restaurante',
    lines: [
      { who: 'Raz', role: 'narrator' as VoiceRole, es: '¿Has visto la copa?', hy: 'Տեսե՞լ ես գավաթը։' },
      { who: 'Camarero', role: 'friend' as VoiceRole, es: 'Sí, la vi ayer cerca del estadio. Un hombre la llevaba en una caja grande.', hy: 'Այո, երեկ տեսա մարզադաշտի մոտ։ Մի տղամարդ այն տանում էր մեծ արկղի մեջ։' },
      { who: 'Raz', role: 'narrator' as VoiceRole, es: '¿A qué hora?', hy: 'Ժամը քանիսի՞ն։' },
      { who: 'Camarero', role: 'friend' as VoiceRole, es: 'Sobre las seis de la tarde. Después fue al supermercado.', hy: 'Մոտավորապես երեկոյան ժամը վեցին։ Հետո գնաց սուպերմարկետ։' },
    ],
    q: { q: '¿A qué hora vio el camarero la copa?', qHy: 'Ժամը քանիսի՞ն է մատուցողը տեսել գավաթը։', options: ['A las seis de la tarde', 'A las seis de la mañana', 'A las doce', 'A las nueve de la noche'], optionsHy: ['Երեկոյան ժամը վեցին', 'Առավոտյան ժամը վեցին', 'Ժամը տասներկուսին', 'Գիշերը ժամը իննին'], answer: 0, expl: '«Sobre las seis de la tarde» = alrededor de las 18:00.', explHy: '«Sobre las seis de la tarde» = մոտավորապես ժամը 18:00-ին։' },
    next: 'supermercado',
  },
  {
    npc: 'cashier',
    place: 'supermercado',
    lines: [
      { who: 'Cajera', role: 'female' as VoiceRole, es: '¡Hola, Raz! Sí, ayer vino un hombre con una caja. Compró papel de regalo y una cinta naranja.', hy: 'Բարև, Ռազ։ Այո, երեկ մի տղամարդ եկավ արկղով։ Գնեց նվերի թուղթ և նարնջագույն ժապավեն։' },
      { who: 'Cajera', role: 'female' as VoiceRole, es: 'Dijo que iba a preparar algo en el parque. Busca pistas allí: hay tres.', hy: 'Ասաց, որ պատրաստվում է ինչ-որ բան անել այգում։ Այնտեղ հետքեր փնտրիր․ երեքն են։' },
    ],
    q: { q: '¿Qué compró el hombre?', qHy: 'Ի՞նչ գնեց տղամարդը։', options: ['Papel de regalo y una cinta', 'Pan y leche', 'Un balón', 'Una pizza'], optionsHy: ['Նվերի թուղթ և ժապավեն', 'Հաց և կաթ', 'Գնդակ', 'Պիցցա'], answer: 0, expl: 'La cajera dice: «Compró papel de regalo y una cinta naranja».', explHy: 'Գանձապահն ասում է՝ «Գնեց նվերի թուղթ և նարնջագույն ժապավեն»։' },
    next: 'parque',
  },
];

const CLUES = [
  { id: 'cinta', pos: [-52, 30] as [number, number], es: 'Una cinta naranja. ¡Es la cinta del supermercado!', hy: 'Նարնջագույն ժապավեն։ Սա սուպերմարկետի ժապավենն է։' },
  { id: 'huella', pos: [-26, 52] as [number, number], es: 'Huellas de zapatos que van hacia la calle. Alguien caminó por aquí.', hy: 'Կոշիկների հետքեր, որոնք գնում են դեպի փողոց։ Ինչ-որ մեկը քայլել է այստեղով։' },
  { id: 'nota', pos: [-40, 58] as [number, number], es: 'Una nota: «La copa está en el estudio de televisión. ¡Es una sorpresa para Raz!»', hy: 'Գրություն՝ «Գավաթը հեռուստաստուդիայում է։ Սա անակնկալ է Ռազի համար»։' },
];

// ---------------------------------------------------------------- 3D scene
function Rain({ on }: { on: boolean }) {
  const ref = useRef<THREE.LineSegments>(null);
  const N = 1500;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 80,
        y = Math.random() * 40,
        z = (Math.random() - 0.5) * 80;
      p.set([x, y, z, x + 0.1, y - 0.8, z], i * 6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const { camera } = useThree();
  useFrame((_, dt) => {
    if (!ref.current || !on) return;
    ref.current.position.set(camera.position.x, 0, camera.position.z);
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      let y = a.getY(i * 2) - dt * 30;
      if (y < 0) y += 40;
      a.setY(i * 2, y);
      a.setY(i * 2 + 1, y - 0.8);
    }
    a.needsUpdate = true;
  });
  return (
    <lineSegments ref={ref} geometry={geo} visible={on}>
      <lineBasicMaterial color="#aac8ff" transparent opacity={0.45} />
    </lineSegments>
  );
}

function GpsArrow({ world, target }: { world: World; target: { current: THREE.Group | null } }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = world.target;
    g.visible = !!t;
    if (!t || !target.current) return;
    const p = target.current.position;
    g.position.set(p.x, p.y + (world.mode === 'drive' ? 3.6 : 2.6) + Math.sin(clock.elapsedTime * 3) * 0.15, p.z);
    g.rotation.y = Math.atan2(t[0] - p.x, t[1] - p.z);
  });
  return (
    <group ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.3]}>
        <coneGeometry args={[0.35, 0.9, 4]} />
        <meshBasicMaterial color="#00e5ff" toneMapped={false} />
      </mesh>
    </group>
  );
}

function WorldScene({ world, parked, traffic, peds, npcs, colliders, buildings }: { world: World; parked: ParkedCar[]; traffic: Traffic[]; peds: Ped[]; npcs: Npc[]; colliders: ReturnType<typeof buildCity>['colliders']; buildings: ReturnType<typeof buildCity>['buildings'] }) {
  const quality = useStore((s) => s.settings.quality);
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), [prog.outfit]);
  const playerG = useRef<THREE.Group>(null);
  const carGs = useRef<(THREE.Group | null)[]>([]);
  const trafficGs = useRef<(THREE.Group | null)[]>([]);
  const pedGs = useRef<(THREE.Group | null)[]>([]);
  const followRef = useRef<THREE.Group | null>(null);
  const chase = useChaseCamera();
  const engine = useRef<EngineSound | null>(null);
  const clueGs = useRef<(THREE.Group | null)[]>([]);
  const def = CARS.find((c) => c.id === prog.selectedCar) || CARS[0];
  const up = prog.upgrades;
  const params = { maxSpeed: 26 + def.speed * 20 + up.engine * 3, accel: 12 + def.accel * 10 + up.engine * 1.5, brake: 30, turn: 1.9 + def.grip * 0.6, grip: 5 + def.grip * 5 + up.grip, boostMul: 1.35 + up.nitro * 0.05 };

  useEffect(() => {
    engine.current = new EngineSound('car');
    return () => engine.current?.stop();
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (world.paused) return;
    world.time.current = (world.time.current + dt / 360) % 1;
    const elev = Math.sin((world.time.current - 0.25) * Math.PI * 2);
    nightRef.current = clamp(0.35 - elev * 2.5, 0, 1);
    const p = world.player;
    const freeze = world.freeze;

    // ---- player
    if (world.mode === 'walk') {
      if (!freeze) {
        const sp = stepWalker(p, world.cam, world.anim.current, dt, { boxes: colliders, run: 8.5 });
        updateCamYaw(world.cam, p.heading, sp > 0.5, dt);
      } else {
        world.anim.current.speed = 0;
        updateCamYaw(world.cam, p.heading, false, dt);
      }
      p.x = clamp(p.x, -HALF - 40, HALF + 30);
      p.z = clamp(p.z, -HALF - 30, 240);
      world.speed = Math.hypot(p.vx, p.vz);
      if (playerG.current) {
        playerG.current.visible = true;
        playerG.current.position.set(p.x, p.y, p.z);
        playerG.current.rotation.y = p.heading;
      }
      followRef.current = playerG.current;
      engine.current?.set(0, false);
      // NPC car bump
      for (const t of traffic) {
        const tx = t.axis === 'x' ? t.s : t.line,
          tz = t.axis === 'x' ? t.line : t.s;
        const d = Math.hypot(p.x - tx, p.z - tz);
        if (d < 1.8) {
          p.x += ((p.x - tx) / d) * (1.8 - d);
          p.z += ((p.z - tz) / d) * (1.8 - d);
        }
      }
    } else {
      const c = parked[world.carIdx];
      const b = c.body;
      const boosting = input.boost && world.boost > 0 && !freeze;
      const inp = freeze ? { throttle: 0, steer: 0, brake: true, boost: false } : { throttle: input.y, steer: -input.x, brake: input.brake, boost: boosting, handbrake: input.brake && Math.abs(b.speed) > 8 };
      const onRoad = ROADS.some((r) => Math.abs(b.x - r) < ROAD_W / 2) || ROADS.some((r) => Math.abs(b.z - r) < ROAD_W / 2);
      stepCar(b, inp, params, dt, onRoad ? 1 : 0.7);
      if (boosting) world.boost = Math.max(0, world.boost - dt * 25);
      else world.boost = Math.min(100, world.boost + dt * 4);
      const sp = Math.abs(b.speed);
      if (collideBoxes(b, 1.9, colliders, 0.2) && sp > 6) sfx.crash();
      for (const t of traffic) {
        const tx = t.axis === 'x' ? t.s : t.line,
          tz = t.axis === 'x' ? t.line : t.s;
        const d = Math.hypot(b.x - tx, b.z - tz);
        if (d < 3.6) {
          const nx = (b.x - tx) / d,
            nz = (b.z - tz) / d;
          b.x += nx * (3.6 - d);
          b.z += nz * (3.6 - d);
          if (sp > 5) sfx.crash();
          b.vx *= 0.5;
          b.vz *= 0.5;
        }
      }
      for (let i = 0; i < parked.length; i++) {
        if (i === world.carIdx) continue;
        const o = parked[i].body;
        const d = Math.hypot(b.x - o.x, b.z - o.z);
        if (d < 3.8) {
          b.x += ((b.x - o.x) / d) * (3.8 - d);
          b.z += ((b.z - o.z) / d) * (3.8 - d);
          b.vx *= 0.6;
          b.vz *= 0.6;
        }
      }
      b.x = clamp(b.x, -HALF - 30, HALF + 30);
      b.z = clamp(b.z, -HALF - 30, 232);
      c.state.current.speed = b.speed;
      c.state.current.steer = inp.steer;
      c.state.current.brake = inp.brake || inp.throttle < 0;
      c.state.current.boost = !!inp.boost;
      world.speed = sp;
      p.x = b.x;
      p.z = b.z;
      if (playerG.current) playerG.current.visible = false;
      followRef.current = carGs.current[world.carIdx];
      engine.current?.set(Math.min(1, sp / params.maxSpeed), !!inp.boost);
      updateCamYaw(world.cam, b.heading, true, dt, 4);
    }
    // parked cars transforms
    parked.forEach((c, i) => {
      const g = carGs.current[i];
      if (g) {
        g.position.set(c.body.x, 0, c.body.z);
        g.rotation.y = c.body.heading;
      }
    });

    // ---- traffic
    const ph = lightPhase.current;
    traffic.forEach((t, i) => {
      const tx = t.axis === 'x' ? t.s : t.line;
      const tz = t.axis === 'x' ? t.line : t.s;
      let want = 11;
      const green = (t.axis === 'x') === (ph === 0);
      if (!green) {
        for (const c of ROADS) {
          const ahead = (c - t.s) * t.dir - ROAD_W / 2 - 1.5;
          if (ahead > 0 && ahead < 7) want = 0;
        }
      }
      // keep distance from player / player car
      const fx = t.axis === 'x' ? t.dir : 0,
        fz = t.axis === 'z' ? t.dir : 0;
      const dx = p.x - tx,
        dz = p.z - tz;
      const along = dx * fx + dz * fz,
        side = Math.abs(dx * fz - dz * fx);
      if (along > 0 && along < 10 && side < 2.6) want = 0;
      t.v += (want - t.v) * Math.min(1, dt * (want < t.v ? 4 : 1.2));
      t.s += t.v * t.dir * dt;
      if (t.s > HALF + 15) t.s = -HALF - 15;
      if (t.s < -HALF - 15) t.s = HALF + 15;
      t.state.current.speed = t.v;
      t.state.current.brake = want === 0;
      const g = trafficGs.current[i];
      if (g) {
        g.position.set(tx, 0, tz);
        g.rotation.y = t.axis === 'x' ? (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : t.dir > 0 ? 0 : Math.PI;
      }
    });

    // ---- pedestrians
    peds.forEach((pd, i) => {
      const px = pd.axis === 'x' ? pd.s : pd.line,
        pz = pd.axis === 'x' ? pd.line : pd.s;
      pd.npc.pos = [px, pz];
      const g = pedGs.current[i];
      const nearPlayer = world.mode === 'walk' && Math.hypot(p.x - px, p.z - pz) < 3;
      if (world.talkingPed === i || nearPlayer) {
        // stop, turn to Raz and greet
        pd.anim.current.speed = 0;
        if (pd.anim.current.pose !== 'wave' && world.talkingPed !== i) {
          pd.anim.current.pose = 'wave';
          pd.anim.current.t = 0;
        }
        if (world.talkingPed === i) pd.anim.current.pose = 'idle';
        if (g) {
          g.position.set(px, 0, pz);
          g.rotation.y = Math.atan2(p.x - px, p.z - pz);
        }
        return;
      }
      if (pd.anim.current.pose === 'wave') pd.anim.current.pose = 'run';
      pd.s += pd.dir * 1.4 * dt;
      if (pd.s > pd.max || pd.s < pd.min) pd.dir = (pd.dir * -1) as 1 | -1;
      pd.anim.current.speed = 1.4;
      if (g) {
        if (pd.axis === 'x') {
          g.position.set(pd.s, 0, pd.line);
          g.rotation.y = pd.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          g.position.set(pd.line, 0, pd.s);
          g.rotation.y = pd.dir > 0 ? 0 : Math.PI;
        }
      }
    });

    // ---- npc idle facing player when close
    npcs.forEach((n) => {
      const d = Math.hypot(p.x - n.pos[0], p.z - n.pos[1]);
      n.anim.current.pose = d < 6 ? 'wave' : 'idle';
    });
    clueGs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.y += dt * 2;
      g.visible = !world.clues[i]?.found;
    });

    // ---- nearest interaction
    let near: Near = null;
    let best = 1e9;
    const consider = (d: number, n: Near, r: number) => {
      if (d < r && d < best) {
        best = d;
        near = n;
      }
    };
    if (world.mode === 'walk') {
      PLACES.forEach((pl) => consider(Math.hypot(p.x - pl.pos[0], p.z - pl.pos[1]), { kind: 'place', place: pl }, 3));
      parked.forEach((c, i) => consider(Math.hypot(p.x - c.body.x, p.z - c.body.z), { kind: 'car', idx: i }, 3.4));
      npcs.forEach((n) => consider(Math.hypot(p.x - n.pos[0], p.z - n.pos[1]), { kind: 'npc', npc: n }, 2.6));
      if (world.clues.length === 0) peds.forEach((pd) => consider(Math.hypot(p.x - pd.npc.pos[0], p.z - pd.npc.pos[1]), { kind: 'npc', npc: pd.npc }, 2.6));
      world.clues.forEach((c) => !c.found && consider(Math.hypot(p.x - c.pos[0], p.z - c.pos[1]), { kind: 'clue', id: c.id }, 2.4));
    } else {
      PLACES.forEach((pl) => consider(Math.hypot(p.x - pl.pos[0], p.z - pl.pos[1]), { kind: 'place', place: pl }, 4.5));
      if (!near && Math.abs(world.speed) < 2) near = { kind: 'exit' };
    }
    world.near = near;
    if (!freeze && (pressed('e') || touchPressed('action'))) world.onAction();

    // ---- camera
    const fol = followRef.current;
    if (fol) {
      const drive = world.mode === 'drive';
      const dist = drive ? 9 + Math.min(4, world.speed / 10) : 4.6 - world.cam.pitch * 1.2;
      const height = drive ? 3.4 : 1.9 + world.cam.pitch * 2.6;
      chase(fol.position, world.cam.yaw, dist, height, dt, drive ? 4 : 1.5, drive ? 5 : 8, drive ? 1.2 : 1.5);
    }
  });

  const shadows = quality !== 'low';
  return (
    <>
      <SkyAndSun time={world.time} follow={followRef} shadowRange={quality === 'high' ? 70 : 45} fogNear={quality === 'low' ? 60 : 120} fogFar={quality === 'low' ? 260 : 520} />
      <City shadows={shadows} buildings={buildings} time={world.time} lowDetail={quality === 'low'} />
      <group ref={playerG}>
        <Person look={look} anim={world.anim} />
      </group>
      {parked.map((c, i) => (
        <group key={i} ref={(g) => (carGs.current[i] = g)}>
          <Car color={c.color} style={c.style} state={c.state} castShadow={shadows} />
        </group>
      ))}
      {traffic.map((t, i) => (
        <group key={i} ref={(g) => (trafficGs.current[i] = g)}>
          <Car color={t.color} style={t.style} state={t.state} castShadow={quality === 'high'} />
        </group>
      ))}
      {peds.map((pd, i) => (
        <group key={i} ref={(g) => (pedGs.current[i] = g)}>
          <Person look={pd.look} anim={pd.anim} castShadow={quality === 'high'} />
        </group>
      ))}
      {npcs.map((n) => (
        <group key={n.id} position={[n.pos[0], 0, n.pos[1]]} rotation={[0, n.heading, 0]}>
          <Person look={n.look} anim={n.anim} castShadow={shadows} />
          <mesh position={[0, 2.35, 0]}>
            <octahedronGeometry args={[0.18]} />
            <meshBasicMaterial color="#ffcc33" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {world.clues.map((c, i) => (
        <group key={c.id} position={[c.pos[0], 1, c.pos[1]]} ref={(g) => (clueGs.current[i] = g)}>
          <mesh>
            <octahedronGeometry args={[0.5]} />
            <meshStandardMaterial color="#ffcc33" emissive="#ff9a00" emissiveIntensity={1.5} />
          </mesh>
          <pointLight color="#ffaa00" intensity={8} distance={6} />
        </group>
      ))}
      <GpsArrow world={world} target={followRef} />
      <Rain on={world.rain} />
    </>
  );
}

// ---------------------------------------------------------------- Minimap
function Minimap({ world, full, onPick }: { world: World; full?: boolean; onPick?: (p: Place) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const secrets = useStore((s) => s.progress.secrets);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d')!;
      const W = c.width,
        H = c.height;
      const p = world.player;
      const scale = full ? W / 520 : W / 220;
      const cx = full ? 0 : p.x,
        cz = full ? 20 : p.z;
      const tx = (x: number) => W / 2 - (x - cx) * scale; // screen x mirrored so +x is left (camera convention)
      const tz = (z: number) => H / 2 - (z - cz) * scale;
      ctx.fillStyle = '#2d5a2a';
      ctx.fillRect(0, 0, W, H);
      // sea / sand
      ctx.fillStyle = '#d9bf8c';
      ctx.fillRect(0, tz(250), W, tz(200) - tz(250));
      ctx.fillStyle = '#1aa3c9';
      ctx.fillRect(0, 0, W, tz(240));
      // blocks
      ctx.fillStyle = '#5c5f66';
      for (const bx of [-120, -40, 40, 120]) for (const bz of [-120, -40, 40, 120]) ctx.fillRect(tx(bx + 33), tz(bz + 33), 66 * scale, 66 * scale);
      // roads
      ctx.fillStyle = '#d8d8d8';
      for (const r of ROADS) {
        ctx.fillRect(tx(r + ROAD_W / 2), tz(HALF), ROAD_W * scale, HALF * 2 * scale);
        ctx.fillRect(tx(HALF), tz(r + ROAD_W / 2), HALF * 2 * scale, ROAD_W * scale);
      }
      // places
      PLACES.forEach((pl) => {
        if (pl.hidden && !secrets.includes(pl.id)) return;
        ctx.fillStyle = pl.color;
        ctx.beginPath();
        ctx.arc(tx(pl.pos[0]), tz(pl.pos[1]), full ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        if (full) {
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 11px Inter, Arial';
          ctx.fillText(pl.es, tx(pl.pos[0]) + 9, tz(pl.pos[1]) + 4);
        }
      });
      // target route
      if (world.target) {
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(tx(p.x), tz(p.z));
        ctx.lineTo(tx(world.target[0]), tz(world.target[1]));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.arc(tx(world.target[0]), tz(world.target[1]), 7, 0, Math.PI * 2);
        ctx.fill();
      }
      // player
      ctx.save();
      ctx.translate(tx(p.x), tz(p.z));
      ctx.rotate(-world.cam.yaw);
      ctx.fillStyle = '#ff7a00';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [full, secrets]);
  if (full)
    return (
      <canvas
        ref={ref}
        width={520}
        height={560}
        style={{ width: 'min(520px, 90vw)', borderRadius: 14, border: '2px solid #ff7a00', cursor: 'crosshair' }}
        onClick={(e) => {
          const r = (e.target as HTMLCanvasElement).getBoundingClientRect();
          const sx = ((e.clientX - r.left) / r.width) * 520,
            sy = ((e.clientY - r.top) / r.height) * 560;
          const scale = 520 / 520;
          const x = -(sx - 260) / scale,
            z = -(sy - 280) / scale + 20;
          let best: Place | null = null,
            bd = 30;
          PLACES.forEach((pl) => {
            const d = Math.hypot(pl.pos[0] - x, pl.pos[1] - z);
            if (d < bd && (!pl.hidden || secrets.includes(pl.id))) {
              bd = d;
              best = pl;
            }
          });
          if (best) onPick?.(best);
        }}
      />
    );
  return (
    <div className="minimap">
      <canvas ref={ref} width={170} height={170} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

// ---------------------------------------------------------------- Main component
type Dialog =
  | { kind: 'npc'; npc: Npc; line: { es: string; hy: string }; q: Question; phase: 'talk' | 'q' }
  | { kind: 'mission'; step: number; line: number; phase: 'talk' | 'q' }
  | { kind: 'clue'; es: string; hy: string }
  | { kind: 'info'; es: string; hy: string; then?: () => void }
  | null;

export default function OpenWorld({ onExit, go, params, onFinish }: ModeProps) {
  const screen = (params?.screen as string) || 'world';
  const [paused, setPaused] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [hud, setHud] = useState({ near: null as Near, speed: 0, mode: 'walk', boost: 100, dist: 0, night: 0 });
  const [celebrate, setCelebrate] = useState<null | { title: string; voice: string }>(null);
  const prog = getState().progress;

  const { colliders, buildings } = useMemo(() => buildCity(), []);
  const quality = getState().settings.quality;
  const counts = quality === 'low' ? { traffic: 6, peds: 6 } : quality === 'medium' ? { traffic: 10, peds: 10 } : { traffic: 16, peds: 16 };

  const parked = useMemo<ParkedCar[]>(() => {
    const def = CARS.find((c) => c.id === prog.selectedCar) || CARS[0];
    const mk = (x: number, z: number, h: number, color: string, style: CarStyle, own = false): ParkedCar => ({ body: newBody(x, z, h), color, style, state: { current: newVehicleState() }, own });
    return [
      mk(-12, -60, Math.PI / 2, prog.carColor, def.style, true),
      mk(-90, 30, 0, '#1a62ff', 'muscle'),
      mk(30, 90, Math.PI / 2, '#ffcc00', 'taxi'),
      mk(90, -30, 0, '#18181c', 'super'),
      mk(-20, 205, Math.PI / 2, '#2bd47d', 'suv'),
    ];
  }, []);

  const traffic = useMemo<Traffic[]>(() => {
    const arr: Traffic[] = [];
    const styles: CarStyle[] = ['sport', 'taxi', 'suv', 'muscle', 'van', 'taxi'];
    for (let i = 0; i < counts.traffic; i++) {
      const axis = i % 2 ? 'x' : 'z';
      const road = ROADS[(i * 3) % ROADS.length];
      const dir = (i % 4 < 2 ? 1 : -1) as 1 | -1;
      // right-hand traffic: offset to the right of the driving direction
      const off = axis === 'x' ? 3.5 * dir : -3.5 * dir;
      arr.push({ axis, line: road + off, dir, s: -HALF + ((i * 67) % (HALF * 2)), v: 10, color: SHIRTS[(i * 3) % SHIRTS.length], style: styles[i % styles.length], state: { current: newVehicleState() } });
    }
    return arr;
  }, []);

  const peds = useMemo<Ped[]>(() => {
    const arr: Ped[] = [];
    for (let i = 0; i < counts.peds; i++) {
      const axis = i % 2 ? 'x' : 'z';
      const road = ROADS[(i * 2 + 1) % ROADS.length];
      const side = i % 3 ? 1 : -1;
      const start = -150 + ((i * 53) % 300);
      const female = i % 3 === 1;
      const look = randLook(i, female);
      const anim = { current: newAnim('run') };
      const name = female ? PED_F[i % PED_F.length] : PED_M[i % PED_M.length];
      arr.push({ axis, line: road + side * (ROAD_W / 2 + 1.4), s: start, dir: i % 2 ? 1 : -1, min: start - 30, max: start + 30, look, anim, npc: { id: `ped${i}`, pos: [0, 0], heading: 0, look, anim, role: female ? 'female' : i % 2 ? 'friend' : 'coach', name } });
    }
    return arr;
  }, []);

  const npcs = useMemo<Npc[]>(() => {
    const mk = (id: string, x: number, z: number, h: number, look: PersonLook, role: VoiceRole, name: string): Npc => ({ id, pos: [x, z], heading: h, look, anim: { current: newAnim('idle') }, role, name });
    const list: Npc[] = [];
    if (screen === 'mission') {
      list.push(mk('coach', -46, -92, 0, { ...randLook(2), shirt: '#2bd47d', longPants: true, hairStyle: 'cap' }, 'coach', 'Entrenador'));
      list.push(mk('waiter', 60, -12, 0, { ...randLook(4), shirt: '#ffffff', jacket: '#111', longPants: true, sleeves: 'long' }, 'friend', 'Camarero'));
      list.push(mk('cashier', 28, -13, 0, { ...randLook(3, true), shirt: '#2bd47d' }, 'female', 'Cajera'));
      list.push(mk('host', 28, 13, Math.PI, { ...randLook(1, true), dress: '#2a1a5e', hair: '#1a110b', skin: '#e9bf9b' }, 'host', 'Presentadora'));
    } else {
      list.push(mk('n1', -34, 14, Math.PI, randLook(5, true), 'female', 'Lucía'));
      list.push(mk('n2', 8, 214, Math.PI, randLook(6), 'friend', 'Marco'));
      list.push(mk('n3', 116, -14, 0, randLook(7, true), 'female', 'Sara'));
      list.push(mk('n4', 62, 14, Math.PI, randLook(8), 'coach', 'Andrés'));
      list.push(mk('n5', -96, -84, 0, randLook(9), 'friend', 'Hugo'));
    }
    return list;
  }, []);

  // ---- mission / delivery state
  const [mission, setMission] = useState({ step: 0, cluesFound: 0, done: false });
  const [delivery, setDelivery] = useState<{ idx: number; phase: 'brief' | 'pickup' | 'drop' | 'done'; left: number; score: number; count: number }>({ idx: Math.floor(Math.random() * DELIVERIES.length), phase: 'brief', left: 90, score: 0, count: 0 });

  const world = useRef<World>({
    player: newBody(-40, -56, Math.PI),
    anim: { current: newAnim('idle') },
    mode: 'walk',
    carIdx: -1,
    cam: { yaw: Math.PI, pitch: 0.2 },
    target: null,
    near: null,
    time: { current: 0.33 },
    rain: false,
    paused: false,
    freeze: false,
    speed: 0,
    boost: 100,
    onAction: () => {},
    talkingPed: -1,
    clues: screen === 'mission' ? CLUES.map((c) => ({ id: c.id, pos: c.pos, found: false })) : [],
  }).current;

  if (import.meta.env.DEV) (window as unknown as { __world: World; __peds: Ped[] }).__world = world;
  if (import.meta.env.DEV) (window as unknown as { __peds: Ped[] }).__peds = peds;
  world.paused = paused;
  world.freeze = !!dialog || mapOpen || !!celebrate;
  if (!dialog) world.talkingPed = -1;

  useEffect(() => {
    playMusic(screen === 'mission' ? 'mystery' : 'calm');
    ambient('city', 0.06);
    if (screen === 'world') autoSay('¡Bienvenido a la ciudad, Raz! Explora, habla con la gente y elige tu aventura.');
    if (screen === 'mission') {
      setDialog({ kind: 'info', es: 'Misión secreta: ¡la copa del campeonato ha desaparecido! Ve al estadio y habla con el entrenador.', hy: 'Գաղտնի առաքելություն․ առաջնության գավաթն անհետացել է։ Գնա մարզադաշտ և խոսիր մարզչի հետ։' });
      speak('Misión secreta: ¡la copa del campeonato ha desaparecido! Ve al estadio y habla con el entrenador.');
      world.target = [-46, -92];
    }
    const off = onSpeaking((s, role) => {
      npcs.forEach((n) => (n.anim.current.talk = s && n.role === role));
      peds.forEach((pd, i) => (pd.anim.current.talk = s && world.talkingPed === i && pd.npc.role === role));
    });
    return () => {
      off();
      ambient(null);
    };
  }, []);

  // HUD polling
  useEffect(() => {
    const id = setInterval(() => {
      const t = world.target;
      setHud({
        near: world.near,
        speed: Math.round(world.speed * 3.6),
        mode: world.mode,
        boost: Math.round(world.boost),
        dist: t ? Math.round(Math.hypot(world.player.x - t[0], world.player.z - t[1])) : 0,
        night: nightRef.current,
      });
      // delivery arrival checks
      if (screen === 'delivery') checkDelivery();
      if (screen === 'mission' && mission.step === 3 && mission.cluesFound >= 3) {
        const d = Math.hypot(world.player.x - 28, world.player.z - 13);
        if (d < 4 && !dialog) finishMission();
      }
    }, 120);
    return () => clearInterval(id);
  });

  // delivery timer
  useEffect(() => {
    if (screen !== 'delivery' || paused || (delivery.phase !== 'pickup' && delivery.phase !== 'drop') || dialog) return;
    const id = setInterval(() => setDelivery((d) => ({ ...d, left: Math.max(0, d.left - 1) })), 1000);
    return () => clearInterval(id);
  }, [screen, paused, delivery.phase, dialog]);

  useEffect(() => {
    if (screen === 'delivery' && delivery.left === 0 && (delivery.phase === 'pickup' || delivery.phase === 'drop')) {
      sfx.wrong();
      speak('¡Se acabó el tiempo! No pasa nada, vamos con otro pedido.');
      nextDelivery(0);
    }
  }, [delivery.left]);

  function placeById(id: string) {
    return PLACES.find((p) => p.id === id)!;
  }

  function checkDelivery() {
    const d = DELIVERIES[delivery.idx];
    if (delivery.phase === 'pickup') {
      const pl = placeById(d.from);
      if (Math.hypot(world.player.x - pl.pos[0], world.player.z - pl.pos[1]) < 6) {
        sfx.coin();
        speak(`¡Muy bien! Has recogido ${d.item}. Ahora, ¡llévalo a su destino!`);
        const to = placeById(d.to);
        world.target = to.pos;
        setDelivery((s) => ({ ...s, phase: 'drop' }));
      }
    } else if (delivery.phase === 'drop') {
      const pl = placeById(d.to);
      if (Math.hypot(world.player.x - pl.pos[0], world.player.z - pl.pos[1]) < 6) {
        const stars = delivery.left > 50 ? 3 : delivery.left > 25 ? 2 : 1;
        sfx.correct();
        speak(`¡Entrega completada! Has ganado ${stars} estrellas.`);
        reward(40 + stars * 20, 30 + stars * 10);
        completeDaily('delivery');
        nextDelivery(stars);
      }
    }
  }

  function nextDelivery(stars: number) {
    world.target = null;
    setDelivery((s) => {
      const count = s.count + 1;
      if (count >= 5) {
        const total = s.score + stars;
        setTimeout(() => {
          if (total >= 10) addTrophy('entrega');
          onFinish?.({ score: Math.round((total / 15) * 100), won: total >= 8 });
          setCelebrate({ title: `${total} / 15`, voice: total >= 8 ? '¡Enhorabuena, Raz! ¡Eres el mejor repartidor de la ciudad!' : '¡Buen trabajo, Raz! ¡Sigue practicando!' });
        }, 600);
        return { ...s, phase: 'done', score: total, count };
      }
      let idx = Math.floor(Math.random() * DELIVERIES.length);
      if (idx === s.idx) idx = (idx + 1) % DELIVERIES.length;
      return { idx, phase: 'brief', left: 90, score: s.score + stars, count };
    });
  }

  function finishMission() {
    setDialog({ kind: 'info', es: '¡Sorpresa, Raz! Escondimos la copa para tu fiesta de campeón. ¡Has resuelto el misterio!', hy: 'Անակնկա՜լ, Ռազ։ Մենք թաքցրել էինք գավաթը քո չեմպիոնական տոնի համար։ Դու բացահայտեցիր առեղծվածը։', then: () => {
      reward(400, 250);
      addTrophy('detective');
      unlockAchievement('detective');
      setMission((m) => ({ ...m, done: true, step: 4 }));
      onFinish?.({ score: 100, won: true });
      setCelebrate({ title: '¡Misterio resuelto!', voice: '¡Enhorabuena, Raz! ¡Eres un verdadero detective!' });
    } });
    speak('¡Sorpresa, Raz! Escondimos la copa para tu fiesta de campeón. ¡Has resuelto el misterio!', 'host');
    world.target = null;
  }

  // ---- action button
  world.onAction = () => {
    const n = world.near;
    if (!n) return;
    sfx.click();
    if (n.kind === 'car') {
      world.mode = 'drive';
      world.carIdx = n.idx;
      world.cam.yaw = parked[n.idx].body.heading;
      sfx.door();
      speak('¡Al volante! Acelera con W y frena con S.');
      if (!getState().progress.achievements.includes('conductor')) unlockAchievement('conductor');
    } else if (n.kind === 'exit') {
      const b = parked[world.carIdx].body;
      world.player.x = b.x + Math.cos(b.heading) * 2.4;
      world.player.z = b.z - Math.sin(b.heading) * 2.4;
      world.player.vx = world.player.vz = 0;
      world.mode = 'walk';
      sfx.door();
      world.carIdx = -1;
    } else if (n.kind === 'place') {
      const pl = n.place;
      if (pl.hidden && !getState().progress.secrets.includes(pl.id)) {
        updateProgress((p) => ({ secrets: [...p.secrets, pl.id] }));
        unlockAchievement('secreto');
        speak('¡Has descubierto un lugar secreto!');
      }
      if (screen === 'world' && pl.screen) go(pl.screen);
      else if (screen === 'world') speak(`Estás en: ${pl.es}.`);
    } else if (n.kind === 'npc') {
      const npc = n.npc;
      if (screen === 'mission') {
        const st = MISSION_STEPS[mission.step];
        if (st && st.npc === npc.id) {
          setDialog({ kind: 'mission', step: mission.step, line: 0, phase: 'talk' });
          speak(st.lines[0].es, st.lines[0].role);
        } else if (npc.id === 'host' && mission.step >= 3) {
          if (mission.cluesFound >= 3) finishMission();
          else speak('Hola, Raz. Primero busca las pistas en el parque.', 'host');
        } else speak('Hola, Raz. Ahora no sé nada. ¡Sigue investigando!', npc.role);
      } else {
        const line = NPC_LINES[Math.floor(Math.random() * NPC_LINES.length)];
        world.talkingPed = peds.findIndex((pd) => pd.npc === npc);
        setDialog({ kind: 'npc', npc, line, q: randomQuestion({ noListening: false }), phase: 'talk' });
        speak(line.es, npc.role);
      }
    } else if (n.kind === 'clue') {
      const c = CLUES.find((x) => x.id === n.id)!;
      const wc = world.clues.find((x) => x.id === n.id)!;
      wc.found = true;
      sfx.coin();
      setMission((m) => ({ ...m, cluesFound: m.cluesFound + 1 }));
      setDialog({ kind: 'clue', es: c.es, hy: c.hy });
      speak(c.es);
    }
  };

  // when all clues found → go to TV studio
  useEffect(() => {
    if (screen === 'mission' && mission.step === 3 && mission.cluesFound >= 3) {
      world.target = [28, 13];
    }
  }, [mission]);

  const D = DELIVERIES[delivery.idx];
  const nearLabel = (() => {
    const n = hud.near;
    if (!n) return null;
    if (n.kind === 'car') return { es: 'Pulsa E para subir al coche', hy: 'Սեղմիր E՝ մեքենան նստելու համար' };
    if (n.kind === 'exit') return { es: 'Pulsa E para bajar del coche', hy: 'Սեղմիր E՝ մեքենայից իջնելու համար' };
    if (n.kind === 'npc') return { es: `Pulsa E para hablar con ${n.npc.name}`, hy: `Սեղմիր E՝ ${n.npc.name}-ի հետ խոսելու համար` };
    if (n.kind === 'clue') return { es: 'Pulsa E para examinar la pista', hy: 'Սեղմիր E՝ հետքը ուսումնասիրելու համար' };
    if (n.kind === 'place') return screen === 'world' && n.place.screen ? { es: `Pulsa E para entrar: ${n.place.es}`, hy: `Սեղմիր E՝ մտնելու համար․ ${n.place.hy}` } : { es: n.place.es, hy: n.place.hy };
    return null;
  })();

  const deliveryQuestion = useMemo<Question>(() => {
    const opts = [D.from, ...['hotel', 'playa', 'estadio', 'aeropuerto', 'parque', 'centro', 'tv'].filter((x) => x !== D.from && x !== D.to).slice(0, 2), D.to];
    const pls = opts.map(placeById);
    return shuffleOptions({
      id: `deliv-${delivery.idx}-${delivery.count}`,
      topic: 'movimiento',
      level: 1,
      q: '¿Adónde tienes que ir primero?',
      qHy: 'Ու՞ր պետք է գնաս առաջինը։',
      options: pls.map((p) => p.es),
      optionsHy: pls.map((p) => p.hy),
      answer: 0,
      expl: `«Recoge el pedido en…» indica el primer lugar: ${pls[0].es}.`,
      explHy: `«Recoge…» (վերցրու) ցույց է տալիս առաջին վայրը՝ ${pls[0].hy}։`,
      hint: '«Recoge» = coger algo. «Llévalo» = transportarlo a otro sitio.',
      hintHy: '«Recoge» = վերցրու։ «Llévalo» = տար այն մեկ այլ տեղ։',
    });
  }, [delivery.idx, delivery.count]);

  useEffect(() => {
    if (screen === 'delivery' && delivery.phase === 'brief') speak(D.es);
  }, [delivery.idx, delivery.count, delivery.phase]);

  return (
    <div className="app">
      <GameCanvas far={1600}>
        <WorldScene world={world} parked={parked} traffic={traffic} peds={peds} npcs={npcs} colliders={colliders} buildings={buildings} />
      </GameCanvas>
      <GameShell
        title={screen === 'mission' ? 'Misión secreta' : screen === 'delivery' ? 'Entrega contra reloj' : 'Mundo abierto'}
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        touchButtons={hud.mode === 'drive' ? [{ id: 'boost', label: 'NITRO' }, { id: 'brake', label: 'FRENO' }, { id: 'action', label: 'E' }] : [{ id: 'jump', label: 'SALTAR' }, { id: 'boost', label: 'CORRER' }, { id: 'action', label: 'E' }]}
        hint="WASD / flechas: mover · Ratón (arrastrar): cámara · Shift: correr / nitro · Espacio: saltar / freno · E: acción · M: mapa"
        right={
          <>
            <button className="btn small dark" onClick={() => setMapOpen(true)}>
              <T es="Mapa" />
            </button>
            <button
              className="btn small dark"
              onClick={() => {
                world.time.current = hud.night > 0.5 ? 0.4 : 0.85;
              }}
            >
              <T es={hud.night > 0.5 ? 'Día' : 'Noche'} />
            </button>
            <button
              className="btn small dark"
              onClick={() => {
                world.rain = !world.rain;
                ambient(world.rain ? 'wind' : 'city', world.rain ? 0.12 : 0.06);
                speak(world.rain ? 'Está lloviendo.' : 'Hace sol.');
              }}
            >
              <T es={world.rain ? 'Sol' : 'Lluvia'} />
            </button>
          </>
        }
      >
        <MapHotkey onToggle={() => setMapOpen((m) => !m)} />
        <Minimap world={world} />
        {hud.mode === 'drive' && (
          <div className="speedo panel" style={{ display: 'grid', placeItems: 'center', borderRadius: '50%' }}>
            <div style={{ textAlign: 'center' }}>
              <div className="title-xl" style={{ fontSize: 40, color: '#ff7a00' }}>
                {hud.speed}
              </div>
              <div className="muted">km/h</div>
              <div className="bar" style={{ width: 90, marginTop: 6 }}>
                <i style={{ width: `${hud.boost}%` }} />
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                NITRO
              </div>
            </div>
          </div>
        )}
        {nearLabel && !dialog && (
          <div style={{ position: 'absolute', bottom: 120, left: '50%', transform: 'translateX(-50%)', zIndex: 14 }}>
            <div className="instruction" style={{ borderColor: '#ff7a00' }}>
              <T es={nearLabel.es} hy={nearLabel.hy} speakBtn />
            </div>
          </div>
        )}
        {world.target && (
          <div style={{ position: 'absolute', top: 60, right: 14, zIndex: 13 }} className="chip">
            GPS · {hud.dist} m
          </div>
        )}

        {/* ---------------- Delivery HUD ---------------- */}
        {screen === 'delivery' && delivery.phase !== 'done' && (
          <div className="panel" style={{ position: 'absolute', left: 12, top: 64, padding: 10, maxWidth: 330, zIndex: 13 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>
                <T es="Pedido" /> {delivery.count + 1}/5
              </b>
              <span className="chip" style={{ color: delivery.left < 20 ? '#ff7b88' : '#fff' }}>
                ⏱ {delivery.left}s
              </span>
            </div>
            <div style={{ marginTop: 6 }}>
              <T es={D.es} hy={D.hy} speakBtn />
            </div>
            <div className="muted" style={{ marginTop: 4 }}>
              {delivery.phase === 'pickup' && <T es="Recoge el pedido" />}
              {delivery.phase === 'drop' && <T es="Entrega el pedido" />} · ★ {delivery.score}
            </div>
          </div>
        )}
        {screen === 'delivery' && delivery.phase === 'brief' && !celebrate && (
          <div className="center-modal">
            <div className="col" style={{ alignItems: 'center' }}>
              <div className="instruction">
                <T es={D.es} hy={D.hy} speakBtn />
              </div>
              <QuestionPanel
                q={deliveryQuestion}
                mode="delivery"
                title="Pedido"
                onNext={() => {
                  world.target = placeById(D.from).pos;
                  setDelivery((s) => ({ ...s, phase: 'pickup', left: 90 }));
                }}
              />
            </div>
          </div>
        )}

        {/* ---------------- Mission HUD ---------------- */}
        {screen === 'mission' && !mission.done && (
          <div className="panel" style={{ position: 'absolute', left: 12, top: 64, padding: 10, maxWidth: 320, zIndex: 13 }}>
            <b>
              <T es="Objetivo" />:
            </b>{' '}
            {mission.step < 3 ? (
              <T es={`Habla con: ${['el entrenador (estadio)', 'el camarero (restaurante)', 'la cajera (supermercado)'][mission.step]}`} hy={['Խոսիր մարզչի հետ (մարզադաշտ)', 'Խոսիր մատուցողի հետ (ռեստորան)', 'Խոսիր գանձապահի հետ (սուպերմարկետ)'][mission.step]} />
            ) : mission.cluesFound < 3 ? (
              <T es={`Busca pistas en el parque (${mission.cluesFound}/3)`} hy={`Հետքեր փնտրիր այգում (${mission.cluesFound}/3)`} />
            ) : (
              <T es="Ve al estudio de televisión" hy="Գնա հեռուստաստուդիա" />
            )}
          </div>
        )}

        {/* ---------------- Dialogs ---------------- */}
        {dialog?.kind === 'npc' && (
          <div className="center-modal">
            {dialog.phase === 'talk' ? (
              <div className="panel glow" style={{ padding: 18, maxWidth: 560 }}>
                <b style={{ color: '#ff9a3c' }}>{dialog.npc.name}:</b>
                <div style={{ fontSize: 20, margin: '8px 0' }}>
                  <T es={dialog.line.es} hy={dialog.line.hy} role={dialog.npc.role} speakBtn />
                </div>
                <div className="row">
                  <button className="btn" onClick={() => setDialog({ ...dialog, phase: 'q' })}>
                    <T es="¡Claro!" hy="Իհարկե։" />
                  </button>
                  <button className="btn dark" onClick={() => setDialog(null)}>
                    <T es="Ahora no" hy="Հիմա ոչ" />
                  </button>
                </div>
              </div>
            ) : (
              <QuestionPanel
                q={dialog.q}
                mode="world"
                role={dialog.npc.role}
                onNext={(ok) => {
                  if (ok) {
                    reward(25, 15);
                    sfx.coin();
                    speak('¡Gracias, Raz! Toma, veinticinco monedas.', dialog.npc.role);
                  }
                  setDialog(null);
                }}
              />
            )}
          </div>
        )}
        {dialog?.kind === 'mission' && (
          <MissionDialog
            dialog={dialog}
            onLine={(line) => setDialog({ ...dialog, line })}
            onQuestion={() => setDialog({ ...dialog, phase: 'q' })}
            onDone={() => {
              const st = MISSION_STEPS[dialog.step];
              const nextPlace = placeById(st.next);
              world.target = nextPlace.id === 'parque' ? [-40, 40] : nextPlace.pos;
              setMission((m) => ({ ...m, step: m.step + 1 }));
              reward(40, 30);
              setDialog(null);
            }}
          />
        )}
        {(dialog?.kind === 'clue' || dialog?.kind === 'info') && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 18, maxWidth: 560 }}>
              <div style={{ fontSize: 19 }}>
                <T es={dialog.es} hy={dialog.hy} speakBtn />
              </div>
              <div className="muted" style={{ margin: '8px 0' }}>
                {dialog.hy}
              </div>
              <button
                className="btn"
                onClick={() => {
                  const then = dialog.kind === 'info' ? dialog.then : undefined;
                  setDialog(null);
                  then?.();
                }}
              >
                <T es="Continuar" />
              </button>
            </div>
          </div>
        )}
        {mapOpen && (
          <div className="center-modal" onClick={() => setMapOpen(false)}>
            <div className="panel glow" style={{ padding: 12 }} onClick={(e) => e.stopPropagation()}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <b>
                  <T es="Mapa" /> — <T es="Elige un destino" hy="Ընտրիր նպատակակետ" />
                </b>
                <button className="btn small dark" onClick={() => setMapOpen(false)}>
                  <T es="Cerrar" />
                </button>
              </div>
              <Minimap
                world={world}
                full
                onPick={(p) => {
                  world.target = p.pos;
                  speak(`Ruta a: ${p.es}`);
                  setMapOpen(false);
                }}
              />
              <div className="row" style={{ marginTop: 8, maxWidth: 520 }}>
                {PLACES.filter((p) => !p.hidden || getState().progress.secrets.includes(p.id)).map((p) => (
                  <button
                    key={p.id}
                    className="btn small ghost"
                    onClick={() => {
                      world.target = p.pos;
                      speak(`Ruta a: ${p.es}`);
                      setMapOpen(false);
                    }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: 4, background: p.color, display: 'inline-block' }} /> {p.es}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </GameShell>
      {celebrate && (
        <Celebration
          title={celebrate.title}
          voice={celebrate.voice}
          onClose={() => {
            setCelebrate(null);
            onExit();
          }}
        />
      )}
    </div>
  );
}

function MapHotkey({ onToggle }: { onToggle: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (keyName(e) === 'm' && !(e.target instanceof HTMLInputElement)) onToggle();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onToggle]);
  return null;
}

function MissionDialog({ dialog, onLine, onQuestion, onDone }: { dialog: Extract<Dialog, { kind: 'mission' }>; onLine: (l: number) => void; onQuestion: () => void; onDone: () => void }) {
  const st = MISSION_STEPS[dialog.step];
  // memoised so the answer order does not change on every HUD re-render
  const q = useMemo<Question>(() => shuffleOptions({ id: `mis-${dialog.step}`, topic: 'escucha', level: 2, ...st.q, hint: 'Vuelve a leer el diálogo.', hintHy: 'Նորից կարդա երկխոսությունը։' }), [dialog.step]);
  if (dialog.phase === 'q') {
    return (
      <div className="center-modal">
        <QuestionPanel q={q} mode="mission" retry onNext={onDone} />
      </div>
    );
  }
  const ln = st.lines[dialog.line];
  return (
    <div className="center-modal">
      <div className="panel glow" style={{ padding: 18, maxWidth: 600, width: '96vw' }}>
        {st.lines.slice(0, dialog.line + 1).map((l, i) => (
          <div key={i} style={{ margin: '6px 0', opacity: i === dialog.line ? 1 : 0.6 }}>
            <b style={{ color: l.who === 'Raz' ? '#ff9a3c' : '#7ff3ff' }}>{l.who}:</b> <T es={l.es} hy={l.hy} role={l.role} speakBtn />
          </div>
        ))}
        <div className="row" style={{ marginTop: 10 }}>
          <SpeakBtn text={ln.es} role={ln.role} />
          <button
            className="btn"
            onClick={() => {
              if (dialog.line + 1 < st.lines.length) {
                const n = st.lines[dialog.line + 1];
                speak(n.es, n.role);
                onLine(dialog.line + 1);
              } else onQuestion();
            }}
          >
            <T es="Siguiente" /> ▶
          </button>
        </div>
      </div>
    </div>
  );
}
