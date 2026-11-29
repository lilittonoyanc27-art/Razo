import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type PersonLook } from '../three/Person';
import { crowdTexture, neonSign, screenTexture } from '../three/textures';
import { useStore, reward, addTrophy, completeDaily, setRecord, addLeaderboard, unlockAchievement } from '../core/store';
import { playMusic, sfx, stopMusic } from '../core/audio';
import { speak, onSpeaking } from '../core/speech';
import { ladderQuestions, randomQuestion, type Question } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel, pickOne } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

export const LADDER = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000];
const SAFE = [4, 9]; // indices of guaranteed amounts (1.000 € and 32.000 €)
const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';

const HOST_LOOK: PersonLook = {
  shirt: '#1b1446',
  shorts: '#1b1446',
  dress: '#24175e',
  skin: '#eac3a0',
  hair: '#1a0f09',
  hairStyle: 'long',
  shoes: '#111',
  female: true,
  sleeves: 'short',
};

type Shot = 'wide' | 'host' | 'raz' | 'audience' | 'screen' | 'orbit';

interface ShowRT {
  shot: Shot;
  shotT: number;
  flash: 'none' | 'good' | 'bad' | 'suspense';
  flashT: number;
  hostTalk: boolean;
  razPose: 'sit' | 'celebrate' | 'sad';
  level: number;
}

