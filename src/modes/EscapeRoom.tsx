import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, OUTFITS, newAnim } from '../three/Person';
import { signTexture, buildingTexture } from '../three/textures';
import { consumeMouse } from '../core/input';
import { useStore, reward, addTrophy, unlockAchievement, setRecord } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion, type Question } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

interface Note {
  es: string;
  hy: string;
}

const ROOMS = [
  { es: 'Habitación 1 — El dormitorio misterioso', hy: 'Սենյակ 1 — Խորհրդավոր ննջասենյակ', wall: '#3a2f4a', floor: '#5a4030' },
  { es: 'Habitación 2 — El vestuario del estadio', hy: 'Սենյակ 2 — Մարզադաշտի հանդերձարան', wall: '#24344a', floor: '#30343c' },
  { es: 'Habitación 3 — La sala secreta', hy: 'Սենյակ 3 — Գաղտնի սրահ', wall: '#1a1a2a', floor: '#2a2030' },
];

function Clickable({ onClick, children, position, rotation }: { onClick: () => void; children: ReactNode; position?: [number, number, number]; rotation?: [number, number, number] }) {
  const [hover, setHover] = useState(false);
  return (
    <group
      position={position}
      rotation={rotation}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = '';
      }}
      scale={hover ? 1.05 : 1}
    >
      {children}
      {hover && <pointLight intensity={4} distance={3} color="#ffcc33" />}
    </group>
  );
}

interface ERT {
  yaw: number;
}

