import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type AnimState, type PersonLook } from '../three/Person';
import { crowdTexture, signTexture, neonSign } from '../three/textures';
import { input, pressed, touchPressed, touch } from '../core/input';
import { angleLerp, clamp } from '../core/physics';
import { useStore, getState, reward, addTrophy, completeDaily, setRecord, unlockAchievement, addLeaderboard } from '../core/store';
import { playMusic, sfx, ambient } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion } from '../data/questions';
import { GameShell, Countdown, Celebration } from '../ui/Shell';
import { QuestionPanel, RandomQuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

// pitch: x ∈ [-20, 20], z ∈ [-30, 30]; we attack +z
const PW = 20,
  PL = 30,
  GOAL_W = 3.7,
  GOAL_H = 2.44;

type FMode = 'match' | 'penalties' | 'freekicks' | 'training' | 'dribble' | 'championship' | 'captain' | 'final';

const MODES: { id: FMode; es: string; hy: string; desc: string }[] = [
  { id: 'match', es: 'Partido de fútbol', hy: 'Ֆուտբոլային խաղ', desc: '3 contra 3 · 3 minutos' },
  { id: 'penalties', es: 'Penaltis', hy: 'Տասնմեկմետրանոցներ', desc: '5 penaltis · sigue al entrenador' },
  { id: 'freekicks', es: 'Tiros libres', hy: 'Տուգանային հարվածներ', desc: 'Barrera y efecto' },
  { id: 'training', es: 'Entrenamiento', hy: 'Մարզում', desc: 'Órdenes del entrenador en español' },
  { id: 'dribble', es: 'Regates', hy: 'Դրիբլինգ', desc: 'Slalom entre conos' },
  { id: 'championship', es: 'Campeonato', hy: 'Առաջնություն', desc: 'Cuartos · Semifinal · Final' },
  { id: 'captain', es: 'Desafío del capitán', hy: 'Ավագի մարտահրավեր', desc: 'Órdenes rápidas sin traducción' },
  { id: 'final', es: 'Final del campeonato', hy: 'Առաջնության եզրափակիչ', desc: 'El gran partido' },
];

const TEAMS = [
  { name: 'Leones', color: '#1a62ff', shorts: '#fff' },
  { name: 'Tiburones', color: '#f4f4f4', shorts: '#1a2a6b' },
  { name: 'Halcones', color: '#e01a3c', shorts: '#111' },
  { name: 'Dragones', color: '#2bd47d', shorts: '#111' },
];

interface Player {
  x: number;
  z: number;
  vx: number;
  vz: number;
  h: number;
  team: 0 | 1; // 0 = Raz team
  gk: boolean;
  home: [number, number];
  look: PersonLook;
  anim: React.MutableRefObject<AnimState>;
  isRaz?: boolean;
  num: string;
}

interface Ball {
  p: THREE.Vector3;
  v: THREE.Vector3;
  owner: number; // index of player or -1
  curve: number;
  lastTouch: number;
}

interface Task {
  es: string;
  hy: string;
  kind: 'goalArea' | 'pass' | 'shoot' | 'cone' | 'center' | 'jump' | 'left' | 'right';
  cone?: number;
}

const TRAIN_TASKS: Task[] = [
  { es: 'Corre hacia la portería.', hy: 'Վազիր դեպի դարպասը։', kind: 'goalArea' },
  { es: 'Pasa el balón a tu compañero.', hy: 'Գնդակը փոխանցիր թիմակցիդ։', kind: 'pass' },
  { es: 'Dispara con fuerza.', hy: 'Ուժեղ հարվածիր։', kind: 'shoot' },
  { es: 'Corre hacia el cono rojo.', hy: 'Վազիր դեպի կարմիր կոնը։', kind: 'cone', cone: 0 },
  { es: 'Corre hacia el cono azul.', hy: 'Վազիր դեպի կապույտ կոնը։', kind: 'cone', cone: 1 },
  { es: 'Corre hacia el cono amarillo.', hy: 'Վազիր դեպի դեղին կոնը։', kind: 'cone', cone: 2 },
  { es: 'Vuelve al centro del campo.', hy: 'Վերադարձիր դաշտի կենտրոն։', kind: 'center' },
  { es: 'Salta tres veces.', hy: 'Ցատկիր երեք անգամ։', kind: 'jump' },
  { es: 'Corre a la banda izquierda.', hy: 'Վազիր ձախ եզրագիծ։', kind: 'left' },
  { es: 'Corre a la banda derecha.', hy: 'Վազիր աջ եզրագիծ։', kind: 'right' },
];
const CONES: { x: number; z: number; color: string }[] = [
  { x: 12, z: 8, color: '#ff2030' },
  { x: -12, z: 12, color: '#1a62ff' },
  { x: 0, z: -14, color: '#ffcc00' },
];

const PEN_TARGETS = [
  { es: 'Dispara a la izquierda.', hy: 'Հարվածիր ձախ։', x: 1 },
  { es: 'Dispara a la derecha.', hy: 'Հարվածիր աջ։', x: -1 },
  { es: 'Dispara al centro.', hy: 'Հարվածիր կենտրոն։', x: 0 },
  { es: 'Dispara arriba.', hy: 'Հարվածիր վերև։', x: 0, up: true },
];

const COMMENTS = {
  goal: ['¡Gooooool de Raz!', '¡El número siete vuelve a marcar!', '¡Qué golazo!'],
  pass: ['¡Qué gran pase!', '¡Excelente jugada!'],
  shot: ['¡Dispara!', '¡Vamos, Raz!'],
  save: ['¡Paradón del portero!', '¡Uy, casi!'],
};
const pick = <X,>(a: X[]) => a[Math.floor(Math.random() * a.length)];

function pitchTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#3f9a3c' : '#4aa846';
    ctx.fillRect(0, (i * 768) / 12, 512, 768 / 12);
  }
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  ctx.lineWidth = 4;
  const m = 8;
  ctx.strokeRect(m, m, 512 - 2 * m, 768 - 2 * m);
  ctx.beginPath();
  ctx.moveTo(m, 384);
  ctx.lineTo(512 - m, 384);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 384, 60, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(256 - 130, m, 260, 110);
  ctx.strokeRect(256 - 130, 768 - m - 110, 260, 110);
  ctx.strokeRect(256 - 60, m, 120, 40);
  ctx.strokeRect(256 - 60, 768 - m - 40, 120, 40);
  ctx.fillStyle = '#fff';
  [[256, 384], [256, 90], [256, 768 - 90]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 7);
    ctx.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function ballTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#111';
  for (let i = 0; i < 10; i++) {
    const x = (i % 5) * 52 + (i > 4 ? 26 : 0),
      y = i > 4 ? 90 : 36;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
    }
    ctx.fill();
  }
  ctx.fillStyle = '#ff7a00';
  ctx.fillRect(0, 60, 256, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Goal({ z, dir }: { z: number; dir: 1 | -1 }) {
  const net = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.5 }), []);
  const post = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 }), []);
  return (
    <group position={[0, 0, z]}>
      <mesh position={[GOAL_W, GOAL_H / 2, 0]} material={post} castShadow>
        <cylinderGeometry args={[0.07, 0.07, GOAL_H, 8]} />
      </mesh>
      <mesh position={[-GOAL_W, GOAL_H / 2, 0]} material={post} castShadow>
        <cylinderGeometry args={[0.07, 0.07, GOAL_H, 8]} />
      </mesh>
      <mesh position={[0, GOAL_H, 0]} rotation={[0, 0, Math.PI / 2]} material={post} castShadow>
        <cylinderGeometry args={[0.07, 0.07, GOAL_W * 2, 8]} />
      </mesh>
      <mesh position={[0, GOAL_H / 2, dir * 1.5]} material={net}>
        <boxGeometry args={[GOAL_W * 2, GOAL_H, 3, 16, 6, 6]} />
      </mesh>
    </group>
  );
}

