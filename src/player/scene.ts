import { createContext, useContext } from 'react';
import type { Animated } from 'react-native';
import type { Prop, Track, Tracks } from '../core/compile';
import type { Library } from '../core/types';
import type { LoopClocks } from './loops';

/** What every drawing on a page needs to know. */
export interface Scene {
  library: Library;
  tracks: Tracks;
  clock: Animated.Value;
  loops: LoopClocks;
  language: string;
  /** Pixels per stage unit. */
  scale: number;
}

const SceneContext = createContext<Scene | null>(null);
export const SceneProvider = SceneContext.Provider;

export function useScene(): Scene {
  const scene = useContext(SceneContext);
  if (!scene) throw new Error('Drawn outside a scene');
  return scene;
}

export const trackOf = (scene: Scene, target: string, prop: Prop): Track | undefined => scene.tracks[target]?.[prop];

/** Follows a track on the page clock, or stays at the starting value when nothing moves it. */
export function follow(scene: Scene, target: string, prop: Prop, rest: number, convert: (v: number) => number = v => v) {
  const track = trackOf(scene, target, prop);
  return track
    ? scene.clock.interpolate({ inputRange: track.input, outputRange: track.output.map(convert), extrapolate: 'clamp' })
    : convert(rest);
}

export function followAngle(scene: Scene, target: string, rest: number) {
  const track = trackOf(scene, target, 'rotate');
  return track
    ? scene.clock.interpolate({ inputRange: track.input, outputRange: track.output.map(v => `${v.toFixed(3)}deg`), extrapolate: 'clamp' })
    : `${rest}deg`;
}
