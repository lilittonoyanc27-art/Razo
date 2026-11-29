// Line-art icons for menu cards (SVG, no emoji).
const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const ICONS: Record<string, JSX.Element> = {
  world: (
    <svg viewBox="0 0 48 48" {...s}>
      <rect x="6" y="18" width="10" height="24" />
      <rect x="18" y="8" width="12" height="34" />
      <rect x="32" y="22" width="10" height="20" />
      <path d="M21 14h2M25 14h2M21 20h2M25 20h2M21 26h2M25 26h2" />
    </svg>
  ),
  car: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M6 30l4-9c1-2 3-3 5-3h16c2 0 4 1 5 3l5 9v7H6z" />
      <circle cx="14" cy="37" r="4" />
      <circle cx="34" cy="37" r="4" />
      <path d="M14 22h20" />
    </svg>
  ),
  ball: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="24" cy="24" r="17" />
      <path d="M24 14l7 5-3 8h-8l-3-8z" />
      <path d="M24 7v7M31 19l9-3M28 27l5 8M20 27l-5 8M17 19l-9-3" />
    </svg>
  ),
  million: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="24" cy="24" r="17" />
      <path d="M29 17c-2-2-9-2-9 2 0 5 10 3 10 8 0 4-7 4-10 2M24 12v4M24 32v4" />
    </svg>
  ),
  parkour: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="30" cy="9" r="4" />
      <path d="M27 15l-6 10 7 5-3 11M21 25l-8-2M28 18l8 4M6 42h36" />
    </svg>
  ),
  mission: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="20" cy="20" r="11" />
      <path d="M28 28l13 13" />
    </svg>
  ),
  laser: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="24" cy="24" r="16" />
      <circle cx="24" cy="24" r="9" />
      <circle cx="24" cy="24" r="2" />
      <path d="M24 2v8M24 38v8M2 24h8M38 24h8" />
    </svg>
  ),
  duel: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M8 40V18h8v22M20 40V8h8v32M32 40V24h8v16M4 40h40" />
    </svg>
  ),
  wheel: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="24" cy="24" r="18" />
      <path d="M24 6v36M6 24h36M11 11l26 26M37 11L11 37" />
      <circle cx="24" cy="24" r="4" />
    </svg>
  ),
  garage: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M4 20L24 6l20 14v22H4z" />
      <path d="M12 42V26h24v16M12 31h24M12 36h24" />
    </svg>
  ),
  trophy: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M14 6h20v10c0 7-4 12-10 12S14 23 14 16zM14 10H6c0 6 3 9 8 9M34 10h8c0 6-3 9-8 9M24 28v7M16 42h16M18 35h12v7H18z" />
    </svg>
  ),
  teacher: (
    <svg viewBox="0 0 48 48" {...s}>
      <rect x="6" y="8" width="36" height="24" />
      <path d="M14 40l6-8M34 40l-6-8M12 16h14M12 22h20" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="24" cy="24" r="6" />
      <path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M10 38l4-4M34 14l4-4" />
    </svg>
  ),
  jetski: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M6 30h30l6-6H20l-4-6h-6zM4 38c4 0 4-3 8-3s4 3 8 3 4-3 8-3 4 3 8 3 4-3 8-3" />
    </svg>
  ),
  moto: (
    <svg viewBox="0 0 48 48" {...s}>
      <circle cx="11" cy="32" r="7" />
      <circle cx="37" cy="32" r="7" />
      <path d="M11 32l8-12h10l8 12M24 20l-3-6h-5M29 20l5-6h5" />
    </svg>
  ),
  plane: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M4 26l16-2 10-16h5l-5 16 12-1 4-5h3l-2 8 2 8h-3l-4-5-12-1 5 16h-5L20 28 4 26z" />
    </svg>
  ),
  escape: (
    <svg viewBox="0 0 48 48" {...s}>
      <rect x="10" y="4" width="24" height="40" />
      <circle cx="28" cy="25" r="2" />
      <path d="M34 24h10M40 20l4 4-4 4" />
    </svg>
  ),
  island: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M4 40c6-6 34-6 40 0M24 36V16M24 16c-6-6-14-4-16 0M24 16c6-6 14-4 16 0M24 16c-2-6-8-9-12-8M24 16c2-6 8-9 12-8" />
    </svg>
  ),
  delivery: (
    <svg viewBox="0 0 48 48" {...s}>
      <rect x="4" y="14" width="24" height="18" />
      <path d="M28 20h8l6 6v6H28z" />
      <circle cx="12" cy="36" r="4" />
      <circle cx="34" cy="36" r="4" />
    </svg>
  ),
  tournament: (
    <svg viewBox="0 0 48 48" {...s}>
      <path d="M4 8h8v8h8M4 24h8v-8M4 32h8v8h8M4 40h8v-8M20 12v24h8M28 24h14" />
    </svg>
  ),
};
