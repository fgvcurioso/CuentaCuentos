import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTrack, compilePage, type Track } from '../src/core/compile';
import type { Library, Move, Page } from '../src/core/types';

const part = (id: string, parent?: string) => ({ id, xml: '', box: [0, 0, 1, 1] as [number, number, number, number], pivot: [0, 0] as [number, number], parent });
const library: Library = {
  hero: { id: 'hero', width: 100, height: 200, anchor: [50, 200], loops: [], colors: {}, parts: [part('body'), part('legF'), part('legB'), part('armF', 'body')] },
  ball: { id: 'ball', width: 10, height: 10, anchor: [5, 5], loops: [], colors: {}, parts: [part('all')] },
};
const page = (...moves: Move[]): Page => ({
  id: 'p', title: '',
  panels: [
    { id: 'a', rect: [0, 0, 800, 700], elements: [{ id: 'hero', art: 'hero', x: 100, y: 500, height: 300 }, { id: 'ball', art: 'ball', x: 0, y: 0, height: 10, scale: 0 }] },
    { id: 'b', rect: [800, 0, 800, 700], elements: [] },
  ],
  beats: [{ speaker: 'n', text: 'uno', seconds: 2, moves }, { speaker: 'n', text: 'dos', seconds: 1, show: ['b'], moves: [{ target: 'hero', x: 0, for: 1 }] }],
});
const at = (track: Track, time: number) => {
  const { input, output } = track;
  const i = input.findIndex(t => t >= time);
  if (i < 0) return output[output.length - 1]!;
  if (i === 0) return output[0]!;
  return output[i - 1]! + ((output[i]! - output[i - 1]!) * (time - input[i - 1]!)) / (input[i]! - input[i - 1]!);
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('a later beat starts where the earlier one left things', () => {
  const { tracks, beats } = compilePage(page({ target: 'hero', x: 300, at: 0.5, for: 1 }), library);
  const x = tracks.hero!.x!;
  [[0, 100], [0.5, 100], [1, 200], [1.5, 300], [2, 300], [3, 0]].forEach(([t, v]) => near(at(x, t!), v!));
  assert.deepEqual(beats, [{ start: 0, end: 2 }, { start: 2, end: 3 }]);
});

test('a beat is long enough for its moves', () => {
  assert.equal(compilePage(page({ target: 'hero', x: 1, at: 3, for: 2 }), library).beats[0]!.end, 5);
});

test('a panel stays hidden until its beat', () => {
  const o = compilePage(page(), library).tracks['panel:b']!.opacity!;
  near(at(o, 1.99), 0);
  near(at(o, 2.5), 1);
});

test('keyframe times always increase', () => {
  const { tracks } = compilePage(page({ target: 'hero', act: 'run', for: 1.7, x: 400 }, { target: 'ball', act: 'pop' }, { target: 'hero', face: 'left', at: 1 , y: 480, for: 0.5 }), library);
  for (const props of Object.values(tracks)) for (const { input } of Object.values(props)) {
    input.forEach((t, i) => assert.ok(i === 0 || t > input[i - 1]!));
  }
});

test('turning around is instant', () => {
  const face = compilePage(page({ target: 'hero', face: 'left', at: 1, x: 0 }), library).tracks.hero!.face!;
  near(at(face, 0.999), 1);
  near(at(face, 1), -1);
});

test('walking swings the legs in opposite ways and leaves them straight', () => {
  const { tracks } = compilePage(page({ target: 'hero', act: 'walk', for: 1.6, dx: 200 }), library);
  const front = tracks['hero.legF']!.rotate!, back = tracks['hero.legB']!.rotate!;
  near(at(front, 0.2), -at(back, 0.2));
  assert.ok(at(front, 0.2) > 10);
  near(at(front, 1.6), 0);
  near(at(tracks.hero!.x!, 1.6), 300);
});

test('actions skip parts that a drawing lacks', () => {
  const { tracks } = compilePage(page({ target: 'ball', act: 'walk', x: 50 }), library);
  assert.deepEqual(Object.keys(tracks).sort(), ['ball', 'hero', 'panel:b']);
});

test('a jump lands where it began', () => {
  const y = compilePage(page({ target: 'hero', act: 'jump', for: 1, amount: 80 }), library).tracks.hero!.y!;
  near(at(y, 0.5), 420);
  near(at(y, 1), 500);
});

test('mistakes are named', () => {
  const fails = (move: Move, message: RegExp) => assert.throws(() => compilePage(page(move), library), message);
  fails({ target: 'dragon', x: 1 }, /"dragon"/);
  fails({ target: 'hero.wing', rotate: 1 }, /"hero.wing"/);
  fails({ target: 'hero', act: 'fly' }, /"fly"/);
  fails({ target: 'hero', for: 1 }, /changes nothing/);
  assert.throws(() => compilePage(page({ target: 'hero', x: 1, for: 1 }, { target: 'hero', x: 2, at: 0.5 }), library), /overlap/);
});

test('an unmoved track is still a valid interpolation', () => {
  assert.ok(buildTrack([{ target: 't', prop: 'x', at: 0, for: 0, ease: 'linear', to: 3 }], 0).input.length >= 2);
});
