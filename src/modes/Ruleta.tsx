import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type PersonLook, type AnimState } from '../three/Person';
import { neonSign, crowdTexture } from '../three/textures';
import { useStore, reward, addTrophy, completeDaily, addLeaderboard } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak, onSpeaking } from '../core/speech';
import { GameShell, Celebration } from '../ui/Shell';
import { T } from '../ui/T';
import type { ModeProps } from './types';

const WORDS: { w: string; cat: string; catHy: string; hy: string; clue: string; clueHy: string }[] = [
  { w: 'PORTERO', cat: 'Fútbol', catHy: 'Ֆուտբոլ', hy: 'դարպասապահ', clue: 'Para los goles con las manos.', clueHy: 'Ձեռքերով կանգնեցնում է գոլերը։' },
  { w: 'DELANTERO', cat: 'Fútbol', catHy: 'Ֆուտբոլ', hy: 'հարձակվող', clue: 'Su trabajo es marcar goles.', clueHy: 'Նրա գործը գոլ խփելն է։' },
  { w: 'ESTADIO', cat: 'Fútbol', catHy: 'Ֆուտբոլ', hy: 'մարզադաշտ', clue: 'Lugar grande donde se juegan los partidos.', clueHy: 'Մեծ վայր, որտեղ խաղեր են անցկացվում։' },
  { w: 'ARBITRO', cat: 'Fútbol', catHy: 'Ֆուտբոլ', hy: 'մրցավար', clue: 'Tiene un silbato y tarjetas.', clueHy: 'Ունի սուլիչ և քարտեր։' },
  { w: 'VOLANTE', cat: 'Coches', catHy: 'Մեքենաներ', hy: 'ղեկ', clue: 'Lo usas para girar el coche.', clueHy: 'Օգտագործում ես մեքենան թեքելու համար։' },
  { w: 'GASOLINA', cat: 'Coches', catHy: 'Մեքենաներ', hy: 'բենզին', clue: 'El coche la necesita para funcionar.', clueHy: 'Մեքենային պետք է աշխատելու համար։' },
  { w: 'CARRETERA', cat: 'Coches', catHy: 'Մեքենաներ', hy: 'մայրուղի / ճանապարհ', clue: 'Los coches van por ella.', clueHy: 'Մեքենաները գնում են դրանով։' },
  { w: 'MOTOR', cat: 'Coches', catHy: 'Մեքենաներ', hy: 'շարժիչ', clue: 'El corazón del coche.', clueHy: 'Մեքենայի սիրտը։' },
  { w: 'MALETA', cat: 'Viajes', catHy: 'Ճամփորդություն', hy: 'ճամպրուկ', clue: 'Pones tu ropa dentro para viajar.', clueHy: 'Մեջը հագուստ ես դնում ճամփորդելու համար։' },
  { w: 'AEROPUERTO', cat: 'Viajes', catHy: 'Ճամփորդություն', hy: 'օդանավակայան', clue: 'Aquí salen y llegan los aviones.', clueHy: 'Այստեղից թռչում և այստեղ վայրէջք են կատարում ինքնաթիռները։' },
  { w: 'PASAPORTE', cat: 'Viajes', catHy: 'Ճամփորդություն', hy: 'անձնագիր', clue: 'Documento para viajar a otro país.', clueHy: 'Այլ երկիր ճամփորդելու փաստաթուղթ։' },
  { w: 'PLAYA', cat: 'Viajes', catHy: 'Ճամփորդություն', hy: 'լողափ', clue: 'Hay arena y mar.', clueHy: 'Այնտեղ ավազ և ծով կա։' },
  { w: 'MOCHILA', cat: 'Escuela', catHy: 'Դպրոց', hy: 'ուսապարկ', clue: 'Llevas los libros en ella.', clueHy: 'Դրանով ես կրում գրքերը։' },
  { w: 'PROFESORA', cat: 'Escuela', catHy: 'Դպրոց', hy: 'ուսուցչուհի', clue: 'Enseña en clase.', clueHy: 'Դասավանդում է դասարանում։' },
  { w: 'CUADERNO', cat: 'Escuela', catHy: 'Դպրոց', hy: 'տետր', clue: 'Escribes en él.', clueHy: 'Գրում ես դրանում։' },
  { w: 'PIZARRA', cat: 'Escuela', catHy: 'Դպրոց', hy: 'գրատախտակ', clue: 'El profesor escribe en ella.', clueHy: 'Ուսուցիչը գրում է դրա վրա։' },
  { w: 'MANZANA', cat: 'Comida', catHy: 'Սնունդ', hy: 'խնձոր', clue: 'Fruta roja o verde.', clueHy: 'Կարմիր կամ կանաչ միրգ։' },
  { w: 'TORTILLA', cat: 'Comida', catHy: 'Սնունդ', hy: 'ձվածեղ (տորտիլյա)', clue: 'Plato español con huevos y patatas.', clueHy: 'Իսպանական ուտեստ ձվով և կարտոֆիլով։' },
  { w: 'DESAYUNO', cat: 'Comida', catHy: 'Սնունդ', hy: 'նախաճաշ', clue: 'La primera comida del día.', clueHy: 'Օրվա առաջին ուտելիքը։' },
  { w: 'NARANJA', cat: 'Comida', catHy: 'Սնունդ', hy: 'նարինջ', clue: 'Fruta del mismo color que la camiseta de Raz.', clueHy: 'Միրգ՝ Ռազի մարզաշապիկի գույնի։' },
  { w: 'DUCHARSE', cat: 'Vida diaria', catHy: 'Առօրյա', hy: 'լոգանք ընդունել', clue: 'Lo haces con agua por la mañana.', clueHy: 'Առավոտյան անում ես ջրով։' },
  { w: 'DESPERTADOR', cat: 'Vida diaria', catHy: 'Առօրյա', hy: 'զարթուցիչ', clue: 'Suena por la mañana para despertarte.', clueHy: 'Առավոտյան զնգում է քեզ արթնացնելու համար։' },
  { w: 'NATACION', cat: 'Deporte', catHy: 'Սպորտ', hy: 'լող', clue: 'Deporte en el agua.', clueHy: 'Սպորտ ջրում։' },
  { w: 'BALONCESTO', cat: 'Deporte', catHy: 'Սպորտ', hy: 'բասկետբոլ', clue: 'Deporte con canasta.', clueHy: 'Սպորտ զամբյուղով։' },
  { w: 'CAMPEON', cat: 'Deporte', catHy: 'Սպորտ', hy: 'չեմպիոն', clue: 'El que gana el campeonato.', clueHy: 'Նա, ով հաղթում է առաջնությունում։' },
  { w: 'JUGABA', cat: 'Gramática', catHy: 'Քերականություն', hy: 'խաղում էի', clue: 'Pretérito imperfecto de «jugar» (yo).', clueHy: '«Jugar» բայի անցյալ անկատարը (ես)։' },
  { w: 'TENDRE', cat: 'Gramática', catHy: 'Քերականություն', hy: 'կունենամ', clue: 'Futuro de «tener» (yo).', clueHy: '«Tener» բայի ապառնին (ես)։' },
  { w: 'HICE', cat: 'Gramática', catHy: 'Քերականություն', hy: 'արեցի', clue: 'Pretérito indefinido de «hacer» (yo).', clueHy: '«Hacer» բայի անցյալ կատարյալը (ես)։' },
  { w: 'ESTOY', cat: 'Gramática', catHy: 'Քերականություն', hy: 'եմ (վիճակ)', clue: 'Verbo «estar», primera persona.', clueHy: '«Estar» բայը, առաջին դեմք։' },
];

