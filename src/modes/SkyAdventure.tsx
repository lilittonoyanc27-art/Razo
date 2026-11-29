import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas, SkyAndSun } from '../three/Stage';
import { Plane, newVehicleState } from '../three/Vehicles';
import { buildingTexture, grassTexture } from '../three/textures';
import { Water } from './race/TrackScene';
import { input, pressed, keyName } from '../core/input';
import { useStore, reward, addTrophy, setRecord, addLeaderboard, unlockAchievement } from '../core/store';
import { EngineSound, playMusic, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { randomQuestion } from '../data/questions';
import { GameShell, Countdown, Celebration } from '../ui/Shell';
import { QuestionPanel, RandomQuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import type { ModeProps } from './types';

const PLANES = [
  { id: 'avioneta', es: 'Avioneta RAZ', hy: 'RAZ փոքր ինքնաթիռ', color: '#ff7a00', speed: 34 },
  { id: 'jet', es: 'Jet azul', hy: 'Կապույտ ռեակտիվ', color: '#1a62ff', speed: 44 },
  { id: 'acro', es: 'Acrobático rojo', hy: 'Կարմիր ակրոբատիկ', color: '#e01a3c', speed: 39 },
];

const MISSIONS = [
  { id: 'ciudad', es: 'Vuelo sobre la ciudad', hy: 'Թռիչք քաղաքի վրայով', rings: 12, seed: 3 },
  { id: 'montanas', es: 'Entre las montañas', hy: 'Լեռների միջև', rings: 14, seed: 9 },
  { id: 'mar', es: 'Sobre el mar', hy: 'Ծովի վրայով', rings: 14, seed: 17 },
];

function makeRings(n: number, seed: number) {
  let s = seed * 777;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const rings: THREE.Vector3[] = [];
  let p = new THREE.Vector3(0, 40, 60);
  let yaw = 0;
  for (let i = 0; i < n; i++) {
    yaw += (r() - 0.5) * 1.4;
    const y = THREE.MathUtils.clamp(p.y + (r() - 0.5) * 30, 18, 90);
    p = new THREE.Vector3(p.x + Math.sin(yaw) * 90, y, p.z + Math.cos(yaw) * 90);
    rings.push(p.clone());
  }
  return rings;
}

interface SRT {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  cockpit: boolean;
  ring: number;
  t: number;
  running: boolean;
  paused: boolean;
  turbo: number;
  stars: boolean[];
  starsGot: number;
  onRing: (i: number) => void;
  onEnd: () => void;
  onCrash: () => void;
  buildings?: { x: number; z: number; h: number }[];
}

function SkyScene({ rt, rings, color, theme }: { rt: SRT; rings: THREE.Vector3[]; color: string; theme: string }) {
  const quality = useStore((s) => s.settings.quality);
  const plane = useRef<THREE.Group>(null);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const starRefs = useRef<(THREE.Mesh | null)[]>([]);
  const state = useRef(newVehicleState());
  const engine = useRef<EngineSound | null>(null);
  const follow = useRef<THREE.Object3D | null>(null);
  const stars = useMemo(() => rings.map((r, i) => (i > 0 ? r.clone().lerp(rings[i - 1], 0.5).add(new THREE.Vector3(0, 6, 0)) : r.clone().add(new THREE.Vector3(0, 0, -45)))), [rings]);
  useEffect(() => {
    engine.current = new EngineSound('plane');
    engine.current.start();
    return () => engine.current?.stop();
  }, []);

  useFrame(({ camera, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    if (!rt.paused && rt.running) {
      rt.t += dt;
      const turbo = input.boost && rt.turbo > 0;
      if (turbo) rt.turbo = Math.max(0, rt.turbo - dt * 20);
      else rt.turbo = Math.min(100, rt.turbo + dt * 6);
      rt.roll += (-input.x * 0.8 - rt.roll) * dt * 3;
      rt.yaw += rt.roll * dt * 1.1;
      rt.pitch = THREE.MathUtils.clamp(rt.pitch + input.y * dt * 1.2, -0.7, 0.7);
      rt.pitch *= 1 - dt * 0.4;
      const sp = rt.speed * (turbo ? 1.5 : 1);
      const dir = new THREE.Vector3(Math.sin(rt.yaw) * Math.cos(rt.pitch), Math.sin(rt.pitch), Math.cos(rt.yaw) * Math.cos(rt.pitch));
      rt.pos.addScaledVector(dir, sp * dt);
      // ground / mountains
      const ground = theme === 'montanas' ? mountainH(rt.pos.x, rt.pos.z) : 0;
      if (rt.pos.y < ground + 3) {
        rt.pos.y = ground + 12;
        rt.pitch = 0.3;
        rt.onCrash();
      }
      if (rt.pos.y > 160) rt.pitch = Math.min(rt.pitch, 0);
      // building collisions: bounce up and back
      for (const bd of rt.buildings || []) {
        if (Math.abs(rt.pos.x - bd.x) < 9 && Math.abs(rt.pos.z - bd.z) < 9 && rt.pos.y < bd.h + 1) {
          rt.pos.y = bd.h + 8;
          rt.pitch = 0.35;
          rt.onCrash();
          break;
        }
      }
      // rings
      const R = rings[rt.ring];
      if (R && rt.pos.distanceTo(R) < 7.5) rt.onRing(rt.ring);
      stars.forEach((s, i) => {
        if (!rt.stars[i] && rt.pos.distanceTo(s) < 5) {
          rt.stars[i] = true;
          rt.starsGot++;
          sfx.coin();
        }
      });
      state.current.speed = sp;
      engine.current?.set(sp / 60, turbo);
    }
    if (plane.current) {
      plane.current.position.copy(rt.pos);
      plane.current.rotation.set(0, 0, 0);
      plane.current.rotateY(rt.yaw);
      plane.current.rotateX(-rt.pitch);
      plane.current.rotateZ(rt.roll);
      plane.current.visible = !rt.cockpit;
      follow.current = plane.current;
    }
    ringRefs.current.forEach((m, i) => {
      if (!m) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      const cur = i === rt.ring;
      mat.color.set(i < rt.ring ? '#2bd47d' : cur ? '#ff7a00' : '#00e5ff');
      mat.emissive.set(mat.color);
      mat.emissiveIntensity = cur ? 1.2 + Math.sin(t * 6) * 0.5 : 0.4;
      m.visible = i >= rt.ring - 1;
    });
    starRefs.current.forEach((m, i) => {
      if (m) {
        m.visible = !rt.stars[i];
        m.rotation.y = t * 3;
      }
    });
    // camera
    const fwd = new THREE.Vector3(Math.sin(rt.yaw) * Math.cos(rt.pitch), Math.sin(rt.pitch), Math.cos(rt.yaw) * Math.cos(rt.pitch));
    if (rt.cockpit) {
      camera.position.copy(rt.pos).add(new THREE.Vector3(0, 0.5, 0)).addScaledVector(fwd, 0.6);
      camera.up.set(0, 1, 0);
      camera.lookAt(camera.position.clone().add(fwd));
      camera.rotateZ(-rt.roll);
    } else {
      camera.up.set(0, 1, 0);
      const want = rt.pos.clone().addScaledVector(fwd, -14).add(new THREE.Vector3(0, 4, 0));
      camera.position.lerp(want, Math.min(1, dt * 4));
      camera.lookAt(rt.pos.clone().addScaledVector(fwd, 10));
    }
  });

  const city = useMemo(() => {
    const b: { x: number; z: number; h: number; s: number }[] = [];
    const route = [new THREE.Vector3(0, 40, 0), ...rings];
    let tries = 0;
    while (b.length < (quality === 'low' ? 40 : 90) && tries++ < 2000) {
      const x = (Math.random() - 0.5) * 700,
        z = (Math.random() - 0.3) * 900;
      // keep the flight path clear: no tall building within 30 m of a ring segment
      const clear = route.every((r, i) => {
        const nx = route[i + 1] || r;
        for (let k = 0; k <= 4; k++) {
          const px = r.x + (nx.x - r.x) * (k / 4),
            pz = r.z + (nx.z - r.z) * (k / 4);
          if (Math.hypot(px - x, pz - z) < 30) return false;
        }
        return true;
      });
      if (clear) b.push({ x, z, h: 10 + Math.random() * 60, s: Math.floor(Math.random() * 4) });
    }
    rt.buildings = theme === 'ciudad' ? b : [];
    return b;
  }, []);
  const tex = useMemo(() => [0, 1, 2, 3].map((i) => buildingTexture(['#a8b3bf', '#c9b79c', '#5d6775', '#d8d2c4'][i], 0.3, i + 70)), []);
  const clouds = useMemo(() => Array.from({ length: 40 }).map(() => [(Math.random() - 0.5) * 1400, 70 + Math.random() * 60, (Math.random() - 0.3) * 1400, 8 + Math.random() * 14] as const), []);

  return (
    <>
      <SkyAndSun time={theme === 'mar' ? 0.68 : 0.42} follow={follow} shadowRange={40} fogNear={250} fogFar={1400} />
      {theme === 'mar' ? (
        <Water size={3000} />
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[4000, 4000]} />
          <meshStandardMaterial map={grassTexture([200, 200])} color={theme === 'montanas' ? '#8fae7a' : '#ffffff'} />
        </mesh>
      )}
      {theme === 'ciudad' &&
        city.map((b, i) => (
          <mesh key={i} position={[b.x, b.h / 2, b.z]}>
            <boxGeometry args={[16, b.h, 16]} />
            <meshStandardMaterial map={tex[b.s]} />
          </mesh>
        ))}
      {theme === 'montanas' &&
        MOUNTAINS.map(([x, z, h, r], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, h / 2, 0]}>
              <coneGeometry args={[r, h, 8]} />
              <meshStandardMaterial color="#6d6a5f" flatShading />
            </mesh>
            <mesh position={[0, h * 0.85, 0]}>
              <coneGeometry args={[r * 0.3, h * 0.3, 8]} />
              <meshStandardMaterial color="#f4f6fa" flatShading />
            </mesh>
          </group>
        ))}
      {theme === 'mar' &&
        [
          [80, 200],
          [-150, 420],
          [200, 650],
          [-60, 900],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, -2, z]} scale={[1, 0.3, 1]}>
            <sphereGeometry args={[40, 16, 10]} />
            <meshStandardMaterial color="#3c7a3a" />
          </mesh>
        ))}
      {clouds.map(([x, y, z, s], i) => (
        <group key={i} position={[x, y, z]}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[k * s * 0.7 - s * 0.7, Math.sin(k) * 2, 0]}>
              <sphereGeometry args={[s * (k === 1 ? 1 : 0.75), 10, 8]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.85} />
            </mesh>
          ))}
        </group>
      ))}
      {rings.map((r, i) => {
        const nxt = rings[i + 1] || r.clone().add(new THREE.Vector3(0, 0, 1));
        const dir = nxt.clone().sub(rings[i - 1] || new THREE.Vector3(0, 40, 0)).normalize();
        return (
          <mesh key={i} ref={(m) => (ringRefs.current[i] = m)} position={r} rotation={[0, Math.atan2(dir.x, dir.z), 0]}>
            <torusGeometry args={[7, 0.6, 10, 40]} />
            <meshStandardMaterial color="#00e5ff" emissive="#00e5ff" />
          </mesh>
        );
      })}
      {stars.map((s, i) => (
        <mesh key={i} ref={(m) => (starRefs.current[i] = m)} position={s}>
          <octahedronGeometry args={[1.6]} />
          <meshStandardMaterial color="#ffcc33" emissive="#ffaa00" emissiveIntensity={1.2} />
        </mesh>
      ))}
      <group ref={plane} scale={1.4}>
        <Plane color={color} state={state} />
      </group>
    </>
  );
}

