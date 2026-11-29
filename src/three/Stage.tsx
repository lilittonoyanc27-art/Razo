import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useStore, type Quality } from '../core/store';

export function qualityProps(q: Quality) {
  return {
    dpr: q === 'low' ? 0.75 : q === 'medium' ? Math.min(1.25, window.devicePixelRatio) : Math.min(2, window.devicePixelRatio),
    shadows: q !== 'low',
    antialias: q !== 'low',
    shadowSize: q === 'high' ? 2048 : 1024,
  };
}

export function GameCanvas({ children, fov = 60, far = 1500, bg = '#87b5e0' }: { children: ReactNode; fov?: number; far?: number; bg?: string }) {
  const quality = useStore((s) => s.settings.quality);
  const qp = qualityProps(quality);
  return (
    <Canvas
      key={quality}
      shadows={qp.shadows ? { type: THREE.PCFSoftShadowMap } : false}
      dpr={qp.dpr}
      gl={{ antialias: qp.antialias, powerPreference: 'high-performance' }}
      camera={{ fov, near: 0.1, far, position: [0, 5, 10] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        if (!scene.background) scene.background = new THREE.Color(bg);
        // studio-like environment map: realistic reflections on car paint, glass and metal
        const pmrem = new THREE.PMREMGenerator(gl);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.55;
      }}
      style={{ position: 'absolute', inset: 0 }}
    >
      {children}
    </Canvas>
  );
}

/** Physical sky + sun light whose shadow camera follows a target. */
export function SkyAndSun({
  time = 0.35, // 0..1 day cycle: 0.25 sunrise, 0.5 noon, 0.75 sunset
  follow,
  shadowRange = 60,
  fogNear = 80,
  fogFar = 600,
  turbidity = 6,
  showSky = true,
}: {
  time?: number | { current: number };
  follow?: { current: THREE.Object3D | null };
  shadowRange?: number;
  fogNear?: number;
  fogFar?: number;
  turbidity?: number;
  showSky?: boolean;
}) {
  const { scene } = useThree();
  const quality = useStore((s) => s.settings.quality);
  const qp = qualityProps(quality);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sky = useMemo(() => {
    const s = new Sky();
    s.scale.setScalar(4000);
    const u = s.material.uniforms;
    u.turbidity.value = turbidity;
    u.rayleigh.value = 1.6;
    u.mieCoefficient.value = 0.005;
    u.mieDirectionalG.value = 0.8;
    return s;
  }, [turbidity]);
  useEffect(() => {
    if (showSky) scene.add(sky);
    scene.fog = new THREE.Fog('#a9c6e8', fogNear, fogFar);
    return () => {
      scene.remove(sky);
      scene.fog = null;
    };
  }, [sky, showSky]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const fogCol = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const tt = typeof time === 'number' ? time : time.current;
    const ang = (tt - 0.25) * Math.PI * 2; // sunrise at 0.25
    const elev = Math.sin(ang);
    tmp.set(Math.cos(ang) * 0.6, Math.max(elev, -0.3), 0.55).normalize();
    sky.material.uniforms.sunPosition.value.copy(tmp);
    const day = THREE.MathUtils.clamp(elev * 2.2 + 0.25, 0, 1);
    if (sun.current) {
      const tgt = follow?.current?.position ?? new THREE.Vector3();
      const dir = elev > 0.02 ? tmp : tmp.clone().set(-0.3, 0.8, 0.4).normalize(); // moonlight
      sun.current.position.copy(tgt).addScaledVector(dir, 80);
      sun.current.target.position.copy(tgt);
      sun.current.target.updateMatrixWorld();
      sun.current.intensity = elev > 0.02 ? 0.4 + day * 2.4 : 0.35;
      sun.current.color.setHSL(0.1, elev < 0.25 && elev > 0 ? 0.8 : 0.25, elev > 0 ? 0.85 : 0.75);
      if (elev <= 0.02) sun.current.color.set('#8aa8ff');
    }
    if (hemi.current) hemi.current.intensity = 0.25 + day * 0.9;
    if (scene.fog instanceof THREE.Fog) {
      fogCol.setRGB(0.04 + day * 0.62, 0.05 + day * 0.73, 0.1 + day * 0.81);
      scene.fog.color.copy(fogCol);
      if (!showSky || day < 0.05) (scene.background as THREE.Color | null)?.copy?.(fogCol);
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfe6ff', '#4a4030', 0.9]} />
      <directionalLight
        ref={sun}
        castShadow={qp.shadows}
        intensity={2.4}
        shadow-mapSize-width={qp.shadowSize}
        shadow-mapSize-height={qp.shadowSize}
        shadow-camera-left={-shadowRange}
        shadow-camera-right={shadowRange}
        shadow-camera-top={shadowRange}
        shadow-camera-bottom={-shadowRange}
        shadow-camera-near={1}
        shadow-camera-far={250}
        shadow-bias={-0.0004}
      />
    </>
  );
}

/** Smooth third-person chase camera with optional mouse orbit. */
export function useChaseCamera() {
  const { camera } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  return (target: THREE.Vector3, heading: number, dist: number, height: number, dt: number, lookAhead = 2, stiffness = 6, lookHeight = 1.2) => {
    // portrait phones: pull the camera back so the subject does not fill the screen
    const portrait = Math.max(1, Math.sqrt(1 / Math.max(0.3, (camera as THREE.PerspectiveCamera).aspect || 1)));
    dist *= portrait;
    height *= 1 + (portrait - 1) * 0.6;
    const desired = new THREE.Vector3(target.x - Math.sin(heading) * dist, target.y + height, target.z - Math.cos(heading) * dist);
    const k = 1 - Math.exp(-stiffness * dt);
    if (pos.lengthSq() === 0) pos.copy(desired);
    pos.lerp(desired, k);
    camera.position.copy(pos);
    const l = new THREE.Vector3(target.x + Math.sin(heading) * lookAhead, target.y + lookHeight, target.z + Math.cos(heading) * lookAhead);
    if (look.lengthSq() === 0) look.copy(l);
    else look.lerp(l, Math.min(1, k * 2));
    camera.lookAt(look);
  };
}
