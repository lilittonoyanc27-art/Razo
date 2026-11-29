import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROADS, ROAD_W, HALF, PLACES, type Building } from './cityData';
import { buildingTexture, grassTexture, roadTexture, sandTexture, signTexture, waterTexture, crowdTexture, checkerTexture, neonSign, asphalt } from '../../three/textures';
import { Plane } from '../../three/Vehicles';

/** Night factor 0..1 shared with materials. */
export const nightRef = { current: 0 };

const nightMats: THREE.MeshStandardMaterial[] = [];

function BuildingMesh({ b, shadows }: { b: Building; shadows: boolean }) {
  const mat = useMemo(() => {
    const tex = buildingTexture(b.color, 0.35, b.seed).clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(b.w / 10)), Math.max(1, Math.round(b.h / 14)));
    const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0, roughness: 0.85 });
    nightMats.push(m);
    return m;
  }, [b]);
  const roof = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a3d45', roughness: 0.9 }), []);
  return (
    <group position={[b.x, 0, b.z]}>
      <mesh position={[0, b.h / 2, 0]} castShadow={shadows} receiveShadow material={[mat, mat, roof, roof, mat, mat]}>
        <boxGeometry args={[b.w, b.h, b.d]} />
      </mesh>
      {b.sign && (
        <>
          <mesh position={[0, Math.min(b.h - 1.5, 7), -b.d / 2 - 0.05]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[Math.min(b.w * 0.9, 20), 2.6]} />
            <meshBasicMaterial map={signTexture(b.sign, '#111', b.signColor || '#ff7a00')} toneMapped={false} />
          </mesh>
          <mesh position={[0, Math.min(b.h - 1.5, 7), b.d / 2 + 0.05]}>
            <planeGeometry args={[Math.min(b.w * 0.9, 20), 2.6]} />
            <meshBasicMaterial map={signTexture(b.sign, '#111', b.signColor || '#ff7a00')} toneMapped={false} />
          </mesh>
        </>
      )}
      {/* rooftop details */}
      <mesh position={[b.w * 0.2, b.h + 1, b.d * 0.15]} material={roof}>
        <boxGeometry args={[3, 2, 3]} />
      </mesh>
    </group>
  );
}

function Trees({ points }: { points: [number, number][] }) {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    {
      const m = new THREE.Matrix4();
      points.forEach(([x, z], i) => {
        const s = 0.8 + ((i * 37) % 10) / 20;
        m.compose(new THREE.Vector3(x, 1.5 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
        trunk.current?.setMatrixAt(i, m);
        m.compose(new THREE.Vector3(x, 4.2 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.1, s));
        crown.current?.setMatrixAt(i, m);
      });
      if (trunk.current) trunk.current.instanceMatrix.needsUpdate = true;
      if (crown.current) crown.current.instanceMatrix.needsUpdate = true;
    }
  }, [points]);
  return (
    <>
      <instancedMesh ref={trunk} args={[undefined, undefined, points.length]} castShadow>
        <cylinderGeometry args={[0.25, 0.35, 3, 6]} />
        <meshStandardMaterial color="#6b4a2e" />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, points.length]} castShadow>
        <icosahedronGeometry args={[2.2, 1]} />
        <meshStandardMaterial color="#3f8a3a" roughness={0.9} flatShading />
      </instancedMesh>
    </>
  );
}

function Palms({ points }: { points: [number, number][] }) {
  return (
    <>
      {points.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, i, 0]}>
          <mesh position={[0, 3, 0]} rotation={[0, 0, 0.12]} castShadow>
            <cylinderGeometry args={[0.18, 0.3, 6, 6]} />
            <meshStandardMaterial color="#8a6a44" />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} position={[0.4 + Math.cos((k / 6) * Math.PI * 2) * 1.2, 6, Math.sin((k / 6) * Math.PI * 2) * 1.2]} rotation={[0, -(k / 6) * Math.PI * 2, -0.5]} castShadow>
              <boxGeometry args={[2.6, 0.06, 0.6]} />
              <meshStandardMaterial color="#2f8f3a" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function StreetLamps() {
  const pts = useMemo(() => {
    const p: [number, number][] = [];
    for (const r of ROADS) for (let t = -HALF + 10; t < HALF; t += 30) {
      p.push([r + ROAD_W / 2 + 1.5, t]);
      p.push([t, r - ROAD_W / 2 - 1.5]);
    }
    return p;
  }, []);
  const poles = useRef<THREE.InstancedMesh>(null);
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const bulbMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 0 }), []);
  useLayoutEffect(() => {
    {
      const m = new THREE.Matrix4();
      pts.forEach(([x, z], i) => {
        m.makeTranslation(x, 3.5, z);
        poles.current?.setMatrixAt(i, m);
        m.makeTranslation(x, 7.1, z);
        bulbs.current?.setMatrixAt(i, m);
      });
      if (poles.current) poles.current.instanceMatrix.needsUpdate = true;
      if (bulbs.current) bulbs.current.instanceMatrix.needsUpdate = true;
    }
  }, [pts]);
  useFrame(() => {
    bulbMat.emissiveIntensity = nightRef.current * 4;
  });
  return (
    <>
      <instancedMesh ref={poles} args={[undefined, undefined, pts.length]}>
        <cylinderGeometry args={[0.1, 0.14, 7, 6]} />
        <meshStandardMaterial color="#2a2d33" metalness={0.6} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={bulbs} args={[undefined, undefined, pts.length]} material={bulbMat}>
        <sphereGeometry args={[0.35, 8, 6]} />
      </instancedMesh>
    </>
  );
}

