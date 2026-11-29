import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { jerseyWrap } from './textures';

export type Pose = 'idle' | 'run' | 'sit' | 'kick' | 'drive' | 'celebrate' | 'talk' | 'wave' | 'clap' | 'shoot' | 'ride' | 'sad';

export interface AnimState {
  speed: number;
  air: boolean;
  pose: Pose;
  talk: boolean;
  t: number; // time since pose start
  look?: number; // head yaw
}

export const newAnim = (pose: Pose = 'idle'): AnimState => ({ speed: 0, air: false, pose, talk: false, t: 0 });

export interface PersonLook {
  shirt: string;
  shorts: string;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'spiky' | 'long' | 'bald' | 'cap';
  shoes: string;
  name?: string;
  num?: string;
  numColor?: string;
  female?: boolean;
  dress?: string; // for elegant outfit
  longPants?: boolean;
  scale?: number;
  sleeves?: 'short' | 'long';
  jacket?: string;
}

export const RAZ_LOOK: PersonLook = {
  shirt: '#ff7a00',
  shorts: '#141414',
  skin: '#e7b48f',
  hair: '#2a1a10',
  hairStyle: 'spiky',
  shoes: '#f5f5f5',
  name: 'RAZ',
  num: '7',
  numColor: '#111',
};

export const OUTFITS: Record<string, { es: string; hy: string; look: Partial<PersonLook>; price: number }> = {
  naranja: { es: 'Camiseta naranja clásica', hy: 'Դասական նարնջագույն մարզաշապիկ', look: {}, price: 0 },
  negra: { es: 'Camiseta negra neón', hy: 'Սև նեոնային մարզաշապիկ', look: { shirt: '#18181c', numColor: '#ff7a00', shorts: '#ff7a00' }, price: 300 },
  blanca: { es: 'Camiseta blanca de campeón', hy: 'Չեմպիոնի սպիտակ մարզաշապիկ', look: { shirt: '#f4f4f4', numColor: '#ff7a00', shorts: '#222' }, price: 500 },
  dorada: { es: 'Camiseta dorada de leyenda', hy: 'Լեգենդի ոսկե մարզաշապիկ', look: { shirt: '#d9a400', numColor: '#111', shorts: '#111', shoes: '#ff7a00' }, price: 1500 },
};

function torsoLathe(female: boolean) {
  const k = female ? 0.82 : 1;
  const pts = [
    [0.0, 0.0],
    [0.155, 0.0],
    [0.16, 0.08],
    [0.175, 0.2],
    [0.2, 0.34],
    [0.215, 0.44],
    [0.205, 0.52],
    [0.165, 0.58],
    [0.1, 0.615],
    [0.06, 0.63],
    [0.0, 0.63],
  ].map(([r, y]) => new THREE.Vector2(r * k * (female && y > 0.25 && y < 0.45 ? 1.05 : 1), y));
  const g = new THREE.LatheGeometry(pts, 32);
  return g;
}
const TORSO_M = torsoLathe(false);
const TORSO_F = torsoLathe(true);

