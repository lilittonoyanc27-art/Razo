import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun, useChaseCamera } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type PersonLook } from '../three/Person';
import { neonSign, buildingTexture } from '../three/textures';
import { newBody, box, type AABB } from '../core/physics';
import { input } from '../core/input';
import { stepWalker } from '../three/controls';
import { useStore, reward, addTrophy, completeDaily, setRecord, addLeaderboard } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion } from '../data/questions';
import { GameShell, Countdown, Celebration } from '../ui/Shell';
import { QuestionPanel, RandomQuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

interface Plat {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number; // top height
  color: string;
  move?: { axis: 'x' | 'y'; amp: number; speed: number; phase: number };
}
interface Seg {
  kind: 'gap' | 'left' | 'right' | 'moving' | 'spinner' | 'gate' | 'ladder' | 'falling';
  z0: number;
  z1: number;
  es: string;
  hy: string;
}
interface Course {
  plats: Plat[];
  segs: Seg[];
  coins: [number, number, number][];
  spinners: { x: number; z: number; y: number; len: number; speed: number }[];
  gates: { z: number; y: number }[];
  ladders: { x: number; z: number; y0: number; y1: number }[];
  fallZones: { z0: number; z1: number; y: number }[];
  finishZ: number;
  path: [number, number, number][]; // AI waypoints (x, y, z)
}

const INSTR: Record<Seg['kind'], { es: string; hy: string }[]> = {
  gap: [
    { es: '¡Salta!', hy: 'Ցատկի՛ր' },
    { es: 'Corre hacia delante.', hy: 'Վազիր առաջ։' },
  ],
  left: [{ es: 'Salta a la izquierda.', hy: 'Ցատկիր ձախ։' }],
  right: [{ es: 'Salta a la derecha.', hy: 'Ցատկիր աջ։' }],
  moving: [{ es: '¡Cuidado! Las plataformas se mueven.', hy: 'Զգույշ։ Հարթակները շարժվում են։' }],
  spinner: [{ es: '¡Salta la barra que gira!', hy: 'Ցատկիր պտտվող ձողի վրայով։' }],
  gate: [{ es: 'Espera cinco segundos.', hy: 'Սպասիր հինգ վայրկյան։' }],
  ladder: [{ es: 'Sube la escalera.', hy: 'Բարձրացիր աստիճաններով։' }],
  falling: [{ es: '¡Cuidado! ¡No te detengas!', hy: 'Զգույշ։ Մի՛ կանգնիր։' }],
};

function buildCourse(level: number): Course {
  let seed = 11 + level * 7;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const plats: Plat[] = [];
  const segs: Seg[] = [];
  const coins: Course['coins'] = [];
  const spinners: Course['spinners'] = [];
  const gates: Course['gates'] = [];
  const ladders: Course['ladders'] = [];
  const fallZones: Course['fallZones'] = [];
  const path: Course['path'] = [];
  const cols = ['#ff7a00', '#00b4d8', '#b44dff', '#2bd47d', '#ffcc33'];
  let z = 0,
    y = 2;
  plats.push({ x: 0, z: 4, w: 14, d: 12, y, color: '#333842' });
  path.push([0, y, 4]);
  z = 10;
  const kinds: Seg['kind'][] = ['gap', 'left', 'right', 'moving', 'coins' as never, 'spinner', 'gate', 'ladder', 'falling'].filter((k) => k !== ('coins' as never)) as Seg['kind'][];
  const n = 6 + level * 2;
  for (let s = 0; s < n; s++) {
    const kind = s === 0 ? 'gap' : kinds[Math.floor(r() * kinds.length)];
    const z0 = z;
    const ins = INSTR[kind][Math.floor(r() * INSTR[kind].length)];
    const col = cols[s % cols.length];
    if (kind === 'gap') {
      for (let k = 0; k < 4; k++) {
        z += 4 + level * 0.4;
        plats.push({ x: 0, z, w: 4, d: 3, y, color: col });
        coins.push([0, y + 1.2, z]);
        path.push([0, y, z]);
      }
      z += 4;
    } else if (kind === 'left' || kind === 'right') {
      const dir = kind === 'left' ? 1 : -1; // camera looks +z: screen-left is +x
      for (let k = 0; k < 3; k++) {
        z += 3.6;
        const x = dir * (k % 2 === 0 ? 3.5 : 0);
        plats.push({ x, z, w: 3, d: 3, y: y + k * 0.6, color: col });
        path.push([x, y + k * 0.6, z]);
      }
      y += 1.2;
      z += 4;
    } else if (kind === 'moving') {
      for (let k = 0; k < 3; k++) {
        z += 4.6;
        plats.push({ x: 0, z, w: 3.4, d: 3.4, y, color: col, move: { axis: 'x', amp: 3 + level * 0.5, speed: 1 + level * 0.25, phase: k * 1.7 } });
        path.push([0, y, z]);
      }
      z += 4.6;
    } else if (kind === 'spinner') {
      z += 7;
      plats.push({ x: 0, z, w: 12, d: 12, y, color: '#2a2e38' });
      spinners.push({ x: 0, z, y: y + 0.55, len: 11, speed: 1.4 + level * 0.3 });
      coins.push([3, y + 1.2, z + 3], [-3, y + 1.2, z - 3]);
      path.push([0, y, z]);
      z += 7;
    } else if (kind === 'gate') {
      z += 6;
      plats.push({ x: 0, z, w: 8, d: 10, y, color: '#2a2e38' });
      gates.push({ z: z + 2, y });
      path.push([0, y, z]);
      z += 6;
    } else if (kind === 'ladder') {
      z += 5;
      plats.push({ x: 0, z, w: 8, d: 6, y, color: '#2a2e38' });
      const top = y + 4;
      ladders.push({ x: 0, z: z + 3.2, y0: y, y1: top });
      z += 6;
      plats.push({ x: 0, z, w: 8, d: 6, y: top, color: col });
      path.push([0, y, z - 6], [0, top, z]);
      coins.push([0, top + 1.2, z]);
      y = top;
      z += 4;
    } else if (kind === 'falling') {
      z += 9;
      plats.push({ x: 0, z, w: 10, d: 16, y, color: '#3a2e2e' });
      fallZones.push({ z0: z - 8, z1: z + 8, y });
      coins.push([-2, y + 1.2, z - 4], [2, y + 1.2, z + 4]);
      path.push([0, y, z]);
      z += 9;
    }
    segs.push({ kind, z0, z1: z, ...ins });
  }
  z += 6;
  plats.push({ x: 0, z, w: 14, d: 12, y, color: '#ff7a00' });
  path.push([0, y, z]);
  return { plats, segs, coins, spinners, gates, ladders, fallZones, finishZ: z, path };
}

interface PRT {
  course: Course;
  boxes: AABB[];
  player: ReturnType<typeof newBody>;
  anim: React.MutableRefObject<ReturnType<typeof newAnim>>;
  cam: { yaw: number; pitch: number };
  checkpoint: [number, number, number];
  rivals: { name: string; p: number; t: number; y: number; x: number; z: number; speed: number; finished: number; look: PersonLook; anim: React.MutableRefObject<ReturnType<typeof newAnim>>; wait: number }[];
  coinsTaken: boolean[];
  coins: number;
  t: number;
  running: boolean;
  paused: boolean;
  finished: number;
  seg: number;
  gateOpen: boolean;
  falling: { x: number; y: number; z: number; vy: number }[];
  onSeg: (s: number) => void;
  onFinish: () => void;
  onCoin: () => void;
}

function ParkourScene({ rt }: { rt: PRT }) {
  const quality = useStore((s) => s.settings.quality);
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const pG = useRef<THREE.Group>(null);
  const platRefs = useRef<(THREE.Mesh | null)[]>([]);
  const spinRefs = useRef<(THREE.Group | null)[]>([]);
  const gateRefs = useRef<(THREE.Mesh | null)[]>([]);
  const coinRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rivalRefs = useRef<(THREE.Group | null)[]>([]);
  const fallRefs = useRef<(THREE.Mesh | null)[]>([]);
  const follow = useRef<THREE.Object3D | null>(null);
  const chase = useChaseCamera();
  const C = rt.course;

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    if (rt.paused) return;
    // moving platforms → update boxes
    C.plats.forEach((p, i) => {
      let x = p.x,
        y = p.y;
      if (p.move) {
        const off = Math.sin(t * p.move.speed + p.move.phase) * p.move.amp;
        if (p.move.axis === 'x') x += off;
        else y += off;
      }
      const prevX = rt.boxes[i].minX + p.w / 2;
      rt.boxes[i] = { ...box(x, p.z, p.w, p.d, y) };
      // carry player
      const pl = rt.player;
      if (p.move && pl.onGround && Math.abs(pl.y - y) < 0.1 && Math.abs(pl.x - x) < p.w / 2 + 0.3 && Math.abs(pl.z - p.z) < p.d / 2 + 0.3) pl.x += x - prevX;
      const m = platRefs.current[i];
      if (m) m.position.set(x, y - 0.5, p.z);
    });
    rt.gateOpen = Math.floor(t / 5) % 2 === 1;
    gateRefs.current.forEach((g) => {
      if (g) {
        g.visible = !rt.gateOpen;
        (g.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 20) * 0.15;
      }
    });
    if (rt.running) rt.t += dt;
    const pl = rt.player;
    // player movement (camera fixed looking +z)
    if (rt.running && !rt.finished) {
      rt.cam.yaw = 0;
      stepWalker(pl, rt.cam, rt.anim.current, dt, { boxes: rt.boxes, run: 7.5, walk: 5, jump: 8.2, floor: () => -50 });
      // ladders
      for (const L of C.ladders) {
        if (Math.abs(pl.x - L.x) < 1.6 && Math.abs(pl.z - (L.z - 0.6)) < 1.2 && pl.y < L.y1 + 0.2 && input.y > 0.3) {
          pl.vy = 4;
          pl.y = Math.min(L.y1 + 0.3, pl.y + 4 * dt);
          pl.z = Math.min(pl.z, L.z - 0.5);
          rt.anim.current.pose = 'run';
          if (pl.y >= L.y1 + 0.2) {
            pl.z = L.z + 0.6;
            pl.vy = 2;
          }
        }
      }
      // laser gates block
      for (const g of C.gates) if (!rt.gateOpen && Math.abs(pl.z - g.z) < 0.6 && pl.y < g.y + 3) {
        pl.z = g.z - 0.6;
        pl.vz = Math.min(0, pl.vz);
      }
      // spinners knock back
      C.spinners.forEach((s, i) => {
        const a = t * s.speed;
        const dx = Math.cos(a),
          dz = -Math.sin(a);
        const px = pl.x - s.x,
          pz = pl.z - s.z;
        const along = px * dx + pz * dz;
        const perp = Math.abs(px * dz - pz * dx);
        if (Math.abs(along) < s.len / 2 && perp < 0.45 && pl.y < s.y + 0.4) {
          const n = Math.sign(px * dz - pz * dx) || 1;
          pl.vx += dz * n * 9;
          pl.vz += -dx * n * 9;
          pl.vy = 4;
          pl.onGround = false;
          sfx.crash();
        }
        const g = spinRefs.current[i];
        if (g) g.rotation.y = a;
      });
      // falling crates
      rt.falling.forEach((f, i) => {
        f.vy -= 20 * dt;
        f.y += f.vy * dt;
        const zone = C.fallZones[i % Math.max(1, C.fallZones.length)];
        if (!zone) return;
        if (f.y < zone.y - 6) {
          f.y = zone.y + 18 + Math.random() * 6;
          f.vy = 0;
          f.x = (Math.random() - 0.5) * 8;
          f.z = zone.z0 + Math.random() * (zone.z1 - zone.z0);
        }
        if (Math.abs(pl.x - f.x) < 1 && Math.abs(pl.z - f.z) < 1 && Math.abs(pl.y + 0.9 - f.y) < 1.2) {
          pl.vz -= 6;
          pl.vy = 3;
          sfx.crash();
        }
        const m = fallRefs.current[i];
        if (m) m.position.set(f.x, f.y, f.z);
      });
      // fall → respawn
      if (pl.y < -10) {
        pl.x = rt.checkpoint[0];
        pl.y = rt.checkpoint[1] + 0.5;
        pl.z = rt.checkpoint[2];
        pl.vx = pl.vy = pl.vz = 0;
        sfx.wrong();
        speak('¡Cuidado! Vuelve a intentarlo.', 'coach');
      }
      // checkpoints = segment starts
      const segIdx = C.segs.findIndex((s) => pl.z >= s.z0 - 1 && pl.z < s.z1);
      if (segIdx >= 0 && segIdx !== rt.seg) {
        if (segIdx > rt.seg) rt.onSeg(segIdx);
        rt.seg = segIdx;
        if (pl.onGround) rt.checkpoint = [pl.x, pl.y, pl.z];
      }
      if (pl.onGround && pl.y > -1 && segIdx === -1 && pl.z < 8) rt.checkpoint = [0, 2, 4];
      // coins
      C.coins.forEach((c, i) => {
        if (rt.coinsTaken[i]) return;
        if (Math.hypot(pl.x - c[0], pl.z - c[2]) < 1 && Math.abs(pl.y + 1 - c[1]) < 1.4) {
          rt.coinsTaken[i] = true;
          rt.coins++;
          sfx.coin();
          rt.onCoin();
        }
      });
      if (pl.z > C.finishZ - 4 && pl.onGround && !rt.finished) {
        rt.finished = rt.t;
        rt.onFinish();
      }
    }
    coinRefs.current.forEach((m, i) => {
      if (m) {
        m.visible = !rt.coinsTaken[i];
        m.rotation.y = t * 3;
      }
    });
    // rivals follow the waypoint path with arcs
    rt.rivals.forEach((rv, k) => {
      if (rt.running && !rv.finished) {
        if (rv.wait > 0) rv.wait -= dt;
        else {
          rv.p += (rv.speed * dt) / 4;
          if (Math.random() < dt * 0.08) rv.wait = 0.8 + Math.random(); // hesitation
        }
        const i0 = Math.min(C.path.length - 1, Math.floor(rv.p)),
          i1 = Math.min(C.path.length - 1, i0 + 1);
        const f = rv.p - Math.floor(rv.p);
        const a = C.path[i0],
          b = C.path[i1];
        rv.x = a[0] + (b[0] - a[0]) * f + (k - 1) * 0.9;
        rv.z = a[2] + (b[2] - a[2]) * f;
        rv.y = a[1] + (b[1] - a[1]) * f + Math.sin(f * Math.PI) * 1.6;
        rv.anim.current.speed = rv.wait > 0 ? 0 : 6;
        rv.anim.current.air = f > 0.15 && f < 0.85;
        if (rv.p >= C.path.length - 1) rv.finished = rt.t;
      } else rv.anim.current.speed = 0;
      const g = rivalRefs.current[k];
      if (g) g.position.set(rv.x, rv.y, rv.z);
    });
    if (pG.current) {
      pG.current.position.set(pl.x, pl.y, pl.z);
      pG.current.rotation.y = pl.heading;
      follow.current = pG.current;
    }
    chase(new THREE.Vector3(pl.x, pl.y, pl.z), 0, 6.5, 3.6, dt, 3, 6, 1.2);
  });

  const shadows = quality !== 'low';
  const tex = useMemo(() => [0, 1, 2, 3].map((i) => buildingTexture(['#2b3040', '#3a3f52', '#1f2433', '#41465a'][i], 0.4, i + 40)), []);
  return (
    <>
      <SkyAndSun time={0.62} follow={follow} shadowRange={35} fogNear={60} fogFar={300} />
      {/* city backdrop: tall buildings */}
      {Array.from({ length: 24 }).map((_, i) => {
        const side = i % 2 ? 1 : -1;
        const h = 30 + (i % 5) * 12;
        return (
          <mesh key={i} position={[side * (22 + (i % 3) * 8), h / 2 - 20, -10 + i * 9]}>
            <boxGeometry args={[12, h, 12]} />
            <meshStandardMaterial map={tex[i % 4]} />
          </mesh>
        );
      })}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -20, C.finishZ / 2]}>
        <planeGeometry args={[200, C.finishZ + 200]} />
        <meshStandardMaterial color="#1a1d24" />
      </mesh>
      {C.plats.map((p, i) => (
        <mesh key={i} ref={(m) => (platRefs.current[i] = m)} position={[p.x, p.y - 0.5, p.z]} castShadow={shadows} receiveShadow>
          <boxGeometry args={[p.w, 1, p.d]} />
          <meshStandardMaterial color={p.color} roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
      {C.spinners.map((s, i) => (
        <group key={i} ref={(g) => (spinRefs.current[i] = g)} position={[s.x, s.y, s.z]}>
          <mesh castShadow={shadows} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.25, 0.25, s.len, 12]} />
            <meshStandardMaterial color="#ff2030" emissive="#ff2030" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.4, 0.4, 0.6, 12]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </group>
      ))}
      {C.gates.map((g, i) => (
        <group key={i} position={[0, g.y, g.z]}>
          <mesh ref={(m) => (gateRefs.current[i] = m)} position={[0, 1.5, 0]}>
            <planeGeometry args={[8, 3]} />
            <meshBasicMaterial color="#ff2bd6" transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          {[-4.2, 4.2].map((x) => (
            <mesh key={x} position={[x, 1.6, 0]}>
              <boxGeometry args={[0.4, 3.2, 0.4]} />
              <meshStandardMaterial color="#111" emissive="#ff2bd6" emissiveIntensity={0.5} />
            </mesh>
          ))}
        </group>
      ))}
      {C.ladders.map((l, i) => (
        <group key={i} position={[l.x, 0, l.z]}>
          <mesh position={[0, (l.y0 + l.y1) / 2 - 0.5, 0.2]}>
            <boxGeometry args={[8, l.y1 - l.y0 + 1, 0.6]} />
            <meshStandardMaterial color="#3a3f52" />
          </mesh>
          {[-0.6, 0.6].map((x) => (
            <mesh key={x} position={[x, (l.y0 + l.y1) / 2, -0.15]}>
              <boxGeometry args={[0.1, l.y1 - l.y0 + 0.6, 0.1]} />
              <meshStandardMaterial color="#ffcc33" />
            </mesh>
          ))}
          {Array.from({ length: Math.ceil((l.y1 - l.y0) / 0.45) }).map((_, k) => (
            <mesh key={k} position={[0, l.y0 + 0.3 + k * 0.45, -0.15]}>
              <boxGeometry args={[1.2, 0.07, 0.07]} />
              <meshStandardMaterial color="#ffcc33" />
            </mesh>
          ))}
        </group>
      ))}
      {C.coins.map((c, i) => (
        <mesh key={i} ref={(m) => (coinRefs.current[i] = m)} position={c} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 0.08, 20]} />
          <meshStandardMaterial color="#ffcc33" metalness={1} roughness={0.2} emissive="#ffaa00" emissiveIntensity={0.4} />
        </mesh>
      ))}
      {rt.falling.map((f, i) => (
        <mesh key={i} ref={(m) => (fallRefs.current[i] = m)} position={[f.x, f.y, f.z]} castShadow={shadows}>
          <boxGeometry args={[1.2, 1.2, 1.2]} />
          <meshStandardMaterial color="#a8743c" />
        </mesh>
      ))}
      <mesh position={[0, C.plats[C.plats.length - 1].y + 4, C.finishZ + 3]}>
        <planeGeometry args={[12, 2.5]} />
        <meshBasicMaterial map={neonSign('META · RAZ 7', '#ff7a00')} toneMapped={false} />
      </mesh>
      <group ref={pG}>
        <Person look={look} anim={rt.anim} />
      </group>
      {rt.rivals.map((rv, k) => (
        <group key={k} ref={(g) => (rivalRefs.current[k] = g)}>
          <Person look={rv.look} anim={rv.anim} castShadow={quality === 'high'} />
        </group>
      ))}
    </>
  );
}

