import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun, useChaseCamera } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type PersonLook } from '../three/Person';
import { grassTexture, sandTexture } from '../three/textures';
import { Water } from './race/TrackScene';
import { newBody } from '../core/physics';
import { pressed, touchPressed } from '../core/input';
import { stepWalker, updateCamYaw } from '../three/controls';
import { useStore, reward, addTrophy, unlockAchievement } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak, type VoiceRole } from '../core/speech';
import { randomQuestion, type Question } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

const R = 95;
function islandH(x: number, z: number) {
  const d = Math.hypot(x, z) + Math.sin(x * 0.05) * 6 + Math.cos(z * 0.06) * 6;
  if (d > R) return -1.5;
  const k = 1 - d / R;
  return Math.max(0.1, k * k * 14 + Math.sin(x * 0.12) * Math.cos(z * 0.1) * 0.8 * k);
}

const LANDMARKS = {
  faro: { pos: [55, -35] as [number, number], es: 'el faro', hy: 'փարոսը' },
  cueva: { pos: [-45, -45] as [number, number], es: 'la cueva', hy: 'քարանձավը' },
  barco: { pos: [-60, 40] as [number, number], es: 'el barco viejo', hy: 'հին նավը' },
  palmera: { pos: [30, 50] as [number, number], es: 'la palmera grande', hy: 'մեծ արմավենին' },
};

const CHESTS = [
  { id: 'c1', pos: [58, -28] as [number, number], near: 'faro' },
  { id: 'c2', pos: [-40, -38] as [number, number], near: 'cueva' },
  { id: 'c3', pos: [-52, 34] as [number, number], near: 'barco' },
];
const FINAL: [number, number] = [26, 56];

const NPCS: { id: string; pos: [number, number]; name: string; role: VoiceRole; look: PersonLook; line: { es: string; hy: string } }[] = [
  { id: 'n1', pos: [8, -6], name: 'Capitana Elena', role: 'female', look: { shirt: '#f4f4f4', shorts: '#1a2a6b', skin: '#e9bf9b', hair: '#5a2a10', hairStyle: 'long', shoes: '#4a2a10', female: true, jacket: '#1a2a6b', longPants: true }, line: { es: '¡Hola, Raz! En esta isla hay tres cofres. El primero está al lado del faro, en el este.', hy: 'Բարև, Ռազ։ Այս կղզում երեք սնդուկ կա։ Առաջինը փարոսի կողքին է, արևելքում։' } },
  { id: 'n2', pos: [20, -30], name: 'Pescador Juan', role: 'coach', look: { shirt: '#e0c070', shorts: '#4a4a3a', skin: '#a8754f', hair: '#ddd', hairStyle: 'cap', shoes: '#333', longPants: true }, line: { es: 'El segundo cofre está cerca de la cueva oscura. Camina hacia el oeste.', hy: 'Երկրորդ սնդուկը մութ քարանձավի մոտ է։ Քայլիր դեպի արևմուտք։' } },
  { id: 'n3', pos: [-25, 15], name: 'Marina', role: 'female', look: { shirt: '#00b4d8', shorts: '#222', skin: '#f1c7a3', hair: '#111', hairStyle: 'long', shoes: '#fff', female: true }, line: { es: 'El tercer cofre está junto al barco viejo, en la playa del norte.', hy: 'Երրորդ սնդուկը հին նավի կողքին է՝ հյուսիսային լողափին։' } },
];

function Palm({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  const y = islandH(x, z);
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0, 3, 0]} rotation={[0, 0, 0.15]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 6, 7]} />
        <meshStandardMaterial color="#8a6a44" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <mesh key={k} position={[0.45 + Math.cos(k * 1.05) * 1.3, 6, Math.sin(k * 1.05) * 1.3]} rotation={[0, -k * 1.05, -0.45]} castShadow>
          <boxGeometry args={[2.8, 0.06, 0.6]} />
          <meshStandardMaterial color="#2f8f3a" />
        </mesh>
      ))}
    </group>
  );
}