type Sector = { label: string; v: number; kind: 'pts' | 'quiebra' | 'pierde' | 'x2' | 'maleta' };
const SECTORS: Sector[] = [
  { label: '100', v: 100, kind: 'pts' },
  { label: '300', v: 300, kind: 'pts' },
  { label: 'QUIEBRA', v: 0, kind: 'quiebra' },
  { label: '500', v: 500, kind: 'pts' },
  { label: '200', v: 200, kind: 'pts' },
  { label: 'x2', v: 0, kind: 'x2' },
  { label: '150', v: 150, kind: 'pts' },
  { label: 'PIERDE', v: 0, kind: 'pierde' },
  { label: '400', v: 400, kind: 'pts' },
  { label: '250', v: 250, kind: 'pts' },
  { label: 'MALETA', v: 0, kind: 'maleta' },
  { label: '1000', v: 1000, kind: 'pts' },
  { label: '350', v: 350, kind: 'pts' },
  { label: '200', v: 200, kind: 'pts' },
  { label: '600', v: 600, kind: 'pts' },
  { label: '50', v: 50, kind: 'pts' },
];
const SEC_COLORS = ['#ff7a00', '#1a62ff', '#111111', '#e01a3c', '#2bd47d', '#b44dff', '#ffcc00', '#555', '#00b4d8', '#ff2bd6', '#c08a20', '#ffffff', '#1a62ff', '#2bd47d', '#e01a3c', '#ff7a00'];
const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const FREQ = 'EAOSRNILDTUCMPBGVYQHFZJÑXKW'.split('');

function wheelTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d')!;
  const n = SECTORS.length;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2,
      a1 = ((i + 1) / n) * Math.PI * 2;
    ctx.fillStyle = SEC_COLORS[i];
    ctx.beginPath();
    ctx.moveTo(512, 512);
    ctx.arc(512, 512, 505, a0, a1);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.save();
    ctx.translate(512, 512);
    ctx.rotate((a0 + a1) / 2);
    ctx.fillStyle = ['#111111', '#ffffff', '#ffcc00'].includes(SEC_COLORS[i]) ? (SEC_COLORS[i] === '#111111' ? '#fff' : '#111') : '#fff';
    ctx.font = 'bold 46px Arial Black, Arial';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(SECTORS[i].label, 470, 0);
    ctx.restore();
  }
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(512, 512, 110, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#ff7a00';
  ctx.font = 'bold 70px Arial Black';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RAZ 7', 512, 515);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface WRT {
  angle: number;
  vel: number;
  onStop: (s: number) => void;
  lastSector: number;
  anims: React.MutableRefObject<AnimState>[];
  hostAnim: React.MutableRefObject<AnimState>;
  turn: number;
}

const HOST: PersonLook = { shirt: '#f4f4f4', jacket: '#1b1d2b', shorts: '#1b1d2b', skin: '#e9bf9b', hair: '#2a1a10', hairStyle: 'short', shoes: '#111', longPants: true, sleeves: 'long' };

