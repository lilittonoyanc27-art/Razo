import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim, type PersonLook, type AnimState } from '../three/Person';
import { neonSign, signTexture } from '../three/textures';
import { useStore, reward, addTrophy, addLeaderboard, unlockAchievement } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak, onSpeaking, type VoiceRole } from '../core/speech';
import { QUESTIONS, randomQuestion, shuffle, shuffleOptions, type Question, type Topic } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

const ROUNDS = [
  { es: 'Responde rápido', hy: 'Պատասխանիր արագ' },
  { es: 'Verdadero o falso', hy: 'Ճիշտ է, թե սխալ' },
  { es: 'Completa la frase', hy: 'Լրացրու նախադասությունը' },
  { es: 'Encuentra el error', hy: 'Գտիր սխալը' },
  { es: 'Adivina la palabra', hy: 'Գուշակիր բառը' },
  { es: 'Escucha y responde', hy: 'Լսիր և պատասխանիր' },
  { es: '¿Presente, pasado o futuro?', hy: 'Ներկա՞, անցյա՞լ, թե՞ ապառնի' },
  { es: 'Sinónimos y antónimos', hy: 'Հոմանիշներ և հականիշներ' },
];

const RIVALS: { name: string; role: VoiceRole; look: PersonLook; skill: number }[] = [
  { name: 'Rodrigo', role: 'rodrigo', skill: 0.72, look: { shirt: '#1a62ff', shorts: '#222', skin: '#e7b48f', hair: '#1a120c', hairStyle: 'spiky', shoes: '#fff', longPants: true } },
  { name: 'Pablo', role: 'pablo', skill: 0.62, look: { shirt: '#e01a3c', shorts: '#222', skin: '#f1c7a3', hair: '#c9a36b', hairStyle: 'short', shoes: '#fff', longPants: true, sleeves: 'long' } },
  { name: 'Diego', role: 'diego', skill: 0.68, look: { shirt: '#2bd47d', shorts: '#222', skin: '#8a5a3c', hair: '#111', hairStyle: 'cap', shoes: '#fff', longPants: true } },
];

const fill = (q: Question, opt: string) => (q.q.includes('___') ? q.q.replace('___', opt.replace(/\.$/, '').toLowerCase()) : '');

/** Build a question for each round type from the main bank. */
function makeRoundQuestion(round: number, n: number): Question {
  const blanks = QUESTIONS.filter((q) => q.q.includes('___') && !q.audio);
  const pickBlank = () => blanks[Math.floor(Math.random() * blanks.length)];
  switch (round) {
    case 1: {
      const b = pickBlank();
      const truth = Math.random() < 0.5;
      const opt = truth ? b.options[b.answer] : b.options[(b.answer + 1 + Math.floor(Math.random() * 3)) % 4];
      const sentence = fill(b, opt);
      return { id: `tf-${b.id}-${n}`, topic: b.topic, level: b.level, q: `¿Es correcta esta frase? «${sentence}»`, qHy: `Ճի՞շտ է այս նախադասությունը։ (${b.qHy})`, options: ['Verdadero', 'Falso'], optionsHy: ['Ճիշտ', 'Սխալ'], answer: truth ? 0 : 1, expl: `La forma correcta es: «${fill(b, b.options[b.answer])}». ${b.expl}`, explHy: b.explHy, hint: b.hint, hintHy: b.hintHy };
    }
    case 3: {
      const picks = shuffle(blanks).slice(0, 4);
      const wrongIdx = Math.floor(Math.random() * 4);
      const sents = picks.map((b, k) => (k === wrongIdx ? fill(b, b.options[(b.answer + 1) % 4]) : fill(b, b.options[b.answer])));
      const wb = picks[wrongIdx];
      return { id: `err-${n}-${wb.id}`, topic: wb.topic, level: 2, q: '¿Qué frase tiene un error?', qHy: 'Ո՞ր նախադասությունն ունի սխալ։', options: sents, optionsHy: picks.map((p) => p.qHy), answer: wrongIdx, expl: `Correcto: «${fill(wb, wb.options[wb.answer])}». ${wb.expl}`, explHy: wb.explHy, hint: 'Lee cada frase despacio y mira el verbo.', hintHy: 'Կարդա յուրաքանչյուր նախադասությունը դանդաղ և նայիր բային։' };
    }
    case 6: {
      const pool = QUESTIONS.filter((q) => ['presente', 'indefinido', 'futuro', 'imperfecto', 'perfecto'].includes(q.topic) && q.q.includes('___'));
      const b = pool[Math.floor(Math.random() * pool.length)];
      const tense = ['presente'].includes(b.topic) ? 0 : ['futuro'].includes(b.topic) ? 2 : 1;
      return { id: `ppf-${b.id}-${n}`, topic: b.topic, level: 1, q: `«${fill(b, b.options[b.answer])}» — ¿presente, pasado o futuro?`, qHy: b.qHy, options: ['Presente', 'Pasado', 'Futuro'], optionsHy: ['Ներկա', 'Անցյալ', 'Ապառնի'], answer: tense, expl: b.expl, explHy: b.explHy, hint: 'Busca palabras como «ayer», «mañana», «normalmente».', hintHy: 'Փնտրիր «ayer» (երեկ), «mañana» (վաղը), «normalmente» (սովորաբար) բառերը։' };
    }
    case 0:
      return randomQuestion({ noListening: true, maxLevel: 2 });
    case 2:
      return shuffleOptions(pickBlank());
    case 4:
      return randomQuestion({ topics: ['vocabulario', 'numeros'] as Topic[] });
    case 5:
      return randomQuestion({ topics: ['escucha'] as Topic[] });
    default:
      return randomQuestion({ topics: ['sinonimos', 'antonimos'] as Topic[] });
  }
}

