import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVERY_LANGUAGE, fileName, lineId, pickRecording, readFileName } from '../src/core/recordings';
import type { Beat, Page, Story } from '../src/core/types';
import { readStories } from '../tools/build-stories';

const story = readStories()[0]!;
const page = story.pages[0]!;

test('every line of a story has its own name', () => {
  const ids = story.pages.flatMap(p => p.beats.map(b => lineId(story, p, b)));
  assert.equal(new Set(ids).size, ids.length);
});

test('a recording follows its words, not its place or its translations', () => {
  const beat = page.beats[3]!;
  const id = lineId(story, page, beat);
  const moved: Page = { ...page, beats: [...page.beats].reverse() };
  assert.equal(lineId(story, moved, beat), id);
  const retranslated: Beat = { ...beat, text: { ...(beat.text as Record<string, string>), en: 'Grrr!' } };
  assert.equal(lineId(story, page, retranslated), id);
  const rewritten: Beat = { ...beat, text: { ...(beat.text as Record<string, string>), [story.languages[0]!]: '¡Hola!' } };
  assert.notEqual(lineId(story as Story, page, rewritten), id);
});

test('file names can be read back, and other files are ignored', () => {
  const recording = { line: '0a1b2c3d', scope: 'es', stamp: 1767130000000 };
  assert.deepEqual(readFileName(fileName(recording)), recording);
  assert.deepEqual(readFileName(fileName({ ...recording, scope: EVERY_LANGUAGE }))!.scope, 'all');
  assert.equal(readFileName('.nomedia'), null);
  assert.equal(readFileName('0a1b2c3d.es.m4a'), null);
});

test('a voice in the language wins over one for every language, and the newest wins', () => {
  const r = (scope: string, stamp: number, line = '0a1b2c3d') => ({ line, scope, stamp });
  const all = [r('all', 9), r('es', 1), r('es', 5), r('fr', 7, 'ffffffff')];
  assert.deepEqual(pickRecording(all, '0a1b2c3d', 'es'), r('es', 5));
  assert.deepEqual(pickRecording(all, '0a1b2c3d', 'fr'), r('all', 9));
  assert.equal(pickRecording(all, '12345678', 'es'), undefined);
});