function RoomScene({ room, st, act, rt }: { room: number; st: Record<string, boolean>; act: (id: string) => void; rt: ERT }) {
  const prog = useStore((s) => s.progress);
  const look = useMemo(() => ({ ...RAZ_LOOK, ...(OUTFITS[prog.outfit]?.look || {}) }), []);
  const anim = useRef(newAnim('idle'));
  const R = ROOMS[room];
  const lamp = useRef<THREE.PointLight>(null);
  useFrame(({ camera, clock }, dt) => {
    const m = consumeMouse();
    rt.yaw -= m.dx * 0.004;
    const r = 3.7; // stay inside the 9×9 room
    camera.position.set(Math.sin(rt.yaw) * r, 2.9, Math.cos(rt.yaw) * r);
    camera.lookAt(-Math.sin(rt.yaw) * 2, 0.9, -Math.cos(rt.yaw) * 2);
    if (lamp.current) lamp.current.intensity = 34 + Math.sin(clock.elapsedTime * 7) * 2;
    anim.current.look = Math.sin(clock.elapsedTime * 0.5) * 0.6;
    void dt;
  });
  const wallTex = useMemo(() => buildingTexture(R.wall, 0, room + 90), [room]);
  return (
    <>
      <color attach="background" args={['#050508']} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffe8c8', '#302040', 0.5]} />
      <pointLight ref={lamp} position={[0, 3.6, 0]} intensity={34} distance={14} color="#ffd8a0" castShadow />
      <pointLight position={[3, 2, 3]} intensity={8} color="#6f8fff" distance={10} />
      {/* floor, walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial color={R.floor} roughness={0.8} />
      </mesh>
      {[
        [0, -4.5, 0],
        [4.5, 0, -Math.PI / 2],
        [-4.5, 0, Math.PI / 2],
        [0, 4.5, Math.PI],
      ].map(([x, z, r], i) => (
        <mesh key={i} position={[x, 2, z]} rotation={[0, r, 0]} receiveShadow>
          <planeGeometry args={[9, 4]} />
          <meshStandardMaterial color={R.wall} map={wallTex} side={THREE.DoubleSide} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 3.7, 0]}>
        <sphereGeometry args={[0.18, 12, 10]} />
        <meshStandardMaterial color="#fff" emissive="#ffd8a0" emissiveIntensity={3} />
      </mesh>
      <Person look={look} anim={anim} />
      {/* exit door (always on the -z wall) */}
      <Clickable onClick={() => act('door')} position={[0, 0, -4.45]}>
        <mesh position={[0, 1.2, 0]}>
          <boxGeometry args={[1.4, 2.4, 0.12]} />
          <meshStandardMaterial color={st.doorOpen ? '#2bd47d' : '#6b3a1e'} />
        </mesh>
        <mesh position={[0.5, 1.2, 0.08]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshStandardMaterial color="#ffcc33" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, 2.65, 0.07]}>
          <planeGeometry args={[1.4, 0.3]} />
          <meshBasicMaterial map={signTexture('SALIDA', '#0b0b0d', st.doorOpen ? '#2bd47d' : '#ff2030', 256, 64)} toneMapped={false} />
        </mesh>
      </Clickable>

      {room === 0 && (
        <>
          <Clickable onClick={() => act('note')} position={[2.6, 0, -2.6]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[1.6, 0.9, 0.8]} />
              <meshStandardMaterial color="#7a5232" />
            </mesh>
            <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0.3]}>
              <planeGeometry args={[0.4, 0.3]} />
              <meshStandardMaterial color="#fffbe8" />
            </mesh>
          </Clickable>
          <Clickable onClick={() => act('rug')} position={[-1.8, 0.02, 1.8]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.2, 1.5]} />
              <meshStandardMaterial color={st.rug ? '#5a1010' : '#c0202a'} />
            </mesh>
            {st.rug && !st.key && (
              <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[0.1, 0.03, 8, 16]} />
                <meshStandardMaterial color="#ffcc33" metalness={1} roughness={0.2} />
              </mesh>
            )}
          </Clickable>
          <Clickable onClick={() => act('bed')} position={[-2.8, 0, -2.6]}>
            <mesh position={[0, 0.35, 0]} castShadow>
              <boxGeometry args={[1.6, 0.7, 2.6]} />
              <meshStandardMaterial color="#ff7a00" />
            </mesh>
            <mesh position={[0, 0.75, -1]}>
              <boxGeometry args={[1.2, 0.2, 0.5]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
          </Clickable>
          <Clickable onClick={() => act('poster')} position={[4.43, 2.2, 1]} rotation={[0, -Math.PI / 2, 0]}>
            <mesh>
              <planeGeometry args={[1.4, 1.8]} />
              <meshBasicMaterial map={signTexture('RAZ 7', '#ff7a00', '#111', 256, 320)} />
            </mesh>
          </Clickable>
        </>
      )}

      {room === 1 && (
        <>
          {[-3, -2.2, -1.4].map((x, i) => (
            <Clickable key={i} onClick={() => act(i === 1 ? 'locker' : 'lockerEmpty')} position={[x, 0, 4.2]} rotation={[0, Math.PI, 0]}>
              <mesh position={[0, 1.1, 0]} castShadow>
                <boxGeometry args={[0.75, 2.2, 0.5]} />
                <meshStandardMaterial color={i === 1 ? (st.locker ? '#2bd47d' : '#1a62ff') : '#5d6775'} metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0, 1.6, 0.26]}>
                <planeGeometry args={[0.3, 0.3]} />
                <meshBasicMaterial map={signTexture(String(i + 6), '#111', '#fff', 64, 64)} />
              </mesh>
            </Clickable>
          ))}
          <Clickable onClick={() => act('board')} position={[-4.43, 2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh>
              <planeGeometry args={[2.4, 1.5]} />
              <meshStandardMaterial color="#1e3a24" />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[2.2, 0.5]} />
              <meshBasicMaterial map={signTexture('CÓDIGO: ? ? ?', '#1e3a24', '#fff', 512, 120)} />
            </mesh>
          </Clickable>
          <Clickable onClick={() => act('painting')} position={[4.43, 2.2, -1.5]} rotation={[0, -Math.PI / 2, 0]}>
            <mesh>
              <planeGeometry args={[1.8, 1.2]} />
              <meshBasicMaterial map={signTexture('ESTADIO', '#2bd47d', '#111', 320, 200)} />
            </mesh>
          </Clickable>
          <Clickable onClick={() => act('ball')} position={[2, 0.25, 2]}>
            <mesh castShadow>
              <sphereGeometry args={[0.25, 16, 12]} />
              <meshStandardMaterial color="#fff" />
            </mesh>
          </Clickable>
        </>
      )}

      {room === 2 && (
        <>
          {['AYER', 'HOY', 'MAÑANA'].map((w, i) => (
            <Clickable key={w} onClick={() => act(`box${i}`)} position={[-2.4 + i * 2.4, 0, 2.6]}>
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[1.2, 0.9, 1]} />
                <meshStandardMaterial color={st[`box${i}`] ? '#2bd47d' : '#7a5232'} />
              </mesh>
              <mesh position={[0, 0.5, 0.51]}>
                <planeGeometry args={[1, 0.35]} />
                <meshBasicMaterial map={signTexture(w, '#111', '#ffcc33', 256, 90)} />
              </mesh>
            </Clickable>
          ))}
          <Clickable onClick={() => act('chest')} position={[2.8, 0, -2.6]}>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[1.3, 0.8, 0.9]} />
              <meshStandardMaterial color="#8a5a2a" />
            </mesh>
            <mesh position={[0, 0.85, st.chest ? -0.4 : 0]} rotation={[st.chest ? -1.2 : 0, 0, 0]}>
              <boxGeometry args={[1.32, 0.15, 0.92]} />
              <meshStandardMaterial color="#ffcc33" metalness={0.8} roughness={0.3} />
            </mesh>
          </Clickable>
          <Clickable onClick={() => act('scroll')} position={[-4.43, 2, -1]} rotation={[0, Math.PI / 2, 0]}>
            <mesh>
              <planeGeometry args={[1.6, 1.1]} />
              <meshStandardMaterial color="#f0e2b6" />
            </mesh>
          </Clickable>
        </>
      )}
    </>
  );
}

