import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface VehicleState {
  speed: number;
  steer: number;
  brake: boolean;
  boost: boolean;
  lights?: boolean;
}
export const newVehicleState = (): VehicleState => ({ speed: 0, steer: 0, brake: false, boost: false });

export type CarStyle = 'sport' | 'muscle' | 'super' | 'suv' | 'taxi' | 'van';

export const CARS: { id: string; es: string; style: CarStyle; speed: number; accel: number; grip: number; price: number }[] = [
  { id: 'rayo', es: 'Rayo GT', style: 'sport', speed: 0.72, accel: 0.7, grip: 0.7, price: 0 },
  { id: 'toro', es: 'Toro Muscle', style: 'muscle', speed: 0.78, accel: 0.8, grip: 0.55, price: 600 },
  { id: 'halcon', es: 'Halcón SX', style: 'super', speed: 0.88, accel: 0.82, grip: 0.8, price: 1500 },
  { id: 'fenix', es: 'Fénix Hyper', style: 'super', speed: 1, accel: 0.95, grip: 0.9, price: 3500 },
  { id: 'monte', es: 'Monte 4x4', style: 'suv', speed: 0.65, accel: 0.65, grip: 0.95, price: 900 },
];

export const MOTOS = [
  { id: 'trueno', es: 'Trueno 600', color: '#ff7a00', speed: 0.8, price: 0 },
  { id: 'cometa', es: 'Cometa R1', color: '#00b4ff', speed: 0.9, price: 1200 },
  { id: 'dragon', es: 'Dragón X', color: '#e01a3c', speed: 1, price: 2600 },
];

export const PAINTS = ['#ff7a00', '#e01a3c', '#1a62ff', '#18181c', '#f4f4f4', '#ffcc00', '#2bd47d', '#b44dff', '#00e5ff', '#c0c4cc'];

function useWheelSpin(state: MutableRefObject<VehicleState> | undefined, wheels: React.RefObject<THREE.Group>[], fronts: React.RefObject<THREE.Group>[], radius: number) {
  useFrame((_, dt) => {
    const s = state?.current;
    if (!s) return;
    const rot = (s.speed * dt) / radius;
    wheels.forEach((w) => {
      if (w.current) w.current.children[0].rotation.x += rot;
    });
    fronts.forEach((f) => {
      if (f.current) f.current.rotation.y = s.steer * 0.45;
    });
  });
}

interface CarDims { L: number; W: number; belt: number; hoodLen: number; trunkLen: number; roof: number; cabFront: number; cabRear: number; nose: number; tail: number; wb: number; ride: number }
const DIMS: Record<CarStyle, CarDims> = {
  sport: { L: 4.4, W: 1.92, belt: 0.9, hoodLen: 1.45, trunkLen: 0.75, roof: 1.28, cabFront: 0.35, cabRear: -1.25, nose: 0.52, tail: 0.82, wb: 1.38, ride: 0.0 },
  muscle: { L: 4.7, W: 2.0, belt: 0.98, hoodLen: 1.7, trunkLen: 1.0, roof: 1.36, cabFront: 0.25, cabRear: -1.2, nose: 0.7, tail: 0.9, wb: 1.5, ride: 0.02 },
  super: { L: 4.55, W: 2.04, belt: 0.82, hoodLen: 1.2, trunkLen: 1.05, roof: 1.13, cabFront: 0.75, cabRear: -0.95, nose: 0.42, tail: 0.78, wb: 1.4, ride: -0.04 },
  suv: { L: 4.7, W: 2.02, belt: 1.25, hoodLen: 1.25, trunkLen: 0.4, roof: 1.85, cabFront: 0.95, cabRear: -2.05, nose: 0.95, tail: 1.15, wb: 1.5, ride: 0.18 },
  taxi: { L: 4.45, W: 1.88, belt: 1.0, hoodLen: 1.2, trunkLen: 0.85, roof: 1.5, cabFront: 0.85, cabRear: -1.35, nose: 0.72, tail: 0.92, wb: 1.38, ride: 0.04 },
  van: { L: 4.9, W: 2.0, belt: 1.25, hoodLen: 0.7, trunkLen: 0.0, roof: 2.1, cabFront: 1.65, cabRear: -2.4, nose: 1.0, tail: 1.9, wb: 1.6, ride: 0.12 },
};