function WheelScene({ rt, look }: { rt: WRT; look: PersonLook }) {
  const wheel = useRef<THREE.Group>(null);
  const tex = useMemo(() => wheelTexture(), []);
  const crowd = useMemo(() => crowdTexture(['#ff7a00', '#ffcc33', '#fff', '#1a62ff']), []);
  const bulbs = useRef<THREE.Group>(null);
  const n = SECTORS.length;
  const players: PersonLook[] = [look, { ...RAZ_LOOK, shirt: '#1a62ff', name: '', num: '', hairStyle: 'spiky', longPants: true }, { ...RAZ_LOOK, shirt: '#e01a3c', name: '', num: '', hairStyle: 'short', hair: '#c9a36b', skin: '#f1c7a3', longPants: true }];
  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime;
    camera.position.set(Math.sin(t * 0.08) * 1.5, 7.5, 9.5);
    camera.lookAt(0, 0.8, 0);
    if (rt.vel > 0) {
      rt.angle += rt.vel * dt;
      rt.vel = Math.max(0, rt.vel - dt * (0.9 + rt.vel * 0.25));
      const sec = currentSector(rt.angle);
      if (sec !== rt.lastSector) {
        rt.lastSector = sec;
        sfx.wheelTick();
      }
      if (rt.vel === 0) rt.onStop(sec);
    }
    if (wheel.current) wheel.current.rotation.y = rt.angle;
    bulbs.current?.children.forEach((b, i) => {
      const m = (b as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.color.set(Math.floor(t * 6 + i) % 2 ? '#ffd76a' : '#ff7a00');
    });
  });
  return (
    <>
      <color attach="background" args={['#0a0612']} />
      <ambientLight intensity={0.45} />
      <spotLight position={[0, 12, 4]} angle={0.6} penumbra={0.5} intensity={260} castShadow />
      <pointLight position={[-6, 4, -4]} intensity={40} color="#ff7a00" />
      <pointLight position={[6, 4, -4]} intensity={40} color="#b44dff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[14, 48]} />
        <meshStandardMaterial color="#1a0f24" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* drum */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[3.2, 3.4, 0.9, 48]} />
        <meshStandardMaterial color="#5a2a00" metalness={0.5} roughness={0.35} />
      </mesh>
      <group ref={wheel} position={[0, 0.92, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.05, 64]} />
          <meshStandardMaterial map={tex} roughness={0.35} metalness={0.2} />
        </mesh>
        {Array.from({ length: n }).map((_, i) => {
          const a = (i / n) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 3.0, 0.08, -Math.sin(a) * 3.0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.16, 8]} />
              <meshStandardMaterial color="#ffd76a" metalness={1} roughness={0.2} />
            </mesh>
          );
        })}
      </group>
      {/* pointer (arrow) at front */}
      <mesh position={[0, 1.15, 3.25]} rotation={[-Math.PI / 2, 0, Math.PI]}>
        <coneGeometry args={[0.25, 0.6, 3]} />
        <meshStandardMaterial color="#ff2030" emissive="#ff2030" emissiveIntensity={0.6} />
      </mesh>
      <group ref={bulbs}>
        {Array.from({ length: 32 }).map((_, i) => {
          const a = (i / 32) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 3.35, 0.7, Math.sin(a) * 3.35]}>
              <sphereGeometry args={[0.07, 8, 6]} />
              <meshBasicMaterial color="#ffd76a" toneMapped={false} />
            </mesh>
          );
        })}
      </group>
      {/* players around the drum */}
      {players.map((l, i) => {
        const a = Math.PI / 2 + (i - 1) * 0.75;
        return (
          <group key={i} position={[Math.cos(a) * 4.3, 0, Math.sin(a) * 4.3]} rotation={[0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0]}>
            <Person look={l} anim={rt.anims[i]} />
            {rt.turn === i && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                <ringGeometry args={[0.6, 0.75, 24]} />
                <meshBasicMaterial color="#ffcc33" toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}
      <group position={[0, 0, -4.4]}>
        <Person look={HOST} anim={rt.hostAnim} />
      </group>
      <mesh position={[0, 5, -9]}>
        <planeGeometry args={[12, 3]} />
        <meshBasicMaterial map={neonSign('LA RULETA DE RAZ 7', '#ffcc33')} toneMapped={false} />
      </mesh>
      <mesh position={[0, 3, -12]} rotation={[0.2, 0, 0]}>
        <planeGeometry args={[34, 7]} />
        <meshStandardMaterial map={crowd} />
      </mesh>
    </>
  );
}

function currentSector(angle: number) {
  const n = SECTORS.length;
  // pointer is at +z (angle π/2 in texture space after rotation): sector under pointer
  const a = (((Math.PI / 2 + angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor((a / (Math.PI * 2)) * n) % n;
}

const norm = (c: string) => (c === 'Ñ' ? 'Ñ' : c.normalize('NFD').replace(/[̀-ͯ]/g, ''));

export default function Ruleta({ onExit, onFinish }: ModeProps) {
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const names = ['RAZ 7', 'Rodrigo', 'Pablo'];
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [wordIdx, setWordIdx] = useState(() => Math.floor(Math.random() * WORDS.length));
  const [guessed, setGuessed] = useState<string[]>([]);
  const [turn, setTurn] = useState(0);
  const [roundPts, setRoundPts] = useState([0, 0, 0]);
  const [total, setTotal] = useState([0, 0, 0]);
  const [state, setState] = useState<'spin' | 'spinning' | 'letter' | 'ai' | 'solved' | 'final' | 'finalSolve' | 'end'>('spin');
  const [sector, setSector] = useState<Sector | null>(null);
  const [double, setDouble] = useState(false);
  const [solveText, setSolveText] = useState('');
  const [msg, setMsg] = useState<{ es: string; hy: string } | null>(null);
  const [finalLetters, setFinalLetters] = useState<string[]>([]);
  const [finalLeft, setFinalLeft] = useState(25);
  const [celebrate, setCelebrate] = useState(false);
  const W = WORDS[wordIdx];
  const rt = useRef<WRT>({ angle: 0, vel: 0, onStop: () => {}, lastSector: 0, anims: [0, 1, 2].map(() => ({ current: newAnim('idle') })), hostAnim: { current: newAnim('idle') }, turn: 0 }).current;
  rt.turn = turn;
  const totalRounds = onFinish ? 1 : 3;

  useEffect(() => {
    playMusic('show');
    speak('¡Bienvenidos a La Ruleta de RAZ 7! Gira la ruleta, elige letras y adivina la palabra secreta.', 'coach');
    const off = onSpeaking((s, role) => (rt.hostAnim.current.talk = s && role === 'coach'));
    return off;
  }, []);

  useEffect(() => {
    if (state === 'spin' || state === 'letter') setTimeout(() => speak(`Categoría: ${W.cat}. Pista: ${W.clue}`, 'coach'), round === 0 && guessed.length === 0 ? 4500 : 300);
  }, [wordIdx]);

  const revealed = (c: string) => guessed.includes(norm(c));
  const allRevealed = (g: string[]) => W.w.split('').every((c) => g.includes(norm(c)));

  const say = (es: string, hy: string) => {
    setMsg({ es, hy });
    speak(es, 'coach');
  };

  function spin() {
    rt.vel = 6 + Math.random() * 5;
    setState('spinning');
    sfx.click();
    rt.anims[turn].current.pose = 'wave';
    rt.anims[turn].current.t = 0;
  }

  rt.onStop = (si) => {
    const s = SECTORS[si];
    setSector(s);
    if (s.kind === 'quiebra') {
      sfx.wrong();
      say(`¡Quiebra! ${names[turn]} pierde sus puntos de esta ronda.`, `Սնանկություն։ ${names[turn]}-ը կորցնում է այս ռաունդի միավորները։`);
      setRoundPts((p) => p.map((v, i) => (i === turn ? 0 : v)));
      nextTurn();
    } else if (s.kind === 'pierde') {
      sfx.wrong();
      say('¡Pierde turno!', 'Բաց է թողնում հերթը։');
      nextTurn();
    } else if (s.kind === 'x2') {
      setDouble(true);
      say('¡Comodín por dos! Los puntos de la próxima letra se multiplican.', 'Ջոկեր ×2։ Հաջորդ տառի միավորները բազմապատկվում են։');
      afterSpin(s);
    } else if (s.kind === 'maleta') {
      sfx.fanfare();
      say('¡La maleta secreta! Contiene quinientos puntos.', 'Գաղտնի ճամպրուկ։ Այն պարունակում է հինգ հարյուր միավոր։');
      setRoundPts((p) => p.map((v, i) => (i === turn ? v + 500 : v)));
      afterSpin({ ...s, v: 250 });
    } else afterSpin(s);
  };

  function afterSpin(s: Sector) {
    setSector(s);
    if (turn === 0) {
      setState('letter');
      if (s.kind === 'pts') speak(`${s.v} puntos. Elige una letra.`, 'coach');
    } else {
      setState('ai');
      setTimeout(() => aiLetter(s), 1500);
    }
  }

  function nextTurn() {
    setTimeout(() => {
      const nt = (turn + 1) % 3;
      setTurn(nt);
      setState(nt === 0 ? 'spin' : 'ai');
      if (nt !== 0) setTimeout(() => aiSpin(), 1200);
    }, 1800);
  }

  function aiSpin() {
    rt.vel = 6 + Math.random() * 5;
    setState('spinning');
  }

  function aiLetter(s: Sector) {
    setGuessed((g) => {
      const known = W.w.split('').filter((c) => g.includes(norm(c))).length / W.w.length;
      if (known > 0.6 && Math.random() < 0.55) {
        setTimeout(() => solved(turn), 300);
        speak(`${names[turn]} dice: ¡${W.w}!`, turn === 1 ? 'rodrigo' : 'pablo');
        return g;
      }
      const smart = Math.random() < 0.6;
      const L = (smart ? FREQ.find((c) => !g.includes(c) && W.w.includes(c)) : undefined) || FREQ.find((c) => !g.includes(c))!;
      setTimeout(() => applyLetter(L, s, g), 200);
      return g;
    });
  }

  function chooseLetter(L: string) {
    if (state !== 'letter' || !sector) return;
    applyLetter(L, sector, guessed);
  }

  function applyLetter(L: string, s: Sector, g: string[]) {
    const count = W.w.split('').filter((c) => norm(c) === L).length;
    const ng = [...g, L];
    setGuessed(ng);
    speak(`${names[turn] === 'RAZ 7' ? '' : names[turn] + ': '}la ${L}.`, turn === 0 ? 'narrator' : turn === 1 ? 'rodrigo' : 'pablo');
    if (count > 0) {
      sfx.correct();
      const pts = s.v * count * (double ? 2 : 1);
      setDouble(false);
      setRoundPts((p) => p.map((v, i) => (i === turn ? v + pts : v)));
      setTimeout(() => say(`¡Sí! Hay ${count} ${L}. +${pts} puntos.`, `Այո։ Կա ${count} ${L} տառ։ +${pts} միավոր։`), 600);
      if (allRevealed(ng)) {
        setTimeout(() => solved(turn), 1500);
        return;
      }
      if (turn === 0) setTimeout(() => setState('spin'), 1200);
      else setTimeout(() => aiSpin(), 2200);
    } else {
      sfx.wrong();
      setTimeout(() => say(`No hay ninguna ${L}.`, `${L} տառ չկա։`), 600);
      nextTurn();
    }
  }

  function solved(who: number) {
    setGuessed(ALPHABET);
    setState('solved');
    sfx.cheer();
    rt.anims[who].current.pose = 'celebrate';
    rt.anims[who].current.t = 0;
    const win = roundPts[who] + 300;
    setTotal((t) => t.map((v, i) => (i === who ? v + win : v)));
    say(`¡${names[who]} ha adivinado la palabra: ${W.w}! Significa: ${W.hy}.`, `${names[who]}-ը գուշակեց բառը՝ ${W.w}։ Նշանակում է՝ ${W.hy}։`);
    if (who === 0) completeDaily('ruleta');
  }

  function trySolve() {
    const ok = solveText.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === W.w;
    setSolveText('');
    if (ok) solved(0);
    else {
      sfx.wrong();
      say('¡Casi! Esa no es la palabra.', 'Համարյա։ Դա այդ բառը չէ։');
      nextTurn();
    }
  }

  function nextRound() {
    rt.anims.forEach((a) => (a.current.pose = 'idle'));
    if (round + 1 < totalRounds) {
      setRound(round + 1);
      setWordIdx((i) => (i + 7) % WORDS.length);
      setGuessed([]);
      setRoundPts([0, 0, 0]);
      setTurn((round + 1) % 3);
      const nt = (round + 1) % 3;
      setState(nt === 0 ? 'spin' : 'ai');
      if (nt !== 0) setTimeout(() => aiSpin(), 2500);
    } else if (onFinish) {
      const pos = [...total].sort((a, b) => b - a).indexOf(total[0]) + 1;
      onFinish({ score: Math.round((total[0] / Math.max(1, Math.max(...total))) * 100), won: pos === 1 });
    } else {
      // Súper final for Raz
      setWordIdx((i) => (i + 11) % WORDS.length);
      setGuessed([]);
      setFinalLetters([]);
      setState('final');
      say('¡Súper final! Elige cinco letras. Después tienes veinticinco segundos para adivinar la palabra.', 'Սուպեր եզրափակիչ։ Ընտրիր հինգ տառ։ Հետո ունես քսանհինգ վայրկյան բառը գուշակելու համար։');
    }
  }

  useEffect(() => {
    if (state !== 'finalSolve' || paused) return;
    if (finalLeft <= 0) {
      say(`¡Tiempo! La palabra era ${W.w}.`, `Ժամանակը սպառվեց։ Բառն էր ${W.w}։`);
      setGuessed(ALPHABET);
      endGame(false);
      return;
    }
    const t = setTimeout(() => {
      setFinalLeft((l) => l - 1);
      if (finalLeft <= 6) sfx.tick();
    }, 1000);
    return () => clearTimeout(t);
  }, [state, finalLeft, paused]);

  function endGame(wonFinal: boolean) {
    setState('end');
    const prize = wonFinal ? 300 : 0;
    reward(total[0] / 20 + prize + 30, total[0] / 15 + 30);
    addLeaderboard('La Ruleta', total[0] + prize);
    if (wonFinal) {
      addTrophy('ruleta');
      setCelebrate(true);
    }
  }

  const board = W.w.split('');
  const isRaz = turn === 0;
  return (
    <div className="app">
      <GameCanvas fov={50} far={100}>
        <WheelScene rt={rt} look={look} />
      </GameCanvas>
      <GameShell
        title="La Ruleta de RAZ 7"
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        joystick={false}
        right={
          <span className="chip">
            <T es="Ronda" /> {Math.min(round + 1, totalRounds)}/{totalRounds}
          </span>
        }
      >
        <div className="standings panel" style={{ minWidth: 200 }}>
          {names.map((nm, i) => (
            <div key={i} className={i === 0 ? 'me' : ''} style={{ fontWeight: turn === i ? 900 : 400 }}>
              <span>
                {turn === i ? '▶ ' : ''}
                {nm}
              </span>
              <span>
                {roundPts[i]} · Σ {total[i]}
              </span>
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 10, zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '0 8px' }}>
          <div className="panel" style={{ padding: 10, maxWidth: 760, textAlign: 'center' }}>
            <div className="row" style={{ justifyContent: 'center', marginBottom: 8 }}>
              <span className="badge">
                <T es={W.cat} hy={W.catHy} />
              </span>
              <T es={W.clue} hy={W.clueHy} speakBtn role="coach" />
            </div>
            <div className="board">
              {board.map((c, i) => (
                <div key={i} className={`cell ${revealed(c) || (state === 'finalSolve' && finalLetters.includes(norm(c))) ? 'open' : ''}`}>
                  {c}
                </div>
              ))}
            </div>
            {msg && (
              <div style={{ marginTop: 8 }}>
                <T es={msg.es} hy={msg.hy} />
                <div className="muted">{msg.hy}</div>
              </div>
            )}
          </div>
          {state === 'spin' && isRaz && (
            <button className="btn" style={{ fontSize: 20, padding: '12px 28px' }} onClick={spin}>
              <T es="Gira la ruleta" />
            </button>
          )}
          {(state === 'letter' || state === 'spin') && isRaz && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <input type="text" value={solveText} placeholder="Escribe la palabra…" onChange={(e) => setSolveText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && trySolve()} style={{ width: 200 }} />
              <button className="btn small dark" onClick={trySolve}>
                <T es="Resolver" />
              </button>
            </div>
          )}
          {state === 'letter' && (
            <div className="keyboard">
              <div style={{ width: '100%', textAlign: 'center' }} className="muted">
                <T es="Elige una letra" /> · {sector?.kind === 'pts' ? `${sector.v} pts` : ''}
                {double ? ' ×2' : ''}
              </div>
              {ALPHABET.map((L) => (
                <button key={L} disabled={guessed.includes(L)} className={guessed.includes(L) ? (W.w.split('').some((c) => norm(c) === L) ? 'hit' : 'miss') : ''} onClick={() => chooseLetter(L)}>
                  {L}
                </button>
              ))}
            </div>
          )}
          {state === 'solved' && (
            <button className="btn" onClick={nextRound}>
              <T es="Siguiente" /> ▶
            </button>
          )}
          {state === 'final' && (
            <div className="keyboard">
              <div style={{ width: '100%', textAlign: 'center' }}>
                <T es="Súper final" /> — <T es="Elige una letra" /> ({finalLetters.length}/5)
              </div>
              {ALPHABET.map((L) => (
                <button
                  key={L}
                  disabled={finalLetters.includes(L)}
                  onClick={() => {
                    const fl = [...finalLetters, L];
                    setFinalLetters(fl);
                    sfx.click();
                    if (fl.length >= 5) {
                      setFinalLeft(25);
                      setState('finalSolve');
                      speak('¡Tienes veinticinco segundos!', 'coach');
                    }
                  }}
                >
                  {L}
                </button>
              ))}
            </div>
          )}
          {state === 'finalSolve' && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="chip">⏱ {finalLeft}s</span>
              <input
                type="text"
                autoFocus
                value={solveText}
                placeholder="Escribe la palabra…"
                onChange={(e) => setSolveText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  const ok = solveText.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === W.w;
                  setSolveText('');
                  if (ok) {
                    setGuessed(ALPHABET);
                    say(`¡Correcto! ¡${W.w}! Has ganado la maleta secreta con trescientas monedas RAZ.`, `Ճիշտ է։ ${W.w}։ Դու շահեցիր գաղտնի ճամպրուկը երեք հարյուր RAZ մետաղադրամով։`);
                    endGame(true);
                  } else sfx.wrong();
                }}
                style={{ width: 220 }}
              />
            </div>
          )}
          {state === 'end' && !celebrate && (
            <div className="row">
              <button className="btn" onClick={onExit}>
                <T es="Volver" />
              </button>
            </div>
          )}
        </div>
      </GameShell>
      {celebrate && <Celebration title="¡Maleta secreta!" subtitle="+300 RAZ Coins" onClose={onExit} />}
    </div>
  );
}