function mat(color: string, rough = 0.7, metal = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

export function Person({ look, anim, castShadow = true }: { look: PersonLook; anim?: MutableRefObject<AnimState>; castShadow?: boolean }) {
  const hips = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const phase = useRef(Math.random() * 10);
  const blink = useRef(0);
  const eyes = useRef<THREE.Group>(null);

  const m = useMemo(() => {
    const shirt = mat(look.dress || look.jacket || look.shirt, look.dress ? 0.4 : 0.8, look.dress ? 0.15 : 0);
    const wrap = look.dress || look.jacket ? shirt : new THREE.MeshStandardMaterial({ map: jerseyWrap(look.shirt, look.name || '', look.num || '', look.numColor || '#111', look.numColor || '#111'), roughness: 0.75 });
    return {
      torso: wrap,
      shirt,
      sleeve: shirt,
      skin: mat(look.skin, 0.6),
      shorts: mat(look.dress || look.shorts, 0.75),
      hair: mat(look.hair, 0.5),
      shoes: mat(look.shoes, 0.4),
      sole: mat('#ff7a00', 0.5),
      sock: mat('#f2f2f2', 0.9),
      eye: mat('#1a1410', 0.2),
      white: mat('#ffffff', 0.3),
      lips: mat(look.female ? '#b8455a' : '#9a5a4a', 0.5),
    };
  }, [look]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const a = anim?.current;
    const pose = a?.pose ?? 'idle';
    const speed = a?.speed ?? 0;
    if (a) a.t += dt;
    const t = a?.t ?? 0;
    phase.current += dt * (2 + Math.min(speed, 9) * 1.25);
    const p = phase.current;
    const lerp = (obj: THREE.Object3D | null, x: number, y = 0, z = 0, k = 12) => {
      if (!obj) return;
      const f = 1 - Math.exp(-k * dt);
      obj.rotation.x += (x - obj.rotation.x) * f;
      obj.rotation.y += (y - obj.rotation.y) * f;
      obj.rotation.z += (z - obj.rotation.z) * f;
    };
    let lL = 0,
      lR = 0,
      kL = 0,
      kR = 0,
      aL = 0,
      aR = 0,
      aLz = 0.08,
      aRz = -0.08,
      fL = -0.2,
      fR = -0.2,
      bob = 0,
      lean = 0,
      headX = 0;
    const amp = Math.min(speed / 6, 1);

    if (pose === 'sit' || pose === 'drive' || pose === 'ride') {
      lL = lR = -1.45;
      kL = kR = 1.4;
      if (pose === 'drive' || pose === 'ride') {
        aL = aR = -1.1;
        fL = fR = -0.3;
        aLz = 0.25;
        aRz = -0.25;
      } else {
        aL = aR = -0.3;
        fL = fR = -0.9;
      }
      if (a?.talk) {
        aR = -0.6 + Math.sin(t * 5) * 0.25;
        fR = -1.2 + Math.sin(t * 3) * 0.3;
      }
    } else if (a?.air) {
      lL = -0.9;
      lR = 0.3;
      kL = 1.2;
      kR = 0.5;
      aL = -2.2;
      aR = -2.4;
      aLz = 0.4;
      aRz = -0.4;
    } else if (pose === 'kick' || pose === 'shoot') {
      const k = Math.min(t / 0.35, 1);
      lR = k < 0.5 ? 0.9 * (k / 0.5) : 0.9 - 2.6 * ((k - 0.5) / 0.5);
      kR = k < 0.5 ? 1.2 : 0.1;
      lL = 0.15;
      aL = -0.6;
      aLz = 0.6;
      aR = 0.5;
      aRz = -0.5;
      lean = -0.12;
      if (pose === 'shoot') {
        lR = 0;
        kR = 0;
        aR = -1.5;
        fR = 0;
      }
    } else if (pose === 'celebrate') {
      aL = -2.9 + Math.sin(t * 8) * 0.15;
      aR = -2.9 + Math.cos(t * 8) * 0.15;
      aLz = 0.3;
      aRz = -0.3;
      fL = fR = -0.2;
      bob = Math.abs(Math.sin(t * 6)) * 0.12;
      lL = lR = Math.sin(t * 6) * 0.1;
    } else if (pose === 'wave') {
      aR = -2.6;
      aRz = -0.4 + Math.sin(t * 8) * 0.35;
      fR = -0.4;
    } else if (pose === 'clap') {
      aL = aR = -1.2;
      aLz = -0.3 + Math.sin(t * 16) * 0.25;
      aRz = 0.3 - Math.sin(t * 16) * 0.25;
      fL = fR = -0.6;
    } else if (pose === 'sad') {
      headX = 0.45;
      aL = aR = 0.1;
    } else {
      // idle / run / talk
      lL = Math.sin(p) * 0.9 * amp;
      lR = -Math.sin(p) * 0.9 * amp;
      kL = Math.max(0, -Math.sin(p + 0.8)) * 1.3 * amp + 0.05;
      kR = Math.max(0, Math.sin(p + 0.8)) * 1.3 * amp + 0.05;
      aL = -Math.sin(p) * 0.8 * amp;
      aR = Math.sin(p) * 0.8 * amp;
      fL = fR = -0.25 - amp * 0.9;
      bob = Math.abs(Math.sin(p)) * 0.06 * amp + Math.sin(t * 2) * 0.006;
      lean = amp * 0.18;
      if (speed < 0.2) {
        aLz = 0.12 + Math.sin(t * 1.8) * 0.02;
        aRz = -0.12 - Math.sin(t * 1.8) * 0.02;
      }
      if (pose === 'talk' || a?.talk) {
        aR = -0.5 + Math.sin(t * 4) * 0.3;
        fR = -1.0 + Math.sin(t * 2.5) * 0.3;
        aL = -0.2 + Math.cos(t * 3) * 0.15;
      }
    }
    lerp(legL.current, lL);
    lerp(legR.current, lR);
    lerp(kneeL.current, kL);
    lerp(kneeR.current, kR);
    lerp(armL.current, aL, 0, aLz);
    lerp(armR.current, aR, 0, aRz);
    lerp(foreL.current, fL);
    lerp(foreR.current, fR);
    lerp(torso.current, lean);
    lerp(head.current, headX + (a?.talk ? Math.sin(t * 2) * 0.05 : 0), (a?.look ?? 0) + (a?.talk ? Math.sin(t * 1.3) * 0.12 : 0), 0, 6);
    if (hips.current) {
      const sitY = pose === 'sit' || pose === 'drive' || pose === 'ride' ? 0.58 : 1.0;
      hips.current.position.y += (sitY + bob - hips.current.position.y) * Math.min(1, dt * 12);
    }
    if (mouth.current) {
      const open = a?.talk ? 0.4 + Math.abs(Math.sin(t * 13)) * 1.6 + Math.abs(Math.sin(t * 7.3)) * 0.6 : 0.4;
      mouth.current.scale.y += (open - mouth.current.scale.y) * Math.min(1, dt * 20);
    }
    blink.current -= dt;
    if (eyes.current) {
      if (blink.current < 0) {
        eyes.current.scale.y = 0.1;
        if (blink.current < -0.12) blink.current = 2 + Math.random() * 3;
      } else eyes.current.scale.y = 1;
    }
  });

  const s = look.scale ?? 1;
  const cs = castShadow;
  const fem = look.female;
  return (
    <group scale={s}>
      <group ref={hips} position={[0, 1.0, 0]}>
        {/* torso */}
        <group ref={torso}>
          {/* anatomical torso (lathe profile: waist → chest → shoulders) */}
          <mesh position={[0, 0.03, 0]} castShadow={cs} material={m.torso} scale={[1, 1, fem ? 0.68 : 0.62]} geometry={fem ? TORSO_F : TORSO_M} />
          <mesh position={[fem ? 0.185 : 0.225, 0.575, 0]} material={m.shirt} castShadow={cs} scale={[1, 0.85, 0.9]}>
            <sphereGeometry args={[fem ? 0.062 : 0.088, 16, 12]} />
          </mesh>
          <mesh position={[fem ? -0.185 : -0.225, 0.575, 0]} material={m.shirt} castShadow={cs} scale={[1, 0.85, 0.9]}>
            <sphereGeometry args={[fem ? 0.062 : 0.088, 16, 12]} />
          </mesh>
          {/* neck */}
          <mesh position={[0, 0.68, 0]} material={m.skin}>
            <cylinderGeometry args={[0.05, 0.06, 0.13, 12]} />
          </mesh>
          {/* head */}
          <group ref={head} position={[0, 0.84, 0]}>
            <mesh material={m.skin} castShadow={cs} scale={[0.9, 1.08, 1]}>
              <sphereGeometry args={[0.135, 28, 22]} />
            </mesh>
            {/* jaw & chin */}
            <mesh position={[0, -0.075, 0.035]} material={m.skin} scale={[fem ? 0.78 : 0.86, 0.62, 0.9]}>
              <sphereGeometry args={[0.11, 20, 14]} />
            </mesh>
            <mesh position={[0, -0.115, 0.085]} material={m.skin} scale={[1.2, 0.8, 0.9]}>
              <sphereGeometry args={[0.035, 12, 10]} />
            </mesh>
            {/* ears */}
            <mesh position={[0.135, 0, 0]} material={m.skin} scale={[0.4, 1, 0.7]}>
              <sphereGeometry args={[0.04, 8, 8]} />
            </mesh>
            <mesh position={[-0.135, 0, 0]} material={m.skin} scale={[0.4, 1, 0.7]}>
              <sphereGeometry args={[0.04, 8, 8]} />
            </mesh>
            {/* eyes */}
            <group ref={eyes} position={[0, 0.02, 0.118]}>
              <mesh position={[0.045, 0, 0]} material={m.white} scale={[1, 0.8, 0.5]}>
                <sphereGeometry args={[0.024, 10, 8]} />
              </mesh>
              <mesh position={[-0.045, 0, 0]} material={m.white} scale={[1, 0.8, 0.5]}>
                <sphereGeometry args={[0.024, 10, 8]} />
              </mesh>
              <mesh position={[0.045, 0, 0.01]} material={m.eye}>
                <sphereGeometry args={[0.013, 8, 8]} />
              </mesh>
              <mesh position={[-0.045, 0, 0.01]} material={m.eye}>
                <sphereGeometry args={[0.013, 8, 8]} />
              </mesh>
            </group>
            {/* brows */}
            <mesh position={[0.045, 0.06, 0.122]} material={m.hair}>
              <boxGeometry args={[0.045, 0.01, 0.01]} />
            </mesh>
            <mesh position={[-0.045, 0.06, 0.122]} material={m.hair}>
              <boxGeometry args={[0.045, 0.01, 0.01]} />
            </mesh>
            {/* nose */}
            <mesh position={[0, -0.01, 0.135]} material={m.skin}>
              <coneGeometry args={[0.018, 0.05, 6]} />
            </mesh>
            {/* mouth (lip-sync) */}
            <mesh ref={mouth} position={[0, -0.07, 0.122]} material={m.lips}>
              <boxGeometry args={[0.055, 0.016, 0.012]} />
            </mesh>
            <Hair style={look.hairStyle} mat={m.hair} cs={cs} />
          </group>
          {/* arms */}
          <group ref={armL} position={[fem ? 0.22 : 0.27, 0.56, 0]}>
            <mesh position={[0, -0.14, 0]} material={look.sleeves === 'long' || fem ? (fem && !look.jacket ? m.skin : m.shirt) : m.shirt} castShadow={cs}>
              <capsuleGeometry args={[fem ? 0.042 : 0.052, 0.2, 6, 12]} />
            </mesh>
            <group ref={foreL} position={[0, -0.3, 0]}>
              <mesh position={[0, -0.13, 0]} material={look.sleeves === 'long' ? m.shirt : m.skin} castShadow={cs}>
                <capsuleGeometry args={[fem ? 0.034 : 0.042, 0.19, 6, 12]} />
              </mesh>
              <mesh position={[0, -0.29, 0]} material={m.skin} scale={[0.55, 1, 0.95]}>
                <sphereGeometry args={[0.06, 14, 10]} />
              </mesh>
              <mesh position={[0, -0.27, 0.045]} rotation={[0.5, 0, 0]} material={m.skin}>
                <capsuleGeometry args={[0.014, 0.04, 4, 8]} />
              </mesh>
            </group>
          </group>
          <group ref={armR} position={[fem ? -0.22 : -0.27, 0.56, 0]}>
            <mesh position={[0, -0.14, 0]} material={look.sleeves === 'long' || fem ? (fem && !look.jacket ? m.skin : m.shirt) : m.shirt} castShadow={cs}>
              <capsuleGeometry args={[fem ? 0.042 : 0.052, 0.2, 6, 12]} />
            </mesh>
            <group ref={foreR} position={[0, -0.3, 0]}>
              <mesh position={[0, -0.13, 0]} material={look.sleeves === 'long' ? m.shirt : m.skin} castShadow={cs}>
                <capsuleGeometry args={[fem ? 0.034 : 0.042, 0.19, 6, 12]} />
              </mesh>
              <mesh position={[0, -0.29, 0]} material={m.skin} scale={[0.55, 1, 0.95]}>
                <sphereGeometry args={[0.06, 14, 10]} />
              </mesh>
              <mesh position={[0, -0.27, 0.045]} rotation={[0.5, 0, 0]} material={m.skin}>
                <capsuleGeometry args={[0.014, 0.04, 4, 8]} />
              </mesh>
            </group>
          </group>
        </group>
        {/* shorts / skirt */}
        {fem && look.dress ? (
          <mesh position={[0, -0.12, 0]} material={m.shorts} castShadow={cs}>
            <cylinderGeometry args={[0.2, 0.3, 0.42, 16]} />
          </mesh>
        ) : (
          <mesh position={[0, -0.02, 0]} material={m.shorts} castShadow={cs} scale={[1, 1, 0.68]}>
            <cylinderGeometry args={[0.18, 0.21, 0.26, 24]} />
          </mesh>
        )}
        {/* legs */}
        {[
          [legL, kneeL, 0.1],
          [legR, kneeR, -0.1],
        ].map(([leg, knee, x], i) => (
          <group key={i} ref={leg as React.RefObject<THREE.Group>} position={[x as number, -0.05, 0]}>
            <mesh position={[0, -0.22, 0]} material={look.longPants ? m.shorts : m.skin} castShadow={cs}>
              <capsuleGeometry args={[fem ? 0.06 : 0.07, 0.28, 6, 12]} />
            </mesh>
            {!fem && !look.longPants && (
              <mesh position={[0, -0.1, 0]} material={m.shorts} castShadow={cs}>
                <cylinderGeometry args={[0.095, 0.088, 0.24, 14]} />
              </mesh>
            )}
            <group ref={knee as React.RefObject<THREE.Group>} position={[0, -0.46, 0]}>
              <mesh position={[0, -0.2, 0]} material={look.longPants ? m.shorts : m.skin} castShadow={cs}>
                <capsuleGeometry args={[fem ? 0.045 : 0.055, 0.27, 6, 12]} />
              </mesh>
              {!look.longPants && !fem && (
                <mesh position={[0, -0.33, 0]} material={m.sock}>
                  <cylinderGeometry args={[0.058, 0.058, 0.14, 12]} />
                </mesh>
              )}
              <mesh position={[0, -0.44, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.62]} material={m.shoes} castShadow={cs}>
                <capsuleGeometry args={[fem ? 0.042 : 0.056, fem ? 0.14 : 0.17, 6, 12]} />
              </mesh>
              {!fem && (
                <mesh position={[0, -0.475, 0.05]} material={m.sole}>
                  <boxGeometry args={[0.1, 0.02, 0.27]} />
                </mesh>
              )}
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

function Hair({ style, mat, cs }: { style: PersonLook['hairStyle']; mat: THREE.Material; cs: boolean }) {
  if (style === 'bald') return null;
  if (style === 'cap')
    return (
      <group>
        <mesh position={[0, 0.06, 0]} material={mat} scale={[1.05, 0.7, 1.05]}>
          <sphereGeometry args={[0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.07, 0.12]} material={mat} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.2, 0.015, 0.12]} />
        </mesh>
      </group>
    );
  if (style === 'long')
    return (
      <group>
        <mesh position={[0, 0.03, -0.01]} material={mat} scale={[1.1, 1.08, 1.12]} castShadow={cs}>
          <sphereGeometry args={[0.14, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        </mesh>
        {/* long flowing hair down the back */}
        <mesh position={[0, -0.17, -0.07]} material={mat} castShadow={cs}>
          <boxGeometry args={[0.28, 0.42, 0.1]} />
        </mesh>
        <mesh position={[0, -0.36, -0.07]} material={mat} scale={[1, 0.6, 0.6]}>
          <sphereGeometry args={[0.14, 12, 8]} />
        </mesh>
        {/* side locks framing the face */}
        <mesh position={[0.13, -0.1, 0.02]} material={mat}>
          <boxGeometry args={[0.05, 0.32, 0.12]} />
        </mesh>
        <mesh position={[-0.13, -0.1, 0.02]} material={mat}>
          <boxGeometry args={[0.05, 0.32, 0.12]} />
        </mesh>
        {/* fringe */}
        <mesh position={[0.03, 0.1, 0.1]} material={mat} rotation={[0.5, 0, -0.3]}>
          <boxGeometry args={[0.18, 0.04, 0.08]} />
        </mesh>
      </group>
    );
  return (
    <group>
      <mesh position={[0, 0.04, -0.01]} material={mat} scale={[1.06, 0.95, 1.08]} castShadow={cs}>
        <sphereGeometry args={[0.14, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
      </mesh>
      {style === 'spiky' &&
        [-0.07, -0.02, 0.03, 0.08].map((x, i) => (
          <mesh key={i} position={[x - 0.005, 0.15, 0.03 - i * 0.012]} rotation={[-0.4, 0, x * 2]} material={mat}>
            <coneGeometry args={[0.04, 0.1, 5]} />
          </mesh>
        ))}
    </group>
  );
}

/** Blob shadow for low quality settings. */
export function BlobShadow({ size = 0.6 }: { size?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
      <circleGeometry args={[size, 16]} />
      <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
    </mesh>
  );
}
