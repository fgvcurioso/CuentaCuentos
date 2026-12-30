import { acts, type Step } from './acts';
import { versions } from './text';
import type { Ease, Library, Move, Page, Panel } from './types';

/** Keyframes on the page clock, ready for an interpolation. */
export interface Track { input: number[]; output: number[] }
export type Prop = Step['prop'];
export type Tracks = Record<string, Partial<Record<Prop, Track>>>;

export interface CompiledBeat { start: number; end: number }
export interface CompiledPage {
  duration: number;
  beats: CompiledBeat[];
  tracks: Tracks;
}

export class StoryError extends Error {}

const BACK = 1.70158;
export const easings: Record<Ease, (t: number) => number> = {
  linear: t => t,
  in: t => t * t,
  out: t => 1 - (1 - t) ** 2,
  inOut: t => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2),
  back: t => 1 + (BACK + 1) * (t - 1) ** 3 + BACK * (t - 1) ** 2,
};

/** How long a line takes to say, for pacing and for reading in silence. */
export const speakingSeconds = (text: string) => 0.8 + text.length / 14;

export const faceValue = (face?: 'left' | 'right') => (face === 'left' ? -1 : 1);

const EPSILON = 1e-4;
const DIRECT = ['x', 'y', 'rotate', 'scale', 'opacity', 'reveal'] as const;

type Rest = (target: string, prop: Prop) => number;

/** Starting values and existence checks for everything a move can point at. */
function targetsOf(panels: Panel[], library: Library) {
  const known = new Map<string, Partial<Record<Prop, number>>>();
  const add = (id: string, rest: Partial<Record<Prop, number>>) => {
    if (known.has(id)) throw new StoryError(`"${id}" is used twice on the same page`);
    known.set(id, rest);
  };
  for (const panel of panels) {
    add(`panel:${panel.id}`, {});
    if (panel.backdrop && !library[panel.backdrop]) throw new StoryError(`Panel "${panel.id}": no drawing called "${panel.backdrop}"`);
    for (const e of panel.elements) {
      if ((e.art === undefined) === (e.text === undefined)) throw new StoryError(`"${e.id}" needs either "art" or "text"`);
      add(e.id, { x: e.x, y: e.y, rotate: e.rotate, scale: e.scale, opacity: e.opacity, reveal: e.reveal, face: faceValue(e.face) });
      if (e.art === undefined) continue;
      const art = library[e.art];
      if (!art) throw new StoryError(`"${e.id}": no drawing called "${e.art}"`);
      for (const part of art.parts) add(`${e.id}.${part.id}`, { rotate: e.pose?.[part.id] });
      for (const name of [...Object.keys(e.pose ?? {}), ...(e.hide ?? []), ...(e.loops ?? []).flatMap(l => l.part ?? [])]) {
        if (!known.has(`${e.id}.${name}`)) throw new StoryError(`"${e.id}": the drawing "${e.art}" has no part "${name}"`);
      }
    }
  }
  return known;
}

function stepsOf(move: Move, offset: number, has: (target: string) => boolean): Step[] {
  const targets = Array.isArray(move.target) ? move.target : [move.target];
  const at = offset + (move.at ?? 0);
  const duration = move.for ?? 0.6;
  return targets.flatMap(target => {
    if (!has(target)) throw new StoryError(`There is nothing called "${target}" on this page`);
    const face: Step[] = move.face === undefined ? []
      : [{ target, prop: 'face', at, for: 0, ease: 'linear', to: faceValue(move.face) }];
    if (move.act !== undefined) {
      const act = acts[move.act];
      if (!act) throw new StoryError(`There is no action called "${move.act}"`);
      return [...face, ...act({ target, at, duration, move, hasPart: part => has(`${target}.${part}`) })];
    }
    const base = { target, at, for: duration, ease: move.ease ?? 'inOut' };
    const steps: Step[] = [...face];
    for (const prop of DIRECT) {
      const to = move[prop];
      if (to !== undefined) steps.push({ ...base, prop, to });
    }
    if (move.dx !== undefined) steps.push({ ...base, prop: 'x', by: move.dx });
    if (move.dy !== undefined) steps.push({ ...base, prop: 'y', by: move.dy });
    if (steps.length === 0) throw new StoryError(`A move of "${target}" changes nothing`);
    return steps;
  });
}