const MOUNTAINS: [number, number, number, number][] = Array.from({ length: 30 }).map((_, i) => [Math.sin(i * 2.3) * 400, 100 + i * 40, 50 + (i % 4) * 25, 60 + (i % 3) * 20]);
function mountainH(x: number, z: number) {
  let h = 0;
  for (const [mx, mz, mh, mr] of MOUNTAINS) {
    const d = Math.hypot(x - mx, z - mz);
    if (d < mr) h = Math.max(h, mh * (1 - d / mr));
  }
  return h;
}

function dirInstruction(rt: SRT, target: THREE.Vector3) {
  const to = target.clone().sub(rt.pos);
  const yawTo = Math.atan2(to.x, to.z);
  let d = yawTo - rt.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const elev = to.y / Math.max(1, Math.hypot(to.x, to.z));
  if (d > 0.35) return { es: 'Gira a la izquierda.', hy: 'Թեքվիր ձախ։' };
  if (d < -0.35) return { es: 'Gira a la derecha.', hy: 'Թեքվիր աջ։' };
  if (elev > 0.15) return { es: 'Sube un poco.', hy: 'Մի քիչ բարձրացիր։' };
  if (elev < -0.15) return { es: 'Baja un poco.', hy: 'Մի քիչ իջիր։' };
  return { es: 'Sigue recto.', hy: 'Շարունակիր ուղիղ։' };
}