export default function EscapeRoom({ onExit, onFinish }: ModeProps) {
  const [room, setRoom] = useState(0);
  const [st, setSt] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState<Note | null>(null);
  const [q, setQ] = useState<Question | null>(null);
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [verb, setVerb] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [time, setTime] = useState(0);
  const rt = useRef<ERT>({ yaw: 0 }).current;

  useEffect(() => {
    playMusic('mystery');
    speak('Estás encerrado en una habitación misteriosa. Busca pistas, lee las notas y encuentra la salida.');
    setNote({ es: 'Estás encerrado. Haz clic en los objetos para examinarlos. Arrastra para mirar alrededor.', hy: 'Դու փակված ես։ Սեղմիր առարկաների վրա՝ դրանք ուսումնասիրելու համար։ Քաշիր՝ շուրջբոլորը նայելու համար։' });
  }, []);
  useEffect(() => {
    if (done || paused) return;
    const id = setInterval(() => setTime((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [done, paused]);

  const show = (es: string, hy: string) => {
    setNote({ es, hy });
    speak(es);
  };
  const set = (k: string) => setSt((s) => ({ ...s, [k]: true }));

  const act = (id: string) => {
    sfx.click();
    if (room === 0) {
      if (id === 'note') {
        set('readNote');
        show('Una nota: «La llave está debajo de la alfombra roja».', 'Գրություն՝ «Բանալին կարմիր գորգի տակ է»։');
      } else if (id === 'rug') {
        if (!st.rug) {
          set('rug');
          show('Levantas la alfombra roja… ¡Hay una llave dorada!', 'Բարձրացնում ես կարմիր գորգը… Ոսկե բանալի կա։');
        } else if (!st.key) {
          set('key');
          sfx.coin();
          show('¡Tienes la llave!', 'Բանալին քեզ մոտ է։');
        }
      } else if (id === 'bed') show('Es la cama de Raz. Debajo de la cama no hay nada.', 'Սա Ռազի մահճակալն է։ Մահճակալի տակ ոչինչ չկա։');
      else if (id === 'poster') show('Un póster de RAZ 7. Dice: «¡Nunca te rindas!»', 'RAZ 7-ի պաստառ։ Գրված է՝ «Երբեք մի հանձնվիր»։');
      else if (id === 'door') {
        if (!st.key) show('La puerta está cerrada con llave.', 'Դուռը կողպված է բանալիով։');
        else setQ(randomQuestion({ maxLevel: 2, noListening: true }));
      }
    } else if (room === 1) {
      if (id === 'board') show('En la pizarra: «Primer número: el número de la camiseta de Raz. Segundo: los días de una semana. Tercero: cinco menos dos».', 'Գրատախտակին՝ «Առաջին թիվը՝ Ռազի մարզաշապիկի համարը։ Երկրորդը՝ շաբաթվա օրերի քանակը։ Երրորդը՝ հինգ հանած երկու»։');
      else if (id === 'lockerEmpty') show('Esta taquilla está vacía.', 'Այս պահարանը դատարկ է։');
      else if (id === 'locker') {
        if (!st.locker) setAskCode(true);
        else show('Dentro hay un papel: «La salida está detrás del cuadro del estadio».', 'Ներսում թուղթ կա՝ «Ելքը մարզադաշտի նկարի հետևում է»։');
      } else if (id === 'painting') {
        if (!st.locker) show('Un cuadro del estadio. Parece que se puede mover… pero primero necesitas una pista.', 'Մարզադաշտի նկար։ Կարծես հնարավոր է տեղաշարժել… բայց նախ հետք է պետք։');
        else {
          set('painting');
          show('¡Detrás del cuadro hay un botón! La puerta ahora tiene electricidad.', 'Նկարի հետևում կոճակ կա։ Դուռն այժմ էլեկտրականություն ունի։');
        }
      } else if (id === 'ball') show('Un balón de fútbol con el número siete.', 'Ֆուտբոլի գնդակ՝ յոթ համարով։');
      else if (id === 'door') {
        if (!st.painting) show('La puerta no funciona. No hay electricidad.', 'Դուռը չի աշխատում։ Էլեկտրականություն չկա։');
        else setQ(randomQuestion({ maxLevel: 3, noListening: true }));
      }
    } else {
      if (id === 'scroll') show('Un pergamino: «Pon cada verbo en su caja: FUI, VOY, IRÉ. Después abre el cofre».', 'Մագաղաթ՝ «Յուրաքանչյուր բայ դիր իր արկղի մեջ՝ FUI, VOY, IRÉ։ Հետո բացիր սնդուկը»։');
      else if (id.startsWith('box')) {
        if (!verb) {
          show('Primero elige un verbo abajo.', 'Նախ ընտրիր բայ ներքևում։');
          return;
        }
        const i = +id.slice(3);
        const correct = ['FUI', 'VOY', 'IRÉ'][i];
        if (verb === correct) {
          set(id);
          sfx.correct();
          show(`¡Correcto! «${verb}» va con «${['ayer', 'hoy', 'mañana'][i]}».`, `Ճիշտ է։ «${verb}»-ը գնում է «${['երեկ', 'այսօր', 'վաղը'][i]}»-ի հետ։`);
        } else {
          sfx.wrong();
          show('¡Casi lo tienes! Piensa: ¿pasado, presente o futuro?', 'Համարյա։ Մտածիր՝ անցյա՞լ, ներկա՞, թե՞ ապառնի։');
        }
        setVerb(null);
      } else if (id === 'chest') {
        if (st.box0 && st.box1 && st.box2) {
          set('chest');
          set('key3');
          sfx.fanfare();
          show('¡El cofre se abre! Dentro está la llave final.', 'Սնդուկը բացվում է։ Ներսում վերջին բանալին է։');
        } else show('El cofre está cerrado. Las tres cajas tienen que estar verdes.', 'Սնդուկը փակ է։ Երեք արկղերն էլ պետք է կանաչ լինեն։');
      } else if (id === 'door') {
        if (!st.key3) show('Necesitas la llave del cofre.', 'Քեզ պետք է սնդուկի բանալին։');
        else setQ(randomQuestion({ maxLevel: 3, noListening: true }));
      }
    }
  };

  const passDoor = () => {
    setQ(null);
    sfx.door();
    if (room < 2) {
      set('doorOpen');
      setTimeout(() => {
        setRoom(room + 1);
        setSt({});
        show(ROOMS[room + 1].es, ROOMS[room + 1].hy);
      }, 900);
    } else {
      setDone(true);
      reward(250, 180);
      addTrophy('escape');
      unlockAchievement('escapista');
      setRecord('escape', time, false);
      onFinish?.({ score: Math.max(30, 100 - Math.floor(time / 6)), won: true });
    }
  };

  return (
    <div className="app">
      <GameCanvas fov={68} far={60} bg="#050508">
        <RoomScene room={room} st={st} act={act} rt={rt} />
      </GameCanvas>
      <GameShell
        title="Escape Room"
        onExit={onExit}
        paused={paused}
        setPaused={setPaused}
        joystick={false}
        hint="Haz clic en los objetos · Arrastra el ratón para mirar"
        right={
          <span className="chip">
            ⏱ {Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')}
          </span>
        }
      >
        <div className="panel" style={{ position: 'absolute', left: 12, top: 64, padding: 10, zIndex: 12, maxWidth: 300 }}>
          <b>
            <T es={ROOMS[room].es} hy={ROOMS[room].hy} />
          </b>
          <div className="row" style={{ marginTop: 6 }}>
            {st.key && <span className="badge">🔑 <T es="Llave" /></span>}
            {st.locker && <span className="badge">📄 <T es="Nota" /></span>}
            {st.key3 && <span className="badge">🔑 <T es="Llave" /> 3</span>}
          </div>
        </div>
        {room === 2 && !done && (
          <div style={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 14 }} className="row">
            {['FUI', 'VOY', 'IRÉ'].map((v) => (
              <button key={v} className={`btn ${verb === v ? '' : 'dark'}`} onClick={() => setVerb(v)}>
                {v}
              </button>
            ))}
          </div>
        )}
        {note && !q && !askCode && (
          <div style={{ position: 'absolute', bottom: room === 2 ? 80 : 16, left: '50%', transform: 'translateX(-50%)', zIndex: 15, width: 'min(640px, 94vw)' }}>
            <div className="panel glow" style={{ padding: 12 }}>
              <T es={note.es} hy={note.hy} speakBtn />
              <div className="muted" style={{ marginTop: 4 }}>{note.hy}</div>
            </div>
          </div>
        )}
        {askCode && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 18, textAlign: 'center' }}>
              <b>
                <T es="Código" /> (3)
              </b>
              <div className="title-xl" style={{ fontSize: 40, letterSpacing: 10, margin: 8 }}>{code.padEnd(3, '_')}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 60px)', gap: 8, justifyContent: 'center' }}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => (
                  <button
                    key={n}
                    className="btn dark"
                    onClick={() => {
                      sfx.tick();
                      const c = (code + n).slice(0, 3);
                      setCode(c);
                      if (c.length === 3) {
                        setTimeout(() => {
                          if (c === '773') {
                            set('locker');
                            sfx.correct();
                            setAskCode(false);
                            show('¡La taquilla se abre! Dentro hay un papel: «La salida está detrás del cuadro del estadio».', 'Պահարանը բացվում է։ Ներսում թուղթ կա՝ «Ելքը մարզադաշտի նկարի հետևում է»։');
                          } else {
                            sfx.wrong();
                            speak('Código incorrecto. Lee la pizarra otra vez.');
                          }
                          setCode('');
                        }, 300);
                      }
                    }}
                  >
                    {n}
                  </button>
                ))}
                <button className="btn small dark" onClick={() => setAskCode(false)}>
                  <T es="Cerrar" />
                </button>
              </div>
            </div>
          </div>
        )}
        {q && (
          <div className="center-modal">
            <div className="col" style={{ alignItems: 'center' }}>
              <div className="instruction">
                <T es="Para abrir la puerta, responde bien:" hy="Դուռը բացելու համար ճիշտ պատասխանիր՝" speakBtn />
              </div>
              <QuestionPanel q={q} mode="escape" retry onNext={passDoor} />
            </div>
          </div>
        )}
      </GameShell>
      {done && <Celebration title="¡Has escapado!" titleHy="Դու փախար" subtitle={`${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`} onClose={onExit} />}
    </div>
  );
}
