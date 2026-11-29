// Spanish (Spain) text-to-speech via the Web Speech API with per-character voices.
import { getState } from './store';
import { duck } from './audio';

export type VoiceRole = 'narrator' | 'host' | 'female' | 'commentator' | 'coach' | 'rodrigo' | 'pablo' | 'diego' | 'friend' | 'kid' | 'robot';

const FEMALE_HINTS = ['monica', 'mónica', 'paulina', 'marisol', 'helena', 'laura', 'lucia', 'lucía', 'elvira', 'conchita', 'penelope', 'penélope', 'female', 'mujer', 'sabina', 'esperanza', 'ximena', 'dalia', 'abril', 'elena', 'isabel', 'carmen', 'google español'];
const MALE_HINTS = ['jorge', 'diego', 'pablo', 'juan', 'carlos', 'enrique', 'alvaro', 'álvaro', 'raul', 'raúl', 'male', 'hombre', 'jose', 'josé', 'miguel', 'andres', 'andrés', 'eddy', 'reed', 'rocko', 'grandpa'];

let voices: SpeechSynthesisVoice[] = [];
const voiceListeners = new Set<() => void>();
let speaking = false;
const speakListeners = new Set<(s: boolean, role: VoiceRole | null) => void>();
let currentRole: VoiceRole | null = null;

function refresh() {
  if (!('speechSynthesis' in window)) return;
  voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
  voiceListeners.forEach((l) => l());
}
if ('speechSynthesis' in window) {
  refresh();
  speechSynthesis.onvoiceschanged = refresh;
}

export function spanishVoices() {
  return voices;
}
export function onVoices(cb: () => void) {
  voiceListeners.add(cb);
  return () => {
    voiceListeners.delete(cb);
  };
}
export function onSpeaking(cb: (s: boolean, role: VoiceRole | null) => void) {
  speakListeners.add(cb);
  return () => {
    speakListeners.delete(cb);
  };
}
export function isSpeaking() {
  return speaking;
}
export function speakingRole() {
  return currentRole;
}

const isSpain = (v: SpeechSynthesisVoice) => /es[-_]es/i.test(v.lang);
const nameHas = (v: SpeechSynthesisVoice, list: string[]) => list.some((h) => v.name.toLowerCase().includes(h));

export function isFemaleVoice(v: SpeechSynthesisVoice) {
  return nameHas(v, FEMALE_HINTS) && !nameHas(v, MALE_HINTS);
}

const QUALITY = ['premium', 'enhanced', 'mejorad', 'natural', 'neural', 'online', 'google'];
const qScore = (v: SpeechSynthesisVoice) => (QUALITY.some((q) => v.name.toLowerCase().includes(q)) ? 2 : 0) + (v.localService ? 0 : 1);

function pick(role: VoiceRole): SpeechSynthesisVoice | undefined {
  const s = getState().settings;
  const es = voices.filter(isSpain).sort((a, b) => qScore(b) - qScore(a));
  const pool = es.length ? es : voices;
  const female = pool.filter(isFemaleVoice);
  const male = pool.filter((v) => nameHas(v, MALE_HINTS));
  if (role === 'host' || role === 'female') {
    if (s.hostVoiceName) {
      const v = voices.find((x) => x.name === s.hostVoiceName);
      if (v) return v;
    }
    return female[0] || pool[0];
  }
  if (s.voiceName && role === 'narrator') {
    const v = voices.find((x) => x.name === s.voiceName);
    if (v) return v;
  }
  if (['commentator', 'coach', 'rodrigo', 'pablo', 'diego', 'friend', 'robot'].includes(role)) return male[0] || pool.find((v) => !isFemaleVoice(v)) || pool[0];
  if (s.voiceName) return voices.find((x) => x.name === s.voiceName) || pool[0];
  return pool[0];
}

const ROLE_TUNE: Record<VoiceRole, { pitch: number; rate: number }> = {
  narrator: { pitch: 1, rate: 1 },
  host: { pitch: 1.03, rate: 0.95 },
  female: { pitch: 1.06, rate: 0.95 },
  commentator: { pitch: 0.98, rate: 1.03 },
  coach: { pitch: 0.92, rate: 0.95 },
  rodrigo: { pitch: 0.92, rate: 0.98 },
  pablo: { pitch: 1.06, rate: 1 },
  diego: { pitch: 0.86, rate: 0.95 },
  friend: { pitch: 1.03, rate: 0.97 },
  kid: { pitch: 1.2, rate: 1 },
  robot: { pitch: 0.75, rate: 0.9 },
};

let lastText = '';
let lastRole: VoiceRole = 'narrator';

export function speak(text: string, role: VoiceRole = 'narrator', opts: { interrupt?: boolean } = {}): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window) || !text) return resolve();
    const s = getState().settings;
    if (s.voice <= 0.01 || s.master <= 0.01) return resolve();
    if (opts.interrupt !== false) speechSynthesis.cancel();
    lastText = text;
    lastRole = role;
    const u = new SpeechSynthesisUtterance(text.replace(/___/g, ', ... ,'));
    const v = pick(role);
    if (v) u.voice = v;
    u.lang = v?.lang || 'es-ES';
    const tune = ROLE_TUNE[role];
    u.pitch = tune.pitch;
    u.rate = Math.max(0.5, Math.min(1.6, tune.rate * s.rate));
    u.volume = Math.min(1, Math.max(0.6, s.voice) * Math.max(0.6, s.master));
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      speaking = false;
      currentRole = null;
      duck(false);
      speakListeners.forEach((l) => l(false, null));
      resolve();
    };
    u.onstart = () => {
      speaking = true;
      currentRole = role;
      duck(true);
      speakListeners.forEach((l) => l(true, role));
    };
    u.onend = finish;
    u.onerror = finish;
    // Safety timeout (some browsers never fire onend)
    setTimeout(finish, 1500 + text.length * 110);
    speechSynthesis.speak(u);
  });
}

export function repeatLast() {
  return speak(lastText, lastRole);
}

export function stopSpeech() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Speak only if autoSpeak is enabled (used for automatic narration). */
export function autoSay(text: string, role: VoiceRole = 'narrator') {
  if (getState().settings.autoSpeak) return speak(text, role);
  return Promise.resolve();
}