export function buildTrack(steps: Step[], rest: number, label = 'track'): Track {
  const ordered = [...steps].sort((a, b) => a.at - b.at);
  const segments: { from: number; to: number; start: number; end: number; ease: Ease }[] = [];
  let value = rest;
  for (const s of ordered) {
    if (s.osc) continue;
    const last = segments[segments.length - 1];
    if (last && s.at < last.end - EPSILON) throw new StoryError(`Two moves of "${label}" overlap`);
    const to = s.to ?? value + (s.by ?? 0);
    segments.push({ from: value, to, start: s.at, end: s.at + s.for, ease: s.ease });
    value = to;
  }
  const swings = ordered.filter(s => s.osc);

  const valueAt = (t: number) => {
    let v = rest;
    for (const s of segments) {
      if (t < s.start) break;
      v = t >= s.end ? s.to : s.from + (s.to - s.from) * easings[s.ease]((t - s.start) / (s.end - s.start));
    }
    for (const s of swings) {
      if (t > s.at && t < s.at + s.for) v += s.osc!.amount * Math.sin(2 * Math.PI * s.osc!.cycles * ((t - s.at) / s.for));
    }
    return v;
  };

  const times = new Set<number>([0]);
  const sample = (start: number, end: number, count: number) => {
    for (let i = 0; i <= count; i++) times.add(start + ((end - start) * i) / count);
  };
  for (const s of segments) {
    // The value just before a step, so that a pause or an instant change stays sharp.
    if (s.start > EPSILON) times.add(s.start - EPSILON);
    sample(s.start, s.end, s.ease === 'linear' || s.start === s.end ? 1 : 12);
  }
  for (const s of swings) sample(s.at, s.at + s.for, s.osc!.cycles * 8);

  const input = [...times].sort((a, b) => a - b).filter((t, i, all) => i === 0 || t - all[i - 1]! > EPSILON / 10);
  if (input.length === 1) input.push(input[0]! + 1);
  return { input, output: input.map(valueAt) };
}

const REST: Record<Prop, number> = { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1, reveal: 1, face: 1 };

/**
 * The timeline is the same in every language, so that the language can change in the middle of a page.
 * Longer translations are no problem: a beat also waits for its voice.
 *
 * Turns the beats of a page into one timeline. Throws a StoryError that names what is wrong. */
export function compilePage(page: Page, library: Library): CompiledPage {
  const known = targetsOf(page.panels, library);
  const rest: Rest = (target, prop) => known.get(target)?.[prop] ?? REST[prop];
  const steps: Step[] = [];
  const beats: CompiledBeat[] = [];
  const hidden = new Set<string>();
  let clock = 0;

  for (const beat of page.beats) {
    const mine = (beat.moves ?? []).flatMap(m => stepsOf(m, clock, t => known.has(t)));
    for (const id of beat.show ?? []) {
      const target = `panel:${id}`;
      if (!known.has(target)) throw new StoryError(`There is no panel called "${id}"`);
      if (hidden.has(target)) throw new StoryError(`Panel "${id}" is shown twice`);
      hidden.add(target);
      mine.push({ target, prop: 'opacity', at: clock, for: 0.5, ease: 'out', to: 1 });
    }
    if (beat.bubble && !known.has(`panel:${beat.bubble.panel}`)) throw new StoryError(`There is no panel called "${beat.bubble.panel}"`);
    const end = Math.max(clock + (beat.seconds ?? Math.min(...versions(beat.text).map(speakingSeconds))), ...mine.map(s => s.at + s.for));
    steps.push(...mine);
    beats.push({ start: clock, end });
    clock = end;
  }

  const tracks: Tracks = {};
  for (const s of steps) {
    const props = (tracks[s.target] ??= {});
    if (props[s.prop]) continue;
    const start = s.prop === 'opacity' && hidden.has(s.target) ? 0 : rest(s.target, s.prop);
    props[s.prop] = buildTrack(steps.filter(o => o.target === s.target && o.prop === s.prop), start, `${s.target} ${s.prop}`);
  }
  return { duration: clock, beats, tracks };
}