const geoCache = new Map<string, { body: THREE.BufferGeometry; cabin: THREE.BufferGeometry }>();
function carGeometry(style: CarStyle) {
  if (geoCache.has(style)) return geoCache.get(style)!;
  const d = DIMS[style];
  const h = d.L / 2;
  const base = 0.32 + d.ride;
  const wr = 0.4; // arch radius
  // ----- lower body side profile (x = length, y = height)
  const s = new THREE.Shape();
  s.moveTo(-h, base + 0.08);
  s.lineTo(-h, d.tail - 0.1);
  s.quadraticCurveTo(-h + 0.02, d.tail + 0.06, -h + 0.25, d.tail + 0.08);
  s.lineTo(-h + d.trunkLen, d.belt);
  s.lineTo(h - d.hoodLen, d.belt - 0.02);
  s.quadraticCurveTo(h - 0.35, d.belt - 0.08, h - 0.08, d.nose + 0.04);
  s.quadraticCurveTo(h + 0.02, d.nose - 0.06, h, base + 0.15);
  s.quadraticCurveTo(h, base, h - 0.25, base);
  s.lineTo(d.wb + wr + 0.06, base);
  s.absarc(d.wb, 0.36, wr + 0.04, 0, Math.PI, false);
  s.lineTo(-d.wb + wr + 0.04, base);
  s.absarc(-d.wb, 0.36, wr + 0.04, 0, Math.PI, false);
  s.lineTo(-h + 0.2, base);
  s.quadraticCurveTo(-h, base, -h, base + 0.08);
  const bevel = { bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 5, curveSegments: 18 };
  const body = new THREE.ExtrudeGeometry(s, { depth: d.W - 0.2, ...bevel });
  body.translate(0, 0, -(d.W - 0.2) / 2);
  body.rotateY(-Math.PI / 2);
  // ----- greenhouse (glass cabin)
  const c = new THREE.Shape();
  const r0 = d.cabRear,
    f0 = d.cabFront;
  c.moveTo(r0, d.belt - 0.02);
  c.quadraticCurveTo(r0 + 0.15, d.roof - 0.02, r0 + 0.65, d.roof);
  c.lineTo(f0 - 0.75, d.roof);
  c.quadraticCurveTo(f0 - 0.45, d.roof - 0.02, f0, d.belt - 0.02);
  c.lineTo(r0, d.belt - 0.02);
  const cw = d.W - 0.55;
  const cabin = new THREE.ExtrudeGeometry(c, { depth: cw, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 5, curveSegments: 14 });
  cabin.translate(0, 0, -cw / 2);
  cabin.rotateY(-Math.PI / 2);
  const g = { body, cabin };
  geoCache.set(style, g);
  return g;
}

function Rim({ side, mats }: { side: 1 | -1; mats: Record<string, THREE.Material> }) {
  return (
    <group position={[side * 0.12, 0, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={mats.rim}>
        <cylinderGeometry args={[0.25, 0.25, 0.04, 24]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} rotation={[(k / 5) * Math.PI * 2, 0, 0]} position={[side * 0.02, 0, 0]} material={mats.rim}>
          <boxGeometry args={[0.05, 0.42, 0.06]} />
        </mesh>
      ))}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[side * 0.03, 0, 0]} material={mats.black}>
        <cylinderGeometry args={[0.06, 0.06, 0.05, 12]} />
      </mesh>
    </group>
  );
}

const tireGeo = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    pts.push(new THREE.Vector2(0.27 + Math.cos(a) * 0.09, Math.sin(a) * 0.14));
  }
  const g = new THREE.LatheGeometry(pts, 28);
  g.rotateZ(Math.PI / 2);
  return g;
})();

