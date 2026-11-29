import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Track } from './track';
import { asphalt, buildingTexture, checkerTexture, grassTexture, neonSign, sandTexture, signTexture, waterTexture } from '../../three/textures';

const NEON = ['#ff2bd6', '#00e5ff', '#b44dff', '#ff7a00', '#2bff88'];

function ribbon(tr: Track, width: number, yOff = 0.05, uvScale = 12) {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let d = 0;
  for (let i = 0; i <= tr.N; i++) {
    const k = i % tr.N;
    const p = tr.pts[k],
      r = tr.right[k];
    if (i > 0) d += tr.pts[k].distanceTo(tr.pts[(i - 1) % tr.N]);
    pos.push(p.x - r.x * width / 2, p.y + yOff, p.z - r.z * width / 2, p.x + r.x * width / 2, p.y + yOff, p.z + r.z * width / 2);
    uv.push(0, d / uvScale, 1, d / uvScale);
    if (i < tr.N) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roadTex(theme: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = theme === 'night' ? '#1d1f26' : theme === 'desert' || theme === 'motocross' ? '#a7784a' : '#3a3c43';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = Math.random() * 40 - 20;
    ctx.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.12)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  if (theme !== 'motocross' && theme !== 'desert') {
    ctx.fillStyle = theme === 'night' ? '#00e5ff' : '#f4f4f4';
    ctx.fillRect(6, 0, 6, 256);
    ctx.fillRect(244, 0, 6, 256);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(124, 0, 8, 120);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function Instanced({ count, set, children, castShadow }: { count: number; set: (i: number, m: THREE.Matrix4, c: THREE.Color) => void; children: React.ReactNode; castShadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(),
      c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      c.set('#ffffff');
      set(i, m, c);
      ref.current!.setMatrixAt(i, m);
      ref.current!.setColorAt(i, c);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [count]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow={castShadow}>
      {children}
    </instancedMesh>
  );
}

export function Water({ size = 2000, follow }: { size?: number; follow?: { current: THREE.Object3D | null } }) {
  const ref = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => waterTexture(), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(size, size, 80, 80).rotateX(-Math.PI / 2), [size]);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const x = base[i * 3],
        z = base[i * 3 + 2];
      a.setY(i, waveY(x, z, t));
    }
    a.needsUpdate = true;
    geo.computeVertexNormals();
    tex.offset.x = t * 0.01;
    tex.offset.y = t * 0.008;
  });
  return (
    <mesh ref={ref} geometry={geo} receiveShadow>
      <meshStandardMaterial map={tex} color="#5fd4f0" roughness={0.12} metalness={0.25} transparent opacity={0.96} />
    </mesh>
  );
}
export const waveY = (x: number, z: number, t: number) => Math.sin(x * 0.05 + t * 1.3) * 0.35 + Math.cos(z * 0.06 + t * 1.1) * 0.3 + Math.sin((x + z) * 0.11 + t * 2) * 0.12;