function StadiumScene({ night, showCones }: { night: boolean; showCones: boolean }) {
  const pitch = useMemo(() => pitchTexture(), []);
  const crowd = useMemo(() => crowdTexture(['#ff7a00', '#ff7a00', '#ffffff', '#1a62ff', '#111']), []);
  const crowdRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    crowdRef.current?.children.forEach((c, i) => (c.position.y = 6 + Math.abs(Math.sin(clock.elapsedTime * 6 + i)) * 0.08));
  });
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[PW * 2 + 6, PL * 2 + 8]} />
        <meshStandardMaterial map={pitch} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[160, 180]} />
        <meshStandardMaterial color="#2c7a30" />
      </mesh>
      {/* advertising boards */}
      {[
        [PW + 2.5, 0, Math.PI / 2, PL * 2],
        [-PW - 2.5, 0, -Math.PI / 2, PL * 2],
      ].map(([x, z, r, w], i) => (
        <mesh key={i} position={[x, 0.5, z]} rotation={[0, r, 0]}>
          <planeGeometry args={[w, 1]} />
          <meshBasicMaterial map={neonSign('RAZ 7 · ESPAÑOL · CAMPEONES', i ? '#00e5ff' : '#ff7a00')} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
      <Goal z={PL} dir={1} />
      <Goal z={-PL} dir={-1} />
      {/* stands with animated crowd */}
      <group ref={crowdRef}>
        {[
          [0, PL + 12, Math.PI, 70],
          [0, -PL - 12, 0, 70],
          [PW + 12, 0, -Math.PI / 2, 80],
          [-PW - 12, 0, Math.PI / 2, 80],
        ].map(([x, z, r, w], i) => (
          <group key={i} position={[x, 6, z]} rotation={[0, r, 0]}>
            <mesh rotation={[0.6, 0, 0]} receiveShadow>
              <planeGeometry args={[w, 16]} />
              <meshStandardMaterial map={crowd} />
            </mesh>
          </group>
        ))}
      </group>
      {[
        [-PW - 14, -PL - 14],
        [PW + 14, -PL - 14],
        [-PW - 14, PL + 14],
        [PW + 14, PL + 14],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 15, 0]}>
            <cylinderGeometry args={[0.4, 0.6, 30, 8]} />
            <meshStandardMaterial color="#999" metalness={0.6} />
          </mesh>
          <mesh position={[0, 30, 0]} lookAt={() => new THREE.Vector3(0, 0, 0)}>
            <boxGeometry args={[5, 3, 0.6]} />
            <meshStandardMaterial color="#fff" emissive="#fffbe0" emissiveIntensity={night ? 4 : 1.5} />
          </mesh>
          {night && <pointLight position={[0, 28, 0]} intensity={900} distance={90} color="#fff7e0" />}
        </group>
      ))}
      <mesh position={[0, 18, -PL - 22]}>
        <planeGeometry args={[24, 6]} />
        <meshBasicMaterial map={signTexture('RAZ 7 FOOTBALL CHAMPIONS', '#111', '#ff7a00')} toneMapped={false} />
      </mesh>
      {showCones && CONES.map((c, i) => (
        <mesh key={i} position={[c.x, 0.4, c.z]} name={`cone${i}`}>
          <coneGeometry args={[0.35, 0.8, 12]} />
          <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.3} />
        </mesh>
      ))}
    </>
  );
}

interface RT {
  players: Player[];
  ball: Ball;
  score: [number, number];
  clock: number;
  running: boolean;
  paused: boolean;
  mode: FMode;
  kickoffTeam: 0 | 1;
  goalCooldown: number;
  // set-piece
  aim: { x: number; y: number; power: number; charging: boolean; shot: boolean; curve: number };
  keeperDive: number;
  jumps: number;
  slalom: { gate: number; t: number };
  task: Task | null;
  taskDone: (ok: boolean) => void;
  onGoal: (team: 0 | 1) => void;
  onShotResult: (goal: boolean, followed: boolean) => void;
  lastPass: number;
  dribbleGates: [number, number][];
  freeze: boolean;
}

function makePlayers(mode: FMode, oppColor: string, oppShorts: string, look: PersonLook): Player[] {
  const mk = (x: number, z: number, team: 0 | 1, gk: boolean, num: string, l: PersonLook, isRaz = false): Player => ({ x, z, vx: 0, vz: 0, h: team === 0 ? 0 : Math.PI, team, gk, home: [x, z], look: l, anim: { current: newAnim('idle') }, isRaz, num });
  const mate = (n: string, i: number): PersonLook => ({ ...look, name: '', num: n, hairStyle: (['short', 'bald', 'cap'] as const)[i % 3], hair: '#2a1a10', skin: ['#c98d63', '#f1c7a3', '#8a5a3c'][i % 3] });
  const opp = (n: string, i: number): PersonLook => ({ shirt: oppColor, shorts: oppShorts, skin: ['#f1c7a3', '#8a5a3c', '#c98d63'][i % 3], hair: '#1a120c', hairStyle: (['short', 'spiky', 'bald'] as const)[i % 3], shoes: '#111', num: n, name: '', numColor: oppColor === '#f4f4f4' ? '#1a2a6b' : '#fff' });
  const keeper = (team: 0 | 1): PersonLook => ({ shirt: team === 0 ? '#ffcc00' : '#2bd47d', shorts: '#111', skin: '#e7b48f', hair: '#3b2414', hairStyle: 'short', shoes: '#111', num: '1', name: '', sleeves: 'long' });
  const raz = mk(0, -2, 0, false, '7', look, true);
  if (mode === 'penalties' || mode === 'freekicks') {
    raz.x = 0;
    raz.z = mode === 'penalties' ? PL - 12 : PL - 22;
    return [raz, mk(0, PL - 0.5, 1, true, '1', keeper(1))];
  }
  if (mode === 'training' || mode === 'captain' || mode === 'dribble') {
    raz.z = 0;
    return [raz, mk(-8, 6, 0, false, '10', mate('10', 0)), mk(0, PL - 0.5, 1, true, '1', keeper(1))];
  }
  return [raz, mk(-9, -8, 0, false, '10', mate('10', 0)), mk(9, -8, 0, false, '9', mate('9', 1)), mk(0, -PL + 1, 0, true, '1', keeper(0)), mk(-7, 8, 1, false, '5', opp('5', 0)), mk(7, 8, 1, false, '8', opp('8', 1)), mk(0, 4, 1, false, '11', opp('11', 2)), mk(0, PL - 1, 1, true, '1', keeper(1))];
}

