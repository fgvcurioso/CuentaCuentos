import * as Speech from 'expo-speech';
import { speakingSeconds } from '../core/compile';
import type { Voice } from '../core/types';

export interface Line { text: string; voice: Voice; languages: string[] }

/** Says a line. `done` is called once when it ends; the returned function silences it. */
export interface Speaker { say(line: Line, done: () => void): () => void }

const norm = (code: string) => code.replace('_', '-').toLowerCase();

/** The best installed voice: the preferred country first, then one that works without internet. */
export function pickVoice(voices: Speech.Voice[], languages: string[]): Speech.Voice | undefined {
  const wanted = languages.map(norm);
  const base = wanted[0]?.split('-')[0];
  const rank = (v: Speech.Voice) => {
    const i = wanted.indexOf(norm(v.language));
    return (i < 0 ? wanted.length : i) * 4 + (/network/i.test(v.identifier) ? 2 : 0) + (v.quality === Speech.VoiceQuality.Enhanced ? 0 : 1);
  };
  return voices.filter(v => norm(v.language).split('-')[0] === base).sort((a, b) => rank(a) - rank(b))[0];
}

let known: Speech.Voice[] = [];

/** The phone's voices. The list can be empty right after the app opens. */
export async function loadVoices(): Promise<Speech.Voice[]> {
  try { known = await Speech.getAvailableVoicesAsync(); } catch { known = []; }
  return known;
}

/** The text-to-speech voice of the phone. */
export const phoneSpeaker: Speaker = {
  say({ text, voice, languages }, done) {
    let open = true;
    const finish = () => {
      if (!open) return;
      open = false;
      clearTimeout(guard);
      done();
    };
    // A phone without a voice may never answer. The story goes on regardless.
    const guard = setTimeout(finish, (speakingSeconds(text) * 2.5 + 3) * 1000);
    const chosen = pickVoice(known, languages);
    Speech.speak(text, {
      language: chosen?.language ?? languages[0],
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
