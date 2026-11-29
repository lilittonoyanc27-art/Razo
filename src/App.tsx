import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import type { ModeProps, ScreenId } from './modes/types';
import { TranslationPopover, T } from './ui/T';
import { MainMenu } from './modes/MainMenu';
import { Intro } from './modes/Intro';
import { applyVolumes, playMusic, ambient } from './core/audio';
import { useStore } from './core/store';
import { stopSpeech } from './core/speech';
import { clearPressed } from './core/input';

// Game modes are loaded on demand (code-splitting).
const MODES: Partial<Record<ScreenId, React.LazyExoticComponent<ComponentType<ModeProps>>>> = {
  world: lazy(() => import('./modes/OpenWorld')),
  delivery: lazy(() => import('./modes/OpenWorld')),
  mission: lazy(() => import('./modes/OpenWorld')),
  racing: lazy(() => import('./modes/Racing')),
  moto: lazy(() => import('./modes/Racing')),
  jetski: lazy(() => import('./modes/Racing')),
  football: lazy(() => import('./modes/Football')),
  millionaire: lazy(() => import('./modes/Millionaire')),
  parkour: lazy(() => import('./modes/Parkour')),
  laser: lazy(() => import('./modes/Laser')),
  duel: lazy(() => import('./modes/Duel')),
  ruleta: lazy(() => import('./modes/Ruleta')),
  garage: lazy(() => import('./modes/Garage')),
  achievements: lazy(() => import('./modes/Achievements')),
  teacher: lazy(() => import('./modes/Teacher')),
  settings: lazy(() => import('./modes/Settings')),
  sky: lazy(() => import('./modes/SkyAdventure')),
  escape: lazy(() => import('./modes/EscapeRoom')),
  treasure: lazy(() => import('./modes/TreasureIsland')),
  tournament: lazy(() => import('./modes/Tournament')),
};

function Loading() {
  return (
    <div className="loading">
      <div style={{ textAlign: 'center' }}>
        <div className="logo" style={{ fontSize: 64 }}>
          RAZ <span>7</span>
        </div>
        <div className="ring" style={{ margin: '20px auto' }} />
        <T es="Cargando…" />
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<{ id: ScreenId; params?: Record<string, unknown>; key: number }>({ id: 'intro', key: 0 });
  const [wipe, setWipe] = useState(0);
  const settings = useStore((s) => s.settings);

  useEffect(() => applyVolumes(), [settings]);

  const go = (id: ScreenId, params?: Record<string, unknown>) => {
    stopSpeech();
    clearPressed();
    ambient(null);
    setWipe((w) => w + 1);
    setTimeout(() => setScreen((s) => ({ id, params, key: s.key + 1 })), 280);
  };

  useEffect(() => {
    if (screen.id === 'menu') playMusic('menu');
  }, [screen.id]);

  const Mode = MODES[screen.id];
  return (
    <div className="app">
      {screen.id === 'intro' && <Intro onStart={() => go('menu')} />}
      {screen.id === 'menu' && <MainMenu go={go} />}
      {Mode && (
        <Suspense fallback={<Loading />}>
          <Mode key={screen.key} onExit={() => go('menu')} go={go} params={{ ...(screen.params || {}), screen: screen.id }} />
        </Suspense>
      )}
      {wipe > 0 && <div key={wipe} className="wipe" />}
      <TranslationPopover />
    </div>
  );
}
