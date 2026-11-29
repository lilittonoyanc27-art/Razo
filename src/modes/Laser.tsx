import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim } from '../three/Person';
import { neonSign } from '../three/textures';
import { useStore, reward, addTrophy, completeDaily, setRecord, addLeaderboard, recordAnswer } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion, type Question } from '../data/questions';
import { GameShell, Countdown, Celebration } from '../ui/Shell';
import { T, SpeakBtn } from '../ui/T';
import { ENCOURAGE, pickOne } from '../ui/QuestionPanel';
import type { ModeProps } from './types';

const DIFF = [
  { es: 'Fácil', hy: 'Հեշտ', speed: 0.5, time: 75 },
  { es: 'Normal', hy: 'Նորմալ', speed: 0.9, time: 60 },
  { es: 'Difícil', hy: 'Դժվար', speed: 1.4, time: 50 },
];
const COLORS = ['#00e5ff', '#ff2bd6', '#2bff88', '#ffcc33'];

function targetTex(text: string, color: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, '#0a0a14');
  g.addColorStop(0.75, '#141428');
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, 7);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  [100, 70].forEach((r) => {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, 7);
    ctx.stroke();
  });
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 44;
  ctx.font = `bold ${size}px Arial Black, Arial`;
  while (ctx.measureText(text).width > 200 && size > 14) {
    size -= 2;
    ctx.font = `bold ${size}px Arial Black, Arial`;
  }
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillText(text, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface LRT {
  q: Question | null;
  speed: number;
  hits: { pos: THREE.Vector3; t: number; ok: boolean }[];
  locked: boolean;
  paused: boolean;
  onHit: (i: number, p: THREE.Vector3) => void;
}

function Robot({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[0.9, 0.9, 0.7]} />
        <meshStandardMaterial color="#1c1f2b" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <sphereGeometry args={[0.35, 16, 12]} />
        <meshStandardMaterial color="#2a2e40" metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.27, 0.3]}>
        <boxGeometry args={[0.4, 0.08, 0.05]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.5, 0.6, 0.15, 20]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ArenaScene({ rt }: { rt: LRT }) {
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const anim = useRef(newAnim('shoot'));
  const targets = useRef<(THREE.Group | null)[]>([]);
  const beam = useRef<THREE.Mesh>(null);
  const beamT = useRef(0);
  const [qid, setQid] = useState('');
  const texs = useMemo(() => (rt.q ? rt.q.options.map((o, i) => targetTex(o, COLORS[i])) : []), [qid]);
  const phases = useMemo(() => [0, 1, 2, 3].map(() => Math.random() * 10), [qid]);
  const hidden = useRef<boolean[]>([false, false, false, false]);
  const gun = useMemo(() => new THREE.Vector3(-0.3, 1.5, 1.2), []);

  useFrame(({ clock, camera }, dt) => {
    if (rt.q && rt.q.id + rt.q.options.join() !== qid) {
      setQid(rt.q.id + rt.q.options.join());
      hidden.current = [false, false, false, false];
    }
    const t = clock.elapsedTime;
    camera.position.set(Math.sin(t * 0.1) * 0.4, 2.4, 6.5);
    camera.lookAt(0, 3.2, -10);
    if (rt.paused) return;
    targets.current.forEach((g, i) => {
      if (!g) return;
      const ph = phases[i];
      const sp = rt.speed;
      const baseX = -7.5 + i * 5;
      g.position.set(baseX + Math.sin(t * sp + ph) * 2.2, 3.2 + Math.sin(t * sp * 1.3 + ph * 2) * 1.6, -12 + Math.cos(t * sp * 0.7 + ph) * 2);
      g.rotation.y = Math.sin(t * 0.8 + ph) * 0.3;
      g.visible = !hidden.current[i];
    });
    if (beam.current) {
      beamT.current -= dt;
      beam.current.visible = beamT.current > 0;
      (beam.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, beamT.current * 5);
    }
    if (anim.current.t > 0.4) anim.current.pose = 'shoot';
  });

  const shoot = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (rt.locked || rt.paused) return;
    const p = e.point.clone();
    // laser beam from Raz's hand to the impact point
    const dir = p.clone().sub(gun);
    const len = dir.length();
    if (beam.current) {
      beam.current.position.copy(gun).addScaledVector(dir, 0.5);
      beam.current.scale.set(1, len, 1);
      beam.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beamT.current = 0.2;
    }
    anim.current.pose = 'kick';
    anim.current.t = 0;
    sfx.laser();
    if (i === rt.q?.answer) hidden.current[i] = true;
    rt.onHit(i, p);
  };

  return (
    <>
      <color attach="background" args={['#05030d']} />
      <fog attach="fog" args={['#05030d', 15, 45]} />
      <ambientLight intensity={0.25} color="#6a4dff" />
      <pointLight position={[0, 8, 0]} intensity={60} color="#b44dff" distance={40} />
      <pointLight position={[-8, 4, -10]} intensity={40} color="#00e5ff" distance={30} />
      <pointLight position={[8, 4, -10]} intensity={40} color="#ff2bd6" distance={30} />
      <spotLight position={[0, 10, 8]} angle={0.4} penumbra={0.5} intensity={120} castShadow />
      {/* floor grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#0a0816" metalness={0.8} roughness={0.25} />
      </mesh>
      <gridHelper args={[60, 30, '#b44dff', '#2a1a5e']} position={[0, 0.01, 0]} />
      {/* dome ribs */}
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} rotation={[0, (i / 12) * Math.PI, 0]} position={[0, 0, -6]}>
          <torusGeometry args={[18, 0.08, 6, 48, Math.PI]} />
          <meshBasicMaterial color={i % 2 ? '#00e5ff' : '#b44dff'} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 9, -20]}>
        <planeGeometry args={[14, 3.5]} />
        <meshBasicMaterial map={neonSign('LASER ARENA', '#b44dff')} toneMapped={false} />
      </mesh>
      {/* Raz with laser blaster (sport arcade) */}
      <group position={[-0.7, 0, 2.2]} rotation={[0, Math.PI, 0]}>
        <Person look={look} anim={anim} />
        <mesh position={[0.3, 1.45, 0.45]}>
          <boxGeometry args={[0.1, 0.12, 0.4]} />
          <meshStandardMaterial color="#ff7a00" emissive="#ff7a00" emissiveIntensity={0.6} />
        </mesh>
      </group>
      {/* targets carried by hover robots */}
      {texs.map((tex, i) => (
        <group key={qid + i} ref={(g) => (targets.current[i] = g)}>
          <mesh onPointerDown={shoot(i)}>
            <circleGeometry args={[1.45, 40]} />
            <meshBasicMaterial map={tex} toneMapped={false} transparent />
          </mesh>
          <pointLight color={COLORS[i]} intensity={6} distance={5} />
          <group position={[0, -2.6, -0.4]} scale={0.8}>
            <Robot color={COLORS[i]} />
          </group>
        </group>
      ))}
      <mesh ref={beam} visible={false}>
        <cylinderGeometry args={[0.03, 0.03, 1, 6]} />
        <meshBasicMaterial color="#ff3b3b" transparent toneMapped={false} />
      </mesh>
    </>
  );
}