const LEVELS = [
  { es: 'Nivel 1 — Azoteas', hy: 'Մակարդակ 1 — Տանիքներ' },
  { es: 'Nivel 2 — Torres de neón', hy: 'Մակարդակ 2 — Նեոնային աշտարակներ' },
  { es: 'Nivel 3 — Campeonato de parkour', hy: 'Մակարդակ 3 — Պարկուրի առաջնություն' },
];

export default function Parkour({ onExit, onFinish }: ModeProps) {
  const [level, setLevel] = useState<number | null>(onFinish ? 0 : null);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<'countdown' | 'play' | 'end' | 'q'>('countdown');
  const [hud, setHud] = useState({ t: 0, coins: 0, pos: 1 });
  const [instr, setInstr] = useState<{ es: string; hy: string } | null>(null);
  const [result, setResult] = useState<{ pos: number; time: number; coins: number } | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [key, setKey] = useState(0);
  const prog = useStore((s) => s.progress);

  const rt = useMemo<PRT | null>(() => {
    if (level === null) return null;
    const course = buildCourse(level);
    const names = [
      { name: 'Rodrigo', c: '#1a62ff' },
      { name: 'Pablo', c: '#e01a3c' },
      { name: 'Diego', c: '#2bd47d' },
    ];
    return {
      course,
      boxes: course.plats.map((p) => box(p.x, p.z, p.w, p.d, p.y)),
      player: Object.assign(newBody(0, 2, 0), { y: 2 }),
      anim: { current: newAnim('idle') },
      cam: { yaw: 0, pitch: 0.2 },
      checkpoint: [0, 2, 2],
      rivals: names.map((n, k) => ({ name: n.name, p: 0, t: 0, x: (k - 1) * 1.5, y: 2, z: 4, speed: 4.6 + level * 0.45 + k * 0.25, finished: 0, wait: 0, look: { ...RAZ_LOOK, shirt: n.c, num: String(k + 2), name: '', hairStyle: (['short', 'cap', 'bald'] as const)[k] }, anim: { current: newAnim('idle') } })),
      coinsTaken: course.coins.map(() => false),
      coins: 0,
      t: 0,
      running: false,
      paused: false,
      finished: 0,
      seg: -1,
      gateOpen: false,
      falling: Array.from({ length: 8 }).map(() => ({ x: 0, y: -100, z: 0, vy: 0 })),
      onSeg: () => {},
      onFinish: () => {},
      onCoin: () => {},
    };
  }, [level, key]);

  useEffect(() => {
    if (level === null) return;
    playMusic('arena');
    setPhase('countdown');
    setResult(null);
  }, [level, key]);

  if (rt) {
    rt.paused = paused;
    rt.running = phase === 'play';
    rt.onSeg = (s) => {
      const seg = rt.course.segs[s];
      setInstr({ es: seg.es, hy: seg.hy });
      speak(seg.es, 'coach');
    };
    rt.onCoin = () => setHud((h) => ({ ...h, coins: rt.coins }));
    rt.onFinish = () => {
      const all = [{ n: 'RAZ', t: rt.finished }, ...rt.rivals.map((r) => ({ n: r.name, t: r.finished || 1e9 }))].sort((a, b) => a.t - b.t);
      const pos = all.findIndex((a) => a.n === 'RAZ') + 1;
      setResult({ pos, time: rt.finished, coins: rt.coins });
      setPhase('end');
      sfx.cheer();
      speak(pos === 1 ? '¡Has llegado a la meta el primero! ¡Increíble, Raz!' : `¡Has llegado a la meta! Posición ${pos}.`, 'commentator');
      reward(rt.coins * 5 + (pos === 1 ? 120 : 50), 60 + (pos === 1 ? 60 : 0));
      completeDaily('parkour');
      setRecord(`parkour-${level}`, Math.round(rt.finished * 10) / 10, false);
      addLeaderboard('Parkour', Math.round(10000 / rt.finished));
      if (pos === 1) addTrophy(`parkour-${level}`);
    };
  }

  useEffect(() => {
    if (!rt || phase !== 'play') return;
    const id = setInterval(() => {
      const all = [rt.player.z, ...rt.rivals.map((r) => r.z)].sort((a, b) => b - a);
      setHud({ t: rt.t, coins: rt.coins, pos: all.indexOf(rt.player.z) + 1 });
    }, 200);
    return () => clearInterval(id);
  }, [rt, phase]);

  useEffect(() => {
    if (!instr) return;
    const t = setTimeout(() => setInstr(null), 3500);
    return () => clearTimeout(t);
  }, [instr]);

  if (level === null || !rt) {
    return (
      <div className="screen fade-in">
        <GameShell title="Parkour" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <h2>RAZ 7 — Super Parkour</h2>
        <p className="muted">
          <T es="Escucha las órdenes en español: ¡Salta!, Gira a la derecha, Espera cinco segundos…" hy="Լսիր իսպաներեն հրամանները՝ Ցատկի՛ր, Թեքվիր աջ, Սպասիր հինգ վայրկյան…" />
        </p>
        <div className="grid-cards">
          {LEVELS.map((l, i) => (
            <button key={i} className="card" style={{ textAlign: 'left', color: 'white' }} onClick={() => setLevel(i)}>
              <div className="title-xl" style={{ fontSize: 17 }}>
                <T es={l.es} hy={l.hy} />
              </div>
              {prog.records[`parkour-${i}`] !== undefined && <span className="badge">Récord: {prog.records[`parkour-${i}`]} s</span>}
              {prog.trophies.includes(`parkour-${i}`) && <span className="badge"> 🏆</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <GameCanvas fov={62} far={600}>
        <ParkourScene key={`${level}-${key}`} rt={rt} />
      </GameCanvas>
      <GameShell
        title="Super Parkour"
        onExit={() => (onFinish ? onExit() : setLevel(null))}
        onRestart={() => setKey((k) => k + 1)}
        paused={paused}
        setPaused={setPaused}
        touchButtons={[
          { id: 'jump', label: 'SALTAR' },
          { id: 'boost', label: 'CORRER' },
        ]}
        hint="WASD / flechas: mover · Espacio: saltar · W en la escalera: subir · Shift: correr"
        right={
          <>
            <span className="chip">⏱ {hud.t.toFixed(1)} s</span>
            <span className="chip">
              <T es="Posición" /> {hud.pos}/4
            </span>
            <span className="chip">
              <i className="coin-dot" /> {hud.coins}
            </span>
          </>
        }
      >
        {instr && phase === 'play' && (
          <div className="hud-msg">
            <div className="big">
              <T es={instr.es} hy={instr.hy} />
            </div>
          </div>
        )}
        {phase === 'countdown' && (
          <Countdown
            onDone={() => {
              setPhase('play');
              speak('¡Corre!', 'coach');
            }}
          />
        )}
        {phase === 'end' && result && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, textAlign: 'center', minWidth: 300 }}>
              <h2 className="title-xl" style={{ marginTop: 0, color: '#ff7a00' }}>
                <T es="¡Has llegado a la meta!" />
              </h2>
              <div className="title-xl" style={{ fontSize: 36 }}>
                {result.pos}º · {result.time.toFixed(1)} s
              </div>
              <div className="muted">
                <i className="coin-dot" /> {result.coins}
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
                <button className="btn" onClick={() => setPhase('q')}>
                  <T es="Siguiente" /> ▶
                </button>
              </div>
            </div>
          </div>
        )}
        {phase === 'q' && (
          <div className="center-modal">
            <RandomQuestionPanel
              pick={{ topics: ['movimiento', 'imperfecto', 'indefinido'] }}
              mode="parkour"
              title="Pregunta de bonificación"
              onNext={(ok) => {
                if (ok) reward(30, 15);
                if (onFinish && result) {
                  onFinish({ score: Math.round(((5 - result.pos) / 4) * 100), won: result.pos === 1 });
                  return;
                }
                if (result?.pos === 1) setCelebrate(true);
                else setLevel(null);
              }}
            />
          </div>
        )}
      </GameShell>
      {celebrate && (
        <Celebration
          title="¡Campeón de parkour!"
          onClose={() => {
            setCelebrate(false);
            setLevel(null);
          }}
        />
      )}
    </div>
  );
}
