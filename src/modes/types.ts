export type ScreenId =
  | 'intro'
  | 'menu'
  | 'world'
  | 'racing'
  | 'football'
  | 'millionaire'
  | 'parkour'
  | 'laser'
  | 'duel'
  | 'ruleta'
  | 'garage'
  | 'achievements'
  | 'teacher'
  | 'settings'
  | 'jetski'
  | 'moto'
  | 'sky'
  | 'escape'
  | 'treasure'
  | 'delivery'
  | 'mission'
  | 'tournament';

export interface ModeResult {
  score: number; // 0..100 normalised
  won: boolean;
  label?: string;
}

export interface ModeProps {
  onExit: () => void;
  go: (s: ScreenId, params?: Record<string, unknown>) => void;
  params?: Record<string, unknown>;
  /** Present when the mode runs inside the Súper Torneo. */
  onFinish?: (r: ModeResult) => void;
}