export function Car({ color = '#ff7a00', style = 'sport', state, castShadow = true, num }: { color?: string; style?: CarStyle; state?: MutableRefObject<VehicleState>; castShadow?: boolean; num?: string }) {
  const wFL = useRef<THREE.Group>(null);
  const wFR = useRef<THREE.Group>(null);
  const wRL = useRef<THREE.Group>(null);
  const wRR = useRef<THREE.Group>(null);
  const tail = useRef<THREE.MeshStandardMaterial>(null);
  const flame = useRef<THREE.Group>(null);
  useWheelSpin(state, [wFL, wFR, wRL, wRR], [wFL, wFR], 0.36);
  useFrame(() => {
    const s = state?.current;
    if (tail.current) tail.current.emissiveIntensity = s?.brake ? 5 : 1.6;
    if (flame.current) {
      flame.current.visible = !!s?.boost;
      flame.current.scale.z = 0.8 + Math.random() * 0.6;
    }
  });
  const mats = useMemo(
    () => ({
      paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.2 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#0b0f16', metalness: 0.6, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 }),
      black: new THREE.MeshStandardMaterial({ color: '#0d0e11', roughness: 0.55 }),
      trim: new THREE.MeshStandardMaterial({ color: '#16171b', roughness: 0.35, metalness: 0.4 }),
      tire: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.92 }),
      rim: new THREE.MeshStandardMaterial({ color: '#d9dde6', metalness: 1, roughness: 0.18 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#e8ebf0', metalness: 1, roughness: 0.08 }),
      caliper: new THREE.MeshStandardMaterial({ color: '#ff7a00', roughness: 0.4 }),
      disc: new THREE.MeshStandardMaterial({ color: '#777', metalness: 0.8, roughness: 0.35 }),
      head: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#eef6ff', emissiveIntensity: 2.4 }),
    }),
    [color],
  );
  const d = DIMS[style];
  const g = useMemo(() => carGeometry(style), [style]);
  const h = d.L / 2;
  const cs = castShadow;
  const halfW = d.W / 2;
  const Wheel = ({ r, x, z }: { r: React.RefObject<THREE.Group>; x: number; z: number }) => {
    const side = (x > 0 ? 1 : -1) as 1 | -1;
    return (
      <group ref={r} position={[x, 0.36, z]}>
        <group>
          <mesh geometry={tireGeo} material={mats.tire} castShadow={cs} />
          <Rim side={side} mats={mats} />
        </group>
        <mesh position={[side * -0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.disc}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 18]} />
        </mesh>
        <mesh position={[side * 0.04, 0.12, -0.1]} material={mats.caliper}>
          <boxGeometry args={[0.06, 0.14, 0.12]} />
        </mesh>
      </group>
    );
  };
  return (
    <group>
      <mesh geometry={g.body} material={mats.paint} castShadow={cs} receiveShadow />
      <mesh geometry={g.cabin} material={mats.glass} castShadow={cs} />
      {/* roof panel */}
      {style !== 'van' && (
        <mesh position={[0, d.roof + 0.105, (d.cabFront + d.cabRear) / 2 - 0.02]} material={mats.paint} castShadow={cs}>
          <boxGeometry args={[d.W - 0.62, 0.03, Math.max(0.4, d.cabFront - d.cabRear - 1.5)]} />
        </mesh>
      )}
      {/* underbody, splitter, diffuser */}
      <mesh position={[0, 0.3 + d.ride, 0]} material={mats.black}>
        <boxGeometry args={[d.W - 0.1, 0.12, d.L - 0.3]} />
      </mesh>
      <mesh position={[0, 0.27 + d.ride, h - 0.05]} material={mats.trim}>
        <boxGeometry args={[d.W - 0.2, 0.05, 0.3]} />
      </mesh>
      {/* grille */}
      <mesh position={[0, d.nose - 0.18, h + 0.08]} material={mats.trim}>
        <boxGeometry args={[d.W * 0.55, 0.16, 0.04]} />
      </mesh>
      {/* headlights */}
      {[1, -1].map((sd) => (
        <group key={sd}>
          <mesh position={[sd * (halfW - 0.35), d.nose + 0.02, h + 0.02]} rotation={[-0.4, sd * 0.25, 0]} material={mats.head}>
            <boxGeometry args={[0.42, 0.07, 0.12]} />
          </mesh>
          {/* side mirrors */}
          <mesh position={[sd * (halfW + 0.03), d.belt + 0.12, d.cabFront - 0.15]} material={mats.paint} castShadow={cs}>
            <boxGeometry args={[0.18, 0.1, 0.16]} />
          </mesh>
          {/* side skirts */}
          <mesh position={[sd * (halfW - 0.02), 0.38 + d.ride, 0]} material={mats.trim}>
            <boxGeometry args={[0.04, 0.08, d.wb * 2 - 0.95]} />
          </mesh>
          {/* door handle */}
          <mesh position={[sd * (halfW + 0.0), d.belt - 0.12, d.cabRear + 0.9]} material={mats.chrome}>
            <boxGeometry args={[0.03, 0.03, 0.18]} />
          </mesh>
        </group>
      ))}
      {/* tail lights bar */}
      <mesh position={[0, d.tail - 0.12, -h - 0.1]}>
        <boxGeometry args={[d.W - 0.3, 0.08, 0.04]} />
        <meshStandardMaterial ref={tail} color="#ff2030" emissive="#ff0018" emissiveIntensity={1.6} />
      </mesh>
      {/* diffuser + exhausts */}
      <mesh position={[0, 0.36 + d.ride, -h - 0.06]} material={mats.black}>
        <boxGeometry args={[d.W * 0.7, 0.14, 0.08]} />
      </mesh>
      {[0.35, -0.35].map((x) => (
        <mesh key={x} position={[x, 0.36 + d.ride, -h - 0.1]} rotation={[Math.PI / 2, 0, 0]} material={mats.chrome}>
          <cylinderGeometry args={[0.055, 0.055, 0.14, 14]} />
        </mesh>
      ))}
      {style === 'taxi' && (
        <mesh position={[0, d.roof + 0.25, (d.cabFront + d.cabRear) / 2]}>
          <boxGeometry args={[0.6, 0.18, 0.3]} />
          <meshStandardMaterial color="#ffee88" emissive="#ffcc00" emissiveIntensity={0.8} />
        </mesh>
      )}
      {(style === 'sport' || style === 'super' || style === 'muscle') && (
        <>
          <mesh position={[0.24, d.belt + 0.115, h - d.hoodLen / 2]} material={mats.black}>
            <boxGeometry args={[0.16, 0.012, d.hoodLen * 0.9]} />
          </mesh>
          <mesh position={[-0.24, d.belt + 0.115, h - d.hoodLen / 2]} material={mats.black}>
            <boxGeometry args={[0.16, 0.012, d.hoodLen * 0.9]} />
          </mesh>
        </>
      )}
      {(style === 'sport' || style === 'super') && (
        <group position={[0, d.tail + 0.32, -h + 0.28]}>
          <mesh material={mats.black} castShadow={cs}>
            <boxGeometry args={[d.W * 0.95, 0.04, 0.34]} />
          </mesh>
          {[0.55, -0.55].map((x) => (
            <mesh key={x} position={[x, -0.15, 0.05]} material={mats.black}>
              <boxGeometry args={[0.04, 0.3, 0.12]} />
            </mesh>
          ))}
        </group>
      )}
      {num && (
        <mesh position={[halfW + 0.01, d.belt - 0.25, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.22, 20]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
      )}
      <group ref={flame} position={[0.35, 0.36 + d.ride, -h - 0.5]} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.1, 0.7, 10]} />
          <meshBasicMaterial color="#5ad1ff" transparent opacity={0.85} />
        </mesh>
        <pointLight color="#4cc8ff" intensity={6} distance={4} />
      </group>
      <Wheel r={wFL} x={halfW - 0.2} z={d.wb} />
      <Wheel r={wFR} x={-halfW + 0.2} z={d.wb} />
      <Wheel r={wRL} x={halfW - 0.2} z={-d.wb} />
      <Wheel r={wRR} x={-halfW + 0.2} z={-d.wb} />
    </group>
  );
}