function FootballScene({ rt }: { rt: RT }) {
  const quality = useStore((s) => s.settings.quality);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const ballRef = useRef<THREE.Mesh>(null);
  const aimRef = useRef<THREE.Mesh>(null);
  const btex = useMemo(() => ballTexture(), []);
  const camPos = useRef(new THREE.Vector3(0, 14, -20));
  const camLook = useRef(new THREE.Vector3());

  useFrame(({ camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (rt.paused) return;
    const B = rt.ball;
    const P = rt.players;
    const raz = P[0];
    const setPiece = rt.mode === 'penalties' || rt.mode === 'freekicks';
    if (rt.goalCooldown > 0) rt.goalCooldown -= dt;

    // ---------- Raz control ----------
    if (!rt.freeze && !setPiece) {
      const sprint = input.boost ? 8.5 : 6;
      // camera looks toward +z: screen-right is −x
      const ix = -input.x,
        iz = input.y;
      const len = Math.min(1, Math.hypot(ix, iz));
      raz.vx += (ix * sprint - raz.vx) * Math.min(1, dt * 8);
      raz.vz += (iz * sprint - raz.vz) * Math.min(1, dt * 8);
      if (len > 0.1) raz.h = angleLerp(raz.h, Math.atan2(raz.vx, raz.vz), Math.min(1, dt * 12));
      if ((pressed(' ') || touchPressed('jump')) && rt.mode !== 'match' && rt.mode !== 'championship' && rt.mode !== 'final') {
        rt.jumps++;
        raz.anim.current.air = true;
        setTimeout(() => (raz.anim.current.air = false), 350);
        sfx.jump();
      }
      // shoot / tackle
      const shootKey = pressed('f') || pressed(' ') || pressed('Enter') || touchPressed('shoot');
      const passKey = pressed('e') || touchPressed('action');
      if (B.owner === 0 && shootKey) {
        // aim assist toward goal corners
        const gx = (Math.random() < 0.5 ? -1 : 1) * (GOAL_W - 0.8) + raz.x * 0.05;
        const dx = gx - raz.x,
          dz = PL - raz.z;
        const d = Math.hypot(dx, dz);
        const faceGoal = Math.cos(raz.h - Math.atan2(dx, dz)) > 0.3;
        const dirx = faceGoal ? dx / d : Math.sin(raz.h),
          dirz = faceGoal ? dz / d : Math.cos(raz.h);
        const power = 22 + Math.random() * 6;
        B.v.set(dirx * power, 3 + Math.random() * 2.5, dirz * power);
        B.owner = -1;
        B.lastTouch = 0;
        raz.anim.current.pose = 'kick';
        raz.anim.current.t = 0;
        sfx.kick();
        speak(pick(COMMENTS.shot), 'commentator');
        if (rt.task?.kind === 'shoot') rt.lastPass = -2;
      } else if (B.owner === 0 && passKey) {
        let best = -1,
          bd = 1e9;
        P.forEach((p, i) => {
          if (i === 0 || p.team !== 0 || p.gk) return;
          const d = Math.hypot(p.x - raz.x, p.z - raz.z);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (best > 0) {
          const t = P[best];
          const tx = t.x + t.vx * 0.4,
            tz = t.z + t.vz * 0.4;
          const d = Math.hypot(tx - raz.x, tz - raz.z);
          B.v.set(((tx - raz.x) / d) * Math.min(18, 6 + d), 0.5, ((tz - raz.z) / d) * Math.min(18, 6 + d));
          B.owner = -1;
          B.lastTouch = 0;
          rt.lastPass = best;
          raz.anim.current.pose = 'kick';
          raz.anim.current.t = 0;
          sfx.kick();
          setTimeout(() => speak(pick(COMMENTS.pass), 'commentator'), 400);
        }
      } else if (B.owner > 0 && P[B.owner].team === 1 && shootKey) {
        const o = P[B.owner];
        if (Math.hypot(o.x - raz.x, o.z - raz.z) < 2.2 && Math.random() < 0.65) {
          B.owner = 0;
          sfx.kick();
          speak('¡Recupera el balón!', 'commentator');
        }
      }
      raz.anim.current.speed = Math.hypot(raz.vx, raz.vz);
    }

    // ---------- set pieces (penalty / free kick) ----------
    if (setPiece && !rt.freeze) {
      const a = rt.aim;
      if (!a.shot) {
        a.x = clamp(a.x - input.x * dt * 4, -GOAL_W + 0.3, GOAL_W - 0.3);
        a.y = clamp(a.y + input.y * dt * 2.5, 0.3, GOAL_H - 0.2);
        const charge = input.shoot || keysSpace() || touch.shoot;
        if (charge) {
          a.charging = true;
          a.power = Math.min(1, a.power + dt * 0.9);
        } else if (a.charging) {
          // shoot!
          a.shot = true;
          a.charging = false;
          const tx = a.x + (Math.random() - 0.5) * (1 - a.power) * 1.2 * (a.power > 0.92 ? 3 : 1);
          const ty = a.y + (a.power > 0.92 ? 0.9 : 0);
          const dz = PL - raz.z;
          const T = 0.9 - a.power * 0.45;
          B.p.set(raz.x, 0.11, raz.z + 0.6);
          B.v.set((tx - raz.x) / T, (ty - 0.11) / T + 0.5 * 18 * T, dz / T);
          B.curve = rt.mode === 'freekicks' ? -input.x * 6 : 0;
          B.owner = -1;
          raz.anim.current.pose = 'kick';
          raz.anim.current.t = 0;
          sfx.kick();
          // keeper decides
          const guess = Math.random();
          rt.keeperDive = guess < 0.35 ? -1 : guess < 0.7 ? 1 : 0;
          if (Math.random() < 0.35) rt.keeperDive = Math.sign(tx) || 0; // reads the shot sometimes
        }
      }
      if (aimRef.current) {
        aimRef.current.visible = !a.shot;
        aimRef.current.position.set(a.x, a.y, PL - 0.05);
        const s = 0.25 + (1 - a.power) * 0.25;
        aimRef.current.scale.setScalar(s / 0.35);
      }
    } else if (aimRef.current) aimRef.current.visible = false;

    // ---------- AI ----------
    if (!rt.freeze && !setPiece) {
      P.forEach((p, i) => {
        if (i === 0) return;
        let tx = p.home[0],
          tz = p.home[1];
        const ownerTeam = B.owner >= 0 ? P[B.owner].team : -1;
        const attackDir = p.team === 0 ? 1 : -1;
        if (p.gk) {
          tx = clamp(B.p.x * 0.6, -GOAL_W + 0.5, GOAL_W - 0.5);
          tz = p.team === 0 ? -PL + 1 : PL - 1;
          // keeper catches
          const d = Math.hypot(B.p.x - p.x, B.p.z - p.z);
          if (d < 1.6 && B.p.y < 2.3 && B.owner < 0 && B.lastTouch > 0.15) {
            const sp = B.v.length();
            if (Math.random() < (sp > 20 ? 0.45 : 0.85)) {
              B.owner = i;
              speak(pick(COMMENTS.save), 'commentator');
              setTimeout(() => {
                if (B.owner === i) {
                  // goal kick to teammate
                  const mates = P.map((q, k) => ({ q, k })).filter((o) => o.q.team === p.team && !o.q.gk);
                  const m = mates[Math.floor(Math.random() * mates.length)];
                  if (m) {
                    const dd = Math.hypot(m.q.x - p.x, m.q.z - p.z);
                    B.owner = -1;
                    B.p.set(p.x, 0.5, p.z + attackDir * 1.5);
                    B.v.set(((m.q.x - p.x) / dd) * 16, 6, ((m.q.z - p.z) / dd) * 16);
                    B.lastTouch = 0;
                  }
                }
              }, 900);
            } else {
              B.v.x *= -0.4;
              B.v.z *= -0.4;
              sfx.kick();
            }
          }
        } else if (B.owner === i) {
          // carry ball toward goal
          tx = clamp(p.x * 0.6, -6, 6);
          tz = attackDir * PL;
          const distGoal = Math.abs(attackDir * PL - p.z);
          const pressure = P.some((q) => q.team !== p.team && Math.hypot(q.x - p.x, q.z - p.z) < 2.5);
          if (distGoal < 15 && Math.random() < dt * 1.4) {
            const gx = (Math.random() - 0.5) * GOAL_W * 1.6;
            const dx = gx - p.x,
              dz = attackDir * PL - p.z;
            const d = Math.hypot(dx, dz);
            B.v.set((dx / d) * 20, 2 + Math.random() * 3, (dz / d) * 20);
            B.owner = -1;
            B.lastTouch = 0;
            p.anim.current.pose = 'kick';
            p.anim.current.t = 0;
            sfx.kick();
            if (p.team === 0) speak('¡Dispara!', 'commentator');
          } else if (pressure && Math.random() < dt * 1.2) {
            const mates = P.map((q, k) => ({ q, k })).filter((o) => o.q.team === p.team && !o.q.gk && o.k !== i);
            const m = mates[Math.floor(Math.random() * mates.length)];
            if (m) {
              const dd = Math.hypot(m.q.x - p.x, m.q.z - p.z);
              B.v.set(((m.q.x - p.x) / dd) * Math.min(16, 6 + dd), 0.4, ((m.q.z - p.z) / dd) * Math.min(16, 6 + dd));
              B.owner = -1;
              B.lastTouch = 0;
              sfx.kick();
            }
          }
        } else if (ownerTeam === p.team) {
          // support run
          tx = p.home[0] + (B.p.x - p.home[0]) * 0.3;
          tz = clamp(B.p.z + attackDir * 8, -PL + 4, PL - 4);
        } else {
          // defend: closest outfield player chases the ball
          const chasers = P.map((q, k) => ({ q, k, d: Math.hypot(q.x - B.p.x, q.z - B.p.z) })).filter((o) => o.q.team === p.team && !o.q.gk && !o.q.isRaz).sort((a, b) => a.d - b.d);
          if (chasers[0]?.k === i || (rt.mode === 'training' && false)) {
            tx = B.p.x;
            tz = B.p.z;
          } else {
            tx = p.home[0] + (B.p.x - p.home[0]) * 0.4;
            tz = p.home[1] + (B.p.z - p.home[1]) * 0.4;
          }
          if (rt.mode === 'training' || rt.mode === 'captain' || rt.mode === 'dribble') {
            tx = p.home[0];
            tz = p.home[1];
          }
          // steal from owner
          if (B.owner >= 0 && P[B.owner].team !== p.team) {
            const o = P[B.owner];
            const level = rt.mode === 'final' ? 1.4 : rt.mode === 'championship' ? 1.1 : 0.85;
            if (Math.hypot(o.x - p.x, o.z - p.z) < 1.2 && Math.random() < dt * level) {
              B.owner = i;
              sfx.kick();
              if (o.isRaz) speak('¡Cuidado, Raz!', 'commentator');
            }
          }
        }
        const dx = tx - p.x,
          dz = tz - p.z;
        const d = Math.hypot(dx, dz);
        const sp = p.gk ? 5 : B.owner === i ? 5.2 : 5.8;
        const vx = d > 0.4 ? (dx / d) * Math.min(sp, d * 2) : 0,
          vz = d > 0.4 ? (dz / d) * Math.min(sp, d * 2) : 0;
        p.vx += (vx - p.vx) * Math.min(1, dt * 5);
        p.vz += (vz - p.vz) * Math.min(1, dt * 5);
        if (Math.hypot(p.vx, p.vz) > 0.3) p.h = angleLerp(p.h, Math.atan2(p.vx, p.vz), Math.min(1, dt * 8));
        else p.h = angleLerp(p.h, Math.atan2(B.p.x - p.x, B.p.z - p.z), Math.min(1, dt * 4));
        p.anim.current.speed = Math.hypot(p.vx, p.vz);
      });
    }
    // integrate players
    P.forEach((p) => {
      p.x = clamp(p.x + p.vx * dt, -PW - 1, PW + 1);
      p.z = clamp(p.z + p.vz * dt, -PL - 1, PL + 1);
      if ((p.anim.current.pose === 'kick' || p.anim.current.pose === 'celebrate') && p.anim.current.t > (p.anim.current.pose === 'kick' ? 0.5 : 3)) p.anim.current.pose = 'idle';
    });
    // player separation
    for (let i = 0; i < P.length; i++)
      for (let j = i + 1; j < P.length; j++) {
        const a = P[i],
          b = P[j];
        const dx = a.x - b.x,
          dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8 && d > 0.001) {
          const push = (0.8 - d) / 2;
          a.x += (dx / d) * push;
          a.z += (dz / d) * push;
          b.x -= (dx / d) * push;
          b.z -= (dz / d) * push;
        }
      }

    // ---------- ball ----------
    B.lastTouch += dt;
    if (B.owner >= 0) {
      const o = P[B.owner];
      const lead = o.gk ? 0.5 : 0.75;
      const t = performance.now() / 1000;
      B.p.set(o.x + Math.sin(o.h) * lead, o.gk ? 1.1 : 0.11 + Math.abs(Math.sin(t * 8)) * 0.05, o.z + Math.cos(o.h) * lead);
      B.v.set(o.vx, 0, o.vz);
    } else {
      B.v.y -= 18 * dt;
      if (B.curve) {
        B.v.x += B.curve * dt;
      }
      B.p.addScaledVector(B.v, dt);
      if (B.p.y < 0.11) {
        B.p.y = 0.11;
        if (B.v.y < -2) {
          B.v.y *= -0.5;
        } else B.v.y = 0;
        B.v.x *= 1 - dt * 0.9;
        B.v.z *= 1 - dt * 0.9;
        B.curve *= 0.9;
      }
      // goal check
      if (Math.abs(B.p.z) > PL && Math.abs(B.p.x) < GOAL_W && B.p.y < GOAL_H && rt.goalCooldown <= 0) {
        rt.goalCooldown = 3;
        const team = B.p.z > 0 ? 0 : 1;
        B.v.multiplyScalar(0.2);
        if (setPiece) rt.onShotResult(true, true);
        else rt.onGoal(team as 0 | 1);
      }
      // free-kick wall
      if (rt.mode === 'freekicks' && Math.abs(B.p.z - (PL - 13)) < 0.4 && Math.abs(B.p.x - 0.6) < 2 && B.p.y < 2.1) {
        B.v.z *= -0.3;
        B.v.x *= 0.3;
        sfx.kick();
        speak('¡La barrera!', 'commentator');
      }
      // walls / out of play
      if (Math.abs(B.p.x) > PW + 0.5) {
        B.p.x = Math.sign(B.p.x) * (PW + 0.5);
        B.v.x *= -0.6;
      }
      if (Math.abs(B.p.z) > PL + 3) {
        B.p.z = Math.sign(B.p.z) * (PL + 3);
        B.v.z *= -0.5;
      }
      if (Math.abs(B.p.z) > PL + 0.3 && Math.abs(B.p.x) >= GOAL_W && rt.goalCooldown <= 0 && !setPiece) {
        // goal kick / corner: give ball to the defending keeper
        const kIdx = P.findIndex((p) => p.gk && (B.p.z > 0 ? p.team === 1 : p.team === 0));
        if (kIdx >= 0) {
          B.owner = kIdx;
          setTimeout(() => {
            if (B.owner === kIdx) {
              const k = P[kIdx];
              B.owner = -1;
              B.p.set(k.x, 0.5, k.z - Math.sign(k.z) * 1.5);
              B.v.set((Math.random() - 0.5) * 10, 7, -Math.sign(k.z) * 17);
              B.lastTouch = 0;
            }
          }, 1000);
        }
      }
      // set-piece miss
      if (setPiece && rt.aim.shot && rt.goalCooldown <= 0 && (B.p.z > PL + 0.5 || B.v.length() < 1 || B.lastTouch > 3)) {
        rt.goalCooldown = 3;
        rt.onShotResult(false, false);
      }
      // pick up loose ball
      if (!setPiece && B.p.y < 1 && B.lastTouch > 0.25) {
        let best = -1,
          bd = 0.9;
        P.forEach((p, i) => {
          if (p.gk) return;
          const d = Math.hypot(p.x - B.p.x, p.z - B.p.z);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        if (best >= 0) {
          B.owner = best;
          if (rt.lastPass === best && best > 0 && P[best].team === 0 && rt.task?.kind === 'pass') rt.taskDone(true);
        }
      }
    }
    // keeper in set pieces
    if (setPiece) {
      const k = P[1];
      if (rt.aim.shot) {
        const target = rt.keeperDive * 2.6;
        k.x += (target - k.x) * Math.min(1, dt * 6);
        k.anim.current.pose = rt.keeperDive === 0 ? 'celebrate' : 'idle';
        const d = Math.hypot(B.p.x - k.x, B.p.z - k.z);
        if (d < 1.3 && B.p.y < 2.2 && B.p.z > PL - 2 && rt.goalCooldown <= 0) {
          rt.goalCooldown = 3;
          B.v.set(-B.v.x * 0.3, 3, -B.v.z * 0.25);
          speak(pick(COMMENTS.save), 'commentator');
          rt.onShotResult(false, false);
        }
      } else {
        k.x = Math.sin(performance.now() / 600) * 0.8;
        k.anim.current.pose = 'idle';
      }
      k.h = Math.PI;
    }

    // ---------- training tasks ----------
    if (rt.task && !rt.freeze) {
      const t = rt.task;
      let done = false;
      if (t.kind === 'goalArea') done = raz.z > PL - 9 && Math.abs(raz.x) < 10;
      if (t.kind === 'center') done = Math.hypot(raz.x, raz.z) < 2.5;
      if (t.kind === 'left') done = raz.x > PW - 2.5;
      if (t.kind === 'right') done = raz.x < -PW + 2.5;
      if (t.kind === 'jump') done = rt.jumps >= 3;
      if (t.kind === 'cone') {
        CONES.forEach((c, i) => {
          if (Math.hypot(raz.x - c.x, raz.z - c.z) < 1.4) {
            if (i === t.cone) done = true;
            else if (rt.goalCooldown <= 0) {
              rt.goalCooldown = 2;
              rt.taskDone(false);
            }
          }
        });
      }
      if (done) rt.taskDone(true);
    }

    // ---------- slalom ----------
    if (rt.mode === 'dribble' && !rt.freeze) {
      rt.slalom.t += dt;
      const g = rt.dribbleGates[rt.slalom.gate];
      if (g && Math.hypot(raz.x - g[0], raz.z - g[1]) < 1.8 && B.owner === 0) {
        rt.slalom.gate++;
        sfx.tick();
      }
    }

    // ---------- render sync ----------
    P.forEach((p, i) => {
      const g = groups.current[i];
      if (g) {
        g.position.set(p.x, 0, p.z);
        g.rotation.y = p.h;
      }
    });
    if (ballRef.current) {
      ballRef.current.position.copy(B.p);
      ballRef.current.rotation.x += B.v.z * dt * 3;
      ballRef.current.rotation.z -= B.v.x * dt * 3;
    }
    // ---------- broadcast camera ----------
    const focus = setPiece ? new THREE.Vector3(raz.x, 0, raz.z) : new THREE.Vector3((raz.x + B.p.x) / 2, 0, (raz.z + B.p.z) / 2);
    const want = setPiece ? new THREE.Vector3(raz.x + 0.5, 2.6, raz.z - 6) : new THREE.Vector3(focus.x * 0.7, 13, focus.z - 17);
    camPos.current.lerp(want, Math.min(1, dt * 3));
    camera.position.copy(camPos.current);
    const look = setPiece ? new THREE.Vector3(0, 1.4, PL) : new THREE.Vector3(focus.x * 0.85, 0, focus.z + 6);
    camLook.current.lerp(look, Math.min(1, dt * 4));
    camera.lookAt(camLook.current);
  });

  const shadows = quality !== 'low';
  const night = rt.mode === 'final' || rt.mode === 'championship';
  return (
    <>
      <SkyAndSun time={night ? 0.92 : 0.4} shadowRange={40} fogNear={120} fogFar={400} />
      <StadiumScene night={night} showCones={rt.mode === 'training' || rt.mode === 'captain'} />
      {rt.players.map((p, i) => (
        <group key={i} ref={(g) => (groups.current[i] = g)}>
          <Person look={p.look} anim={p.anim} castShadow={shadows && (i === 0 || quality === 'high')} />
          {p.isRaz && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <ringGeometry args={[0.55, 0.7, 24]} />
              <meshBasicMaterial color="#ff7a00" toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
      <mesh ref={ballRef} castShadow>
        <sphereGeometry args={[0.11, 20, 16]} />
        <meshStandardMaterial map={btex} roughness={0.4} />
      </mesh>
      <mesh ref={aimRef}>
        <ringGeometry args={[0.25, 0.35, 24]} />
        <meshBasicMaterial color="#ff2030" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {rt.mode === 'freekicks' &&
        [-0.6, 0.2, 1.0, 1.8].map((x, i) => (
          <group key={i} position={[x, 0, PL - 13]} rotation={[0, Math.PI, 0]}>
            <Person look={{ shirt: '#1a62ff', shorts: '#fff', skin: '#e7b48f', hair: '#222', hairStyle: 'short', shoes: '#111', num: String(i + 2), name: '' }} />
          </group>
        ))}
      {rt.mode === 'dribble' &&
        rt.dribbleGates.map((g, i) => (
          <mesh key={i} position={[g[0], 0.5, g[1]]}>
            <coneGeometry args={[0.3, 1, 10]} />
            <meshStandardMaterial color={i % 2 ? '#ff7a00' : '#00e5ff'} emissive={i % 2 ? '#ff7a00' : '#00e5ff'} emissiveIntensity={0.5} />
          </mesh>
        ))}
    </>
  );
}

function keysSpace() {
  return input.jump;
}

export default function Football({ onExit, params, onFinish }: ModeProps) {
  const prog = useStore((s) => s.progress);
  const [mode, setMode] = useState<FMode | null>((params?.fmode as FMode) || (onFinish ? 'penalties' : null));
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<'countdown' | 'play' | 'half' | 'end' | 'question'>('countdown');
  const [hud, setHud] = useState({ score: [0, 0] as [number, number], clock: 0, shots: 0, goals: 0, msg: null as null | { es: string; hy?: string }, gate: 0, t: 0 });
  const [task, setTask] = useState<Task | null>(null);
  const [taskScore, setTaskScore] = useState({ ok: 0, n: 0 });
  const [penTarget, setPenTarget] = useState(PEN_TARGETS[0]);
  const [celebrate, setCelebrate] = useState<null | { title: string; voice: string }>(null);
  const [round, setRound] = useState(0);
  const [key, setKey] = useState(0);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const opp = TEAMS[(round + (mode === 'final' ? 2 : 0)) % TEAMS.length];
  const matchLen = mode === 'match' ? 180 : 150;

  const rt = useMemo<RT>(() => {
    const m = mode || 'match';
    const gates: [number, number][] = [];
    for (let i = 0; i < 8; i++) gates.push([i % 2 ? 4 : -4, -16 + i * 5]);
    return {
      players: makePlayers(m, opp.color, opp.shorts, look),
      ball: { p: new THREE.Vector3(0, 0.11, m === 'penalties' ? PL - 11.4 : m === 'freekicks' ? PL - 21.4 : 0), v: new THREE.Vector3(), owner: -1, curve: 0, lastTouch: 1 },
      score: [0, 0],
      clock: 0,
      running: false,
      paused: false,
      mode: m,
      kickoffTeam: 0,
      goalCooldown: 0,
      aim: { x: 0, y: 1, power: 0, charging: false, shot: false, curve: 0 },
      keeperDive: 0,
      jumps: 0,
      slalom: { gate: 0, t: 0 },
      task: null,
      taskDone: () => {},
      onGoal: () => {},
      onShotResult: () => {},
      lastPass: -1,
      dribbleGates: gates,
      freeze: true,
    };
  }, [mode, key]);

  rt.paused = paused;
  rt.freeze = phase !== 'play' || !!celebrate;
  rt.task = task;

  useEffect(() => {
    if (!mode) return;
    playMusic('stadium');
    ambient('crowd', 0.16);
    return () => ambient(null);
  }, [mode]);

  const msg = (es: string, hy?: string) => {
    setHud((h) => ({ ...h, msg: { es, hy } }));
    setTimeout(() => setHud((h) => ({ ...h, msg: null })), 2200);
  };

  const resetKickoff = (team: 0 | 1) => {
    rt.players.forEach((p) => {
      p.x = p.home[0];
      p.z = p.home[1];
      p.vx = p.vz = 0;
    });
    rt.players[0].x = 0;
    rt.players[0].z = -1.5;
    rt.ball.p.set(0, 0.11, 0);
    rt.ball.v.set(0, 0, 0);
    rt.ball.owner = team === 0 ? 0 : rt.players.findIndex((p) => p.team === 1 && !p.gk);
  };

  rt.onGoal = (team) => {
    rt.score[team]++;
    setHud((h) => ({ ...h, score: [...rt.score] as [number, number] }));
    if (team === 0) {
      sfx.cheer();
      sfx.whistle();
      const scorer = rt.ball.lastTouch < 5 ? 'Raz' : '';
      speak(scorer ? pick(COMMENTS.goal) : '¡Gol del equipo de Raz!', 'commentator');
      msg('¡GOOOOL!', 'ԳՈ՜ՈՈԼ');
      rt.players[0].anim.current.pose = 'celebrate';
      rt.players[0].anim.current.t = 0;
      if (rt.score[0] >= 3) completeDaily('goal3');
      reward(20, 15);
    } else {
      sfx.whistle();
      speak('Gol del equipo rival. ¡No pasa nada, Raz, vamos!', 'commentator');
      msg(`Gol de ${opp.name}`);
    }
    setTimeout(() => resetKickoff(team === 0 ? 1 : 0), 2600);
  };

  // set piece results
  const shotsRef = useRef({ n: 0, goals: 0, followed: 0 });
  rt.onShotResult = (goal) => {
    const s = shotsRef.current;
    const a = rt.aim;
    const followed = penTarget.up ? a.y > 1.6 : penTarget.x === 0 ? Math.abs(a.x) < 1.2 : Math.sign(a.x) === penTarget.x && Math.abs(a.x) > 1.2;
    s.n++;
    if (goal) {
      s.goals++;
      sfx.cheer();
      speak(followed ? '¡Gooooool de Raz! ¡Y siguiendo la orden del entrenador!' : '¡Gol! Pero el entrenador quería otra dirección.', 'commentator');
      msg(followed ? '¡GOL! +2' : '¡GOL! +1');
      rt.players[0].anim.current.pose = 'celebrate';
      rt.players[0].anim.current.t = 0;
      if (followed) s.followed++;
    } else {
      speak(pick(COMMENTS.save), 'commentator');
      msg('¡Parada!', 'Փրկություն');
    }
    setHud((h) => ({ ...h, shots: s.n, goals: s.goals }));
    setTimeout(() => {
      if (s.n >= 5) {
        endSetPiece();
        return;
      }
      // next shot
      const B = rt.ball;
      B.owner = -1;
      B.v.set(0, 0, 0);
      B.curve = 0;
      const z = rt.mode === 'penalties' ? PL - 11.4 : PL - 21.4 - Math.random() * 3;
      const x = rt.mode === 'freekicks' ? (Math.random() - 0.5) * 8 : 0;
      B.p.set(x, 0.11, z);
      rt.players[0].x = x - 0.3;
      rt.players[0].z = z - 0.8;
      rt.players[0].anim.current.pose = 'idle';
      rt.players[1].x = 0;
      Object.assign(rt.aim, { x: 0, y: 1, power: 0, charging: false, shot: false });
      rt.goalCooldown = 0;
      const nt = pick(PEN_TARGETS);
      setPenTarget(nt);
      speak(nt.es, 'coach');
    }, 2400);
  };

  function endSetPiece() {
    const s = shotsRef.current;
    const pts = s.goals + s.followed;
    setPhase('end');
    setRecord(`fut-${rt.mode}`, pts);
    addLeaderboard(rt.mode === 'penalties' ? 'Penaltis' : 'Tiros libres', pts * 100);
    reward(s.goals * 25 + s.followed * 15, s.goals * 15 + 20);
    if (s.goals >= 3) completeDaily('goal3');
    if (s.goals >= 4) addTrophy(`fut-${rt.mode}`);
    speak(s.goals >= 4 ? '¡Enhorabuena, Raz! ¡Eres un verdadero campeón!' : `Has marcado ${s.goals} goles. ¡Muy bien!`, 'commentator');
    onFinish?.({ score: Math.round((pts / 10) * 100), won: s.goals >= 3 });
  }

  // training / captain tasks
  const tasksDone = useRef(0);
  rt.taskDone = (ok) => {
    if (!rt.task) return;
    if (ok) {
      sfx.correct();
      speak(pick(['¡Muy bien!', '¡Perfecto!', '¡Excelente!']), 'coach');
      setTaskScore((s) => ({ ok: s.ok + 1, n: s.n + 1 }));
      reward(15, 10);
    } else {
      sfx.wrong();
      speak('¡No, ese no es! Escucha otra vez.', 'coach');
      msg('¡Casi lo tienes!');
      setTaskScore((s) => ({ ...s, n: s.n + 1 }));
      return;
    }
    tasksDone.current++;
    setTask(null);
    if (tasksDone.current >= (mode === 'captain' ? 10 : 8)) {
      setPhase('end');
      return;
    }
    setTimeout(() => nextTask(), 1200);
  };

  function nextTask() {
    let t = pick(TRAIN_TASKS);
    if (t.kind === 'pass' || t.kind === 'shoot') {
      rt.ball.owner = 0;
    }
    rt.jumps = 0;
    rt.lastPass = -1;
    setTask(t);
    speak(t.es, 'coach');
  }

  // shooting task success = goal scored by Raz
  useEffect(() => {
    if (task?.kind === 'shoot' && hud.score[0] > 0) rt.taskDone(true);
  }, [hud.score[0]]);

  // match clock
  useEffect(() => {
    if (!mode || phase !== 'play' || paused) return;
    const isMatch = mode === 'match' || mode === 'championship' || mode === 'final';
    const id = setInterval(() => {
      if (isMatch) {
        rt.clock += 1;
        setHud((h) => ({ ...h, clock: rt.clock }));
        if (rt.clock === Math.floor(matchLen / 2)) {
          sfx.whistle();
          speak('¡Descanso! Pregunta del entrenador.', 'commentator');
          setPhase('question');
        }
        if (rt.clock >= matchLen) {
          sfx.whistle();
          setPhase('end');
          endMatch();
        }
      }
      if (mode === 'dribble') {
        setHud((h) => ({ ...h, gate: rt.slalom.gate, t: rt.slalom.t }));
        if (rt.slalom.gate >= rt.dribbleGates.length) {
          setPhase('end');
          const best = setRecord('fut-slalom', Math.round(rt.slalom.t * 10) / 10, false);
          speak(best ? '¡Nuevo récord de regates!' : '¡Muy bien, Raz!', 'commentator');
          reward(60, 40);
          onFinish?.({ score: Math.max(20, 100 - Math.round(rt.slalom.t)), won: true });
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [mode, phase, paused]);

  function endMatch() {
    const [a, b] = rt.score;
    const won = a > b;
    if (won) {
      sfx.cheer();
      reward(150, 100);
      addTrophy(`fut-${mode}-${round}`);
    } else reward(40, 30);
    speak(won ? '¡Final del partido! ¡RAZ 7 es el campeón!' : a === b ? '¡Final del partido! Empate.' : '¡Final del partido! Esta vez no, pero ¡tú puedes, Raz!', 'commentator');
    addLeaderboard('Fútbol', a * 100 - b * 50 + 100);
    if (onFinish) onFinish({ score: clamp(50 + (a - b) * 20, 0, 100), won });
  }

  // boot each mode
  useEffect(() => {
    if (!mode) return;
    setPhase('countdown');
    shotsRef.current = { n: 0, goals: 0, followed: 0 };
    tasksDone.current = 0;
    setTaskScore({ ok: 0, n: 0 });
    setHud((h) => ({ ...h, score: [0, 0], clock: 0, shots: 0, goals: 0, gate: 0, t: 0 }));
  }, [mode, key]);

  const begin = () => {
    setPhase('play');
    if (mode === 'match' || mode === 'championship' || mode === 'final') {
      resetKickoff(0);
      speak('¡Empieza el partido! ¡Vamos, Raz!', 'commentator');
    }
    if (mode === 'penalties' || mode === 'freekicks') {
      const nt = pick(PEN_TARGETS);
      setPenTarget(nt);
      speak(`${nt.es} Apunta con las flechas y mantén pulsado Espacio para la fuerza.`, 'coach');
    }
    if (mode === 'training' || mode === 'captain') nextTask();
    if (mode === 'dribble') {
      rt.ball.owner = 0;
      rt.players[0].z = -20;
      speak('Regatea entre los conos lo más rápido posible. ¡Vamos!', 'coach');
    }
  };

  if (!mode) {
    return (
      <div className="screen fade-in">
        <GameShell title="Fútbol" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <h2>RAZ 7 — Football Champions League</h2>
        <div className="grid-cards">
          {MODES.map((m) => (
            <button
              key={m.id}
              className="card"
              style={{ textAlign: 'left', color: 'white' }}
              onClick={() => {
                speak(m.es);
                setRound(0);
                setMode(m.id);
              }}
            >
              <div className="title-xl" style={{ fontSize: 17 }}>
                <T es={m.es} hy={m.hy} />
              </div>
              <div className="muted">{m.desc}</div>
              {prog.records[`fut-${m.id}`] !== undefined && <span className="badge">Récord: {prog.records[`fut-${m.id}`]}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const isMatch = mode === 'match' || mode === 'championship' || mode === 'final';
  const fmtClock = (s: number) => {
    const real = Math.floor((s / matchLen) * 90);
    return `${real}'`;
  };
  const touchBtns = isMatch
    ? [
        { id: 'shoot' as const, label: 'TIRO' },
        { id: 'action' as const, label: 'PASE' },
        { id: 'boost' as const, label: 'SPRINT' },
      ]
    : mode === 'penalties' || mode === 'freekicks'
      ? [{ id: 'shoot' as const, label: 'TIRO' }]
      : [
          { id: 'shoot' as const, label: 'TIRO' },
          { id: 'action' as const, label: 'PASE' },
          { id: 'jump' as const, label: 'SALTO' },
        ];

  return (
    <div className="app">
      <GameCanvas fov={55} far={600}>
        <FootballScene key={`${mode}-${key}`} rt={rt} />
      </GameCanvas>
      <GameShell
        title={MODES.find((m) => m.id === mode)!.es}
        titleHy={MODES.find((m) => m.id === mode)!.hy}
        onExit={() => (onFinish ? onExit() : setMode(null))}
        onRestart={() => setKey((k) => k + 1)}
        paused={paused}
        setPaused={setPaused}
        touchButtons={touchBtns}
        joystick
        hint={isMatch ? 'WASD: mover · Shift: sprint · Espacio/F: tirar o robar · E: pasar' : mode === 'penalties' || mode === 'freekicks' ? 'Flechas: apuntar · Mantén Espacio: fuerza · suelta para tirar' : 'WASD: mover · E: pasar · F: tirar · Espacio: saltar'}
        right={
          isMatch ? (
            <span className="chip title-xl">
              RAZ {hud.score[0]} - {hud.score[1]} {opp.name.slice(0, 3).toUpperCase()} · {fmtClock(hud.clock)}
            </span>
          ) : mode === 'penalties' || mode === 'freekicks' ? (
            <span className="chip">
              ⚽ {hud.goals}/{hud.shots} · 5
            </span>
          ) : mode === 'dribble' ? (
            <span className="chip">
              {hud.gate}/8 · {hud.t.toFixed(1)} s
            </span>
          ) : (
            <span className="chip">
              ✓ {taskScore.ok} / {taskScore.n}
            </span>
          )
        }
      >
        {(mode === 'penalties' || mode === 'freekicks') && phase === 'play' && (
          <div className="hud-msg" style={{ top: 64 }}>
            <div className="instruction">
              <span className="muted">Entrenador:</span> <T es={penTarget.es} hy={penTarget.hy} role="coach" speakBtn />
            </div>
            <div className="bar orange" style={{ width: 220, margin: '8px auto' }}>
              <i style={{ width: `${rt.aim.power * 100}%` }} />
            </div>
            <PowerPoll rt={rt} />
          </div>
        )}
        {task && phase === 'play' && (
          <div className="hud-msg" style={{ top: 64 }}>
            <div className="instruction" style={{ fontSize: 22 }}>
              <span className="muted">Entrenador:</span> {mode === 'captain' ? <T es={task.es} hy={task.hy} role="coach" speakBtn /> : <T es={task.es} hy={task.hy} role="coach" speakBtn />}
            </div>
            {mode === 'training' && <div className="muted" style={{ marginTop: 4 }}>{task.hy}</div>}
          </div>
        )}
        {hud.msg && (
          <div className="hud-msg" style={{ top: '38%' }}>
            <div className="big" style={{ fontSize: 56 }}>
              <T es={hud.msg.es} hy={hud.msg.hy} />
            </div>
          </div>
        )}
        {phase === 'countdown' && <Countdown onDone={begin} />}
        {phase === 'question' && (
          <div className="center-modal">
            <RandomQuestionPanel
              
              mode="football"
              role="coach"
              title="Descanso"
              titleHy="Ընդմիջում"
              onNext={(ok) => {
                if (ok) {
                  reward(30, 15);
                  speak('¡Bien! Tu equipo sale con más energía.', 'coach');
                }
                resetKickoff(1);
                setPhase('play');
              }}
            />
          </div>
        )}
        {phase === 'end' && !celebrate && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, textAlign: 'center', minWidth: 300 }}>
              <h2 className="title-xl" style={{ marginTop: 0, color: '#ff7a00' }}>
                <T es="Resultados" />
              </h2>
              {isMatch && (
                <div className="title-xl" style={{ fontSize: 44 }}>
                  RAZ {rt.score[0]} - {rt.score[1]} {opp.name}
                </div>
              )}
              {(mode === 'penalties' || mode === 'freekicks') && (
                <div className="title-xl" style={{ fontSize: 32 }}>
                  {shotsRef.current.goals} / 5 · +{shotsRef.current.followed}
                </div>
              )}
              {(mode === 'training' || mode === 'captain') && (
                <div className="title-xl" style={{ fontSize: 32 }}>
                  {taskScore.ok} / {taskScore.n}
                </div>
              )}
              {mode === 'dribble' && <div className="title-xl" style={{ fontSize: 32 }}>{rt.slalom.t.toFixed(1)} s</div>}
              <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
                {mode === 'championship' && rt.score[0] > rt.score[1] && round < 2 ? (
                  <button
                    className="btn"
                    onClick={() => {
                      setRound((r) => r + 1);
                      setKey((k) => k + 1);
                    }}
                  >
                    {['Semifinal', 'Final'][round]} ▶
                  </button>
                ) : (mode === 'championship' && rt.score[0] > rt.score[1]) || (mode === 'final' && rt.score[0] > rt.score[1]) ? (
                  <button
                    className="btn"
                    onClick={() => {
                      addTrophy('copa-futbol');
                      unlockAchievement('campeon-futbol');
                      reward(400, 300);
                      setCelebrate({ title: '¡Campeones!', voice: '¡RAZ 7 es el campeón! ¡Enhorabuena, Raz! ¡Eres una leyenda!' });
                    }}
                  >
                    🏆 <T es="Continuar" />
                  </button>
                ) : (
                  <button className="btn" onClick={() => setKey((k) => k + 1)}>
                    <T es="Otra vez" />
                  </button>
                )}
                <button className="btn dark" onClick={() => (onFinish ? onExit() : setMode(null))}>
                  <T es="Volver" />
                </button>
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
            setMode(null);
          }}
        />
      )}
    </div>
  );
}

function PowerPoll({ rt }: { rt: RT }) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), 60);
    return () => clearInterval(id);
  }, []);
  return <div className="muted">Fuerza {Math.round(rt.aim.power * 100)}%</div>;
}
