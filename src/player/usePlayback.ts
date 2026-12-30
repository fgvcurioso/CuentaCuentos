import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing } from 'react-native';
import type { CompiledPage } from '../core/compile';
import { lineId } from '../core/recordings';
import { inLanguage } from '../core/text';
import type { Page, Story } from '../core/types';
import { nativeDriver } from './native';
import type { Speaker } from './voice';

/** `waiting` is for reading aloud yourself: the page goes on when you tap. */
export type Status = 'playing' | 'paused' | 'waiting' | 'done';

const BREATH_MS = 350;

/** Runs a page beat by beat. A beat ends when both its voice and its movement have ended. */
export function usePlayback(story: Story, page: Page, compiled: CompiledPage, speaker: Speaker | null, language: string) {
  const clock = useRef(new Animated.Value(0)).current;
  const [beat, setBeat] = useState(0);
  const [status, setStatus] = useState<Status>('playing');
  const cancel = useRef<() => void>(() => {});
  const position = useRef({ beat: 0, time: 0 });

  const run = useCallback((index: number, from: number) => {
    cancel.current();
    const { end } = compiled.beats[index]!;
    const line = page.beats[index]!;
    let live = true;
    let open = speaker ? 2 : 1;
    let silence = () => {};
    let gap: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();

    const finished = () => {
      if (!live || --open > 0) return;
      const next = index + 1;
      if (next >= page.beats.length) setStatus('done');
      else if (!speaker) setStatus('waiting');
      else gap = setTimeout(() => run(next, compiled.beats[next]!.start), BREATH_MS);
    };

    position.current = { beat: index, time: from };
    setBeat(index);
    setStatus('playing');
    clock.setValue(from);
    const motion = Animated.timing(clock, {
      toValue: end, duration: Math.max(0, end - from) * 1000, easing: Easing.linear, useNativeDriver: nativeDriver, isInteraction: false,
    });
    motion.start(({ finished: whole }) => { if (whole) finished(); });
    if (speaker) silence = speaker.say({ id: lineId(story, page, line), text: inLanguage(line.text, language), voice: story.voices[line.speaker]!, language }, finished);

    cancel.current = () => {
      if (!live) return;
      live = false;
      position.current = { beat: index, time: Math.min(end, from + (Date.now() - started) / 1000) };
      motion.stop();
      silence();
      clearTimeout(gap);
    };
  }, [clock, compiled, language, page, speaker, story]);

  // Starts the page. Changing who reads, or the language, repeats the current line.
  useEffect(() => {
    run(position.current.beat, position.current.time);
    return () => cancel.current();
  }, [run]);

  const pause = useCallback(() => {
    setStatus(s => {
      if (s !== 'playing') return s;
      cancel.current();
      return 'paused';
    });
  }, []);

  useEffect(() => {
    const watch = AppState.addEventListener('change', state => { if (state === 'background') pause(); });
    return () => watch.remove();
  }, [pause]);

  const resume = useCallback(() => run(position.current.beat, position.current.time), [run]);
  const advance = useCallback(() => {
    const next = position.current.beat + 1;
    if (next < page.beats.length) run(next, compiled.beats[next]!.start);
  }, [compiled, page, run]);
  const replay = useCallback(() => run(0, 0), [run]);

  /** Stops at the beginning of a beat, without playing it. */
  const hold = useCallback((index: number) => {
    cancel.current();
    const time = compiled.beats[index]!.start;
    position.current = { beat: index, time };
    clock.setValue(time);
    setBeat(index);
    setStatus('paused');
  }, [clock, compiled]);

  return { clock, beat, status, pause, resume, advance, replay, hold };
}