interface DuelRT {
  anims: React.MutableRefObject<AnimState>[];
  lights: string[]; // per podium color flash
  shot: number; // camera target podium (-1 wide)
  talk: number; // index talking
}

function DuelStudio({ rt, look }: { rt: DuelRT; look: PersonLook }) {
  const lightRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const camPos = useRef(new THREE.Vector3(0, 3, 9));
  const camLook = useRef(new THREE.Vector3(0, 1.5, 0));
  const xs = [-4.5, -1.5, 1.5, 4.5];
  const names = ['RAZ 7', 'RODRIGO', 'PABLO', 'DIEGO'];
  const tex = useMemo(() => names.map((n, i) => signTexture(n, '#0b0b14', ['#ff7a00', '#1a62ff', '#e01a3c', '#2bd47d'][i], 512, 128)), []);
  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime;
    lightRefs.current.forEach((m, i) => m && m.color.set(rt.lights[i]));
    rt.anims.forEach((a, i) => (a.current.talk = rt.talk === i));
    const aspect = (camera as THREE.PerspectiveCamera).aspect || 1.5;
    const far = 9.5 * Math.max(1, 1.5 / aspect);
    const p = rt.shot < 0 ? new THREE.Vector3(Math.sin(t * 0.15) * 2, 3.2 + (far - 9.5) * 0.3, far) : new THREE.Vector3(xs[rt.shot] * 0.8, 2.2, 4.2 * Math.max(1, 1.2 / aspect));
    const l = rt.shot < 0 ? new THREE.Vector3(0, 1.5, 0) : new THREE.Vector3(xs[rt.shot], 1.7, 0);
    camPos.current.lerp(p, Math.min(1, dt * 2));
    camLook.current.lerp(l, Math.min(1, dt * 3));
    camera.position.copy(camPos.current);
    camera.lookAt(camLook.current);
  });
  return (
    <>
      <color attach="background" args={['#070512']} />
      <fog attach="fog" args={['#070512', 14, 40]} />
      <ambientLight intensity={0.4} />
      <spotLight position={[0, 9, 6]} angle={0.6} penumbra={0.5} intensity={200} castShadow />
      <pointLight position={[-6, 5, 2]} intensity={40} color="#ff7a00" />
      <pointLight position={[6, 5, 2]} intensity={40} color="#00e5ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 30]} />
        <meshStandardMaterial color="#0d0b1c" metalness={0.7} roughness={0.25} />
      </mesh>
      {xs.map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <group position={[0, 0, -0.55]}>
            <Person look={i === 0 ? look : RIVALS[i - 1].look} anim={rt.anims[i]} />
          </group>
          <mesh position={[0, 0.55, 0.1]} castShadow>
            <boxGeometry args={[2.2, 1.1, 0.8]} />
            <meshStandardMaterial color="#15132a" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.75, 0.51]}>
            <planeGeometry args={[1.9, 0.48]} />
            <meshBasicMaterial map={tex[i]} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.2, 0.51]}>
            <planeGeometry args={[2.1, 0.12]} />
            <meshBasicMaterial ref={(m) => (lightRefs.current[i] = m)} color="#333" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 6, -6]}>
        <planeGeometry args={[14, 3.5]} />
        <meshBasicMaterial map={neonSign('DUELO DE CAMPEONES', '#ffcc33')} toneMapped={false} />
      </mesh>
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[-12 + i * 2.7, 3, -7]}>
          <boxGeometry args={[0.2, 6, 0.2]} />
          <meshBasicMaterial color={i % 2 ? '#b44dff' : '#ff7a00'} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

