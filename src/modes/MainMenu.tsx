import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Person, RAZ_LOOK, newAnim, OUTFITS } from '../three/Person';
import { Car, CARS } from '../three/Vehicles';
import { neonSign, buildingTexture } from '../three/textures';
import { useStore, rankOf, levelOf, DAILY_POOL } from '../core/store';
import { speak } from '../core/speech';
import { sfx } from '../core/audio';
import { T, hyOf } from '../ui/T';
import { ICONS } from '../ui/icons';
import { toggleFullscreen } from '../ui/Shell';
import type { ScreenId } from './types';

function MenuScene() {
  const anim = useRef(newAnim('idle'));
  const raz = useRef<THREE.Group>(null);
  const outfit = useStore((s) => s.progress.outfit);
  const car = useStore((s) => s.progress.selectedCar);
  const color = useStore((s) => s.progress.carColor);
  const carDef = CARS.find((c) => c.id === car) || CARS[0];
  const look = { ...RAZ_LOOK, ...(OUTFITS[outfit]?.look || {}) };
  const t0 = useRef(0);
  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime;
    t0.current += dt;
    // cinematic orbit
    const a = Math.sin(t * 0.12) * 0.6 + 0.4;
    camera.position.set(Math.sin(a) * 7.5 + 1.5, 2.2 + Math.sin(t * 0.2) * 0.3, Math.cos(a) * 7.5);
    camera.lookAt(1.2, 1.1, 0);
    if (raz.current) raz.current.rotation.y = Math.sin(t * 0.4) * 0.5 + 0.3;
    // occasional wave / celebrate
    const cyc = Math.floor(t / 6) % 3;
    const want = cyc === 1 ? 'wave' : cyc === 2 ? 'celebrate' : 'idle';
    if (anim.current.pose !== want) {
      anim.current.pose = want;
      anim.current.t = 0;
    }
  });
  return (
    <>
      <color attach="background" args={['#07070a']} />
      <fog attach="fog" args={['#07070a', 14, 40]} />
      <ambientLight intensity={0.35} />
      <spotLight position={[-4, 8, 4]} angle={0.5} penumbra={0.6} intensity={180} color="#ff8a20" castShadow />
      <spotLight position={[6, 7, 3]} angle={0.5} penumbra={0.7} intensity={140} color="#22e0ff" />
      <spotLight position={[0, 9, -5]} angle={0.6} penumbra={0.5} intensity={120} color="#b44dff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 48]} />
        <meshStandardMaterial color="#121318" roughness={0.25} metalness={0.6} />
      </mesh>
      {/* turntable rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[1.2, 1.3, 64]} />
        <meshBasicMaterial color="#ff7a00" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.4, 0.01, -0.5]}>
        <ringGeometry args={[3, 3.08, 64]} />
        <meshBasicMaterial color="#00e5ff" />
      </mesh>
      <group ref={raz}>
        <Person look={look} anim={anim} />
      </group>
      <group position={[3.6, 0, -0.6]} rotation={[0, -0.7, 0]}>
        <Car color={color} style={carDef.style} />
      </group>
      {/* neon city backdrop */}
      {[-14, -9, -4, 1, 6, 11, 16].map((x, i) => (
        <mesh key={i} position={[x, 5 + (i % 3) * 2.5, -16 - (i % 2) * 3]}>
          <boxGeometry args={[4.5, 10 + (i % 3) * 5, 3]} />
          <meshStandardMaterial map={buildingTexture('#14161d', 0.25, i + 3)} emissive="#ffffff" emissiveMap={buildingTexture('#14161d', 0.25, i + 3)} emissiveIntensity={0.6} />
        </mesh>
      ))}
      <mesh position={[-5, 6, -12]}>
        <planeGeometry args={[6, 1.5]} />
        <meshBasicMaterial map={neonSign('RAZ 7', '#ff7a00')} toneMapped={false} />
      </mesh>
      <mesh position={[7, 7.5, -13]}>
        <planeGeometry args={[6, 1.5]} />
        <meshBasicMaterial map={neonSign('EL MUNDO ES TUYO', '#00e5ff')} toneMapped={false} />
      </mesh>
    </>
  );
}

