import { audioCtx, sfx } from '../core/audio';
import { speak } from '../core/speech';
import { T } from '../ui/T';

const GREETING = '¡Bienvenido, Raz! Hoy comienza una nueva aventura. ¡Prepárate para competir, ganar y convertirte en una leyenda!';

export function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div
      className="screen"
      style={{ display: 'grid', placeItems: 'center', padding: 16, cursor: 'pointer', background: 'radial-gradient(ellipse at center, #3a1a00 0%, #0b0b0d 65%)' }}
      onClick={() => {
        audioCtx();
        sfx.fanfare();
        speak(GREETING, 'narrator');
        onStart();
      }}
    >
      <div style={{ textAlign: 'center' }} className="fade-in">
        <div className="logo" style={{ fontSize: 'clamp(90px,18vw,200px)' }}>
          RAZ <span>7</span>
        </div>
        <div className="tagline">
          <T es="EL MUNDO ES TUYO" />
        </div>
        <div className="btn" style={{ fontSize: 20, padding: '14px 30px', animation: 'pulse 1.6s infinite' }}>
          <T es="Pulsa para empezar" />
        </div>
        <p className="muted" style={{ marginTop: 22 }}>
          Haz clic en cualquier texto en español para ver la traducción al armenio.
          <br />
          Սեղմիր ցանկացած իսպաներեն տեքստի վրա՝ հայերեն թարգմանությունը տեսնելու համար։
        </p>
      </div>
    </div>
  );
}