const PER_ROUND = 2;

export default function Duel({ onExit, onFinish, params }: ModeProps) {
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const [started, setStarted] = useState(!!onFinish);
  const [round, setRound] = useState(0);
  const [n, setN] = useState(0);
  const [q, setQ] = useState<Question>(() => makeRoundQuestion(0, 0));
  const [scores, setScores] = useState([0, 0, 0, 0]);
  const [reveal, setReveal] = useState<null | { results: { ok: boolean; time: number }[] }>(null);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const t0 = useRef(performance.now());
  const aiPlan = useRef<{ ok: boolean; time: number }[]>([]);
  const rounds = onFinish ? [0, 1, 6, 7] : (params?.rounds as number[]) || [0, 1, 2, 3, 4, 5, 6, 7];
  const rt = useRef<DuelRT>({ anims: [0, 1, 2, 3].map(() => ({ current: newAnim('idle') })), lights: ['#333', '#333', '#333', '#333'], shot: -1, talk: -1 }).current;

  useEffect(() => {
    playMusic('show');
    const off = onSpeaking((s, role) => {
      const idx = role === 'rodrigo' ? 1 : role === 'pablo' ? 2 : role === 'diego' ? 3 : -1;
      rt.talk = s ? idx : -1;
    });
    return off;
  }, []);

  useEffect(() => {
    if (!started) return;
    const r = rounds[round];
    if (n === 0) speak(`Ronda ${round + 1}: ${ROUNDS[r].es}.`, 'host');
    t0.current = performance.now();
    aiPlan.current = RIVALS.map((rv) => ({ ok: Math.random() < rv.skill, time: 2 + Math.random() * 7 }));
    rt.lights = ['#333', '#333', '#333', '#333'];
    rt.shot = -1;
    // rivals "buzz in" visually
    const timers = aiPlan.current.map((p, i) => setTimeout(() => (rt.lights[i + 1] = '#ffcc33'), p.time * 1000));
    return () => timers.forEach(clearTimeout);
  }, [q.id, started]);

  function onAnswer(ok: boolean) {
    const time = (performance.now() - t0.current) / 1000;
    const res = [{ ok, time }, ...aiPlan.current];
    const fastest = res.filter((r) => r.ok).sort((a, b) => a.time - b.time)[0];
    const add = res.map((r) => (r.ok ? 100 + (r === fastest ? 50 : 0) : 0));
    setScores((s) => s.map((v, i) => v + add[i]));
    rt.lights = res.map((r) => (r.ok ? '#2bff88' : '#ff3050'));
    setReveal({ results: res });
    rt.anims.forEach((a, i) => {
      a.current.pose = res[i].ok ? 'celebrate' : 'sad';
      a.current.t = 0;
    });
    // a rival comments
    const k = 1 + Math.floor(Math.random() * 3);
    setTimeout(() => {
      rt.shot = k;
      speak(res[k].ok ? pickLine(['¡Lo sabía!', '¡Fácil!', '¡Bien!']) : pickLine(['¡Uy, me he equivocado!', '¡No puede ser!', '¡Casi!']), RIVALS[k - 1].role);
    }, 1800);
  }

  function next() {
    setReveal(null);
    rt.anims.forEach((a) => (a.current.pose = 'idle'));
    if (n + 1 < PER_ROUND) {
      setN(n + 1);
      setQ(makeRoundQuestion(rounds[round], n + 1));
    } else if (round + 1 < rounds.length) {
      setRound(round + 1);
      setN(0);
      setQ(makeRoundQuestion(rounds[round + 1], 0));
    } else finish();
  }

  function finish() {
    setDone(true);
    const order = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
    const pos = order.findIndex((o) => o.i === 0) + 1;
    reward(scores[0] / 10 + 30, scores[0] / 8 + 20);
    addLeaderboard('Duelo de campeones', scores[0]);
    if (pos === 1) {
      addTrophy('duelo');
      unlockAchievement('duelista');
      speak('¡RAZ 7 gana el Duelo de campeones!', 'host');
    } else speak(`Raz termina en la posición ${pos}. ¡Muy bien!`, 'host');
    onFinish?.({ score: Math.round((scores[0] / Math.max(1, order[0].s)) * 100), won: pos === 1 });
  }

  const names = ['RAZ 7', 'Rodrigo', 'Pablo', 'Diego'];
  const r = rounds[round];
  return (
    <div className="app">
      <GameCanvas fov={48} far={100}>
        <DuelStudio rt={rt} look={look} />
      </GameCanvas>
      <GameShell
        title="Duelo de campeones"
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        joystick={false}
        right={
          <span className="chip">
            <T es="Ronda" /> {round + 1}/{rounds.length} · {n + 1}/{PER_ROUND}
          </span>
        }
      >
        <div className="standings panel" style={{ minWidth: 190 }}>
          {scores
            .map((s, i) => ({ s, i }))
            .sort((a, b) => b.s - a.s)
            .map((o, k) => (
              <div key={o.i} className={o.i === 0 ? 'me' : ''}>
                <span>
                  {k + 1}. {names[o.i]}
                </span>
                <b>{o.s}</b>
              </div>
            ))}
        </div>
        {!started && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, maxWidth: 560, textAlign: 'center' }}>
              <h2 className="title-xl" style={{ color: '#ffcc33', marginTop: 0 }}>
                <T es="Duelo de campeones" />
              </h2>
              <p>
                <T es="Raz contra Rodrigo, Pablo y Diego. Responde bien y rápido: el más rápido gana 50 puntos extra." hy="Ռազն ընդդեմ Ռոդրիգոյի, Պաբլոյի և Դիեգոյի։ Պատասխանիր ճիշտ և արագ․ ամենաարագը ստանում է 50 լրացուցիչ միավոր։" speakBtn />
              </p>
              <div className="row" style={{ justifyContent: 'center' }}>
                {ROUNDS.map((x) => (
                  <span key={x.es} className="badge">
                    <T es={x.es} hy={x.hy} />
                  </span>
                ))}
              </div>
              <button
                className="btn"
                style={{ marginTop: 14 }}
                onClick={() => {
                  setStarted(true);
                  setQ(makeRoundQuestion(rounds[0], 0));
                  speak('¡Bienvenidos al Duelo de campeones! Hoy compiten Raz, Rodrigo, Pablo y Diego. ¡Que empiece el duelo!', 'host');
                }}
              >
                <T es="Empezar" /> ▶
              </button>
            </div>
          </div>
        )}
        {started && !done && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', zIndex: 20, padding: '0 8px' }}>
            <div className="col" style={{ alignItems: 'center' }}>
              {reveal && (
                <div className="panel" style={{ padding: '8px 14px' }}>
                  <div className="row">
                    {reveal.results.map((res, i) => (
                      <span key={i} className="chip" style={{ color: res.ok ? '#5dffad' : '#ff8a95' }}>
                        {names[i]} {res.ok ? '✓' : '✗'} {res.time.toFixed(1)}s
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <QuestionPanel key={q.id + n + round} q={q} mode="duel" role="host" title={ROUNDS[r].es} titleHy={ROUNDS[r].hy} timer={20} onAnswer={(ok) => onAnswer(ok)} onNext={next} />
            </div>
          </div>
        )}
        {done && !celebrate && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, textAlign: 'center' }}>
              <h2 className="title-xl" style={{ marginTop: 0, color: '#ffcc33' }}>
                <T es="Clasificación" />
              </h2>
              {scores
                .map((s, i) => ({ s, i }))
                .sort((a, b) => b.s - a.s)
                .map((o, k) => (
                  <div key={o.i} style={{ fontSize: 20, color: o.i === 0 ? '#ff9a3c' : undefined }}>
                    {k + 1}. {names[o.i]} — {o.s}
                  </div>
                ))}
              <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
                {scores[0] === Math.max(...scores) ? (
                  <button className="btn" onClick={() => setCelebrate(true)}>
                    <T es="Continuar" />
                  </button>
                ) : (
                  <button
                    className="btn"
                    onClick={() => {
                      setScores([0, 0, 0, 0]);
                      setRound(0);
                      setN(0);
                      setDone(false);
                      setQ(makeRoundQuestion(rounds[0], 0));
                    }}
                  >
                    <T es="Otra vez" />
                  </button>
                )}
                <button className="btn dark" onClick={onExit}>
                  <T es="Salir" />
                </button>
              </div>
            </div>
          </div>
        )}
      </GameShell>
      {celebrate && <Celebration title="¡Campeón del duelo!" onClose={onExit} />}
    </div>
  );
}

function pickLine(a: string[]) {
  return a[Math.floor(Math.random() * a.length)];
}
