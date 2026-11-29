import { useEffect, useState } from 'react';
import { useStore, updateSettings, resetProgress, type Quality } from '../core/store';
import { spanishVoices, onVoices, speak, isFemaleVoice } from '../core/speech';
import { applyVolumes, sfx } from '../core/audio';
import { GameShell, toggleFullscreen } from '../ui/Shell';
import { T } from '../ui/T';
import type { ModeProps } from './types';

export default function Settings({ onExit }: ModeProps) {
  const s = useStore((st) => st.settings);
  const [paused, setPaused] = useState(false);
  const [voices, setVoices] = useState(spanishVoices());
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => onVoices(() => setVoices([...spanishVoices()])), []);
  useEffect(() => applyVolumes(), [s]);

  const Slider = ({ k, label }: { k: 'master' | 'music' | 'voice' | 'sfx'; label: string }) => (
    <label className="field">
      <span>
        <T es={label} /> · {Math.round(s[k] * 100)}%
      </span>
      <input type="range" min={0} max={1} step={0.05} value={s[k]} onChange={(e) => updateSettings({ [k]: +e.target.value })} onMouseUp={() => sfx.coin()} />
    </label>
  );
  const female = voices.filter(isFemaleVoice);

  return (
    <div className="screen fade-in">
      <GameShell title="Configuración" onExit={onExit} paused={paused} setPaused={setPaused} joystick={false} />
      <h2>
        <T es="Configuración" />
      </h2>
      <div className="grid-cards" style={{ maxWidth: 1000 }}>
        <div className="card col">
          <b>Sonido / Ձայն</b>
          <Slider k="master" label="Volumen general" />
          <Slider k="music" label="Música" />
          <Slider k="voice" label="Voz" />
          <Slider k="sfx" label="Efectos" />
          <p className="muted" style={{ fontSize: 12 }}>
            <T es="La música baja automáticamente cuando habla un personaje." hy="Երաժշտությունն ավտոմատ կերպով իջնում է, երբ կերպարը խոսում է։" />
          </p>
        </div>
        <div className="card col">
          <b>
            <T es="Voz" />
          </b>
          <label className="field">
            <T es="Voz española" />
            <select value={s.voiceName} onChange={(e) => updateSettings({ voiceName: e.target.value })}>
              <option value="">Automática (es-ES)</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <T es="Voz de la presentadora" />
            <select value={s.hostVoiceName} onChange={(e) => updateSettings({ hostVoiceName: e.target.value })}>
              <option value="">Automática (voz femenina)</option>
              {(female.length ? female : voices).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>
              <T es="Velocidad de voz" /> · {s.rate.toFixed(2)}
            </span>
            <input type="range" min={0.6} max={1.3} step={0.05} value={s.rate} onChange={(e) => updateSettings({ rate: +e.target.value })} />
          </label>
          <label className="chip">
            <input type="checkbox" checked={s.autoSpeak} onChange={(e) => updateSettings({ autoSpeak: e.target.checked })} /> <T es="Narración automática" />
          </label>
          <div className="row">
            <button className="btn small" onClick={() => speak('¡Hola, Raz! ¿Estás preparado para competir?')}>
              <T es="Probar voz" />
            </button>
            <button className="btn small purple" onClick={() => speak('¡Hola, Raz! Bienvenido al Gran Millón.', 'host')}>
              <T es="Voz de la presentadora" />
            </button>
          </div>
          {voices.length === 0 && (
            <p className="muted" style={{ fontSize: 12 }}>
              No se encontraron voces en español en este navegador. Prueba Chrome, Edge o Safari. / Իսպաներեն ձայներ չեն գտնվել։
            </p>
          )}
        </div>
        <div className="card col">
          <b>
            <T es="Calidad gráfica" />
          </b>
          <div className="row">
            {(['low', 'medium', 'high'] as Quality[]).map((q) => (
              <button key={q} className={`btn small ${s.quality === q ? '' : 'dark'}`} onClick={() => updateSettings({ quality: q })}>
                <T es={q === 'low' ? 'Baja' : q === 'medium' ? 'Media' : 'Alta'} />
              </button>
            ))}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            <T es="Baja: sin sombras, menos coches y peatones. Ideal para ordenadores lentos." hy="Ցածր՝ առանց ստվերների, քիչ մեքենաներ և հետիոտներ։ Իդեալական է դանդաղ համակարգիչների համար։" />
          </p>
          <button className="btn small dark" onClick={toggleFullscreen}>
            <T es="Pantalla completa" />
          </button>
        </div>
        <div className="card col">
          <b>
            <T es="Borrar progreso" />
          </b>
          {!confirmReset ? (
            <button className="btn small dark" onClick={() => setConfirmReset(true)}>
              <T es="Borrar progreso" />
            </button>
          ) : (
            <div className="row">
              <span>¿Seguro? / Համոզվա՞ծ ես։</span>
              <button
                className="btn small"
                onClick={() => {
                  resetProgress();
                  setConfirmReset(false);
                }}
              >
                Sí
              </button>
              <button className="btn small dark" onClick={() => setConfirmReset(false)}>
                No
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
