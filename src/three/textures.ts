import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const k = key + (repeat ? repeat.join('x') : '');
  if (cache.has(k)) return cache.get(k)!;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  cache.set(k, t);
  return t;
}

/** Jersey back: name + big number. */
export function jerseyTexture(color: string, name: string, num: string, textColor = '#111') {
  return canvasTex(`jersey-${color}-${name}-${num}-${textColor}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    // subtle fabric stripes
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 8, h);
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px Arial Black, Arial';
    ctx.fillText(name, w / 2, 70);
    ctx.font = 'bold 150px Arial Black, Arial';
    ctx.fillText(num, w / 2, 210);
  });
}

export function plainShirt(color: string, num = '') {
  return canvasTex(`front-${color}-${num}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = 0; x < w; x += 10) ctx.fillRect(x, 0, 5, h);
    if (num) {
      ctx.fillStyle = '#111';
      ctx.font = 'bold 34px Arial Black, Arial';
      ctx.textAlign = 'center';
      ctx.fillText(num, w * 0.7, 50);
    }
  });
}

export function asphalt(repeat: [number, number] = [20, 20]) {
  return canvasTex(
    'asphalt',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#3a3c42';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        const g = 40 + Math.random() * 40;
        ctx.fillStyle = `rgb(${g},${g},${g + 4})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    },
    repeat,
  );
}

export function roadTexture(repeat: [number, number] = [1, 40], night = false) {
  return canvasTex(
    `road-${night}`,
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = night ? '#24262d' : '#3c3e45';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4000; i++) {
        const g = 45 + Math.random() * 35;
        ctx.fillStyle = `rgb(${g},${g},${g + 5})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(10, 0, 8, h);
      ctx.fillRect(w - 18, 0, 8, h);
      ctx.fillStyle = '#ffd23a';
      for (let y = 0; y < h; y += 64) ctx.fillRect(w / 2 - 4, y, 8, 36);
    },
    repeat,
  );
}

export function grassTexture(repeat: [number, number] = [30, 30], stripes = false) {
  return canvasTex(
    `grass-${stripes}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#3f8a35';
      ctx.fillRect(0, 0, w, h);
      if (stripes) {
        ctx.fillStyle = '#4c9c40';
        ctx.fillRect(0, 0, w, h / 2);
      }
      for (let i = 0; i < 6000; i++) {
        const g = 100 + Math.random() * 80;
        ctx.fillStyle = `rgba(${g * 0.4},${g},${g * 0.3},0.5)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1, 3);
      }
    },
    repeat,
  );
}

export function sandTexture(repeat: [number, number] = [20, 20]) {
  return canvasTex(
    'sand',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#e2c290';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6000; i++) {
        const g = 180 + Math.random() * 60;
        ctx.fillStyle = `rgba(${g},${g * 0.85},${g * 0.6},0.6)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    },
    repeat,
  );
}

export function buildingTexture(base: string, lit = 0.3, seed = 1) {
  return canvasTex(`bld-${base}-${lit}-${seed}`, 128, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    let s = seed;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let y = 8; y < h - 8; y += 20) {
      for (let x = 8; x < w - 8; x += 20) {
        const on = r() < lit;
        ctx.fillStyle = on ? `rgba(255,${200 + r() * 50},${120 + r() * 80},0.95)` : 'rgba(20,30,45,0.85)';
        ctx.fillRect(x, y, 12, 13);
      }
    }
  });
}

export function crowdTexture(colors = ['#ff7a00', '#ffffff', '#1a62ff', '#111']) {
  return canvasTex(
    `crowd-${colors.join()}`,
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#20232b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 6; y < h; y += 14) {
        for (let x = 0; x < w; x += 9) {
          ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
          ctx.fillRect(x + Math.random() * 3, y + 6, 7, 8);
          ctx.fillStyle = ['#f1c7a3', '#c98d63', '#8a5a3c', '#f6dcc4'][Math.floor(Math.random() * 4)];
          ctx.beginPath();
          ctx.arc(x + 4 + Math.random() * 2, y + 3, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    [6, 1],
  );
}

export function signTexture(text: string, bg = '#ff7a00', fg = '#111', w = 512, h = 128) {
  return canvasTex(`sign-${text}-${bg}-${fg}`, w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = Math.floor(h * 0.55);
    ctx.font = `bold ${size}px Arial Black, Arial`;
    while (ctx.measureText(text).width > w * 0.92 && size > 10) {
      size -= 2;
      ctx.font = `bold ${size}px Arial Black, Arial`;
    }
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

export function neonSign(text: string, color: string) {
  return canvasTex(`neon-${text}-${color}`, 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px Arial Black, Arial';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
}

export function waterTexture() {
  return canvasTex(
    'water',
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1fb6d6');
      g.addColorStop(1, '#0d8fc0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.15})`;
        ctx.lineWidth = 1 + Math.random() * 2;
        const x = Math.random() * w,
          y = Math.random() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 8, y - 4, x + 16, y);
        ctx.stroke();
      }
    },
    [40, 40],
  );
}

export function checkerTexture() {
  return canvasTex(
    'checker',
    64,
    64,
    (ctx) => {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
          ctx.fillRect(x * 8, y * 8, 8, 8);
        }
    },
    [4, 1],
  );
}

export function screenTexture(lines: string[], bg = '#0a1440', fg = '#ffffff') {
  return canvasTex(`screen-${lines.join('|')}-${bg}`, 512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#2a0b5a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Arial Black, Arial';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, h / 2 - ((lines.length - 1) * 30) + i * 64 + 18));
  });
}

/** Jersey texture that wraps around a cylinder torso: u=0 front, u=0.5 back. */
export function jerseyWrap(color: string, name: string, num: string, textColor = '#111', trim = '#111') {
  return canvasTex(`jwrap-${color}-${name}-${num}-${textColor}-${trim}`, 1024, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, color);
    g.addColorStop(0.5, color);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // side panels / trim lines (sides are at u=0.25 and u=0.75)
    ctx.fillStyle = trim;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(w * 0.25 - 10, 0, 20, h);
    ctx.fillRect(w * 0.75 - 10, 0, 20, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < w; x += 18) ctx.fillRect(x, 0, 8, h);
    // V collar at front (u=0 / u=1)
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(w - 40, 0);
    ctx.lineTo(w, 60);
    ctx.lineTo(w, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(0, 60);
    ctx.lineTo(0, 0);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    // back: name + big number
    if (name) {
      ctx.font = 'bold 70px Arial Black, Arial';
      ctx.fillText(name, w / 2, 130);
    }
    if (num) {
      ctx.font = 'bold 250px Arial Black, Arial';
      ctx.fillText(num, w / 2, 380);
      // small chest number at front-left
      ctx.font = 'bold 70px Arial Black, Arial';
      ctx.fillText(num, w * 0.92, 150);
    }
  });
}
