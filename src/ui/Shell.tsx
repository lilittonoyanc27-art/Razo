import { useEffect, useRef, useState, type ReactNode } from 'react';
import { touch, keys, isTouchDevice, keyName } from '../core/input';
import { useStore } from '../core/store';
import { sfx } from '../core/audio';
import { speak, stopSpeech } from '../core/speech';
import { T } from './T';

export function toggleFullscreen() {
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (document.fullscreenElement || d.webkitFullscreenElement) {
    (document.exitFullscreen || d.webkitExitFullscreen)?.call(document);
  } else {
    (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  }
}

const Icon = {
  back: <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />,
  pause: <path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" />,
  full: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" strokeWidth="2.2" fill="none" />,
};

export function IconBtn({ icon, onClick, title }: { icon: keyof typeof Icon; onClick: () => void; title: string }) {
  return (
    <button
      className="icon-btn"
      title={title}
      onClick={() => {
        sfx.click();
        onClick();
      }}
    >
      <svg viewBox="0 0 24 24">{Icon[icon]}</svg>
    </button>
  );
}

export function CoinChip() {
  const coins = useStore((s) => s.progress.coins);
  return (
    <span className="chip orange">
      <i className="coin-dot" /> {coins}
    </span>
  );
}

export interface ShellProps {
  title: string;
  titleHy?: string;
  onExit: () => void;
  onRestart?: () => void;
  paused: boolean;
  setPaused: (p: boolean) => void;
  children?: ReactNode;
  right?: ReactNode;
  touchButtons?: { id: keyof typeof touch; label: string }[];
  joystick?: boolean;
  hint?: string;
}

/** Shared HUD frame for every game mode: back, pause, fullscreen, coins, touch controls. */
export function GameShell({ title, titleHy, onExit, onRestart, paused, setPaused, children, right, touchButtons, joystick = true, hint }: ShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keyName(e);
      if (k === 'Escape' || k === 'p') setPaused(!paused);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, setPaused]);

  useEffect(() => {
    return () => {
      stopSpeech();
      keys.clear();
      Object.assign(touch, { x: 0, y: 0, jump: false, action: false, boost: false, brake: false, shoot: false });
    };
  }, []);

  const showTouch = isTouchDevice();
  return (
    <div className="layer">
      <div className="hud-top">
        <IconBtn icon="back" title="Salir" onClick={onExit} />
        <IconBtn icon="pause" title="Pausa" onClick={() => setPaused(true)} />
        <span className="chip title-xl" style={{ fontSize: 15 }}>
          <T es={title} hy={titleHy} />
        </span>
        <div style={{ flex: 1 }} />
        {right}
        <CoinChip />
        <IconBtn icon="full" title="Pantalla completa" onClick={toggleFullscreen} />
      </div>
      {children}
      {hint && !showTouch && <div className="fs-hint">{hint}</div>}
      {showTouch && !paused && (touchButtons || joystick) && <TouchControls buttons={touchButtons || []} joystick={joystick} />}
      {paused && (
        <div className="center-modal">
          <div className="panel glow" style={{ padding: 24, minWidth: 280, textAlign: 'center' }}>
            <h2 className="title-xl" style={{ marginTop: 0 }}>
              <T es="Juego en pausa" />
            </h2>
            <div className="col">
              <button className="btn" onClick={() => setPaused(false)}>
                <T es="Continuar" />
              </button>
              {onRestart && (
                <button
                  className="btn dark"
                  onClick={() => {
                    setPaused(false);
                    onRestart();
                  }}
                >
                  <T es="Reiniciar" />
                </button>
              )}
              <button className="btn dark" onClick={toggleFullscreen}>
                <T es="Pantalla completa" />
              </button>
              <button className="btn dark" onClick={onExit}>
                <T es="Menú principal" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TouchControls({ buttons, joystick }: { buttons: { id: keyof typeof touch; label: string }[]; joystick: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLElement>(null);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    touch.x = Math.abs(dx) > 0.15 ? dx : 0;
    touch.y = Math.abs(dy) > 0.15 ? -dy : 0;
    if (knob.current) knob.current.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
  };
  const end = () => {
    touch.x = 0;
    touch.y = 0;
    if (knob.current) knob.current.style.transform = '';
  };
  return (
    <div className="touch">
      {joystick && (
        <div
          className="joy"
          ref={ref}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            move(e);
          }}
          onPointerMove={(e) => e.buttons && move(e)}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <i ref={knob} />
        </div>
      )}
      <div className="tbtns">
        {buttons.map((b) => (
          <button
            key={b.id}
            className={`tbtn ${on[b.id] ? 'on' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              (touch as Record<string, unknown>)[b.id] = true;
              setOn((o) => ({ ...o, [b.id]: true }));
            }}
            onPointerUp={() => {
              (touch as Record<string, unknown>)[b.id] = false;
              setOn((o) => ({ ...o, [b.id]: false }));
            }}
            onPointerLeave={() => {
              (touch as Record<string, unknown>)[b.id] = false;
              setOn((o) => ({ ...o, [b.id]: false }));
            }}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    sfx.tick();
    if (n === 3) speak('Tres, dos, uno… ¡Ya!', 'commentator');
    if (n === 0) {
      sfx.whistle();
      const t = setTimeout(onDone, 500);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setN(n - 1), 900);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <div className="countdown" key={n}>
      {n === 0 ? '¡YA!' : n}
    </div>
  );
}

// ---------- Celebration: confetti + trophy + voice ----------
export function TrophySVG({ color = '#ffcc33' }: { color?: string }) {
  return (
    <svg className="trophy" viewBox="0 0 120 150">
      <defs>
        <linearGradient id="tg" x1="0" x2="1">
          <stop offset="0" stopColor="#8a5a00" />
          <stop offset=".35" stopColor={color} />
          <stop offset=".55" stopColor="#fff6c0" />
          <stop offset="1" stopColor="#a86f00" />
        </linearGradient>
      </defs>
      <path d="M20 18 C2 18 2 50 30 58" stroke="url(#tg)" strokeWidth="7" fill="none" />
      <path d="M100 18 C118 18 118 50 90 58" stroke="url(#tg)" strokeWidth="7" fill="none" />
      <path d="M22 10 H98 V40 C98 70 80 84 60 86 C40 84 22 70 22 40 Z" fill="url(#tg)" />
      <rect x="52" y="86" width="16" height="22" fill="url(#tg)" />
      <rect x="34" y="106" width="52" height="12" rx="3" fill="url(#tg)" />
      <rect x="26" y="118" width="68" height="22" rx="4" fill="#1b1d22" stroke={color} strokeWidth="2" />
      <text x="60" y="134" textAnchor="middle" fontFamily="Russo One, Arial Black" fontSize="13" fill="#ff7a00">
        RAZ 7
      </text>
      <text x="60" y="56" textAnchor="middle" fontFamily="Russo One, Arial Black" fontSize="30" fill="#7a4a00" opacity=".55">
        7
      </text>
    </svg>
  );
}

export function Celebration({ title, titleHy, subtitle, onClose, voice = '¡Enhorabuena, Raz! ¡Eres un verdadero campeón!', children }: { title: string; titleHy?: string; subtitle?: string; onClose: () => void; voice?: string; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    sfx.fanfare();
    sfx.cheer();
    speak(voice, 'commentator');
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    c.width = innerWidth;
    c.height = innerHeight;
    const cols = ['#ff7a00', '#ffcc33', '#00e5ff', '#b44dff', '#ffffff', '#2bd47d'];
    const parts = Array.from({ length: 220 }, () => ({
      x: Math.random() * c.width,
      y: -Math.random() * c.height,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 4,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      s: 6 + Math.random() * 8,
      c: cols[Math.floor(Math.random() * cols.length)],
    }));
    let raf = 0;
    const loop = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      parts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y > c.height + 20) {
          p.y = -20;
          p.x = Math.random() * c.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="celebrate">
      <canvas ref={canvas} />
      <div style={{ textAlign: 'center', position: 'relative', padding: 16 }}>
        <TrophySVG />
        <div className="logo" style={{ fontSize: 'clamp(34px,6vw,64px)' }}>
          <T es={title} hy={titleHy} />
        </div>
        {subtitle && <div className="tagline">{subtitle}</div>}
        <div style={{ margin: '8px 0 16px' }}>
          <T es={voice} />
        </div>
        {children}
        <button className="btn" onClick={onClose}>
          <T es="Continuar" />
        </button>
      </div>
    </div>
  );
}

/** Small floating message for in-game instructions. */
export function Instruction({ es, hy }: { es: string; hy?: string }) {
  return (
    <div className="hud-msg">
      <div className="instruction">
        <T es={es} hy={hy} speakBtn />
      </div>
    </div>
  );
}
