import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { speak, type VoiceRole } from '../core/speech';
import { sfx } from '../core/audio';
import { DICT } from './dict';

// ---------- Global translation popover ----------
interface Pop {
  es: string;
  hy: string;
  x: number;
  y: number;
  role: VoiceRole;
}
let popState: Pop | null = null;
const popListeners = new Set<() => void>();
let hideTimer: number | undefined;
let hoverTimer: number | undefined;

export function showTranslation(es: string, hy: string, el?: HTMLElement | null, role: VoiceRole = 'narrator') {
  const r = el?.getBoundingClientRect();
  const x = r ? Math.min(window.innerWidth - 330, Math.max(10, r.left)) : window.innerWidth / 2 - 160;
  let y = r ? r.bottom + 8 : window.innerHeight / 2;
  if (y > window.innerHeight - 110) y = (r?.top ?? y) - 100;
  popState = { es, hy, x, y: Math.max(8, y), role };
  popListeners.forEach((l) => l());
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(hideTranslation, 6000);
}
export function hideTranslation() {
  popState = null;
  popListeners.forEach((l) => l());
}

export function TranslationPopover() {
  const [, set] = useState(0);
  useEffect(() => {
    const l = () => set((n) => n + 1);
    popListeners.add(l);
    const close = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.tr-pop') && !t.closest('.tr')) hideTranslation();
    };
    window.addEventListener('pointerdown', close);
    return () => {
      popListeners.delete(l);
      window.removeEventListener('pointerdown', close);
    };
  }, []);
  if (!popState) return null;
  const p = popState;
  return (
    <div className="tr-pop" style={{ left: p.x, top: p.y }}>
      <div className="es">
        <SpeakBtn text={p.es} role={p.role} />
        <span>{p.es}</span>
      </div>
      <div className="hy">{p.hy}</div>
    </div>
  );
}

export function SpeakIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" />
    </svg>
  );
}

export function SpeakBtn({ text, role = 'narrator', title = 'Escuchar' }: { text: string; role?: VoiceRole; title?: string }) {
  return (
    <button
      className="speak-btn"
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, role);
      }}
    >
      <SpeakIcon />
    </button>
  );
}

/** Spanish text that shows the Armenian translation on click. */
export function T({
  es,
  hy,
  role = 'narrator',
  children,
  className,
  style,
  speakBtn = false,
}: {
  es: string;
  hy?: string;
  role?: VoiceRole;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  speakBtn?: boolean;
}) {
  const tr = hy ?? DICT[es] ?? lookupLoose(es);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...style }} className={className}>
      {speakBtn && <SpeakBtn text={es} role={role} />}
      <span
        className="tr"
        onClick={(e) => {
          // Inside a button the click must press the button; translation shows on hover / long-press instead.
          if (e.currentTarget.closest('button, .menu-card, [role=button]')) return;
          e.stopPropagation();
          sfx.click();
          showTranslation(es, tr || '—', e.currentTarget, role);
        }}
        onPointerEnter={(e) => {
          const el = e.currentTarget;
          if (!el.closest('button, .menu-card, [role=button]')) return;
          clearTimeout(hoverTimer);
          hoverTimer = window.setTimeout(() => showTranslation(es, tr || '—', el, role), e.pointerType === 'mouse' ? 450 : 550);
        }}
        onPointerLeave={() => clearTimeout(hoverTimer)}
        onPointerUp={() => {
          // short tap on touch inside a button: cancel the pending long-press tooltip
          clearTimeout(hoverTimer);
        }}
      >
        {children ?? es}
      </span>
    </span>
  );
}

function lookupLoose(es: string) {
  const k = es.replace(/[¡!¿?.,:]/g, '').trim().toLowerCase();
  for (const key in DICT) if (key.replace(/[¡!¿?.,:]/g, '').trim().toLowerCase() === k) return DICT[key];
  return undefined;
}

/** Translation lookup for plain strings. */
export function hyOf(es: string) {
  return DICT[es] ?? lookupLoose(es) ?? '';
}
