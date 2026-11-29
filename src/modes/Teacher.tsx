import { useState } from 'react';
import { useStore, updateTeacher, updateProgress } from '../core/store';
import { TOPICS, randomQuestion, type Question, type Topic } from '../data/questions';
import { GameShell, Celebration } from '../ui/Shell';
import { QuestionPanel } from '../ui/QuestionPanel';
import { T } from '../ui/T';
import { speak } from '../core/speech';
import type { ModeProps } from './types';

type Tab = 'config' | 'custom' | 'errors' | 'review' | 'exam' | 'versus';

export default function Teacher({ onExit }: ModeProps) {
  const t = useStore((s) => s.teacher);
  const p = useStore((s) => s.progress);
  const [tab, setTab] = useState<Tab>('config');
  const [paused, setPaused] = useState(false);
  // exam
  const [exam, setExam] = useState<{ qs: Question[]; i: number; ok: number; done: boolean } | null>(null);
  // versus (hot seat)
  const [vs, setVs] = useState<{ turn: 0 | 1; scores: [number, number]; n: number; q: Question; done: boolean } | null>(null);
  // custom form
  const blank = { q: '', qHy: '', o: ['', '', '', ''], oh: ['', '', '', ''], answer: 0, expl: '', explHy: '', topic: 'presente' as Topic, level: 2 as 1 | 2 | 3 };
  const [form, setForm] = useState(blank);

  const toggleTopic = (k: string) => updateTeacher({ topics: t.topics.includes(k) ? t.topics.filter((x) => x !== k) : [...t.topics, k] });

  const review = Object.entries(p.stats.byTopic)
    .map(([k, v]) => ({ k, rate: v.w / Math.max(1, v.c + v.w), v }))
    .filter((x) => x.v.c + x.v.w > 0)
    .sort((a, b) => b.rate - a.rate);

  const startExam = () => {
    const qs: Question[] = [];
    for (let i = 0; i < t.count; i++) qs.push(randomQuestion());
    setExam({ qs, i: 0, ok: 0, done: false });
    speak('Empieza el examen. ¡Mucha suerte!');
  };

  const grade = exam ? Math.round((exam.ok / exam.qs.length) * 100) / 10 : 0;

  return (
    <div className="screen fade-in">
      <GameShell title="Modo profesor" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
      <h2>
        <T es="Modo profesor" />
      </h2>
      <div className="tabs">
        {(
          [
            ['config', 'Configuración'],
            ['custom', 'Añadir pregunta'],
            ['errors', 'Errores del alumno'],
            ['review', 'Temas para repasar'],
            ['exam', 'Nota final'],
            ['versus', 'Alumno contra profesor'],
          ] as [Tab, string][]
        ).map(([id, es]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <T es={es} />
          </button>
        ))}
      </div>

      {tab === 'config' && (
        <div className="col" style={{ maxWidth: 900 }}>
          <b>
            <T es="Temas" /> <span className="muted">({t.topics.length ? t.topics.length : 'todos / բոլորը'})</span>
          </b>
          <div className="row">
            {(Object.keys(TOPICS) as Topic[]).map((k) => (
              <label key={k} className="chip" style={{ cursor: 'pointer', borderColor: t.topics.includes(k) ? '#ff7a00' : undefined }}>
                <input type="checkbox" checked={t.topics.includes(k)} onChange={() => toggleTopic(k)} /> <T es={TOPICS[k].es} hy={TOPICS[k].hy} />
              </label>
            ))}
            {t.topics.length > 0 && (
              <button className="btn small dark" onClick={() => updateTeacher({ topics: [] })}>
                Todos
              </button>
            )}
          </div>
          <div className="row" style={{ gap: 20, marginTop: 10 }}>
            <label className="field">
              <T es="Nivel" />
              <select value={t.level} onChange={(e) => updateTeacher({ level: e.target.value as 'A1' | 'A2' })}>
                <option value="A1">A1</option>
                <option value="A2">A2</option>
              </select>
            </label>
            <label className="field">
              <T es="Número de preguntas" />
              <input type="number" min={3} max={50} value={t.count} onChange={(e) => updateTeacher({ count: Math.max(3, Math.min(50, +e.target.value || 10)) })} />
            </label>
            <label className="chip">
              <input type="checkbox" checked={t.timer} onChange={(e) => updateTeacher({ timer: e.target.checked })} /> <T es="Temporizador" />
            </label>
            <label className="chip">
              <input type="checkbox" checked={t.hints} onChange={(e) => updateTeacher({ hints: e.target.checked })} /> <T es="Pistas" />
            </label>
          </div>
          <p className="muted">
            <T es="Esta configuración se aplica a todos los juegos." hy="Այս կարգավորումները կիրառվում են բոլոր խաղերում։" />
          </p>
        </div>
      )}

      {tab === 'custom' && (
        <div className="col" style={{ maxWidth: 720 }}>
          <label className="field">
            Pregunta (es)
            <input type="text" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="Ayer yo ___ al cine." />
          </label>
          <label className="field">
            Հարց (hy)
            <input type="text" value={form.qHy} onChange={(e) => setForm({ ...form, qHy: e.target.value })} />
          </label>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="row">
              <input type="radio" name="ans" checked={form.answer === i} onChange={() => setForm({ ...form, answer: i })} title="Respuesta correcta" />
              <input type="text" style={{ flex: 1 }} placeholder={`Opción ${'ABCD'[i]} (es)`} value={form.o[i]} onChange={(e) => setForm({ ...form, o: form.o.map((x, k) => (k === i ? e.target.value : x)) })} />
              <input type="text" style={{ flex: 1 }} placeholder="(hy)" value={form.oh[i]} onChange={(e) => setForm({ ...form, oh: form.oh.map((x, k) => (k === i ? e.target.value : x)) })} />
            </div>
          ))}
          <label className="field">
            Explicación (es)
            <input type="text" value={form.expl} onChange={(e) => setForm({ ...form, expl: e.target.value })} />
          </label>
          <label className="field">
            Բացատրություն (hy)
            <input type="text" value={form.explHy} onChange={(e) => setForm({ ...form, explHy: e.target.value })} />
          </label>
          <label className="field">
            Tema
            <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value as Topic })}>
              {(Object.keys(TOPICS) as Topic[]).map((k) => (
                <option key={k} value={k}>
                  {TOPICS[k].es}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn"
            disabled={!form.q || form.o.some((x) => !x)}
            onClick={() => {
              const q: Question = { id: `c-${Date.now()}`, topic: form.topic, level: form.level, q: form.q, qHy: form.qHy || form.q, options: form.o, optionsHy: form.oh.map((x, i) => x || form.o[i]), answer: form.answer, expl: form.expl || `Respuesta correcta: ${form.o[form.answer]}`, explHy: form.explHy || form.expl, hint: 'Pregunta del profesor.', hintHy: 'Ուսուցչի հարց։' };
              updateTeacher({ custom: [...t.custom, q] });
              setForm(blank);
              speak('Pregunta añadida.');
            }}
          >
            <T es="Añadir pregunta" />
          </button>
          <h3>Preguntas del profesor ({t.custom.length})</h3>
          {t.custom.map((q) => (
            <div key={q.id} className="card row" style={{ justifyContent: 'space-between' }}>
              <span>
                {q.q} → <b>{q.options[q.answer]}</b>
              </span>
              <button className="btn small dark" onClick={() => updateTeacher({ custom: t.custom.filter((x) => x.id !== q.id) })}>
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'errors' && (
        <>
          <div className="row" style={{ justifyContent: 'space-between', maxWidth: 900 }}>
            <span className="muted">
              {p.mistakes.length} errores · ✓ {p.stats.correct}/{p.stats.answered}
            </span>
            <button className="btn small dark" onClick={() => updateProgress(() => ({ mistakes: [] }))}>
              Borrar lista
            </button>
          </div>
          <table className="t" style={{ maxWidth: 900 }}>
            <thead>
              <tr>
                <th>Pregunta</th>
                <th>Respuesta del alumno</th>
                <th>
                  <T es="Respuesta correcta" />
                </th>
                <th>Tema</th>
                <th>Juego</th>
              </tr>
            </thead>
            <tbody>
              {[...p.mistakes].reverse().slice(0, 80).map((m, i) => (
                <tr key={i}>
                  <td>{m.q}</td>
                  <td style={{ color: '#ff8a95' }}>{m.given}</td>
                  <td style={{ color: '#5dffad' }}>{m.correct}</td>
                  <td>{TOPICS[m.topic as Topic]?.es || m.topic}</td>
                  <td>{m.mode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === 'review' && (
        <div className="col" style={{ maxWidth: 720 }}>
          {review.length === 0 && <p className="muted">Todavía no hay datos. / Դեռ տվյալներ չկան։</p>}
          {review.map((r) => (
            <div key={r.k} className="card">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>
                  <T es={TOPICS[r.k as Topic]?.es || r.k} hy={TOPICS[r.k as Topic]?.hy} />
                </b>
                <span style={{ color: r.rate > 0.4 ? '#ff8a95' : r.rate > 0.2 ? '#ffcf70' : '#5dffad' }}>{Math.round(r.rate * 100)}% errores</span>
              </div>
              <div className="bar" style={{ marginTop: 6 }}>
                <i style={{ width: `${(1 - r.rate) * 100}%` }} />
              </div>
              {r.rate > 0.3 && (
                <button className="btn small" style={{ marginTop: 6 }} onClick={() => updateTeacher({ topics: [r.k] })}>
                  Practicar solo este tema / Պարապել միայն այս թեման
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'exam' && (
        <div className="col" style={{ alignItems: 'center' }}>
          {!exam && (
            <button className="btn" onClick={startExam}>
              <T es="Empezar" /> · {t.count} preguntas · {t.level}
            </button>
          )}
          {exam && !exam.done && (
            <QuestionPanel
              key={exam.i}
              q={exam.qs[exam.i]}
              mode="examen"
              title={`${exam.i + 1}/${exam.qs.length}`}
              timer={t.timer ? 30 : 0}
              onNext={(ok) => {
                const nok = exam.ok + (ok ? 1 : 0);
                if (exam.i + 1 >= exam.qs.length) {
                  setExam({ ...exam, ok: nok, done: true });
                  speak(`Tu nota final es ${Math.round((nok / exam.qs.length) * 100) / 10} sobre diez.`);
                } else setExam({ ...exam, ok: nok, i: exam.i + 1 });
              }}
            />
          )}
          {exam?.done && (
            <div className="panel glow" style={{ padding: 22, textAlign: 'center' }}>
              <div className="muted">
                <T es="Nota final" />
              </div>
              <div className="logo" style={{ fontSize: 80 }}>
                {grade}
                <span style={{ fontSize: 30 }}>/10</span>
              </div>
              <div>
                ✓ {exam.ok} / {exam.qs.length}
              </div>
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setExam(null)}>
                <T es="Otra vez" />
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'versus' && (
        <div className="col" style={{ alignItems: 'center' }}>
          {!vs && (
            <>
              <p className="muted" style={{ maxWidth: 560, textAlign: 'center' }}>
                <T es="Dos jugadores en el mismo dispositivo: el alumno y el profesor responden por turnos. 10 preguntas en total." hy="Երկու խաղացող նույն սարքում․ աշակերտն ու ուսուցիչը հերթով են պատասխանում։ Ընդամենը 10 հարց։" />
              </p>
              <button className="btn" onClick={() => setVs({ turn: 0, scores: [0, 0], n: 0, q: randomQuestion(), done: false })}>
                <T es="Empezar" />
              </button>
            </>
          )}
          {vs && !vs.done && (
            <>
              <div className="row">
                <span className="chip" style={{ color: vs.turn === 0 ? '#ff9a3c' : undefined }}>
                  <T es="Alumno" /> (RAZ): {vs.scores[0]}
                </span>
                <span className="chip" style={{ color: vs.turn === 1 ? '#7ff3ff' : undefined }}>
                  <T es="Profesor" />: {vs.scores[1]}
                </span>
                <span className="chip">{vs.n + 1}/10</span>
              </div>
              <div className="instruction">
                <T es="Turno de" /> {vs.turn === 0 ? 'RAZ' : 'Profesor / Ուսուցիչ'}
              </div>
              <QuestionPanel
                key={vs.n}
                q={vs.q}
                mode="versus"
                timer={t.timer ? 25 : 0}
                onNext={(ok) => {
                  const sc: [number, number] = [...vs.scores] as [number, number];
                  if (ok) sc[vs.turn]++;
                  if (vs.n + 1 >= 10) {
                    setVs({ ...vs, scores: sc, done: true });
                    speak(sc[0] > sc[1] ? '¡Gana el alumno! ¡Enhorabuena, Raz!' : sc[0] === sc[1] ? '¡Empate!' : '¡Gana el profesor! ¡La próxima vez, Raz!');
                  } else setVs({ turn: vs.turn === 0 ? 1 : 0, scores: sc, n: vs.n + 1, q: randomQuestion(), done: false });
                }}
              />
            </>
          )}
          {vs?.done && (
            <div className="panel glow" style={{ padding: 22, textAlign: 'center' }}>
              <div className="title-xl" style={{ fontSize: 34 }}>
                RAZ {vs.scores[0]} — {vs.scores[1]} <T es="Profesor" />
              </div>
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setVs(null)}>
                <T es="Otra vez" />
              </button>
            </div>
          )}
          {vs?.done && vs.scores[0] > vs.scores[1] && <Celebration title="¡Gana Raz!" onClose={() => setVs(null)} />}
        </div>
      )}
    </div>
  );
}
