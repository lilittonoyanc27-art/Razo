import { useState } from 'react';
import { useStore, rankOf, levelOf, RANKS, DAILY_POOL } from '../core/store';
import { TOPICS, type Topic } from '../data/questions';
import { GameShell, TrophySVG } from '../ui/Shell';
import { T } from '../ui/T';
import type { ModeProps } from './types';

export const ACHIEVEMENTS: Record<string, { es: string; hy: string }> = {
  conductor: { es: 'Primer viaje en coche', hy: 'Առաջին ուղևորությունը մեքենայով' },
  detective: { es: 'Detective: misterio resuelto', hy: 'Խուզարկու․ առեղծվածը բացահայտված է' },
  secreto: { es: 'Explorador de lugares secretos', hy: 'Գաղտնի վայրերի հետազոտող' },
  volador: { es: '¡Gran salto!', hy: 'Մեծ ցատկ' },
  'campeon-carreras': { es: 'Campeón de carreras', hy: 'Մրցարշավների չեմպիոն' },
  'campeon-futbol': { es: 'Campeón de fútbol', hy: 'Ֆուտբոլի չեմպիոն' },
  millonario: { es: 'Millonario virtual', hy: 'Վիրտուալ միլիոնատեր' },
  duelista: { es: 'Ganador del duelo', hy: 'Մենամարտի հաղթող' },
  sabio50: { es: '50 respuestas correctas', hy: '50 ճիշտ պատասխան' },
  piloto: { es: 'Piloto del cielo', hy: 'Երկնքի օդաչու' },
  escapista: { es: 'Maestro del Escape Room', hy: 'Փախուստի սենյակի վարպետ' },
  pirata: { es: 'Buscador de tesoros', hy: 'Գանձ որոնող' },
  torneo: { es: 'Campeón del Súper Torneo', hy: 'Սուպեր մրցաշարի չեմպիոն' },
};

export default function Achievements({ onExit }: ModeProps) {
  const p = useStore((s) => s.progress);
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState<'logros' | 'records' | 'tabla' | 'stats'>('logros');
  const r = rankOf(p.xp);
  return (
    <div className="screen fade-in">
      <GameShell title="Mis logros" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
      <div className="row" style={{ alignItems: 'center', gap: 20 }}>
        <div style={{ width: 90 }}>
          <TrophySVG />
        </div>
        <div>
          <h2 style={{ margin: 0 }}>
            <T es={r.rank.es} hy={r.rank.hy} />
          </h2>
          <div className="muted">
            <T es="Nivel" /> {levelOf(p.xp)} · {p.xp} XP · <i className="coin-dot" /> {p.coins}
          </div>
          <div className="bar orange" style={{ width: 260, marginTop: 6 }}>
            <i style={{ width: `${r.pct * 100}%` }} />
          </div>
          {r.next && <div className="muted" style={{ fontSize: 12 }}>→ {r.next.es} ({r.next.xp} XP)</div>}
        </div>
      </div>
      <div className="row" style={{ margin: '12px 0' }}>
        {RANKS.map((k, i) => (
          <span key={k.es} className="chip" style={{ opacity: i <= r.index ? 1 : 0.4, color: i === r.index ? '#ff9a3c' : undefined }}>
            {i + 1}. <T es={k.es} hy={k.hy} />
          </span>
        ))}
      </div>
      <div className="tabs">
        {(
          [
            ['logros', 'Logros'],
            ['records', 'Récords personales'],
            ['tabla', 'Tabla de clasificación'],
            ['stats', 'Estadísticas'],
          ] as const
        ).map(([id, es]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <T es={es} hy={es === 'Estadísticas' ? 'Վիճակագրություն' : undefined} />
          </button>
        ))}
      </div>
      {tab === 'logros' && (
        <>
          <h3>
            <T es="Trofeos" /> ({p.trophies.length})
          </h3>
          <div className="row">
            {p.trophies.length === 0 && <span className="muted">— ¡Gana competiciones para conseguir trofeos! —</span>}
            {p.trophies.map((t) => (
              <span key={t} className="chip" style={{ color: '#ffcc33' }}>
                🏆 {t}
              </span>
            ))}
          </div>
          <h3>
            <T es="Medallas" /> ({p.medals.length})
          </h3>
          <div className="row">
            {p.medals.slice(-30).map((m, i) => (
              <span key={i} className="chip">
                🥇 {m}
              </span>
            ))}
          </div>
          <h3>
            <T es="Logros" />
          </h3>
          <div className="grid-cards">
            {Object.entries(ACHIEVEMENTS).map(([id, a]) => (
              <div key={id} className={`card ${p.achievements.includes(id) ? 'sel' : ''}`} style={{ opacity: p.achievements.includes(id) ? 1 : 0.45 }}>
                {p.achievements.includes(id) ? '✓ ' : '🔒 '}
                <T es={a.es} hy={a.hy} />
              </div>
            ))}
          </div>
          <h3>
            <T es="Retos del día" />
          </h3>
          <div className="row">
            {p.daily.tasks.map((t) => {
              const d = DAILY_POOL.find((x) => x.id === t.id)!;
              return (
                <span key={t.id} className="chip" style={{ opacity: t.done ? 0.6 : 1 }}>
                  {t.done ? '✓' : '○'} <T es={d.es} hy={d.hy} />
                </span>
              );
            })}
          </div>
        </>
      )}
      {tab === 'records' && (
        <table className="t">
          <tbody>
            {Object.entries(p.records).map(([k, v]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>
                  <b>{v}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tab === 'tabla' && (
        <table className="t">
          <thead>
            <tr>
              <th>#</th>
              <th>Modo</th>
              <th>
                <T es="Puntuación" />
              </th>
              <th>Fecha</th>
            </tr>
          </thead>
          <tbody>
            {p.leaderboard.slice(0, 40).map((e, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{e.mode}</td>
                <td>{e.score}</td>
                <td>{new Date(e.at).toLocaleDateString('es-ES')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tab === 'stats' && (
        <>
          <p>
            <T es="Respuestas" hy="Պատասխաններ" />: {p.stats.answered} · ✓ {p.stats.correct} · {p.stats.answered ? Math.round((p.stats.correct / p.stats.answered) * 100) : 0}%
          </p>
          <table className="t">
            <tbody>
              {Object.entries(p.stats.byTopic).map(([t, v]) => (
                <tr key={t}>
                  <td>
                    <T es={TOPICS[t as Topic]?.es || t} hy={TOPICS[t as Topic]?.hy} />
                  </td>
                  <td>✓ {v.c}</td>
                  <td>✗ {v.w}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
