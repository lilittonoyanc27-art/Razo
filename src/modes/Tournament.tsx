import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import type { ModeProps, ModeResult, ScreenId } from './types';
import { reward, addTrophy, unlockAchievement, addLeaderboard } from '../core/store';
import { playMusic, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { GameShell, Celebration, TrophySVG } from '../ui/Shell';
import { T } from '../ui/T';

const Racing = lazy(() => import('./Racing'));
const Football = lazy(() => import('./Football'));
const Parkour = lazy(() => import('./Parkour'));
const Laser = lazy(() => import('./Laser'));
const Duel = lazy(() => import('./Duel'));
const Millionaire = lazy(() => import('./Millionaire'));

const ROUNDS: { es: string; hy: string; C: React.LazyExoticComponent<ComponentType<ModeProps>>; params?: Record<string, unknown>; screen: ScreenId }[] = [
  { es: 'Primera ronda: carrera de coches', hy: 'Առաջին ռաունդ՝ մեքենաների մրցավազք', C: Racing, params: { track: 'ciudad', screen: 'racing' }, screen: 'racing' },
  { es: 'Segunda ronda: penaltis', hy: 'Երկրորդ ռաունդ՝ տասնմեկմետրանոցներ', C: Football, params: { fmode: 'penalties' }, screen: 'football' },
  { es: 'Tercera ronda: parkour', hy: 'Երրորդ ռաունդ՝ պարկուր', C: Parkour, screen: 'parkour' },
  { es: 'Cuarta ronda: dianas láser', hy: 'Չորրորդ ռաունդ՝ լազերային թիրախներ', C: Laser, screen: 'laser' },
  { es: 'Quinta ronda: concurso de español', hy: 'Հինգերորդ ռաունդ՝ իսպաներենի մրցույթ', C: Duel, screen: 'duel' },
  { es: 'Final: El Gran Millón', hy: 'Եզրափակիչ՝ Մեծ միլիոն', C: Millionaire, screen: 'millionaire' },
];

const RIVALS = ['Rodrigo', 'Pablo', 'Diego'];

export default function Tournament({ onExit, go }: ModeProps) {
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [table, setTable] = useState<Record<string, number>>({ 'RAZ 7': 0, Rodrigo: 0, Pablo: 0, Diego: 0 });
  const [last, setLast] = useState<Record<string, number> | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!playing) playMusic('show');
  }, [playing]);
  useEffect(() => {
    if (!playing && !finished) speak(ROUNDS[round].es, 'commentator');
  }, [round, playing]);

  const onFinish = (r: ModeResult) => {
    const pts: Record<string, number> = { 'RAZ 7': Math.round(r.score) };
    RIVALS.forEach((n, i) => (pts[n] = Math.round(35 + Math.random() * 45 + i * 3)));
    const nt = { ...table };
    Object.keys(pts).forEach((k) => (nt[k] += pts[k]));
    setTable(nt);
    setLast(pts);
    setPlaying(false);
    sfx.applause(2);
    if (round + 1 >= ROUNDS.length) {
      setFinished(true);
      const winner = Object.entries(nt).sort((a, b) => b[1] - a[1])[0][0];
      addLeaderboard('Súper Torneo', nt['RAZ 7']);
      if (winner === 'RAZ 7') {
        addTrophy('copa-oro');
        unlockAchievement('torneo');
        reward(800, 500);
      } else {
        reward(200, 150);
        speak(`El ganador del torneo es ${winner}. ¡Muy buen torneo, Raz!`, 'commentator');
      }
    } else setRound(round + 1);
  };

  if (playing) {
    const R = ROUNDS[round];
    return (
      <Suspense fallback={<div className="loading"><div className="ring" /></div>}>
        <R.C key={round} onExit={() => setPlaying(false)} go={go} onFinish={onFinish} params={{ ...(R.params || {}), screen: R.screen }} />
      </Suspense>
    );
  }

  const sorted = Object.entries(table).sort((a, b) => b[1] - a[1]);
  const razWins = finished && sorted[0][0] === 'RAZ 7';
  return (
    <div className="screen fade-in">
      <GameShell title="Súper Torneo" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
      <div className="row" style={{ gap: 30, alignItems: 'flex-start' }}>
        <div style={{ width: 140 }}>
          <TrophySVG />
        </div>
        <div style={{ flex: 1, minWidth: 280 }}>
          <h2>
            <T es="Súper Torneo" /> RAZ 7
          </h2>
          <div className="col">
            {ROUNDS.map((r, i) => (
              <div key={i} className={`card ${i === round && !finished ? 'sel' : ''}`} style={{ opacity: i < round || finished ? 0.6 : 1 }}>
                {i < round || finished ? '✓ ' : i === round ? '▶ ' : '○ '}
                <T es={r.es} hy={r.hy} />
              </div>
            ))}
          </div>
        </div>
        <div className="panel" style={{ padding: 14, minWidth: 260 }}>
          <b>
            <T es="Clasificación del torneo" />
          </b>
          <table className="t" style={{ marginTop: 8 }}>
            <tbody>
              {sorted.map(([n, p], i) => (
                <tr key={n} style={{ color: n === 'RAZ 7' ? '#ff9a3c' : undefined, fontWeight: n === 'RAZ 7' ? 900 : 400 }}>
                  <td>{i + 1}º</td>
                  <td>{n}</td>
                  <td>{p}</td>
                  <td className="muted">{last ? `+${last[n]}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!finished ? (
            <button className="btn" style={{ marginTop: 12, width: '100%' }} onClick={() => setPlaying(true)}>
              <T es="Jugar" /> · <T es="Ronda" /> {round + 1}
            </button>
          ) : (
            <button className="btn dark" style={{ marginTop: 12, width: '100%' }} onClick={onExit}>
              <T es="Volver" />
            </button>
          )}
        </div>
      </div>
      {razWins && <Celebration title="Copa de oro RAZ 7" titleHy="RAZ 7-ի ոսկե գավաթ" voice="¡Enhorabuena, Raz! ¡Eres una leyenda!" onClose={onExit} />}
    </div>
  );
}