export default function SkyAdventure({ onExit, onFinish }: ModeProps) {
  const prog = useStore((s) => s.progress);
  const [mission, setMission] = useState<number | null>(onFinish ? 0 : null);
  const [planeIdx, setPlaneIdx] = useState(0);
  const [phase, setPhase] = useState<'countdown' | 'play' | 'end' | 'q'>('countdown');
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ ring: 0, t: 0, alt: 0, turbo: 100, stars: 0, instr: { es: '', hy: '' } });
  const [cockpit, setCockpit] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [key, setKey] = useState(0);
  const M = MISSIONS[mission ?? 0];
  const P = PLANES[planeIdx];
  const rings = useMemo(() => makeRings(M.rings, M.seed), [mission]);
  const rt = useMemo<SRT>(
    () => ({ pos: new THREE.Vector3(0, 40, 0), yaw: 0, pitch: 0, roll: 0, speed: P.speed, cockpit: false, ring: 0, t: 0, running: false, paused: false, turbo: 100, stars: rings.map(() => false), starsGot: 0, onRing: () => {}, onEnd: () => {}, onCrash: () => {} }),
    [mission, key, planeIdx],
  );
  rt.paused = paused;
  rt.running = phase === 'play';
  rt.cockpit = cockpit;
  const lastInstr = useRef('');

  rt.onRing = (i) => {
    rt.ring = i + 1;
    sfx.correct();
    if (rt.ring >= rings.length) {
      setPhase('end');
      sfx.cheer();
      const best = setRecord(`sky-${M.id}`, Math.round(rt.t * 10) / 10, false);
      speak(best ? '¡Nuevo récord de vuelo! ¡Aterrizaje perfecto!' : '¡Misión completada, piloto Raz!', 'commentator');
      reward(80 + rt.starsGot * 15, 60 + rt.starsGot * 5);
      addLeaderboard('Sky Adventure', Math.round(10000 / rt.t));
      unlockAchievement('piloto');
      addTrophy(`sky-${M.id}`);
    }
  };
  rt.onCrash = () => {
    sfx.crash();
    speak('¡Cuidado! ¡Sube!', 'commentator');
  };

  useEffect(() => {
    if (mission === null) return;
    playMusic('calm');
    setPhase('countdown');
  }, [mission, key]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (keyName(e) === 'c') setCockpit((c) => !c);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      const target = rings[rt.ring];
      const ins = target ? dirInstruction(rt, target) : { es: '', hy: '' };
      if (ins.es && ins.es !== lastInstr.current) {
        lastInstr.current = ins.es;
        speak(ins.es, 'coach');
      }
      setHud({ ring: rt.ring, t: rt.t, alt: Math.round(rt.pos.y), turbo: Math.round(rt.turbo), stars: rt.starsGot, instr: ins });
    }, 250);
    return () => clearInterval(id);
  }, [phase, rt]);
  void pressed;

  if (mission === null) {
    return (
      <div className="screen fade-in" style={{ background: 'linear-gradient(180deg, #1d4f8a 0%, #0b0b0d 80%)' }}>
        <GameShell title="Sky Adventure" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
        <h2>RAZ 7 — Sky Adventure</h2>
        <p className="muted">
          <T es="Pasa por los anillos. Escucha las instrucciones: «Gira a la izquierda», «Sube», «Baja»…" hy="Անցիր օղակների միջով։ Լսիր հրահանգները՝ «Թեքվիր ձախ», «Բարձրացիր», «Իջիր»…" />
        </p>
        <h3>
          <T es="Avión" />
        </h3>
        <div className="row">
          {PLANES.map((pl, i) => (
            <button key={pl.id} className={`card ${planeIdx === i ? 'sel' : ''}`} style={{ color: 'white' }} onClick={() => setPlaneIdx(i)}>
              <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: pl.color }} /> <T es={pl.es} hy={pl.hy} />
              <div className="bar orange" style={{ width: 140, marginTop: 6 }}>
                <i style={{ width: `${(pl.speed / 44) * 100}%` }} />
              </div>
            </button>
          ))}
        </div>
        <h3>
          <T es="Misión" />
        </h3>
        <div className="grid-cards">
          {MISSIONS.map((m, i) => (
            <button key={m.id} className="card" style={{ color: 'white', textAlign: 'left' }} onClick={() => setMission(i)}>
              <div className="title-xl" style={{ fontSize: 17 }}>
                <T es={m.es} hy={m.hy} />
              </div>
              <div className="muted">
                {m.rings} <T es="Anillos" />
              </div>
              {prog.records[`sky-${m.id}`] !== undefined && <span className="badge">Récord: {prog.records[`sky-${m.id}`]} s</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <GameCanvas fov={65} far={3000}>
        <SkyScene key={`${mission}-${key}-${planeIdx}`} rt={rt} rings={rings} color={P.color} theme={M.id} />
      </GameCanvas>
      <GameShell
        title="Sky Adventure"
        onExit={() => (onFinish ? onExit() : setMission(null))}
        onRestart={() => setKey((k) => k + 1)}
        paused={paused}
        setPaused={setPaused}
        touchButtons={[{ id: 'boost', label: 'TURBO' }]}
        hint="W/↑: subir · S/↓: bajar · A D: girar · Shift: turbo · C: cámara"
        right={
          <>
            <button className="btn small dark" onClick={() => setCockpit((c) => !c)}>
              <T es="Cámara" />: <T es={cockpit ? 'Cabina' : 'Exterior'} />
            </button>
            <span className="chip">
              <T es="Anillos" /> {hud.ring}/{rings.length}
            </span>
            <span className="chip">⏱ {hud.t.toFixed(1)}s</span>
          </>
        }
      >
        {phase === 'play' && (
          <>
            <div className="hud-msg">
              <div className="instruction">
                <T es={hud.instr.es} hy={hud.instr.hy} speakBtn role="coach" />
              </div>
            </div>
            <div className="panel" style={{ position: 'absolute', left: 12, bottom: 12, padding: 10, zIndex: 12, minWidth: 160 }}>
              <div>
                <T es="Altura" />: <b>{hud.alt} m</b>
              </div>
              <div className="muted">★ {hud.stars}</div>
              <div className="bar" style={{ marginTop: 6 }}>
                <i style={{ width: `${hud.turbo}%` }} />
              </div>
              <div className="muted" style={{ fontSize: 10 }}>
                TURBO
              </div>
            </div>
          </>
        )}
        {phase === 'countdown' && <Countdown onDone={() => setPhase('play')} />}
        {phase === 'end' && (
          <div className="center-modal">
            <div className="panel glow" style={{ padding: 22, textAlign: 'center' }}>
              <h2 className="title-xl" style={{ marginTop: 0, color: '#ff7a00' }}>
                <T es="¡Misión completada!" hy="Առաքելությունը կատարված է։" />
              </h2>
              <div className="title-xl" style={{ fontSize: 36 }}>
                {rt.t.toFixed(1)} s · ★ {rt.starsGot}
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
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
              pick={{ topics: ['movimiento', 'vocabulario', 'futuro'] }}
              mode="sky"
              title="Pregunta de bonificación"
              onNext={(ok) => {
                if (ok) reward(30, 15);
                if (onFinish) onFinish({ score: Math.max(30, 100 - Math.round(rt.t / 3)), won: true });
                else setCelebrate(true);
              }}
            />
          </div>
        )}
      </GameShell>
      {celebrate && (
        <Celebration
          title="¡Piloto campeón!"
          onClose={() => {
            setCelebrate(false);
            setMission(null);
          }}
        />
      )}
    </div>
  );
}
