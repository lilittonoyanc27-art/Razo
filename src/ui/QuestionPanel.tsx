import { useEffect, useRef, useState } from 'react';
import type { Question } from '../data/questions';
import { TOPICS, randomQuestion } from '../data/questions';
import { speak, repeatLast, autoSay, type VoiceRole } from '../core/speech';
import { sfx } from '../core/audio';
import { recordAnswer, useStore } from '../core/store';
import { SpeakBtn, T } from './T';

export const PRAISE = [
  { es: '¡Correcto!', hy: 'Ճիշտ է։' },
  { es: '¡Excelente!', hy: 'Գերազանց է։' },
  { es: '¡Muy bien!', hy: 'Շատ լավ է։' },
  { es: '¡Perfecto!', hy: 'Կատարյալ է։' },
  { es: '¡Genial!', hy: 'Հիանալի է։' },
];
export const ENCOURAGE = [
  { es: '¡Casi lo tienes!', hy: 'Համարյա ստացվեց։' },
  { es: '¡No pasa nada, inténtalo otra vez!', hy: 'Ոչինչ, նորից փորձիր։' },
  { es: '¡Tú puedes, Raz!', hy: 'Դու կարող ես, Ռազ։' },
  { es: '¡Cada error te ayuda a mejorar!', hy: 'Ամեն սխալ օգնում է քեզ լավանալ։' },
  { es: '¡Vamos, campeón!', hy: 'Առաջ, չեմպիոն։' },
];
export const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

const LETTERS = ['A', 'B', 'C', 'D'];

export interface QuestionPanelProps {
  q: Question;
  mode: string;
  role?: VoiceRole;
  title?: string;
  titleHy?: string;
  onAnswer?: (correct: boolean, index: number) => void;
  onNext: (correct: boolean) => void;
  timer?: number; // seconds, 0 = none
  retry?: boolean;
  removed?: number[];
  className?: string;
  optClass?: string;
  hideNext?: boolean;
  confirm?: boolean; // ask «¿Es tu respuesta definitiva?»
  noHint?: boolean;
  extraHint?: boolean;
}

