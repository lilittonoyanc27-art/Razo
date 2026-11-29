import { input, pressed, touchPressed, consumeMouse } from '../core/input';
import { angleLerp, collideBoxes, groundHeight, type AABB, type Body } from '../core/physics';
import { sfx } from '../core/audio';
import type { AnimState } from './Person';

export interface WalkOpts {
  walk?: number;
  run?: number;
  jump?: number;
  gravity?: number;
  boxes?: AABB[];
  radius?: number;
  floor?: (x: number, z: number) => number; // terrain height
}

/** Third-person character movement relative to the camera yaw. Returns horizontal speed. */
export function stepWalker(b: Body, cam: { yaw: number }, anim: AnimState, dt: number, o: WalkOpts = {}) {
  const ix = input.x,
    iy = input.y;
  const len = Math.min(1, Math.hypot(ix, iy));
  const run = input.boost || len > 0.95;
  const maxV = (run ? o.run ?? 8 : o.walk ?? 4.2) * len;
  // camera-relative direction: forward (sin yaw, cos yaw), right (-cos yaw, sin yaw)
  const fx = Math.sin(cam.yaw),
    fz = Math.cos(cam.yaw);
  const rx = -Math.cos(cam.yaw),
    rz = Math.sin(cam.yaw);
  let dx = fx * iy + rx * ix,
    dz = fz * iy + rz * ix;
  const dl = Math.hypot(dx, dz);
  if (dl > 0.01) {
    dx /= dl;
    dz /= dl;
    b.heading = angleLerp(b.heading, Math.atan2(dx, dz), Math.min(1, dt * 12));
  }
  const k = Math.min(1, dt * (b.onGround ? 10 : 2.5));
  b.vx += (dx * maxV - b.vx) * k;
  b.vz += (dz * maxV - b.vz) * k;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  // jump & gravity
  const g = o.gravity ?? 20;
  const floorH = Math.max(o.floor ? o.floor(b.x, b.z) : 0, o.boxes ? groundHeight(b.x, b.z, b.y, o.boxes, o.radius ?? 0.35) : -1e9);
  if (b.onGround && (pressed(' ') || touchPressed('jump'))) {
    b.vy = o.jump ?? 7.5;
    b.onGround = false;
    sfx.jump();
  }
  b.vy -= g * dt;
  b.y += b.vy * dt;
  if (b.y <= floorH) {
    if (!b.onGround && b.vy < -3) anim.t = 0;
    b.y = floorH;
    b.vy = 0;
    b.onGround = true;
  } else if (b.y > floorH + 0.05) b.onGround = false;
  if (o.boxes) collideBoxes(b, o.radius ?? 0.35, o.boxes, 0);
  const sp = Math.hypot(b.vx, b.vz);
  anim.speed = sp;
  anim.air = !b.onGround;
  if (anim.pose !== 'idle' && anim.pose !== 'run' && sp > 0.5) anim.pose = 'run';
  if ((anim.pose === 'kick' || anim.pose === 'wave') && anim.t > 0.6) anim.pose = 'idle';
  return sp;
}

/** Camera yaw follow: mouse drag rotates, otherwise slowly aligns behind movement. */
export function updateCamYaw(cam: { yaw: number; pitch: number }, heading: number, moving: boolean, dt: number, autoFollow = 1.6) {
  const m = consumeMouse();
  cam.yaw -= m.dx * 0.005;
  cam.pitch = Math.max(-0.2, Math.min(0.9, cam.pitch + m.dy * 0.003));
  if (moving && Math.abs(m.dx) < 0.5) cam.yaw = angleLerp(cam.yaw, heading, Math.min(1, dt * autoFollow * 0.6));
}
