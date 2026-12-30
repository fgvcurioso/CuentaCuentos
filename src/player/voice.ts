import * as Speech from 'expo-speech';
import { speakingSeconds } from '../core/compile';
import type { Voice } from '../core/types';

export interface Line {
  /** See lineId. */
  id: string;
  text: string;
  voice: Voice;
  language: string;
}

/** Which accent to prefer in each language. */
const ACCENTS: Record<string, string[]> = {
  en: ['en-US', 'en-CA', 'en-GB'],
  es: ['es-US', 'es-MX', 'es-ES'],
  fr: ['fr-CA', 'fr-FR'],
};
const accents = (language: string) => ACCENTS[language] ?? [language];

/** Says a line. `done` is called once when it ends; the returned function silences it. */
export interface Speaker { say(line: Line, done: () => void): () => void }

const norm = (code: string) => code.replace('_', '-').toLowerCase();

/** The best installed voice: the preferred accent first, then one that works without internet. */
export function pickVoice(voices: Speech.Voice[], language: string): Speech.Voice | undefined {
  const wanted = accents(language).map(norm);
  const rank = (v: Speech.Voice) => {
    const i = wanted.indexOf(norm(v.language));
    return (i < 0 ? wanted.length : i) * 4 + (/network/i.test(v.identifier) ? 2 : 0) + (v.quality === Speech.VoiceQuality.Enhanced ? 0 : 1);
  };
  return voices.filter(v => norm(v.language).split('-')[0] === language).sort((a, b) => rank(a) - rank(b))[0];
}

let known: Speech.Voice[] = [];

/** The phone's voices. The list can be empty right after the app opens. */
export async function loadVoices(): Promise<Speech.Voice[]> {
  try { known = await Speech.getAvailableVoicesAsync(); } catch { known = []; }
  return known;
}

/** The text-to-speech voice of the phone. */
export const phoneSpeaker: Speaker = {
  say({ text, voice, language }, done) {
    let open = true;
    const finish = () => {
      if (!open) return;
      open = false;
      clearTimeout(guard);
      done();
    };
    // A phone without a voice may never answer. The story goes on regardless.
    const guard = setTimeout(finish, (speakingSeconds(text) * 2.5 + 3) * 1000);
    const chosen = pickVoice(known, language);
    Speech.speak(text, {
      language: chosen?.language ?? accents(language)[0],
      voice: chosen?.identifier,
      pitch: voice.pitch,
      rate: voice.rate,
      onDone: finish,
      onError: () => { if (open) setTimeout(finish, speakingSeconds(text) * 1000); },
    });
    return () => {
      open = false;
      clearTimeout(guard);
      void Speech.stop();
    };
  },
};