export const lightPhase = { current: 0 }; // 0: x-roads green, 1: z-roads green

function TrafficLights() {
  const red = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff2030', emissive: '#ff2030', emissiveIntensity: 2 }), []);
  const green = useMemo(() => new THREE.MeshStandardMaterial({ color: '#20ff60', emissive: '#20ff60', emissiveIntensity: 2 }), []);
  const off = useMemo(() => new THREE.MeshStandardMaterial({ color: '#222' }), []);
  const refs = useRef<{ a: THREE.Mesh; b: THREE.Mesh; axis: 'x' | 'z' }[]>([]);
  useFrame(({ clock }) => {
    lightPhase.current = Math.floor(clock.elapsedTime / 9) % 2;
    refs.current.forEach((r) => {
      if (!r) return;
      const greenOn = (r.axis === 'x') === (lightPhase.current === 0);
      r.a.material = greenOn ? off : red;
      r.b.material = greenOn ? green : off;
    });
  });
  const corners: { x: number; z: number; axis: 'x' | 'z' }[] = [];
  for (const rx of [-80, 0, 80]) for (const rz of [-80, 0, 80]) {
    corners.push({ x: rx + ROAD_W / 2 + 0.8, z: rz - ROAD_W / 2 - 0.8, axis: 'z' });
    corners.push({ x: rx - ROAD_W / 2 - 0.8, z: rz + ROAD_W / 2 + 0.8, axis: 'x' });
  }
  return (
    <>
      {corners.map((c, i) => (
        <group key={i} position={[c.x, 0, c.z]}>
          <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 4, 6]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh position={[0, 4.3, 0]}>
            <boxGeometry args={[0.45, 1.1, 0.45]} />
            <meshStandardMaterial color="#111" />
          </mesh>
          <mesh
            ref={(m) => {
              if (m) refs.current[i] = { ...(refs.current[i] || {}), a: m, axis: c.axis } as never;
            }}
            position={[0, 4.6, 0.24]}
            material={off}
          >
            <sphereGeometry args={[0.15, 8, 6]} />
          </mesh>
          <mesh
            ref={(m) => {
              if (m) refs.current[i] = { ...(refs.current[i] || {}), b: m, axis: c.axis } as never;
            }}
            position={[0, 4.0, 0.24]}
            material={off}
          >
            <sphereGeometry args={[0.15, 8, 6]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Stadium() {
  const crowd = useMemo(() => crowdTexture(), []);
  return (
    <group position={[-40, 0, -125]}>
      <mesh position={[0, 0.05, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[44, 30]} />
        <meshStandardMaterial map={grassTexture([4, 4], true)} />
      </mesh>
      {/* stands */}
      {[
        [0, -17, 54, 0],
        [0, 17, 54, Math.PI],
        [-25, 0, 40, Math.PI / 2],
        [25, 0, 40, -Math.PI / 2],
      ].map(([x, z, w, r], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, r, 0]}>
          <mesh position={[0, 5, 0]} rotation={[-0.6, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, 12, 1]} />
            <meshStandardMaterial map={crowd} />
          </mesh>
          <mesh position={[0, 5, -3]} castShadow>
            <boxGeometry args={[w, 10, 1]} />
            <meshStandardMaterial color="#e8e8ea" />
          </mesh>
        </group>
      ))}
      {/* floodlights */}
      {[
        [-26, -18],
        [26, -18],
        [-26, 18],
        [26, 18],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 12, 0]}>
            <cylinderGeometry args={[0.3, 0.4, 24, 8]} />
            <meshStandardMaterial color="#888" metalness={0.6} />
          </mesh>
          <mesh position={[0, 24, 0]}>
            <boxGeometry args={[4, 2, 0.6]} />
            <meshStandardMaterial color="#fff" emissive="#fffbe0" emissiveIntensity={2} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 13, 21]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[22, 4]} />
        <meshBasicMaterial map={signTexture('ESTADIO RAZ 7', '#111', '#2bd47d')} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Circuit() {
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(40 + Math.cos(a) * 28, 0.06, -120 + Math.sin(a) * 22));
    }
    return pts;
  }, []);
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 32, 26, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, 24, 18, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    return new THREE.ShapeGeometry(shape, 48);
  }, []);
  return (
    <group>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[40, 0.06, -120]} receiveShadow>
        <meshStandardMaterial map={asphalt([6, 6])} />
      </mesh>
      <mesh position={[40, 0.08, -94]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, 8]} />
        <meshStandardMaterial map={checkerTexture()} />
      </mesh>
      {curve
        .filter((_, i) => i % 4 === 0)
        .map((p, i) => (
          <mesh key={i} position={[p.x * 1 + (p.x - 40) * 0.17, 0.6, -120 + (p.z + 120) * 1.2]}>
            <boxGeometry args={[1.2, 1.2, 1.2]} />
            <meshStandardMaterial color={i % 2 ? '#ff2030' : '#ffffff'} />
          </mesh>
        ))}
      <mesh position={[40, 9, -148]}>
        <planeGeometry args={[20, 4]} />
        <meshBasicMaterial map={neonSign('CIRCUITO', '#ff4d5e')} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Airport() {
  return (
    <group position={[-120, 0, -125]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
        <planeGeometry args={[64, 14]} />
        <meshStandardMaterial map={roadTexture([1, 6])} />
      </mesh>
      <mesh position={[-15, 9, -10]} castShadow>
        <cylinderGeometry args={[2.5, 3, 18, 10]} />
        <meshStandardMaterial color="#dfe3ea" />
      </mesh>
      <mesh position={[-15, 19, -10]}>
        <cylinderGeometry args={[4, 3, 3, 10]} />
        <meshStandardMaterial color="#5ad1ff" emissive="#1a6080" emissiveIntensity={0.6} />
      </mesh>
      <group position={[10, 1.6, 0]} rotation={[0, Math.PI / 2, 0]} scale={2}>
        <Plane color="#ff7a00" />
      </group>
      <mesh position={[0, 12, -18]}>
        <planeGeometry args={[22, 4]} />
        <meshBasicMaterial map={signTexture('AEROPUERTO', '#111', '#7fb2ff')} toneMapped={false} />
      </mesh>
    </group>
  );
}

function FerrisWheel() {
  const wheel = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (wheel.current) wheel.current.rotation.z += dt * 0.15;
  });
  const colors = ['#ff7a00', '#00e5ff', '#b44dff', '#ffcc33', '#2bd47d', '#ff4d5e'];
  return (
    <group position={[120, 0, -130]}>
      <mesh position={[0, 11, 0]}>
        <boxGeometry args={[1, 22, 4]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <group ref={wheel} position={[0, 20, 0]}>
        <mesh>
          <torusGeometry args={[14, 0.3, 6, 48]} />
          <meshStandardMaterial color="#fff" emissive="#ffcc33" emissiveIntensity={0.6} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <group key={i}>
              <mesh rotation={[0, 0, a]} position={[Math.cos(a) * 7, Math.sin(a) * 7, 0]}>
                <boxGeometry args={[14, 0.15, 0.15]} />
                <meshStandardMaterial color="#ccc" />
              </mesh>
              <mesh position={[Math.cos(a) * 14, Math.sin(a) * 14 - 1.2, 0]}>
                <boxGeometry args={[2, 2, 2]} />
                <meshStandardMaterial color={colors[i % colors.length]} emissive={colors[i % colors.length]} emissiveIntensity={0.3} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

function House() {
  return (
    <group>
      <group position={[-58, 0, -32]}>
        <mesh position={[0, 3, 0]} castShadow receiveShadow>
          <boxGeometry args={[16, 6, 14]} />
          <meshStandardMaterial color="#f1e6d2" />
        </mesh>
        <mesh position={[0, 7.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[12, 4, 4]} />
          <meshStandardMaterial color="#b5482c" />
        </mesh>
        <mesh position={[3, 1.6, -7.05]}>
          <boxGeometry args={[2.2, 3.2, 0.1]} />
          <meshStandardMaterial color="#5a3a22" />
        </mesh>
        <mesh position={[-3, 3.5, -7.05]}>
          <boxGeometry args={[3, 2, 0.1]} />
          <meshStandardMaterial color="#9fd6ff" emissive="#ffd27a" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 7, -7.3]}>
          <planeGeometry args={[8, 1.4]} />
          <meshBasicMaterial map={signTexture('CASA DE RAZ', '#ff7a00', '#111')} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group position={[-24, 0, -32]}>
        <mesh position={[0, 2.5, 0]} castShadow>
          <boxGeometry args={[14, 5, 12]} />
          <meshStandardMaterial color="#2a2d35" />
        </mesh>
        <mesh position={[0, 2, -6.05]}>
          <boxGeometry args={[10, 3.6, 0.1]} />
          <meshStandardMaterial color="#ff7a00" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 4.4, -6.2]}>
          <planeGeometry args={[8, 1.1]} />
          <meshBasicMaterial map={signTexture('GARAJE RAZ 7', '#111', '#ff7a00')} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

function ArenaDome() {
  return (
    <group position={[-120, 0, 50]}>
      <mesh position={[0, 0, 0]} castShadow>
        <sphereGeometry args={[15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#1a1030" metalness={0.5} roughness={0.3} emissive="#4b1a80" emissiveIntensity={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.5, 0]}>
        <torusGeometry args={[15.2, 0.3, 6, 48]} />
        <meshBasicMaterial color="#00e5ff" toneMapped={false} />
      </mesh>
      <mesh position={[0, 9, -15.5]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[16, 3.5]} />
        <meshBasicMaterial map={neonSign('LASER ARENA', '#b44dff')} toneMapped={false} />
      </mesh>
    </group>
  );
}

function TrainingZone() {
  return (
    <group position={[-120, 0, -40]}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-20 + i * 6, 0.5 + (i % 3), -10 + (i % 2) * 8]} castShadow>
          <boxGeometry args={[3, 1 + (i % 3) * 2, 3]} />
          <meshStandardMaterial color={i % 2 ? '#ff7a00' : '#00b4d8'} />
        </mesh>
      ))}
      <mesh position={[0, 8, -22]}>
        <planeGeometry args={[20, 3.5]} />
        <meshBasicMaterial map={neonSign('PARKOUR', '#00e5ff')} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Fountain() {
  const water = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (water.current) water.current.scale.y = 1 + Math.sin(clock.elapsedTime * 4) * 0.1;
  });
  return (
    <group position={[-40, 0, 40]}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[5, 5.4, 1, 24]} />
        <meshStandardMaterial color="#cfc8bb" />
      </mesh>
      <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.6, 24]} />
        <meshStandardMaterial color="#3fb6e6" roughness={0.1} metalness={0.3} />
      </mesh>
      <mesh ref={water} position={[0, 2.5, 0]}>
        <coneGeometry args={[0.8, 3, 12, 1, true]} />
        <meshStandardMaterial color="#bfeaff" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function BeachAndSea() {
  const water = useMemo(() => waterTexture(), []);
  useFrame((_, dt) => {
    water.offset.x += dt * 0.01;
    water.offset.y += dt * 0.006;
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 225]} receiveShadow>
        <planeGeometry args={[560, 50]} />
        <meshStandardMaterial map={sandTexture([30, 3])} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 450]}>
        <planeGeometry args={[1400, 400]} />
        <meshStandardMaterial map={water} color="#7fd9ef" roughness={0.15} metalness={0.2} />
      </mesh>
      <Palms points={[[-60, 220], [-30, 226], [30, 218], [60, 228], [100, 222], [-100, 224], [140, 226], [-140, 218]]} />
      {/* pier */}
      <mesh position={[80, 0.4, 250]} castShadow>
        <boxGeometry args={[6, 0.4, 40]} />
        <meshStandardMaterial color="#8a6a44" />
      </mesh>
    </group>
  );
}

