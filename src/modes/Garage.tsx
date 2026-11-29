import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GameCanvas } from '../three/Stage';
import { Car, CARS, MOTOS, Moto, PAINTS } from '../three/Vehicles';
import { Person, RAZ_LOOK, OUTFITS, newAnim } from '../three/Person';
import { neonSign } from '../three/textures';
import { useStore, updateProgress, getState } from '../core/store';
import { sfx } from '../core/audio';
import { speak } from '../core/speech';
import { GameShell, CoinChip } from '../ui/Shell';
import { T } from '../ui/T';
import type { ModeProps } from './types';

type Tab = 'coches' | 'motos' | 'mejoras' | 'ropa';

function Showroom({ tab, carId, color, motoId, outfit }: { tab: Tab; carId: string; color: string; motoId: string; outfit: string }) {
  const turn = useRef<THREE.Group>(null);
  const anim = useRef(newAnim('wave'));
  useFrame(({ camera, clock }, dt) => {
    if (turn.current) turn.current.rotation.y += dt * 0.4;
    const narrow = (camera as THREE.PerspectiveCamera).aspect < 1;
    const k = narrow ? 1.7 : 1;
    camera.position.set(6.5 * k, 2.6 * k, 6.5 * k);
    camera.lookAt(0, narrow ? -2.2 : 0.9, 0); // on phones keep the model above the bottom panel
    if (anim.current.t > 3) {
      anim.current.pose = anim.current.pose === 'wave' ? 'celebrate' : 'wave';
      anim.current.t = 0;
    }
    void clock;
  });
  const car = CARS.find((c) => c.id === carId) || CARS[0];
  const moto = MOTOS.find((m) => m.id === motoId) || MOTOS[0];
  return (
    <>
      <color attach="background" args={['#0b0b0f']} />
      <fog attach="fog" args={['#0b0b0f', 12, 30]} />
      <ambientLight intensity={0.4} />
      <spotLight position={[0, 9, 0]} angle={0.6} penumbra={0.5} intensity={300} castShadow />
      <spotLight position={[-6, 5, 5]} angle={0.5} penumbra={0.6} intensity={120} color="#ff8a20" />
      <spotLight position={[6, 5, -5]} angle={0.5} penumbra={0.6} intensity={120} color="#22e0ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[20, 48]} />
        <meshStandardMaterial color="#15161b" metalness={0.7} roughness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[3.4, 3.55, 64]} />
        <meshBasicMaterial color="#ff7a00" toneMapped={false} />
      </mesh>
      <group ref={turn}>
        {(tab === 'coches' || tab === 'mejoras') && <Car color={color} style={car.style} />}
        {tab === 'motos' && (
          <group scale={1.5}>
            <Moto color={moto.color} />
          </group>
        )}
        {tab === 'ropa' && <Person look={{ ...RAZ_LOOK, ...(OUTFITS[outfit]?.look || {}) }} anim={anim} />}
      </group>
      <mesh position={[0, 5, -9]}>
        <planeGeometry args={[10, 2.5]} />
        <meshBasicMaterial map={neonSign('GARAJE RAZ 7', '#ff7a00')} toneMapped={false} />
      </mesh>
    </>
  );
}

const UPG = [
  { id: 'engine' as const, es: 'Motor', hy: 'Շարժիչ', desc: '+ velocidad / + արագություն' },
  { id: 'nitro' as const, es: 'Nitro', hy: 'Նիտրո', desc: '+ potencia del nitro / + նիտրոյի ուժ' },
  { id: 'grip' as const, es: 'Agarre', hy: 'Կառչունություն', desc: '+ control en curvas / + կառավարում շրջադարձերում' },
];

