/**
 * A story is plain data: the player knows nothing about any particular one.
 * Distances are in stage units; the stage is STAGE.width x STAGE.height.
 * Times are in seconds, counted from the start of the beat they are written in.
 */
export const STAGE = { width: 1600, height: 900 } as const;

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'back';
export type Face = 'left' | 'right';

/** Movement that repeats for as long as the page is open. */
export interface Loop {
  /** Part of the drawing to move. Without it, the whole element moves. */
  part?: string;
  prop: 'x' | 'y' | 'rotate' | 'scaleY' | 'opacity';
  /** How far it goes to each side. */
  amount: number;
  /** Seconds for one full cycle. */
  period: number;
  /** Where in the cycle to begin, from 0 to 1. */
  phase?: number;
  /** `blink` stays still and closes quickly once per cycle. */
  wave?: 'sine' | 'blink';
}

export interface Element {
  id: string;
  /** Name of a drawing in library/. An element has either `art` or `text`. */
  art?: string;
  text?: string;
  color?: string;
  x: number;
  y: number;
  /** Height of the drawing, or font size of the text. */
  height: number;
  face?: Face;
  rotate?: number;
  scale?: number;
  opacity?: number;
  /** 0 hides the element, 1 shows all of it, uncovering from left to right. */
  reveal?: number;
  /** Starting rotation of parts, in degrees. */
  pose?: Record<string, number>;
  /** Parts to leave out, such as a sword. */
  hide?: string[];
  loops?: Loop[];
}

export interface Panel {
  id: string;
  /** x, y, width, height on the stage. */
  rect: [number, number, number, number];
  color?: string;
  backdrop?: string;
  /** Places the backdrop by hand. Without it, the backdrop covers the panel. */
  backdropAt?: { x: number; y: number; height: number };
  /** Drawn in order: the last one is in front. */
  elements: Element[];
}

export interface Move {
  /** `element`, `element.part` or `panel:id` (the camera of that panel). */
  target: string | string[];
  at?: number;
  for?: number;
  ease?: Ease;
  /** Name of a ready-made action from acts.ts, such as `walk`. */
  act?: string;
  x?: number;
  y?: number;
  /** Relative to where the target is. */
  dx?: number;
  dy?: number;
  rotate?: number;
  scale?: number;
  opacity?: number;
  reveal?: number;
  face?: Face;
  /** Strength of an action: height of a jump, angle of a shake. */
  amount?: number;
}

export interface Bubble {
  panel: string;
  /** Tip of the tail. The bubble is drawn above it. */
  x: number;
  y: number;
  width: number;
  /** How far the bubble is shifted sideways from its tail. */
  shift?: number;
}

export interface Beat {
  /** A key of Story.voices. */
  speaker: string;
  text: string;
  /** Minimum length. The beat also waits for the voice and the moves. */
  seconds?: number;
  bubble?: Bubble;
  /** Panels that appear with this beat. The others are there from the start. */
  show?: string[];
  moves?: Move[];
}

export interface Page {
  id: string;
  title: string;
  panels: Panel[];
  beats: Beat[];
}

export interface Voice {
  name: string;
  pitch: number;
  rate: number;
}

export interface Story {
  id: string;
  title: string;
  subtitle: string;
  /** Voice locales in order of preference. */
  languages: string[];
  narrator: string;
  voices: Record<string, Voice>;
  cover: Panel;
  pages: Page[];
}

export interface ArtPart {
  id: string;
  xml: string;
  /** x, y, width, height inside the drawing. */
  box: [number, number, number, number];
  pivot: [number, number];
  parent?: string;
}

export interface Art {
  id: string;
  width: number;
  height: number;
  /** The point that an element's x and y place. */
  anchor: [number, number];
  parts: ArtPart[];
  loops: Loop[];
}

export type Library = Record<string, Art>;
