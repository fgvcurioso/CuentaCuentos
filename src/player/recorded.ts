import { createAudioPlayer } from 'expo-audio';
import type { Speaker } from './voice';

const LOAD_MS = 4000;
const LONGEST_MS = 45_000;

/** Plays a sound file once. Calls `done` at the end, or `failed` when it cannot be played. Returns a way to stop it. */
export function playFile(uri: string, done: () => void, failed: () => void): () => void {
  const player = createAudioPlayer({ uri }, { updateInterval: 100 });
  let open = true;
  let started = false;
  const close = (then?: () => void) => {
    if (!open) return;
    open = false;
    clearTimeout(loading);
    clearTimeout(longest);
    updates.remove();
    player.pause();
    // The player may be in the middle of telling us something: let it finish first.
    setTimeout(() => player.remove(), 0);
    then?.();
  };
  const loading = setTimeout(() => { if (!started) close(failed); }, LOAD_MS);
  const longest = setTimeout(() => close(done), LONGEST_MS);
  const updates = player.addListener('playbackStatusUpdate', status => {
    if (status.playing) started = true;
    if (status.error) close(failed);
    else if (status.didJustFinish) close(done);
  });
  player.play();
  return () => close();
}

/** Uses a recorded voice where there is one, and `other` for the rest, or if the recording cannot be played. */
export function recordedSpeaker(find: (line: string, language: string) => { uri: string } | undefined, other: Speaker): Speaker {
  return {
    say(line, done) {
      const recording = find(line.id, line.language);
      if (!recording) return other.say(line, done);
      let stop = playFile(recording.uri, done, () => { stop = other.say(line, done); });
      return () => stop();
    },
  };
}