function Mountains() {
  const peaks = useMemo(() => {
    const p: [number, number, number, number][] = [];
    for (let i = 0; i < 18; i++) p.push([-240 - (i % 3) * 50 - Math.random() * 20, -200 + i * 26, 30 + Math.random() * 40, 30 + Math.random() * 30]);
    for (let i = 0; i < 14; i++) p.push([-200 + i * 32, -250 - Math.random() * 40, 25 + Math.random() * 30, 28 + Math.random() * 20]);
    return p;
  }, []);
  return (
    <>
      {peaks.map(([x, z, h, r], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, h / 2, 0]}>
            <coneGeometry args={[r, h, 7]} />
            <meshStandardMaterial color={i % 2 ? '#6d6a5f' : '#7d7466'} flatShading />
          </mesh>
          <mesh position={[0, h * 0.85, 0]}>
            <coneGeometry args={[r * 0.3, h * 0.3, 7]} />
            <meshStandardMaterial color="#f4f6fa" flatShading />
          </mesh>
        </group>
      ))}
    </>
  );
}

function PlaceMarkers({ time }: { time: { current: number } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }) => {
    g.current?.children.forEach((c, i) => {
      const ring = c.children[0];
      if (ring) ring.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3 + i) * 0.08);
      const sign = c.children[1];
      if (sign) {
        sign.position.y = 4 + Math.sin(clock.elapsedTime * 2 + i) * 0.3;
        // hide the floating label when the camera is right next to it (it would cover the screen)
        const d = Math.hypot(camera.position.x - c.position.x, camera.position.z - c.position.z);
        sign.visible = d > 9 && d < 160;
      }
    });
  });
  return (
    <group ref={g}>
      {PLACES.map((p) => (
        <group key={p.id} position={[p.pos[0], 0, p.pos[1]]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
            <ringGeometry args={[2.2, 2.7, 40]} />
            <meshBasicMaterial color={p.color} transparent opacity={0.85} toneMapped={false} />
          </mesh>
          <sprite position={[0, 4, 0]} scale={[7, 1.6, 1]}>
            <spriteMaterial map={signTexture(p.es.toUpperCase(), '#0b0b0d', p.color, 512, 112)} toneMapped={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}

export function City({ shadows, buildings, time, lowDetail }: { shadows: boolean; buildings: Building[]; time: { current: number }; lowDetail: boolean }) {
  const roadTex = useMemo(() => roadTexture([1, 30]), []);
  const roadTexH = useMemo(() => {
    const t = roadTexture([1, 30]).clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 30);
    return t;
  }, []);
  const parkTrees = useMemo(() => {
    const p: [number, number][] = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      p.push([-40 + Math.cos(a) * (18 + (i % 3) * 6), 40 + Math.sin(a) * (18 + (i % 2) * 7)]);
    }
    // street trees
    for (let t = -190; t < 190; t += 24) {
      if (!lowDetail) {
        p.push([t + 7, 89]);
        p.push([t + 7, -89]);
      }
    }
    return p.filter(([x, z]) => !ROADS.some((r) => Math.abs(x - r) < ROAD_W / 2 + 1) && !ROADS.some((r) => Math.abs(z - r) < ROAD_W / 2 + 1));
  }, [lowDetail]);
  useFrame(() => {
    const n = nightRef.current;
    for (const m of nightMats) m.emissiveIntensity = n * 0.9;
  });
  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial map={grassTexture([120, 120])} />
      </mesh>
      {/* sidewalks per block */}
      {[-120, -40, 40, 120].flatMap((x) =>
        [-120, -40, 40, 120].map((z) => (
          <mesh key={`${x},${z}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, z]} receiveShadow>
            <planeGeometry args={[66, 66]} />
            <meshStandardMaterial color={x === -40 && z === 40 ? '#5aa04a' : '#b9b6ae'} roughness={0.95} />
          </mesh>
        )),
      )}
      {/* roads */}
      {ROADS.map((r) => (
        <mesh key={`rz${r}`} rotation={[-Math.PI / 2, 0, 0]} position={[r, 0.05, 0]} receiveShadow>
          <planeGeometry args={[ROAD_W, HALF * 2 + 30]} />
          <meshStandardMaterial map={roadTex} roughness={0.8} />
        </mesh>
      ))}
      {ROADS.map((r) => (
        <mesh key={`rx${r}`} rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.06, r]} receiveShadow>
          <planeGeometry args={[ROAD_W, HALF * 2 + 30]} />
          <meshStandardMaterial map={roadTexH} roughness={0.8} />
        </mesh>
      ))}
      {/* road to beach & mountain */}
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[-215, 0.05, 0]}>
        <planeGeometry args={[ROAD_W, 40]} />
        <meshStandardMaterial map={roadTex} />
      </mesh>
      {buildings.map((b, i) => (
        <BuildingMesh key={i} b={b} shadows={shadows} />
      ))}
      <House />
      <Stadium />
      <Circuit />
      <Airport />
      <FerrisWheel />
      <ArenaDome />
      <TrainingZone />
      <Fountain />
      <BeachAndSea />
      <Mountains />
      <Trees points={parkTrees} />
      {!lowDetail && <StreetLamps />}
      <TrafficLights />
      <PlaceMarkers time={time} />
    </group>
  );
}