export default function Garage({ onExit }: ModeProps) {
  const p = useStore((s) => s.progress);
  const [tab, setTab] = useState<Tab>('coches');
  const [view, setView] = useState(p.selectedCar);
  const [mview, setMview] = useState(p.selectedMoto);
  const [oview, setOview] = useState(p.outfit);
  const [paused, setPaused] = useState(false);

  const buy = (price: number, fn: () => void, name: string) => {
    if (getState().progress.coins < price) {
      sfx.wrong();
      speak('No tienes suficientes monedas. ¡Juega y gana más!');
      return;
    }
    updateProgress((pp) => ({ coins: pp.coins - price }));
    fn();
    sfx.coin();
    speak(`¡Has comprado ${name}!`);
  };

  const Stat = ({ label, v }: { label: string; v: number }) => (
    <div style={{ marginTop: 4 }}>
      <div className="muted" style={{ fontSize: 12 }}>
        <T es={label} />
      </div>
      <div className="bar orange">
        <i style={{ width: `${v * 100}%` }} />
      </div>
    </div>
  );

  return (
    <div className="app">
      <div style={{ position: 'absolute', inset: 0 }}>
        <GameCanvas fov={45}>
          <Showroom tab={tab} carId={view} color={p.carColor} motoId={mview} outfit={oview} />
        </GameCanvas>
      </div>
      <GameShell title="Garaje" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false}>
        <div className="panel garage-panel" style={{ position: 'absolute', left: 12, top: 64, bottom: 12, width: 'min(380px, 92vw)', padding: 14, overflowY: 'auto', zIndex: 12 }}>
          <div className="tabs">
            {(
              [
                ['coches', 'Coches'],
                ['motos', 'Motos'],
                ['mejoras', 'Mejoras'],
                ['ropa', 'Ropa deportiva'],
              ] as [Tab, string][]
            ).map(([id, es]) => (
              <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                {es}
              </button>
            ))}
          </div>
          {tab === 'coches' && (
            <div className="col">
              {CARS.map((c) => {
                const owned = p.carsOwned.includes(c.id);
                return (
                  <div key={c.id} className={`card ${view === c.id ? 'sel' : ''}`} onClick={() => setView(c.id)} style={{ cursor: 'pointer' }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b className="title-xl">{c.es}</b>
                      {p.selectedCar === c.id ? (
                        <span className="badge">
                          <T es="Seleccionado" />
                        </span>
                      ) : owned ? (
                        <button className="btn small" onClick={() => updateProgress(() => ({ selectedCar: c.id }))}>
                          <T es="Seleccionar" />
                        </button>
                      ) : (
                        <button className="btn small" onClick={() => buy(c.price, () => updateProgress((pp) => ({ carsOwned: [...pp.carsOwned, c.id], selectedCar: c.id })), c.es)}>
                          <T es="Comprar" /> · <i className="coin-dot" /> {c.price}
                        </button>
                      )}
                    </div>
                    <Stat label="Velocidad" v={c.speed} />
                    <Stat label="Aceleración" v={c.accel} />
                    <Stat label="Agarre" v={c.grip} />
                  </div>
                );
              })}
              <b>
                <T es="Color" />
              </b>
              <div className="row">
                {PAINTS.map((c) => (
                  <button key={c} onClick={() => updateProgress(() => ({ carColor: c }))} style={{ width: 34, height: 34, borderRadius: 9, background: c, border: p.carColor === c ? '3px solid white' : '2px solid #333' }} />
                ))}
              </div>
            </div>
          )}
          {tab === 'motos' && (
            <div className="col">
              {MOTOS.map((m) => {
                const owned = p.motosOwned.includes(m.id);
                return (
                  <div key={m.id} className={`card ${mview === m.id ? 'sel' : ''}`} onClick={() => setMview(m.id)} style={{ cursor: 'pointer' }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b className="title-xl">{m.es}</b>
                      {p.selectedMoto === m.id ? (
                        <span className="badge">
                          <T es="Seleccionado" />
                        </span>
                      ) : owned ? (
                        <button className="btn small" onClick={() => updateProgress(() => ({ selectedMoto: m.id }))}>
                          <T es="Seleccionar" />
                        </button>
                      ) : (
                        <button className="btn small" onClick={() => buy(m.price, () => updateProgress((pp) => ({ motosOwned: [...pp.motosOwned, m.id], selectedMoto: m.id })), m.es)}>
                          <T es="Comprar" /> · <i className="coin-dot" /> {m.price}
                        </button>
                      )}
                    </div>
                    <Stat label="Velocidad" v={m.speed} />
                  </div>
                );
              })}
            </div>
          )}
          {tab === 'mejoras' && (
            <div className="col">
              {UPG.map((u) => {
                const lvl = p.upgrades[u.id];
                const price = 150 + lvl * 150;
                return (
                  <div key={u.id} className="card">
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b>
                        <T es={u.es} hy={u.hy} /> · {lvl}/5
                      </b>
                      {lvl < 5 && (
                        <button className="btn small" onClick={() => buy(price, () => updateProgress((pp) => ({ upgrades: { ...pp.upgrades, [u.id]: pp.upgrades[u.id] + 1 } })), u.es)}>
                          <T es="Mejorar" /> · <i className="coin-dot" /> {price}
                        </button>
                      )}
                    </div>
                    <div className="muted">{u.desc}</div>
                    <div className="bar" style={{ marginTop: 6 }}>
                      <i style={{ width: `${(lvl / 5) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <p className="muted">
                <T es="Consejo: responde bien a las preguntas extra después de las carreras para ganar mejoras de nitro gratis." hy="Խորհուրդ․ ճիշտ պատասխանիր մրցավազքից հետո լրացուցիչ հարցերին՝ անվճար նիտրո բարելավումներ ստանալու համար։" />
              </p>
            </div>
          )}
          {tab === 'ropa' && (
            <div className="col">
              {Object.entries(OUTFITS).map(([id, o]) => {
                const owned = p.outfits.includes(id);
                return (
                  <div key={id} className={`card ${oview === id ? 'sel' : ''}`} onClick={() => setOview(id)} style={{ cursor: 'pointer' }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b>
                        <T es={o.es} hy={o.hy} />
                      </b>
                      {p.outfit === id ? (
                        <span className="badge">
                          <T es="Seleccionado" />
                        </span>
                      ) : owned ? (
                        <button className="btn small" onClick={() => updateProgress(() => ({ outfit: id }))}>
                          <T es="Seleccionar" />
                        </button>
                      ) : (
                        <button className="btn small" onClick={() => buy(o.price, () => updateProgress((pp) => ({ outfits: [...pp.outfits, id], outfit: id })), o.es)}>
                          <T es="Comprar" /> · <i className="coin-dot" /> {o.price}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GameShell>
    </div>
  );
}