export function QuestionPanel({ q, mode, role = 'narrator', title, titleHy, onAnswer, onNext, timer = 0, retry = false, removed = [], className = '', optClass = '', hideNext, confirm, noHint, extraHint }: QuestionPanelProps) {
  const teacher = useStore((s) => s.teacher);
  const [chosen, setChosen] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [wrongTried, setWrongTried] = useState<number[]>([]);
  const [showHy, setShowHy] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showExpl, setShowExpl] = useState(false);
  const [msg, setMsg] = useState<{ es: string; hy: string } | null>(null);
  const useTimer = timer > 0 && teacher.timer;
  const [left, setLeft] = useState(timer);
  const done = chosen !== null && (chosen === q.answer || !retry || wrongTried.length >= 2);
  const firstTry = useRef(true);

  useEffect(() => {
    setChosen(null);
    setPending(null);
    setWrongTried([]);
    setShowHy(false);
    setShowHint(false);
    setShowExpl(false);
    setMsg(null);
    setLeft(timer);
    firstTry.current = true;
    const t = setTimeout(() => {
      if (q.audio) speak(q.audio, role);
      else autoSay(q.q, role);
    }, 250);
    return () => clearTimeout(t);
  }, [q.id, q.q]);

  useEffect(() => {
    if (!useTimer || done) return;
    if (left <= 0) {
      choose(-1);
      return;
    }
    const t = setTimeout(() => {
      setLeft((l) => l - 1);
      if (left <= 5) sfx.tick();
    }, 1000);
    return () => clearTimeout(t);
  }, [left, useTimer, done]);

  function choose(i: number) {
    if (done) return;
    if (confirm && pending !== i && i >= 0) {
      setPending(i);
      speak(pickOne(['¿Es tu respuesta definitiva?', '¿Estás seguro, Raz?']), role);
      return;
    }
    setPending(null);
    const ok = i === q.answer;
    if (firstTry.current) recordAnswer(q, i >= 0 ? q.options[i] : '—', ok, mode);
    firstTry.current = false;
    setChosen(i);
    if (ok) {
      sfx.correct();
      const p = pickOne(PRAISE);
      setMsg(p);
      speak(p.es, role);
    } else {
      sfx.wrong();
      const e = pickOne(ENCOURAGE);
      setMsg(e);
      setWrongTried((w) => [...w, i]);
      if (!retry || wrongTried.length >= 1) {
        setShowExpl(true);
        speak(`${e.es} La respuesta correcta es: ${q.options[q.answer]}`, role);
      } else speak(e.es, role);
    }
    onAnswer?.(ok, i);
  }

  const optState = (i: number) => {
    if (removed.includes(i)) return 'removed';
    if (pending === i) return 'selected';
    if (chosen === null) return '';
    if (i === q.answer && done) return 'correct';
    if (wrongTried.includes(i)) return 'wrong';
    return '';
  };

  return (
    <div className={`panel glow qpanel fade-in ${className}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row">
          {title && <T es={title} hy={titleHy} className="badge" />}
          <span className="badge" style={{ background: 'rgba(0,229,255,.15)', color: '#7ff3ff' }}>
            <T es={TOPICS[q.topic].es} hy={TOPICS[q.topic].hy} />
          </span>
        </div>
        {useTimer && !done && (
          <span className="chip" style={{ color: left <= 5 ? '#ff7b88' : undefined }}>
            ⏱ {left}s
          </span>
        )}
      </div>
      <div className="qtext">
        <SpeakBtn text={q.audio || q.q} role={role} />
        <div>
          <T es={q.q} hy={q.qHy} role={role} />
          {showHy && <div style={{ fontSize: 15, color: '#c9cbd6', fontWeight: 500, marginTop: 4 }}>{q.qHy}</div>}
          {q.audio && done && <div style={{ fontSize: 15, color: '#ffcf70', marginTop: 4 }}>«{q.audio}»</div>}
        </div>
      </div>
      <div className="opts">
        {q.options.map((o, i) => (
          <button key={i} className={`opt ${optClass} ${optState(i)}`} disabled={done || wrongTried.includes(i)} onClick={() => choose(i)}>
            <span className="letter">{LETTERS[i]}</span>
            <span style={{ flex: 1 }}>
              {o}
              {showHy && <span className="opt-hy">{q.optionsHy[i]}</span>}
            </span>
            <span
              className="speak-btn"
              role="button"
              title="Escuchar"
              onClick={(e) => {
                e.stopPropagation();
                speak(o, role);
              }}
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" />
              </svg>
            </span>
          </button>
        ))}
      </div>
      {pending !== null && (
        <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
          <T es="¿Es tu respuesta definitiva?" role={role} />
          <button className="btn small" onClick={() => choose(pending)}>
            <T es="Sí, definitiva" />
          </button>
          <button className="btn small dark" onClick={() => setPending(null)}>
            <T es="No, espera" />
          </button>
        </div>
      )}
      {msg && (
        <div className={`qfeedback ${chosen === q.answer ? 'ok' : 'bad'}`}>
          <b>
            <T es={msg.es} hy={msg.hy} />
          </b>
          {done && chosen !== q.answer && (
            <div style={{ marginTop: 4 }}>
              <T es="Respuesta correcta" />: <b style={{ color: '#5dffad' }}>{q.options[q.answer]}</b> <span className="muted">({q.optionsHy[q.answer]})</span>
            </div>
          )}
          {!done && retry && <div className="muted">Elige otra respuesta. / Ընտրիր մեկ այլ պատասխան։</div>}
        </div>
      )}
      {(showHint || extraHint) && (
        <div className="qfeedback">
          <b>
            <T es="Pista" />:
          </b>{' '}
          <T es={q.hint} hy={q.hintHy} speakBtn />
          <div className="hy">{q.hintHy}</div>
        </div>
      )}
      {showExpl && (
        <div className="qfeedback">
          <T es={q.expl} hy={q.explHy} speakBtn />
          <div className="hy">{q.explHy}</div>
        </div>
      )}
      <div className="qtools">
        {teacher.hints && !noHint && (
          <button
            className="btn small dark"
            onClick={() => {
              setShowHint(true);
              speak(q.hint, role);
            }}
          >
            💡 <T es="Pista" />
          </button>
        )}
        <button className="btn small dark" onClick={() => setShowHy((v) => !v)}>
          Հայ <T es="Traducir" />
        </button>
        <button className="btn small dark" onClick={() => speak(q.audio || q.q, role)}>
          <T es="Escuchar" />
        </button>
        <button className="btn small dark" onClick={() => repeatLast()}>
          <T es="Repetir" />
        </button>
        {chosen !== null && (
          <button
            className="btn small dark"
            onClick={() => {
              setShowExpl(true);
              speak(q.expl, role);
            }}
          >
            <T es="Ver explicación" />
          </button>
        )}
        <div style={{ flex: 1 }} />
        {done && !hideNext && (
          <button className="btn" onClick={() => onNext(chosen === q.answer && wrongTried.length === 0)}>
            <T es="Siguiente" /> ▶
          </button>
        )}
      </div>
    </div>
  );
}

/** QuestionPanel with a random question that stays the same across re-renders. */
export function RandomQuestionPanel({ pick, ...props }: Omit<QuestionPanelProps, 'q'> & { pick?: Parameters<typeof randomQuestion>[0] }) {
  const [q] = useState(() => randomQuestion(pick));
  return <QuestionPanel q={q} {...props} />;
}
