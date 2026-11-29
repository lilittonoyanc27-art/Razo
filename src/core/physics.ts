// Lightweight arcade physics: vehicles with drift, walking characters, AABB / circle collisions.
export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  h?: number; // height (for jumping on top)
}

export interface Body {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  speed: number; // signed forward speed
  onGround: boolean;
}

export const newBody = (x = 0, z = 0, heading = 0): Body => ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, heading, speed: 0, onGround: true });

export interface CarParams {
  maxSpeed: number; // m/s
  accel: number;
  brake: number;
  turn: number; // rad/s at mid speed
  grip: number; // lateral damping
  boostMul: number;
}

export interface CarInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (positive = left)
  brake: boolean;
  boost: boolean;
  handbrake?: boolean;
}

/** Arcade car with velocity vector so it can slide / drift. Returns slip amount. */
export function stepCar(b: Body, inp: CarInput, p: CarParams, dt: number, surfaceGrip = 1) {
  const fx = Math.sin(b.heading),
    fz = Math.cos(b.heading);
  let fwd = b.vx * fx + b.vz * fz;
  let lat = b.vx * fz - b.vz * fx;
  const max = p.maxSpeed * (inp.boost ? p.boostMul : 1);
  if (inp.throttle > 0) {
    if (fwd < max) fwd += p.accel * inp.throttle * (inp.boost ? 1.6 : 1) * dt * (1 - Math.max(0, fwd) / (max * 1.15));
  } else if (inp.throttle < 0) {
    if (fwd > 0.5) fwd -= p.brake * dt;
    else fwd = Math.max(-p.maxSpeed * 0.35, fwd - p.accel * 0.6 * dt);
  }
  if (inp.brake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), p.brake * 1.2 * dt);
  // rolling resistance / drag
  fwd -= fwd * (inp.throttle === 0 ? 0.6 : 0.12) * dt;
  if (fwd > max * 1.02) fwd -= (fwd - max) * 2 * dt;
  // steering scales with speed (no turning when stopped)
  const sp = Math.abs(fwd);
  const steerK = Math.min(1, sp / 8) * (1 - Math.min(0.55, sp / (p.maxSpeed * 2.2)));
  b.heading += inp.steer * p.turn * steerK * dt * Math.sign(fwd || 1) * (inp.handbrake ? 1.5 : 1);
  // lateral grip (drift when handbrake)
  const g = p.grip * surfaceGrip * (inp.handbrake ? 0.18 : 1);
  lat *= Math.exp(-g * dt);
  const nfx = Math.sin(b.heading),
    nfz = Math.cos(b.heading);
  b.vx = nfx * fwd + nfz * lat;
  b.vz = nfz * fwd - nfx * lat;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.speed = fwd;
  return Math.abs(lat);
}

/** Resolve circle (x,z,r) against boxes. Returns true if collided. */
export function collideBoxes(b: Body, r: number, boxes: AABB[], bounce = 0.3): boolean {
  let hit = false;
  for (const bx of boxes) {
    if (bx.h !== undefined && b.y >= bx.h - 0.05) continue; // standing on top
    const cx = Math.max(bx.minX, Math.min(b.x, bx.maxX));
    const cz = Math.max(bx.minZ, Math.min(b.z, bx.maxZ));
    const dx = b.x - cx,
      dz = b.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      hit = true;
      let nx: number, nz: number, d: number;
      if (d2 > 1e-6) {
        d = Math.sqrt(d2);
        nx = dx / d;
        nz = dz / d;
      } else {
        // centre inside the box: push along smallest axis
        const l = b.x - bx.minX,
          rr = bx.maxX - b.x,
          t = b.z - bx.minZ,
          bt = bx.maxZ - b.z;
        const m = Math.min(l, rr, t, bt);
        nx = m === l ? -1 : m === rr ? 1 : 0;
        nz = m === t ? -1 : m === bt ? 1 : 0;
        d = -m;
      }
      const push = r - d;
      b.x += nx * push;
      b.z += nz * push;
      const vn = b.vx * nx + b.vz * nz;
      if (vn < 0) {
        b.vx -= (1 + bounce) * vn * nx;
        b.vz -= (1 + bounce) * vn * nz;
        b.speed *= 0.5;
      }
    }
  }
  return hit;
}

/** Height of the highest box top below the body (for platforms). */
export function groundHeight(x: number, z: number, y: number, boxes: AABB[], r = 0.3) {
  let g = -1e9;
  for (const bx of boxes) {
    if (bx.h === undefined) continue;
    if (x > bx.minX - r && x < bx.maxX + r && z > bx.minZ - r && z < bx.maxZ + r && y >= bx.h - 0.35 && bx.h > g) g = bx.h;
  }
  return g;
}

export const box = (cx: number, cz: number, w: number, d: number, h?: number): AABB => ({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h });

export function angleLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