export function Moto({ color = '#ff7a00', state }: { color?: string; state?: MutableRefObject<VehicleState> }) {
  const wF = useRef<THREE.Group>(null);
  const wR = useRef<THREE.Group>(null);
  const bars = useRef<THREE.Group>(null);
  useWheelSpin(state, [wF, wR], [], 0.33);
  useFrame(() => {
    if (bars.current && state) bars.current.rotation.y = state.current.steer * 0.3;
  });
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ color, metalness: 0.4, roughness: 0.3, clearcoat: 1 }), [color]);
  const black = useMemo(() => new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.6 }), []);
  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d0d4dc', metalness: 0.9, roughness: 0.2 }), []);
  const W = (r: React.RefObject<THREE.Group>, z: number) => (
    <group ref={r} position={[0, 0.33, z]}>
      <group>
        <mesh rotation={[0, 0, Math.PI / 2]} material={black} castShadow>
          <torusGeometry args={[0.27, 0.07, 10, 22]} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} material={chrome}>
          <cylinderGeometry args={[0.2, 0.2, 0.05, 10]} />
        </mesh>
      </group>
    </group>
  );
  return (
    <group>
      {W(wF, 0.75)}
      {W(wR, -0.7)}
      <mesh position={[0, 0.62, 0.05]} rotation={[0.1, 0, 0]} material={paint} castShadow>
        <boxGeometry args={[0.32, 0.38, 1.1]} />
      </mesh>
      <mesh position={[0, 0.85, 0.45]} rotation={[-0.5, 0, 0]} material={paint} castShadow>
        <boxGeometry args={[0.36, 0.3, 0.45]} />
      </mesh>
      <mesh position={[0, 0.85, -0.3]} material={black}>
        <boxGeometry args={[0.28, 0.08, 0.6]} />
      </mesh>
      <mesh position={[0, 0.75, -0.75]} rotation={[0.3, 0, 0]} material={paint}>
        <boxGeometry args={[0.25, 0.12, 0.4]} />
      </mesh>
      <group ref={bars} position={[0, 0.95, 0.55]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={chrome}>
          <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
        </mesh>
      </group>
      <mesh position={[0, 0.55, 0.72]} rotation={[0.35, 0, 0]} material={chrome}>
        <cylinderGeometry args={[0.03, 0.03, 0.6, 6]} />
      </mesh>
      <mesh position={[0, 0.85, 0.68]}>
        <boxGeometry args={[0.16, 0.08, 0.04]} />
        <meshStandardMaterial color="#fff" emissive="#fff6d8" emissiveIntensity={2} />
      </mesh>
      <mesh position={[0.15, 0.4, -0.5]} rotation={[Math.PI / 2 - 0.2, 0, 0]} material={chrome}>
        <cylinderGeometry args={[0.05, 0.06, 0.6, 8]} />
      </mesh>
    </group>
  );
}