function Chest({ open }: { open: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[1.2, 0.7, 0.8]} />
        <meshStandardMaterial color="#7a4a1e" />
      </mesh>
      <mesh position={[0, 0.78, open ? -0.35 : 0]} rotation={[open ? -1.1 : 0, 0, 0]}>
        <boxGeometry args={[1.22, 0.16, 0.82]} />
        <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} />
      </mesh>
      {!open && <pointLight position={[0, 1.4, 0]} intensity={5} distance={6} color="#ffcc33" />}
    </group>
  );
}

interface TRT {
  body: ReturnType<typeof newBody>;
  anim: React.MutableRefObject<ReturnType<typeof newAnim>>;
  cam: { yaw: number; pitch: number };
  near: string | null;
  target: [number, number] | null;
  freeze: boolean;
  paused: boolean;
  opened: string[];
  onAction: () => void;
}

function IslandScene({ rt, finalOn }: { rt: TRT; finalOn: boolean }) {
  const quality = useStore((s) => s.settings.quality);
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const pG = useRef<THREE.Group>(null);
  const arrow = useRef<THREE.Group>(null);
  const follow = useRef<THREE.Object3D | null>(null);
  const chase = useChaseCamera();
  const npcAnims = useMemo(() => NPCS.map(() => ({ current: newAnim('wave') })), []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(240, 240, 120, 120).rotateX(-Math.PI / 2);
    const a = g.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < a.count; i++) {
      const y = islandH(a.getX(i), a.getZ(i));
      a.setY(i, y);
      c.set(y < 1.2 ? '#e2c290' : y < 6 ? '#5f9a46' : '#4c7d3a');
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const palms = useMemo(() => {
    const p: [number, number, number][] = [];
    for (let i = 0; i < (quality === 'low' ? 25 : 55); i++) {
      const a = Math.random() * Math.PI * 2,
        r = 15 + Math.random() * 70;
      p.push([Math.cos(a) * r, Math.sin(a) * r, 0.8 + Math.random() * 0.5]);
    }
    return p;
  }, []);
  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const b = rt.body;
    if (!rt.paused) {
      if (!rt.freeze) {
        const sp = stepWalker(b, rt.cam, rt.anim.current, dt, { floor: islandH, run: 8 });
        updateCamYaw(rt.cam, b.heading, sp > 0.5, dt);
        const d = Math.hypot(b.x, b.z);
        if (d > R + 5) {
          b.x *= (R + 5) / d;
          b.z *= (R + 5) / d;
        }
      } else updateCamYaw(rt.cam, b.heading, false, dt);
      // nearest interactable
      let near: string | null = null;
      NPCS.forEach((n) => Math.hypot(b.x - n.pos[0], b.z - n.pos[1]) < 2.8 && (near = n.id));
      CHESTS.forEach((c) => !rt.opened.includes(c.id) && Math.hypot(b.x - c.pos[0], b.z - c.pos[1]) < 2.8 && (near = c.id));
      if (finalOn && Math.hypot(b.x - FINAL[0], b.z - FINAL[1]) < 3) near = 'final';
      rt.near = near;
      if (!rt.freeze && (pressed('e') || touchPressed('action'))) rt.onAction();
    }
    if (pG.current) {
      pG.current.position.set(b.x, b.y, b.z);
      pG.current.rotation.y = b.heading;
      follow.current = pG.current;
    }
    if (arrow.current) {
      arrow.current.visible = !!rt.target;
      if (rt.target) {
        arrow.current.position.set(b.x, b.y + 2.6 + Math.sin(clock.elapsedTime * 3) * 0.15, b.z);
        arrow.current.rotation.y = Math.atan2(rt.target[0] - b.x, rt.target[1] - b.z);
      }
    }
    NPCS.forEach((n, i) => (npcAnims[i].current.pose = Math.hypot(b.x - n.pos[0], b.z - n.pos[1]) < 8 ? 'wave' : 'idle'));
    chase(new THREE.Vector3(b.x, b.y, b.z), rt.cam.yaw, 5 - rt.cam.pitch, 2.2 + rt.cam.pitch * 2.5, dt, 1.5, 7, 1.4);
  });
  return (
    <>
      <SkyAndSun time={0.36} follow={follow} shadowRange={40} fogNear={120} fogFar={700} />
      <Water size={1500} />
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} map={grassTexture([40, 40])} />
      </mesh>
      {palms.map(([x, z, s], i) => (
        <Palm key={i} x={x} z={z} s={s} />
      ))}
      {/* lighthouse */}
      <group position={[LANDMARKS.faro.pos[0] + 6, islandH(LANDMARKS.faro.pos[0] + 6, LANDMARKS.faro.pos[1]), LANDMARKS.faro.pos[1]]}>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} position={[0, 2 + k * 3.5, 0]} castShadow>
            <cylinderGeometry args={[1.6 - k * 0.2, 1.8 - k * 0.2, 3.5, 16]} />
            <meshStandardMaterial color={k % 2 ? '#e01a3c' : '#f4f4f4'} />
          </mesh>
        ))}
        <mesh position={[0, 15.5, 0]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#ffee88" emissive="#ffcc33" emissiveIntensity={2} />
        </mesh>
      </group>
      {/* cave */}
      <group position={[LANDMARKS.cueva.pos[0] - 6, islandH(LANDMARKS.cueva.pos[0] - 6, LANDMARKS.cueva.pos[1] - 6), LANDMARKS.cueva.pos[1] - 6]}>
        <mesh scale={[1.4, 0.9, 1.2]} castShadow>
          <dodecahedronGeometry args={[7, 1]} />
          <meshStandardMaterial color="#6d6a5f" flatShading />
        </mesh>
        <mesh position={[3, 1.5, 6]} rotation={[0, 0.5, 0]}>
          <circleGeometry args={[2.2, 16]} />
          <meshBasicMaterial color="#050505" />
        </mesh>
      </group>
      {/* shipwreck */}
      <group position={[LANDMARKS.barco.pos[0] - 8, 0.3, LANDMARKS.barco.pos[1] + 8]} rotation={[0.15, 0.8, 0.25]}>
        <mesh castShadow>
          <boxGeometry args={[5, 2.5, 14]} />
          <meshStandardMaterial color="#5a3a22" />
        </mesh>
        <mesh position={[0, 5, 0]}>
          <cylinderGeometry args={[0.2, 0.25, 9, 8]} />
          <meshStandardMaterial color="#4a2a10" />
        </mesh>
        <mesh position={[0, 6, 0.4]}>
          <planeGeometry args={[4, 4]} />
          <meshStandardMaterial color="#e8dcc0" side={THREE.DoubleSide} />
        </mesh>
      </group>
      <Palm x={LANDMARKS.palmera.pos[0]} z={LANDMARKS.palmera.pos[1]} s={2.2} />
      {CHESTS.map((c) => (
        <group key={c.id} position={[c.pos[0], islandH(c.pos[0], c.pos[1]), c.pos[1]]}>
          <Chest open={rt.opened.includes(c.id)} />
        </group>
      ))}
      {finalOn && (
        <group position={[FINAL[0], islandH(FINAL[0], FINAL[1]), FINAL[1]]}>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} position={[0, 0.05, 0]}>
            <planeGeometry args={[0.6, 3]} />
            <meshBasicMaterial color="#e01a3c" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 4]} position={[0, 0.06, 0]}>
            <planeGeometry args={[0.6, 3]} />
            <meshBasicMaterial color="#e01a3c" />
          </mesh>
          <pointLight position={[0, 2, 0]} intensity={10} distance={8} color="#ffcc33" />
        </group>
      )}
      {NPCS.map((n, i) => (
        <group key={n.id} position={[n.pos[0], islandH(n.pos[0], n.pos[1]), n.pos[1]]}>
          <Person look={n.look} anim={npcAnims[i]} />
          <mesh position={[0, 2.3, 0]}>
            <octahedronGeometry args={[0.18]} />
            <meshBasicMaterial color="#ffcc33" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <group ref={pG}>
        <Person look={look} anim={rt.anim} />
      </group>
      <group ref={arrow}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.3]}>
          <coneGeometry args={[0.3, 0.8, 4]} />
          <meshBasicMaterial color="#00e5ff" toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

export default function TreasureIsland({ onExit, onFinish }: ModeProps) {
  const [paused, setPaused] = useState(false);
  const [dialog, setDialog] = useState<null | { es: string; hy: string; who: string; role: VoiceRole }>(null);
  const [q, setQ] = useState<null | { q: Question; chest: string }>(null);
  const [pieces, setPieces] = useState(0);
  const [hudNear, setHudNear] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [done, setDone] = useState(false);
  const rt = useRef<TRT>({ body: Object.assign(newBody(0, -10, 0), { y: islandH(0, -10) }), anim: { current: newAnim('idle') }, cam: { yaw: 0, pitch: 0.2 }, near: null, target: null, freeze: false, paused: false, opened: [], onAction: () => {} }).current;
  rt.paused = paused;
  rt.freeze = !!dialog || !!q || mapOpen || done;

  useEffect(() => {
    playMusic('mystery');
    setDialog({ who: 'Narrador', role: 'narrator', es: '¡Bienvenido a la Isla del tesoro, Raz! Habla con la gente de la isla, busca tres cofres y encuentra el gran tesoro.', hy: 'Բարի գալուստ Գանձերի կղզի, Ռազ։ Խոսիր կղզու բնակիչների հետ, գտիր երեք սնդուկ և գտիր մեծ գանձը։' });
    speak('¡Bienvenido a la Isla del tesoro, Raz! Habla con la gente de la isla, busca tres cofres y encuentra el gran tesoro.');
    const id = setInterval(() => setHudNear(rt.near), 150);
    return () => clearInterval(id);
  }, []);

  rt.onAction = () => {
    const n = rt.near;
    if (!n) return;
    sfx.click();
    const npc = NPCS.find((x) => x.id === n);
    if (npc) {
      setDialog({ who: npc.name, role: npc.role, ...npc.line });
      speak(npc.line.es, npc.role);
      const idx = NPCS.indexOf(npc);
      const lm = LANDMARKS[CHESTS[idx].near as keyof typeof LANDMARKS];
      rt.target = CHESTS[idx].pos;
      void lm;
      return;
    }
    if (n === 'final') {
      setDone(true);
      sfx.fanfare();
      reward(500, 300);
      addTrophy('tesoro');
      unlockAchievement('pirata');
      onFinish?.({ score: 100, won: true });
      return;
    }
    const chest = CHESTS.find((c) => c.id === n);
    if (chest) {
      setQ({ q: randomQuestion({ noListening: true }), chest: chest.id });
      speak('Para abrir el cofre, responde a la pregunta.');
    }
  };

  const near = hudNear;
  const nearLabel = near ? (near === 'final' ? 'Pulsa E para cavar' : near.startsWith('c') ? 'Pulsa E para abrir el cofre' : `Pulsa E para hablar con ${NPCS.find((x) => x.id === near)?.name}`) : null;

  return (
    <div className="app">
      <GameCanvas fov={60} far={1600}>
        <IslandScene rt={rt} finalOn={pieces >= 3} />
      </GameCanvas>
      <GameShell
        title="Isla del tesoro"
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        touchButtons={[
          { id: 'jump', label: 'SALTAR' },
          { id: 'action', label: 'E' },
        ]}
        hint="WASD: mover · Ratón: cámara · Espacio: saltar · E: hablar / abrir"
        right={
          <>
            <button className="btn small dark" onClick={() => setMapOpen(true)}>
              <T es="Mapa" />
            </button>
            <span className="chip">
              <T es="Mapa" /> {pieces}/3
            </span>
          </>
        }
      >
        {nearLabel && !dialog && !q && (
          <div style={{ position: 'absolute', bottom: 110, left: '50%', transform: 'translateX(-50%)', zIndex: 14 }}>
            <div className="instruction">
              <T es={nearLabel} hy={near === 'final' ? 'Սեղմիր E՝ փորելու համար' : near?.startsWith('c') ? 'Սեղմիր E՝ սնդուկը բացելու համար' : 'Սեղմիր E՝ խոսելու համար'} speakBtn />
            </div>
          </div>
        )}
        {dialog && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 18, maxWidth: 560 }}>
              <b style={{ color: '#7ff3ff' }}>{dialog.who}:</b>
              <div style={{ fontSize: 19, margin: '8px 0' }}>
                <T es={dialog.es} hy={dialog.hy} role={dialog.role} speakBtn />
              </div>
              <div className="muted">{dialog.hy}</div>
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setDialog(null)}>
                <T es="Continuar" />
              </button>
            </div>
          </div>
        )}
        {q && (
          <div className="center-modal">
            <QuestionPanel
              q={q.q}
              mode="treasure"
              retry
              title="Cofre"
              onNext={() => {
                rt.opened.push(q.chest);
                sfx.coin();
                const np = pieces + 1;
                setPieces(np);
                reward(50, 30);
                setQ(null);
                if (np >= 3) {
                  rt.target = FINAL;
                  setDialog({ who: 'Mapa', role: 'narrator', es: '¡Tienes las tres partes del mapa! La X está al lado de la palmera grande. ¡Ve allí y cava!', hy: 'Քարտեզի երեք մասերն էլ քեզ մոտ են։ X-ը մեծ արմավենու կողքին է։ Գնա այնտեղ և փորիր։' });
                  speak('¡Tienes las tres partes del mapa! La X está al lado de la palmera grande. ¡Ve allí y cava!');
                } else {
                  rt.target = null;
                  setDialog({ who: 'Cofre', role: 'narrator', es: `¡Has encontrado una parte del mapa! Te faltan ${3 - np}. Habla con otra persona de la isla.`, hy: `Գտար քարտեզի մի մասը։ Մնացել է ${3 - np}։ Խոսիր կղզու մեկ այլ բնակչի հետ։` });
                  speak(`¡Has encontrado una parte del mapa! Te faltan ${3 - np}.`);
                }
              }}
            />
          </div>
        )}
        {mapOpen && (
          <div className="center-modal" onClick={() => setMapOpen(false)}>
            <svg viewBox="-110 -110 220 220" style={{ width: 'min(460px, 90vw)', background: '#e8d6a8', borderRadius: 16, border: '4px solid #7a4a1e' }}>
              <circle r={R} fill="#9cc27a" stroke="#c8a060" strokeWidth="6" />
              {Object.entries(LANDMARKS).map(([k, l]) => (
                <g key={k} transform={`translate(${-l.pos[0]} ${-l.pos[1]})`}>
                  <circle r="4" fill="#7a4a1e" />
                  <text y="-7" textAnchor="middle" fontSize="8" fill="#3a2a10" fontWeight="bold">
                    {l.es}
                  </text>
                </g>
              ))}
              {pieces >= 3 && (
                <text x={-FINAL[0]} y={-FINAL[1] + 4} textAnchor="middle" fontSize="16" fill="#e01a3c" fontWeight="bold">
                  X
                </text>
              )}
              <circle cx={-rt.body.x} cy={-rt.body.z} r="4" fill="#ff7a00" stroke="#000" />
              <text x="0" y="-100" textAnchor="middle" fontSize="9" fill="#3a2a10">
                N ↑ · {pieces}/3
              </text>
            </svg>
          </div>
        )}
      </GameShell>
      {done && <Celebration title="¡Tesoro encontrado!" titleHy="Գանձը գտնված է" subtitle="+500 RAZ Coins" voice="¡Enhorabuena, Raz! ¡Eres un verdadero aventurero!" onClose={onExit} />}
    </div>
  );
}