function Beams({ rt }: { rt: ShowRT }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    g.current?.children.forEach((c, i) => {
      c.rotation.z = Math.sin(t * 0.6 + i) * 0.35;
      c.rotation.x = Math.cos(t * 0.5 + i * 1.3) * 0.25;
      const m = (c.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
      const col = rt.flash === 'good' ? '#40ff90' : rt.flash === 'bad' ? '#ff3050' : rt.flash === 'suspense' ? '#ffb020' : i % 2 ? '#3a6bff' : '#9b4dff';
      m.color.set(col);
      m.opacity = 0.13 + Math.sin(t * 2 + i) * 0.04 + (rt.flash !== 'none' ? 0.08 : 0);
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 9, 11, Math.sin(a) * 9]}>
            <mesh position={[0, -5.5, 0]}>
              <coneGeometry args={[1.8, 11, 16, 1, true]} />
              <meshBasicMaterial color="#5a6bff" transparent opacity={0.15} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Studio({ rt, look, money }: { rt: ShowRT; look: PersonLook; money: string }) {
  const hostAnim = useRef(newAnim('sit'));
  const razAnim = useRef(newAnim('sit'));
  const ring = useRef<THREE.MeshStandardMaterial>(null);
  const crowd = useMemo(() => crowdTexture(['#6f8fff', '#b44dff', '#ffffff', '#222', '#ff7a00']), []);
  const audience = useMemo(() => {
    const a: { x: number; z: number; look: PersonLook; anim: React.MutableRefObject<ReturnType<typeof newAnim>> }[] = [];
    const shirts = ['#1a62ff', '#e01a3c', '#f4f4f4', '#2bd47d', '#ffcc33', '#7b2cbf', '#18181c'];
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI * 0.15 + (i / 13) * Math.PI * 0.7;
      const r = 12 + (i % 2) * 1.6;
      a.push({ x: Math.cos(ang + Math.PI) * r, z: -Math.sin(ang) * r * 0.9 - 1, look: { shirt: shirts[i % shirts.length], shorts: '#222', skin: ['#f1c7a3', '#c98d63', '#8a5a3c', '#e7b48f'][i % 4], hair: ['#1a120c', '#6b4423', '#c9a36b'][i % 3], hairStyle: i % 3 === 1 ? 'long' : 'short', shoes: '#111', female: i % 3 === 1, longPants: true }, anim: { current: newAnim('sit') } });
    }
    return a;
  }, []);
  const camPos = useRef(new THREE.Vector3(0, 4, 9));
  const camLook = useRef(new THREE.Vector3(0, 1.2, 0));
  const screenTex = useMemo(() => screenTexture(['EL GRAN', 'MILLÓN']), []);
  const moneyTex = useMemo(() => screenTexture([money]), [money]);

  useFrame(({ camera, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    rt.shotT += dt;
    if (rt.flash !== 'none') {
      rt.flashT -= dt;
      if (rt.flashT <= 0) rt.flash = 'none';
    }
    hostAnim.current.talk = rt.hostTalk;
    hostAnim.current.look = rt.hostTalk ? Math.sin(t * 0.7) * 0.15 : 0;
    const rp = rt.razPose;
    if (razAnim.current.pose !== rp) {
      razAnim.current.pose = rp;
      razAnim.current.t = 0;
    }
    audience.forEach((a) => {
      const want = rt.flash === 'good' ? 'clap' : 'sit';
      if (a.anim.current.pose !== want) {
        a.anim.current.pose = want;
        a.anim.current.t = Math.random();
      }
    });
    if (ring.current) {
      ring.current.emissive.set(rt.flash === 'good' ? '#20ff70' : rt.flash === 'bad' ? '#ff2040' : '#6a3dff');
      ring.current.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.4;
    }
    // automatic camera direction
    if (rt.shotT > 7 && !rt.hostTalk) {
      const shots: Shot[] = ['wide', 'orbit', 'raz', 'host', 'wide'];
      rt.shot = shots[Math.floor(Math.random() * shots.length)];
      rt.shotT = 0;
    }
    if (rt.hostTalk && rt.shot !== 'host' && rt.shotT > 2.5) {
      rt.shot = 'host';
      rt.shotT = 0;
    }
    let p = new THREE.Vector3(),
      l = new THREE.Vector3();
    switch (rt.shot) {
      case 'host':
        p.set(-1.3 + Math.sin(t * 0.2) * 0.3, 2.0, 2.3);
        l.set(1.6, 0.85, 0);
        break;
      case 'raz':
        p.set(1.3 + Math.sin(t * 0.2) * 0.3, 2.0, -2.3);
        l.set(-1.6, 0.85, 0);
        break;
      case 'audience':
        p.set(0, 2.6, 4);
        l.set(0, 1.8, -12);
        break;
      case 'screen':
        p.set(0, 2.2, 6);
        l.set(0, 5.5, 13);
        break;
      case 'orbit':
        p.set(Math.sin(t * 0.15) * 7, 3.6, Math.cos(t * 0.15) * 7);
        l.set(0, 0.3, 0);
        break;
      default:
        p.set(0, 3.8, 8.5);
        l.set(0, 0.2, 0);
    }
    const k = rt.shotT < 0.05 ? 1 : Math.min(1, dt * 1.8);
    camPos.current.lerp(p, k);
    camLook.current.lerp(l, k);
    camera.position.copy(camPos.current);
    camera.lookAt(camLook.current);
  });

  return (
    <>
      <color attach="background" args={['#04040c']} />
      <fog attach="fog" args={['#05051a', 18, 45]} />
      <ambientLight intensity={0.35} color="#8090ff" />
      <spotLight position={[0, 9, 4]} angle={0.5} penumbra={0.6} intensity={160} color="#ffffff" castShadow />
      <spotLight position={[-6, 7, -4]} angle={0.6} penumbra={0.7} intensity={120} color="#6f8fff" />
      <spotLight position={[6, 7, -4]} angle={0.6} penumbra={0.7} intensity={120} color="#b44dff" />
      <pointLight position={[1.6, 2.6, 0.8]} intensity={6} color="#ffd8c0" distance={5} />
      <pointLight position={[-1.6, 2.6, -0.8]} intensity={6} color="#ffd8c0" distance={5} />
      {/* reflective stage */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[7, 64]} />
        <meshStandardMaterial color="#0a0c22" metalness={0.85} roughness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[6.6, 7, 64]} />
        <meshStandardMaterial ref={ring} color="#2a1a6a" emissive="#6a3dff" emissiveIntensity={1.8} />
      </mesh>
      {[2.2, 4.2].map((r, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <ringGeometry args={[r, r + 0.06, 64]} />
          <meshBasicMaterial color={i ? '#3a6bff' : '#b44dff'} toneMapped={false} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[40, 32]} />
        <meshStandardMaterial color="#05050f" />
      </mesh>
      {/* chairs + consoles */}
      {[
        [1.6, -Math.PI / 2],
        [-1.6, Math.PI / 2],
      ].map(([x, r], i) => (
        <group key={i} position={[x, 0, 0]} rotation={[0, r, 0]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.06, 0.25, 0.6, 12]} />
            <meshStandardMaterial color="#aab" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.62, -0.05]}>
            <boxGeometry args={[0.6, 0.08, 0.55]} />
            <meshStandardMaterial color="#20243a" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.0, -0.32]} rotation={[-0.15, 0, 0]}>
            <boxGeometry args={[0.6, 0.7, 0.07]} />
            <meshStandardMaterial color="#20243a" metalness={0.5} roughness={0.3} />
          </mesh>
          <group position={[0, 0.06, 0.05]}>
            <Person look={i === 0 ? HOST_LOOK : look} anim={i === 0 ? hostAnim : razAnim} />
          </group>
          {/* console with monitor */}
          <group position={[0, 0, 0.85]}>
            <mesh position={[0, 0.5, 0]}>
              <cylinderGeometry args={[0.05, 0.12, 1, 10]} />
              <meshStandardMaterial color="#6f8fff" emissive="#3a4bff" emissiveIntensity={0.8} />
            </mesh>
            <mesh position={[0, 1.02, 0]} rotation={[-0.6, 0, 0]}>
              <boxGeometry args={[0.55, 0.05, 0.38]} />
              <meshStandardMaterial color="#1a1d2e" emissive="#2a3aaa" emissiveIntensity={0.6} />
            </mesh>
          </group>
        </group>
      ))}
      <Beams rt={rt} />
      {/* audience stands */}
      <mesh position={[0, 3, -15]} rotation={[0.35, 0, 0]}>
        <planeGeometry args={[40, 8]} />
        <meshStandardMaterial map={crowd} emissive="#202050" emissiveIntensity={0.4} />
      </mesh>
      {audience.map((a, i) => (
        <group key={i} position={[a.x, 0.45 + (i % 2) * 0.5, a.z]} rotation={[0, Math.atan2(-a.x, -a.z), 0]}>
          <Person look={a.look} anim={a.anim} castShadow={false} />
        </group>
      ))}
      {/* big screens */}
      <mesh position={[0, 5.5, 13]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[12, 6]} />
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
      <mesh position={[-11, 4, 4]} rotation={[0, Math.PI / 2.4, 0]}>
        <planeGeometry args={[7, 3.5]} />
        <meshBasicMaterial map={moneyTex} toneMapped={false} />
      </mesh>
      <mesh position={[11, 4, 4]} rotation={[0, -Math.PI / 2.4, 0]}>
        <planeGeometry args={[7, 3.5]} />
        <meshBasicMaterial map={neonSign('RAZ 7', '#6f8fff')} toneMapped={false} />
      </mesh>
      {/* LED pillars */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return (
          <mesh key={i} position={[Math.cos(a) * 10, 4, Math.sin(a) * 10]}>
            <boxGeometry args={[0.3, 8, 0.3]} />
            <meshBasicMaterial color={i % 2 ? '#7a4dff' : '#3a8bff'} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
}

export default function Millionaire({ onExit, onFinish }: ModeProps) {
  const short = !!onFinish;
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const [mode, setMode] = useState<'classic' | 'learn' | null>(onFinish ? 'learn' : null);
  const [qs, setQs] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'q' | 'over' | 'won'>('intro');
  const [life, setLife] = useState({ fifty: true, phone: true, public: true, hint: true, swap: true });
  const [removed, setRemoved] = useState<number[]>([]);
  const [phone, setPhone] = useState<string | null>(null);
  const [votes, setVotes] = useState<number[] | null>(null);
  const [hint, setHint] = useState(false);
  const [won, setWon] = useState(0);
  const rt = useRef<ShowRT>({ shot: 'wide', shotT: 0, flash: 'none', flashT: 0, hostTalk: false, razPose: 'sit', level: 0 }).current;
  const finishedRef = useRef(false);

  useEffect(() => {
    const off = onSpeaking((s, role) => {
      rt.hostTalk = s && (role === 'host' || role === 'female');
    });
    return () => {
      off();
      stopMusic();
    };
  }, []);

  useEffect(() => {
    if (!mode) return;
    setQs(ladderQuestions(15));
    setI(0);
    setPhase('intro');
    playMusic('show');
    sfx.applause(2);
    const hello = '¡Hola, Raz! Bienvenido a El Gran Millón. Hoy tienes la oportunidad de ganar un millón de euros virtuales. ¿Estás preparado? ¡Mucha suerte!';
    rt.shot = 'host';
    rt.shotT = 0;
    speak(hello, 'host').then(() => {
      setPhase('q');
      playMusic('tension');
    });
  }, [mode]);

  const q = qs[i];
  useEffect(() => {
    setRemoved([]);
    setPhone(null);
    setVotes(null);
    setHint(false);
    rt.razPose = 'sit';
    rt.level = i;
  }, [i, q?.id]);

  const guaranteed = () => {
    let g = 0;
    SAFE.forEach((s) => {
      if (i > s) g = LADDER[s];
    });
    return g;
  };

  function useFifty() {
    if (!life.fifty || !q) return;
    const wrong = [0, 1, 2, 3].filter((k) => k !== q.answer).sort(() => Math.random() - 0.5).slice(0, 2);
    setRemoved(wrong);
    setLife((l) => ({ ...l, fifty: false }));
    sfx.suspense();
    speak('Cincuenta por ciento. Quitamos dos respuestas incorrectas.', 'host');
  }
  function usePhone() {
    if (!life.phone || !q) return;
    setLife((l) => ({ ...l, phone: false }));
    const sure = Math.random() < 0.82;
    const ans = sure ? q.answer : [0, 1, 2, 3].filter((k) => k !== q.answer && !removed.includes(k))[0];
    const L = 'ABCD'[ans];
    const text = sure ? `¡Hola, Raz! Soy Pablo. Estoy bastante seguro: creo que es la ${L}, «${q.options[ans]}».` : `¡Hola, Raz! Uf, no estoy seguro… Quizás la ${L}, «${q.options[ans]}».`;
    setPhone(text);
    speak(text, 'pablo');
  }
  function usePublic() {
    if (!life.public || !q) return;
    setLife((l) => ({ ...l, public: false }));
    const v = [0, 0, 0, 0].map((_, k) => (removed.includes(k) ? 0 : 5 + Math.random() * 15));
    v[q.answer] += 35 + Math.random() * 30;
    const sum = v.reduce((a, b) => a + b, 0);
    setVotes(v.map((x) => Math.round((x / sum) * 100)));
    rt.shot = 'audience';
    rt.shotT = 0;
    sfx.applause(1.5);
    speak('El público vota… ¡Mira los resultados!', 'host');
  }
  function useHint() {
    if (!life.hint || !q) return;
    setLife((l) => ({ ...l, hint: false }));
    setHint(true);
    speak(q.hint, 'host');
  }
  function useSwap() {
    if (!life.swap || !q) return;
    setLife((l) => ({ ...l, swap: false }));
    const nq = randomQuestion({ level: q.level });
    setQs((all) => all.map((x, k) => (k === i ? nq : x)));
    speak('Cambiamos la pregunta. ¡Aquí tienes una nueva!', 'host');
  }

  function onAnswer(ok: boolean) {
    rt.flash = ok ? 'good' : 'bad';
    rt.flashT = 2.5;
    rt.razPose = ok ? 'celebrate' : 'sad';
    rt.shot = 'raz';
    rt.shotT = 0;
    if (ok) {
      sfx.applause(2);
      setWon(LADDER[i]);
      setTimeout(() => speak(i === 14 ? '¡Increíble! ¡Raz ha ganado un millón de euros virtuales!' : pickOne(['¡Correcto, Raz! ¡Enhorabuena!', '¡Excelente! ¡Estás cada vez más cerca del millón!']) + ` Tienes ${fmt(LADDER[i]).replace(' €', ' euros')}.`, 'host'), 900);
      if (i === 4) completeDaily('million');
    } else {
      setTimeout(() => speak('¡No pasa nada, Raz! Vamos a aprender de este error.', 'host'), 900);
    }
  }

  function next(ok: boolean) {
    if (!ok && mode === 'classic') {
      end(guaranteed());
      return;
    }
    const lastQ = short ? 6 : 14; // tournament: shorter show (7 questions)
    if (i >= lastQ) {
      end(ok ? LADDER[i] : won);
      return;
    }
    setI(i + 1);
    rt.shot = 'host';
    rt.shotT = 0;
    setTimeout(() => speak(`Pregunta número ${i + 2}, por ${fmt(LADDER[i + 1]).replace(' €', ' euros')}.`, 'host'), 200);
  }

  function end(amount: number) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setWon(amount);
    stopMusic();
    const level = LADDER.indexOf(amount) + 1;
    reward(Math.round(amount / 1000) + 20 + level * 5, 30 + level * 12);
    setRecord('millon', amount);
    addLeaderboard('El Gran Millón', amount);
    if (amount >= 1000000) {
      addTrophy('millon');
      unlockAchievement('millonario');
      setPhase('won');
    } else {
      setPhase('over');
      speak(`Te llevas ${fmt(amount).replace(' €', ' euros')} virtuales. ¡Muy bien, Raz!`, 'host');
    }
    onFinish?.({ score: Math.round((level / (short ? 7 : 15)) * 100), won: level >= (short ? 5 : 10) });
  }

  if (!mode) {
    return (
      <div className="screen fade-in" style={{ background: 'radial-gradient(ellipse at top, #1a1360 0%, #05051a 70%)' }}>
        <GameShell title="El Gran Millón" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <div style={{ textAlign: 'center', marginTop: 30 }}>
          <div className="logo" style={{ color: '#ffcc33', fontSize: 'clamp(46px,8vw,90px)', textShadow: '0 0 40px rgba(120,100,255,.8), 0 4px 0 #6a4a00' }}>
            EL GRAN MILLÓN
          </div>
          <p className="tagline">
            <T es="15 preguntas · 1.000.000 € virtuales" hy="15 հարց · 1.000.000 վիրտուալ եվրո" />
          </p>
          <div className="row" style={{ justifyContent: 'center', gap: 16, marginTop: 20 }}>
            <button className="btn purple" style={{ fontSize: 18, padding: '16px 26px' }} onClick={() => setMode('learn')}>
              <T es="Modo aprendizaje" />
            </button>
            <button className="btn" style={{ fontSize: 18, padding: '16px 26px' }} onClick={() => setMode('classic')}>
              <T es="Modo clásico" />
            </button>
          </div>
          <p className="muted" style={{ maxWidth: 520, margin: '20px auto' }}>
            <T es="En el modo aprendizaje puedes continuar después de un error. En el modo clásico, un error termina el juego." hy="Ուսուցողական ռեժիմում սխալից հետո կարող ես շարունակել։ Դասական ռեժիմում սխալն ավարտում է խաղը։" />
          </p>
          {prog.records.millon !== undefined && (
            <span className="badge">
              <T es="Récord" />: {fmt(prog.records.millon)}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <GameCanvas fov={42} far={200}>
        <Studio rt={rt} look={look} money={fmt(LADDER[i] || 0)} />
      </GameCanvas>
      <GameShell
        title="El Gran Millón"
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        joystick={false}
        right={
          <span className="chip" style={{ color: '#ffcc33' }}>
            {fmt(LADDER[i])} · {mode === 'classic' ? 'Clásico' : 'Aprendizaje'}
          </span>
        }
      >
        <div className="ladder panel">
          {LADDER.map((m, k) => k)
            .reverse()
            .map((k) => (
              <div key={k} className={`${k === i ? 'cur' : ''} ${k < i ? 'done' : ''} ${SAFE.includes(k) ? 'safe' : ''}`}>
                <span>{k + 1}</span>
                <span>{fmt(LADDER[k])}</span>
              </div>
            ))}
        </div>
        {phase === 'q' && q && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, zIndex: 20, padding: '0 8px' }}>
            <div className="lifelines">
              <button className="lifeline" disabled={!life.fifty} onClick={useFifty} title="50:50">
                50:50
              </button>
              <button className="lifeline" disabled={!life.phone} onClick={usePhone} title="Llamada a un amigo">
                <svg viewBox="0 0 24 24" width="20" fill="currentColor">
                  <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
                </svg>
              </button>
              <button className="lifeline" disabled={!life.public} onClick={usePublic} title="Ayuda del público">
                <svg viewBox="0 0 24 24" width="22" fill="currentColor">
                  <circle cx="7" cy="8" r="3" />
                  <circle cx="17" cy="8" r="3" />
                  <circle cx="12" cy="7" r="3.4" />
                  <path d="M2 20c0-3 2-5 5-5s5 2 5 5M12 20c0-3 2-5 5-5s5 2 5 5" />
                </svg>
              </button>
              <button className="lifeline" disabled={!life.hint} onClick={useHint} title="Pista">
                PISTA
              </button>
              <button className="lifeline" disabled={!life.swap} onClick={useSwap} title="Cambiar pregunta">
                <svg viewBox="0 0 24 24" width="20" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4 9h13l-3-3M20 15H7l3 3" />
                </svg>
              </button>
              <button className="lifeline" style={{ width: 92 }} onClick={() => end(i > 0 ? LADDER[i - 1] : 0)} title="Plantarse">
                <T es="Plantarse" />
              </button>
            </div>
            <QuestionPanel
              key={q.id + i}
              q={q}
              mode="millionaire"
              role="host"
              title={`Pregunta ${i + 1} · ${fmt(LADDER[i])}`}
              titleHy={`Հարց ${i + 1}`}
              removed={removed}
              confirm
              noHint
              extraHint={hint}
              className="show-q"
              optClass="show-opt"
              onAnswer={onAnswer}
              onNext={next}
            />
          </div>
        )}
        {phone && (
          <div className="panel glow" style={{ position: 'absolute', top: 70, left: 12, padding: 14, maxWidth: 340, zIndex: 25 }}>
            <b>
              <T es="Llamada a un amigo" />
            </b>
            <div style={{ marginTop: 6 }}>
              <T es={phone} hy="Ընկերդ ասում է, թե որն է, իր կարծիքով, ճիշտ պատասխանը։" role="pablo" speakBtn />
            </div>
            <button className="btn small dark" style={{ marginTop: 8 }} onClick={() => setPhone(null)}>
              <T es="Cerrar" />
            </button>
          </div>
        )}
        {votes && (
          <div className="panel glow" style={{ position: 'absolute', top: 70, left: 12, padding: 14, zIndex: 25 }}>
            <b>
              <T es="Ayuda del público" />
            </b>
            <div className="audience-bars">
              {votes.map((v, k) => (
                <div key={k} style={{ height: `${v}%` }}>
                  <span>{v}%</span>
                </div>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'space-around' }}>
              {'ABCD'.split('').map((l) => (
                <b key={l}>{l}</b>
              ))}
            </div>
            <button className="btn small dark" style={{ marginTop: 8 }} onClick={() => setVotes(null)}>
              <T es="Cerrar" />
            </button>
          </div>
        )}
        {phase === 'over' && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 24, textAlign: 'center' }}>
              <div className="muted">
                <T es="Te llevas" />
              </div>
              <div className="logo" style={{ fontSize: 54, color: '#ffcc33' }}>
                {fmt(won)}
              </div>
              <div className="muted">
                <T es="Euros virtuales" />
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
                <button
                  className="btn"
                  onClick={() => {
                    finishedRef.current = false;
                    setLife({ fifty: true, phone: true, public: true, hint: true, swap: true });
                    setWon(0);
                    setMode(null);
                  }}
                >
                  <T es="Otra vez" />
                </button>
                <button className="btn dark" onClick={onExit}>
                  <T es="Salir" />
                </button>
              </div>
            </div>
          </div>
        )}
      </GameShell>
      {phase === 'won' && <Celebration title="¡MILLONARIO!" titleHy="ՄԻԼԻՈՆԱՏԵՐ" subtitle="1.000.000 € virtuales" voice="¡Enhorabuena, Raz! ¡Eres una leyenda!" onClose={onExit} />}
    </div>
  );
}