export function TrackScene({ tr, lowDetail }: { tr: Track; lowDetail: boolean }) {
  const theme = tr.def.theme;
  const water = theme === 'water';
  const road = useMemo(() => ribbon(tr, tr.width), [tr]);
  const shoulder = useMemo(() => ribbon(tr, tr.width + 4, 0.03, 4), [tr]);
  const rtex = useMemo(() => roadTex(theme), [theme]);
  const ground = useMemo(() => {
    if (theme === 'desert' || theme === 'motocross') return sandTexture([80, 80]);
    if (theme === 'night' || theme === 'drift') return asphalt([60, 60]);
    if (theme === 'coast') return sandTexture([60, 60]);
    return grassTexture([90, 90]);
  }, [theme]);
  const groundColor = theme === 'mountain' ? '#7fa86b' : theme === 'city' ? '#9fc08a' : theme === 'drift' ? '#2b2d33' : theme === 'night' ? '#15161b' : theme === 'motocross' ? '#c48a55' : '#ffffff';

  // scenery positions alongside the track
  const side = useMemo(() => {
    const out: { p: THREE.Vector3; r: THREE.Vector3; s: number; i: number }[] = [];
    const step = lowDetail ? 30 : 16;
    for (let i = 0; i < tr.N; i += step) {
      for (const s of [-1, 1]) out.push({ p: tr.pts[i], r: tr.right[i], s, i });
    }
    return out;
  }, [tr, lowDetail]);

  const barrierCount = Math.floor(tr.N / 3);
  const checkpoints = [0, 1, 2, 3, 4, 5].map((k) => Math.floor((k * tr.N) / 6));
  const bTex = useMemo(() => [0, 1, 2, 3, 4].map((k) => buildingTexture(theme === 'night' ? '#101218' : ['#a8b3bf', '#c9b79c', '#5d6775', '#d8d2c4', '#8f9aa8'][k], theme === 'night' ? 0.6 : 0.3, k + 11)), [theme]);

  return (
    <group>
      {/* ground / sea */}
      {water ? (
        <Water />
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
          <planeGeometry args={[2400, 2400]} />
          <meshStandardMaterial map={ground} color={groundColor} roughness={theme === 'night' ? 0.5 : 0.95} />
        </mesh>
      )}
      {!water && (
        <>
          <mesh geometry={shoulder} receiveShadow>
            <meshStandardMaterial color={theme === 'night' ? '#2a0b3a' : theme === 'desert' || theme === 'motocross' ? '#8d6238' : '#d23a3a'} roughness={0.8} />
          </mesh>
          <mesh geometry={road} receiveShadow>
            <meshStandardMaterial map={rtex} roughness={theme === 'night' ? 0.35 : 0.85} metalness={theme === 'night' ? 0.3 : 0} />
          </mesh>
        </>
      )}
      {/* barriers / buoys */}
      {water ? (
        <Instanced
          count={barrierCount * 2 / 3}
          set={(i, m, c) => {
            const k = Math.floor(i / 2) * 4.5;
            const j = Math.floor(k) % tr.N;
            const s = i % 2 ? 1 : -1;
            const p = tr.pts[j],
              r = tr.right[j];
            m.makeTranslation(p.x + r.x * s * (tr.width / 2 + 1), 0.3, p.z + r.z * s * (tr.width / 2 + 1));
            c.set(i % 4 < 2 ? '#ff6a00' : '#ffd000');
          }}
        >
          <sphereGeometry args={[0.7, 10, 8]} />
          <meshStandardMaterial roughness={0.4} />
        </Instanced>
      ) : (
        <Instanced
          count={barrierCount * 2}
          castShadow={!lowDetail}
          set={(i, m, c) => {
            const j = (Math.floor(i / 2) * 3) % tr.N;
            const s = i % 2 ? 1 : -1;
            const p = tr.pts[j],
              r = tr.right[j],
              t = tr.tan[j];
            const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(t.x, t.z));
            m.compose(new THREE.Vector3(p.x + r.x * s * (tr.width / 2 + 2.6), p.y + 0.5, p.z + r.z * s * (tr.width / 2 + 2.6)), q, new THREE.Vector3(1, 1, 1));
            c.set(theme === 'night' ? NEON[Math.floor(i / 6) % NEON.length] : Math.floor(i / 2) % 2 ? '#ff2030' : '#f4f4f4');
          }}
        >
          <boxGeometry args={[0.6, 1, 3.2]} />
          <meshStandardMaterial roughness={0.5} emissive={theme === 'night' ? '#ffffff' : '#000000'} emissiveIntensity={theme === 'night' ? 0.25 : 0} />
        </Instanced>
      )}
      {/* start line */}
      <mesh position={[tr.pts[0].x, tr.pts[0].y + (water ? 0.6 : 0.08), tr.pts[0].z]} rotation={[-Math.PI / 2, 0, Math.atan2(tr.tan[0].x, tr.tan[0].z)]}>
        <planeGeometry args={[tr.width, 3]} />
        <meshStandardMaterial map={checkerTexture()} transparent opacity={water ? 0.8 : 1} />
      </mesh>
      {/* checkpoint arches */}
      {checkpoints.map((ci, k) => {
        const p = tr.pts[ci],
          r = tr.right[ci],
          t = tr.tan[ci];
        const rot = Math.atan2(t.x, t.z);
        const w = tr.width + 6;
        const col = k === 0 ? '#ff7a00' : '#00e5ff';
        return (
          <group key={k} position={[p.x, p.y, p.z]} rotation={[0, rot, 0]}>
            <mesh position={[w / 2, 4, 0]} castShadow>
              <boxGeometry args={[0.8, 8, 0.8]} />
              <meshStandardMaterial color="#1b1d22" />
            </mesh>
            <mesh position={[-w / 2, 4, 0]} castShadow>
              <boxGeometry args={[0.8, 8, 0.8]} />
              <meshStandardMaterial color="#1b1d22" />
            </mesh>
            <mesh position={[0, 8, 0]}>
              <boxGeometry args={[w + 0.8, 1.6, 0.6]} />
              <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[0, 8, -0.32]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[w * 0.8, 1.3]} />
              <meshBasicMaterial map={neonSign(k === 0 ? 'SALIDA · META' : 'RAZ 7', col)} toneMapped={false} />
            </mesh>
            <mesh position={[0, 8, 0.32]}>
              <planeGeometry args={[w * 0.8, 1.3]} />
              <meshBasicMaterial map={neonSign(k === 0 ? 'SALIDA · META' : 'RAZ 7', col)} toneMapped={false} />
            </mesh>
            {void r}
          </group>
        );
      })}
      {/* ramps */}
      {tr.ramps.map((ri, k) => {
        const p = tr.pts[ri],
          t = tr.tan[ri];
        return (
          <group key={k} position={[p.x, p.y + (water ? 0.2 : 0), p.z]} rotation={[0, Math.atan2(t.x, t.z), 0]}>
            <mesh position={[0, 0.8, 0]} rotation={[-0.28, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[7, 0.4, 6]} />
              <meshStandardMaterial color="#ff7a00" />
            </mesh>
            <mesh position={[0, 0.82, 0.05]} rotation={[-0.28, 0, 0]}>
              <planeGeometry args={[6, 5.5]} />
              <meshStandardMaterial map={signTexture('⟰ SALTO ⟰', '#111', '#ffcc00')} transparent opacity={0.9} polygonOffset polygonOffsetFactor={-1} />
            </mesh>
          </group>
        );
      })}
      {/* obstacles */}
      {tr.obstacles.map((o, k) => {
        const p = tr.pts[o.i],
          r = tr.right[o.i];
        return (
          <mesh key={k} position={[p.x + r.x * o.lat, p.y + 0.6, p.z + r.z * o.lat]} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 1.2, 12]} />
            <meshStandardMaterial color={k % 2 ? '#ff7a00' : '#1a62ff'} />
          </mesh>
        );
      })}
      {/* scenery */}
      {(theme === 'city' || theme === 'night' || theme === 'drift') &&
        side.map(({ p, r, s, i }, k) => {
          const h = 14 + ((k * 37) % 5) * 9;
          const off = tr.width / 2 + 16 + ((k * 13) % 3) * 4;
          return (
            <mesh key={k} position={[p.x + r.x * s * off, h / 2, p.z + r.z * s * off]} castShadow={!lowDetail}>
              <boxGeometry args={[12, h, 12]} />
              <meshStandardMaterial map={bTex[k % 5]} emissive="#ffffff" emissiveMap={bTex[k % 5]} emissiveIntensity={theme === 'night' || theme === 'drift' ? 0.9 : 0} />
            </mesh>
          );
        })}
      {(theme === 'night' || theme === 'drift') &&
        side
          .filter((_, k) => k % 3 === 0)
          .map(({ p, r, s }, k) => (
            <mesh key={k} position={[p.x + r.x * s * (tr.width / 2 + 9), 9, p.z + r.z * s * (tr.width / 2 + 9)]} rotation={[0, Math.atan2(-r.x * s, -r.z * s), 0]}>
              <planeGeometry args={[7, 1.8]} />
              <meshBasicMaterial map={neonSign(['RAZ 7', 'NITRO', 'TURBO', 'NEÓN', 'CAMPEÓN'][k % 5], NEON[k % NEON.length])} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
      {(theme === 'mountain' || theme === 'motocross') && (
        <>
          {side.map(({ p, r, s }, k) => {
            const off = tr.width / 2 + 8 + ((k * 7) % 5) * 3;
            const sc = 0.8 + ((k * 13) % 5) / 6;
            return (
              <group key={k} position={[p.x + r.x * s * off, 0, p.z + r.z * s * off]} scale={sc}>
                <mesh position={[0, 4, 0]} castShadow={!lowDetail}>
                  <coneGeometry args={[2.2, 7, 7]} />
                  <meshStandardMaterial color="#2f6b35" flatShading />
                </mesh>
                <mesh position={[0, 0.5, 0]}>
                  <cylinderGeometry args={[0.3, 0.4, 1, 6]} />
                  <meshStandardMaterial color="#5a3f28" />
                </mesh>
              </group>
            );
          })}
          {Array.from({ length: 16 }).map((_, k) => {
            const a = (k / 16) * Math.PI * 2;
            const R = tr.def.radius * 2.4;
            return (
              <group key={k} position={[Math.cos(a) * R, 0, Math.sin(a) * R]}>
                <mesh position={[0, 45, 0]}>
                  <coneGeometry args={[70, 90 + (k % 3) * 30, 7]} />
                  <meshStandardMaterial color="#6d6a5f" flatShading />
                </mesh>
                <mesh position={[0, 80 + (k % 3) * 15, 0]}>
                  <coneGeometry args={[24, 30, 7]} />
                  <meshStandardMaterial color="#f4f6fa" flatShading />
                </mesh>
              </group>
            );
          })}
        </>
      )}
      {(theme === 'coast' || theme === 'water') && (
        <>
          {theme === 'coast' && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, tr.def.radius * 1.9]}>
              <planeGeometry args={[3000, 1000]} />
              <meshStandardMaterial map={waterTexture()} color="#6fd3ee" roughness={0.12} metalness={0.25} />
            </mesh>
          )}
          {side
            .filter((_, k) => k % 2 === 0)
            .map(({ p, r, s }, k) => {
              const off = tr.width / 2 + (theme === 'water' ? 40 + (k % 4) * 15 : 7 + (k % 3) * 4);
              const x = p.x + r.x * s * off,
                z = p.z + r.z * s * off;
              return (
                <group key={k} position={[x, 0, z]}>
                  {theme === 'water' && (
                    <mesh position={[0, -1, 0]} scale={[1, 0.25, 1]}>
                      <sphereGeometry args={[9 + (k % 3) * 3, 12, 8]} />
                      <meshStandardMaterial map={sandTexture([3, 3])} />
                    </mesh>
                  )}
                  <mesh position={[0, 3, 0]} rotation={[0, 0, 0.12]} castShadow={!lowDetail}>
                    <cylinderGeometry args={[0.18, 0.3, 6, 6]} />
                    <meshStandardMaterial color="#8a6a44" />
                  </mesh>
                  {[0, 1, 2, 3, 4].map((q) => (
                    <mesh key={q} position={[0.4 + Math.cos(q * 1.26) * 1.2, 6, Math.sin(q * 1.26) * 1.2]} rotation={[0, -q * 1.26, -0.5]}>
                      <boxGeometry args={[2.6, 0.06, 0.6]} />
                      <meshStandardMaterial color="#2f8f3a" />
                    </mesh>
                  ))}
                </group>
              );
            })}
          {theme === 'water' &&
            Array.from({ length: 6 }).map((_, k) => {
              const a = (k / 6) * Math.PI * 2 + 0.3;
              const R = tr.def.radius * 2.2;
              return (
                <mesh key={k} position={[Math.cos(a) * R, 10, Math.sin(a) * R]}>
                  <coneGeometry args={[40, 60, 8]} />
                  <meshStandardMaterial color="#3c7a3a" flatShading />
                </mesh>
              );
            })}
        </>
      )}
      {(theme === 'desert' || theme === 'motocross') &&
        side
          .filter((_, k) => k % 2 === 1)
          .map(({ p, r, s }, k) => {
            const off = tr.width / 2 + 10 + (k % 4) * 6;
            return k % 3 === 0 ? (
              <mesh key={k} position={[p.x + r.x * s * off * 2.5, 8, p.z + r.z * s * off * 2.5]} castShadow={!lowDetail}>
                <cylinderGeometry args={[10, 14, 16, 7]} />
                <meshStandardMaterial color="#b5683c" flatShading />
              </mesh>
            ) : (
              <group key={k} position={[p.x + r.x * s * off, 0, p.z + r.z * s * off]}>
                <mesh position={[0, 2, 0]}>
                  <capsuleGeometry args={[0.45, 3, 4, 8]} />
                  <meshStandardMaterial color="#3d8a3a" />
                </mesh>
                <mesh position={[0.7, 2.6, 0]} rotation={[0, 0, -0.9]}>
                  <capsuleGeometry args={[0.3, 1, 4, 8]} />
                  <meshStandardMaterial color="#3d8a3a" />
                </mesh>
              </group>
            );
          })}
    </group>
  );
}

export function Pickups({ tr, taken }: { tr: Track; taken: { current: boolean[] } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    g.current?.children.forEach((c, i) => {
      c.rotation.y = clock.elapsedTime * 2;
      c.visible = !taken.current[i];
      c.position.y = tr.pts[tr.pickups[i].i].y + 1.4 + Math.sin(clock.elapsedTime * 3 + i) * 0.2 + (tr.def.vehicle === 'jetski' ? 0.6 : 0);
    });
  });
  return (
    <group ref={g}>
      {tr.pickups.map((pk, i) => {
        const p = tr.pts[pk.i],
          r = tr.right[pk.i];
        return (
          <group key={i} position={[p.x + r.x * pk.lat, p.y + 1.4, p.z + r.z * pk.lat]}>
            <mesh>
              <octahedronGeometry args={[0.9]} />
              <meshStandardMaterial color="#ffcc33" emissive="#ff9a00" emissiveIntensity={1.4} metalness={0.6} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.25, 0.07, 8, 32]} />
              <meshBasicMaterial color="#00e5ff" toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