export function JetSki({ color = '#00b4ff', state }: { color?: string; state?: MutableRefObject<VehicleState> }) {
  const spray = useRef<THREE.Group>(null);
  useFrame(() => {
    if (spray.current && state) {
      const k = Math.min(1, Math.abs(state.current.speed) / 20);
      spray.current.scale.set(k, k + Math.random() * 0.3 * k, k);
    }
  });
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ color, metalness: 0.3, roughness: 0.25, clearcoat: 1 }), [color]);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.5 }), []);
  const accent = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff7a00', roughness: 0.4 }), []);
  return (
    <group>
      {/* hull */}
      <mesh position={[0, 0.28, 0]} material={paint} castShadow scale={[1, 0.45, 1]}>
        <capsuleGeometry args={[0.55, 1.9, 6, 14]} />
      </mesh>
      <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} material={paint} scale={[1, 1, 0.45]} castShadow>
        <capsuleGeometry args={[0.5, 1.7, 6, 14]} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]} material={dark} scale={[1.02, 1, 0.2]}>
        <capsuleGeometry args={[0.5, 1.7, 6, 14]} />
      </mesh>
      <mesh position={[0, 0.6, -0.35]} material={dark}>
        <boxGeometry args={[0.45, 0.2, 1.0]} />
      </mesh>
      <mesh position={[0, 0.65, 0.45]} rotation={[-0.6, 0, 0]} material={accent}>
        <boxGeometry args={[0.6, 0.3, 0.5]} />
      </mesh>
      <mesh position={[0, 0.9, 0.35]} rotation={[0, 0, Math.PI / 2]} material={dark}>
        <cylinderGeometry args={[0.025, 0.025, 0.7, 6]} />
      </mesh>
      <group ref={spray} position={[0, 0.3, -1.4]}>
        <mesh rotation={[-0.9, 0, 0]}>
          <coneGeometry args={[0.6, 1.8, 10, 1, true]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export function Plane({ color = '#ff7a00', state }: { color?: string; state?: MutableRefObject<VehicleState> }) {
  const prop = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (prop.current) prop.current.rotation.z += dt * (20 + (state?.current.speed || 0));
  });
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ color, metalness: 0.3, roughness: 0.3, clearcoat: 1 }), [color]);
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.4 }), []);
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#163044', roughness: 0.05, metalness: 0.2 }), []);
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={white} castShadow>
        <capsuleGeometry args={[0.45, 3.4, 8, 16]} />
      </mesh>
      <mesh position={[0, 0.35, 0.6]} material={glass} scale={[0.8, 0.6, 1.4]}>
        <sphereGeometry args={[0.4, 14, 10]} />
      </mesh>
      <mesh position={[0, -0.05, 0.2]} material={paint} castShadow>
        <boxGeometry args={[6.4, 0.1, 1.2]} />
      </mesh>
      <mesh position={[0, 0.05, -1.9]} material={paint}>
        <boxGeometry args={[2.2, 0.08, 0.7]} />
      </mesh>
      <mesh position={[0, 0.55, -1.95]} material={paint}>
        <boxGeometry args={[0.08, 0.9, 0.7]} />
      </mesh>
      <mesh position={[3.1, 0, 0.2]}>
        <boxGeometry args={[0.2, 0.12, 0.3]} />
        <meshStandardMaterial color="#00ff66" emissive="#00ff66" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-3.1, 0, 0.2]}>
        <boxGeometry args={[0.2, 0.12, 0.3]} />
        <meshStandardMaterial color="#ff2030" emissive="#ff2030" emissiveIntensity={2} />
      </mesh>
      <mesh position={[0, 0, 2.15]} rotation={[Math.PI / 2, 0, 0]} material={paint}>
        <coneGeometry args={[0.3, 0.5, 12]} />
      </mesh>
      <mesh ref={prop} position={[0, 0, 2.42]}>
        <boxGeometry args={[2.2, 0.12, 0.04]} />
        <meshStandardMaterial color="#222" transparent opacity={0.7} />
      </mesh>
    </group>
  );
}