const CARDS: { id: ScreenId; es: string; sub: string; icon: string; hero?: boolean }[] = [
  { id: 'world', es: 'Jugar', sub: 'Mundo abierto · Ciudad RAZ', icon: 'world', hero: true },
  { id: 'racing', es: 'Carreras', sub: 'Extreme Racing', icon: 'car' },
  { id: 'football', es: 'Fútbol', sub: 'Champions League', icon: 'ball' },
  { id: 'millionaire', es: 'El Gran Millón', sub: 'Concurso de TV', icon: 'million' },
  { id: 'parkour', es: 'Parkour', sub: 'Super Parkour', icon: 'parkour' },
  { id: 'laser', es: 'Laser Arena', sub: 'Dianas y combos', icon: 'laser' },
  { id: 'duel', es: 'Duelo de campeones', sub: 'Rodrigo · Pablo · Diego', icon: 'duel' },
  { id: 'ruleta', es: 'La Ruleta de RAZ 7', sub: 'Concurso de letras', icon: 'wheel' },
  { id: 'jetski', es: 'Jet Ski', sub: 'Carreras en el mar', icon: 'jetski' },
  { id: 'moto', es: 'Moto Extreme', sub: 'Montaña y saltos', icon: 'moto' },
  { id: 'sky', es: 'Sky Adventure', sub: 'Vuela entre anillos', icon: 'plane' },
  { id: 'mission', es: 'Misión secreta', sub: '¿Dónde está la copa?', icon: 'mission' },
  { id: 'delivery', es: 'Entrega contra reloj', sub: 'Delivery Challenge', icon: 'delivery' },
  { id: 'escape', es: 'Escape Room', sub: 'Sal de la habitación', icon: 'escape' },
  { id: 'treasure', es: 'Isla del tesoro', sub: 'Treasure Island', icon: 'island' },
  { id: 'tournament', es: 'Súper Torneo', sub: '6 rondas · Copa de oro', icon: 'tournament' },
  { id: 'garage', es: 'Garaje', sub: 'Coches · Motos · Ropa', icon: 'garage' },
  { id: 'achievements', es: 'Mis logros', sub: 'Trofeos y récords', icon: 'trophy' },
  { id: 'teacher', es: 'Modo profesor', sub: 'Temas · Notas · Duelo', icon: 'teacher' },
  { id: 'settings', es: 'Configuración', sub: 'Sonido · Voz · Gráficos', icon: 'settings' },
];

export function MainMenu({ go }: { go: (s: ScreenId) => void }) {
  const p = useStore((s) => s.progress);
  const r = rankOf(p.xp);
  return (
    <div className="app">
      <div className="menu-bg">
        <GameCanvas fov={45}>
          <MenuScene />
        </GameCanvas>
      </div>
      <div className="menu-overlay fade-in">
        <div className="row" style={{ justifyContent: 'space-between', maxWidth: 760 }}>
          <div className="logo" style={{ fontSize: 'clamp(54px,9vw,96px)' }}>
            RAZ <span>7</span>
          </div>
          <button className="icon-btn" title="Pantalla completa" onClick={toggleFullscreen}>
            <svg viewBox="0 0 24 24">
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2.2" fill="none" />
            </svg>
          </button>
        </div>
        <div className="tagline">
          <T es="EL MUNDO ES TUYO" />
        </div>
        <div className="profile">
          <span className="chip orange">
            <i className="coin-dot" /> {p.coins}
          </span>
          <span className="chip">
            <T es="Nivel" /> {levelOf(p.xp)} · {p.xp} XP
          </span>
          <span className="chip" style={{ color: '#7ff3ff' }}>
            <T es={r.rank.es} hy={r.rank.hy} />
          </span>
          <span className="chip">
            <svg viewBox="0 0 48 48" width="16" height="16" style={{ color: '#ffcc33' }}>
              {ICONS.trophy.props.children}
            </svg>
            {p.trophies.length}
          </span>
        </div>
        <div className="panel" style={{ padding: 10, maxWidth: 760, marginBottom: 12 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>
              <T es="Retos del día" />
            </b>
            <span className="muted">+100 / reto</span>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            {p.daily.tasks.map((t) => {
              const d = DAILY_POOL.find((x) => x.id === t.id)!;
              return (
                <span key={t.id} className="chip" style={{ opacity: t.done ? 0.55 : 1, textDecoration: t.done ? 'line-through' : 'none' }}>
                  {t.done ? '✓' : '○'} <T es={d.es} hy={d.hy} />
                </span>
              );
            })}
          </div>
        </div>
        <div className="menu-grid">
          {CARDS.map((c) => (
            <button
              key={c.id}
              className={`menu-card ${c.hero ? 'hero' : ''}`}
              onMouseEnter={() => sfx.hover()}
              onClick={() => {
                sfx.click();
                speak(c.es === 'Jugar' ? '¡Vamos a jugar!' : c.es);
                go(c.id);
              }}
            >
              <span className="mc-art" style={{ color: c.hero ? '#2b1200' : '#ff7a00' }}>
                {ICONS[c.icon]}
              </span>
              <span className="mc-title">
                <T es={c.es} hy={hyOf(c.es) || undefined} />
              </span>
              <span className="mc-sub">{c.sub}</span>
            </button>
          ))}
        </div>
        <p className="muted" style={{ maxWidth: 760 }}>
          <T es="Juega, compite, aprende y conviértete en una leyenda." />
        </p>
      </div>
    </div>
  );
}