export default function Laser({ onExit, onFinish }: ModeProps) {
  const prog = useStore((s) => s.progress);
  const [diff, setDiff] = useState<number | null>(onFinish ? 1 : null);
  const [phase, setPhase] = useState<'countdown' | 'play' | 'end'>('countdown');
  const [paused, setPaused] = useState(false);
  const [q, setQ] = useState<Question>(() => randomQuestion({ noListening: true }));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [left, setLeft] = useState(60);
  const [fb, setFb] = useState<{ ok: boolean; es: string; hy: string } | null>(null);
  const [stats, setStats] = useState({ ok: 0, bad: 0 });
  const [celebrate, setCelebrate] = useState(false);
  const [key, setKey] = useState(0);
  const firstTry = useRef(true);

  const rt = useRef<LRT>({ q: null, speed: 1, hits: [], locked: false, paused: false, onHit: () => {} }).current;
  rt.q = q;
  rt.speed = DIFF[diff ?? 1].speed;
  if (import.meta.env.DEV) (window as unknown as { __laser: LRT }).__laser = rt;
  rt.paused = paused;
  rt.locked = phase !== 'play';

  useEffect(() => {
    if (diff === null) return;
    playMusic('arena');
    setPhase('countdown');
    setScore(0);
    setCombo(0);
    setBest(0);
    setStats({ ok: 0, bad: 0 });
    setLeft(DIFF[diff].time);
  }, [diff, key]);

  useEffect(() => {
    if (phase === 'play') speak(q.q, 'robot');
    firstTry.current = true;
  }, [q.id, phase]);

  useEffect(() => {
    if (phase !== 'play' || paused) return;
    if (left <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => {
      setLeft((l) => l - 1);
      if (left <= 6) sfx.tick();
    }, 1000);
    return () => clearTimeout(t);
  }, [left, phase, paused]);

  rt.onHit = (i) => {
    const ok = i === q.answer;
    if (firstTry.current) recordAnswer(q, q.options[i], ok, 'laser');
    if (ok) {
      const c = combo + 1;
      const pts = 100 * c;
      setCombo(c);
      setBest((b) => Math.max(b, c));
      setScore((s) => s + pts);
      setStats((s) => ({ ...s, ok: s.ok + (firstTry.current ? 1 : 0) }));
      sfx.boom();
      sfx.correct();
      if (c >= 5) completeDaily('laser');
      if (c > 0 && c % 3 === 0) setLeft((l) => l + 5);
      setFb({ ok: true, es: c > 1 ? `¡Combo x${c}! +${pts}` : `¡Correcto! +${pts}`, hy: q.explHy });
      speak(c > 2 ? `¡Combo por ${c}!` : '¡Correcto!', 'robot');
      setTimeout(() => {
        setFb(null);
        setQ(randomQuestion({ noListening: true }));
      }, 1300);
    } else {
      sfx.wrong();
      setCombo(0);
      setStats((s) => ({ ...s, bad: s.bad + 1 }));
      const e = pickOne(ENCOURAGE);
      setFb({ ok: false, es: `${e.es} → ${q.options[q.answer]}`, hy: `${e.hy} ${q.explHy}` });
      speak(e.es, 'robot');
      firstTry.current = false;
      setTimeout(() => setFb(null), 2500);
    }
  };

  function finish() {
    setPhase('end');
    const isBest = setRecord(`laser-${diff}`, score);
    addLeaderboard('Laser Arena', score);
    reward(score / 20 + 20, score / 25 + 20);
    if (score >= 2000) addTrophy('laser');
    speak(isBest ? `¡Nuevo récord! ${score} puntos.` : `¡Tiempo! Tienes ${score} puntos.`, 'robot');
    onFinish?.({ score: Math.min(100, Math.round(score / 25)), won: score >= 1200 });
  }

  if (diff === null) {
    return (
      <div className="screen fade-in" style={{ background: 'radial-gradient(ellipse at top, #2a0b5a 0%, #05030d 70%)' }}>
        <GameShell title="Laser Arena" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <h2>RAZ 7 — Laser Arena</h2>
        <p className="muted">
          <T es="Escucha la pregunta y dispara a la diana correcta. ¡Haz combos para ganar más puntos!" hy="Լսիր հարցը և կրակիր ճիշտ թիրախին։ Կոմբոներ արա՝ ավելի շատ միավոր վաստակելու համար։" />
        </p>
        <div className="grid-cards">
          {DIFF.map((d, i) => (
            <button key={i} className="card" style={{ color: 'white', textAlign: 'left' }} onClick={() => setDiff(i)}>
              <div className="title-xl" style={{ fontSize: 18 }}>
                <T es={d.es} hy={d.hy} />
              </div>
              <div className="muted">{d.time} s</div>
              {prog.records[`laser-${i}`] !== undefined && <span className="badge">Récord: {prog.records[`laser-${i}`]}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="app" style={{ cursor: 'crosshair' }}>
      <GameCanvas fov={60} far={200}>
        <ArenaScene key={key} rt={rt} />
      </GameCanvas>
      <GameShell
        title="Laser Arena"
        onExit={() => (onFinish ? onExit() : setDiff(null))}
        onRestart={() => setKey((k) => k + 1)}
        paused={paused}
        setPaused={setPaused}
        joystick={false}
        hint="Haz clic (o toca) en la diana correcta"
        right={
          <>
            <span className="chip" style={{ color: left < 10 ? '#ff7b88' : undefined }}>⏱ {left}s</span>
            <span className="chip" style={{ color: '#2ff3ff' }}>
              <T es="Combo" /> x{combo}
            </span>
            <span className="chip orange">{score}</span>
          </>
        }
      >
        {phase === 'play' && (
          <div style={{ position: 'absolute', top: 60, left: '50%', transform: 'translateX(-50%)', zIndex: 12, width: 'min(720px, 94vw)' }}>
            <div className="panel glow" style={{ padding: '10px 16px', textAlign: 'center', borderColor: '#b44dff' }}>
              <div className="row" style={{ justifyContent: 'center', fontSize: 'clamp(17px,2.4vw,24px)', fontWeight: 800 }}>
                <SpeakBtn text={q.q} role="robot" />
                <T es={q.q} hy={q.qHy} role="robot" />
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 6 }}>
                {q.options.map((o, i) => (
                  <span key={i} className="chip" style={{ borderColor: COLORS[i], fontSize: 12 }}>
                    <T es={o} hy={q.optionsHy[i]} />
                  </span>
                ))}
              </div>
            </div>
            {fb && (
              <div className={`qfeedback ${fb.ok ? 'ok' : 'bad'}`} style={{ marginTop: 8, background: 'rgba(0,0,0,.7)' }}>
                <b>{fb.es}</b>
                <div className="hy">{fb.hy}</div>
              </div>
            )}
          </div>
        )}
        {phase === 'countdown' && <Countdown onDone={() => setPhase('play')} />}
        {phase === 'end' && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, textAlign: 'center', minWidth: 300 }}>
              <h2 className="title-xl" style={{ marginTop: 0, color: '#b44dff' }}>
                <T es="Resultados" />
              </h2>
              <div className="title-xl" style={{ fontSize: 44 }}>{score}</div>
              <div className="muted">
                ✓ {stats.ok} · ✗ {stats.bad} · <T es="Combo" /> máx. x{best} · <T es="Récord" />: {prog.records[`laser-${diff}`] ?? score}
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
                <button className="btn neon" onClick={() => (score >= 2000 ? setCelebrate(true) : setKey((k) => k + 1))}>
                  <T es={score >= 2000 ? 'Continuar' : 'Otra vez'} />
                </button>
                <button className="btn dark" onClick={() => (onFinish ? onExit() : setDiff(null))}>
                  <T es="Volver" />
                </button>
              </div>
            </div>
          </div>
        )}
      </GameShell>
      {celebrate && <Celebration title="¡Maestro del láser!" onClose={() => { setCelebrate(false); setDiff(null); }} />}
    </div>
  );
}
