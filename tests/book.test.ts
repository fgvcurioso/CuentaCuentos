import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { z } from 'zod';
import { paint } from '../src/core/art';
import { bookOf, readBook, type bookSchema } from '../src/core/book';
import { inLanguage, storyLanguage } from '../src/core/text';
import type { Book } from '../src/core/types';
import { readLibrary, readStories } from '../tools/build-stories';

const library = readLibrary();
const stories = [...readStories(), ...readStories('examples')];
const whole = () => structuredClone(bookOf(stories[0]!, library));
const problemsOf = (change: (book: any) => void): string => {
  const book = whole();
  change(book);
  const reading = readBook(JSON.stringify(book));
  return 'problems' in reading ? reading.problems.join('; ') : '';
};

test('the checked shape and the types agree', () => {
  const shape = {} as z.infer<typeof bookSchema>;
  const book: Omit<Book, 'story' | 'art'> = shape;
  assert.ok(book);
});

test('a story survives the trip to a file and back', () => {
  for (const story of stories) {
    const book = bookOf(story, library);
    assert.deepEqual(readBook(JSON.stringify(book)), { book: JSON.parse(JSON.stringify(book)) });
  }
});

test('a book carries only the drawings it uses', () => {
  const art = Object.keys(bookOf(stories.find(s => s.id === 'un-amigo')!, library).art);
  assert.deepEqual(art, ['antorcha', 'ariadna', 'minotauro', 'ovillo', 'pasillo', 'rayos']);
});

test('bad files are refused', () => {
  assert.ok('problems' in readBook('hello'));
  assert.ok('problems' in readBook(''));
  assert.ok('problems' in readBook('{}'));
  assert.match(problemsOf(b => { b.format = 2; }), /format/);
  assert.match(problemsOf(b => { b.story.id = '../../settings'; }), /story.id/);
  assert.match(problemsOf(b => { delete b.art.teseo; }), /no drawing called "teseo"/);
  assert.match(problemsOf(b => { delete b.story.title.fr; }), /no "fr" version/);
  assert.match(problemsOf(b => { b.story.pages[0].beats[0].moves[0].target = 'dragon'; }), /"dragon"/);
});

test('drawings cannot run code, load anything or loop forever', () => {
  const xml = (text: string) => problemsOf(b => { b.art.teseo.parts[0].xml = `<svg viewBox="0 0 1 1">${text}</svg>`; });
  assert.match(xml('<script>x</script>'), /<script>/);
  assert.match(xml('<image href="https://example.com/a.png"/>'), /<image>/);
  assert.match(xml('<rect onload="x"/>'), /outside itself/);
  assert.match(xml('<rect fill="url(https://example.com)"/>'), /outside itself/);
  assert.match(xml('<rect fill="{nothing}"/>'), /no color "nothing"/);
  assert.match(problemsOf(b => { b.art.teseo.parts.find((p: any) => p.id === 'body').parent = 'head'; }), /hangs from itself/);
});

test('people share one skeleton', () => {
  const joint = (art: string, part: string) => library[art]!.parts.find(p => p.id === part)?.pivot;
  for (const part of ['head', 'eyes', 'armF', 'armB', 'legF', 'legB', 'body']) {
    assert.deepEqual(joint('ariadna', part), joint('teseo', part));
    assert.deepEqual(joint('minos', part), joint('teseo', part));
  }
});

test('named colors can be replaced', () => {
  const teseo = library.teseo!;
  const cape = teseo.parts.find(p => p.id === 'cape')!.xml;
  assert.match(cape, /\{cape\}/);
  assert.match(paint(cape, teseo.colors), /#D0402F/);
  assert.match(paint(cape, { ...teseo.colors, cape: '#00AA00' }), /#00AA00/);
});

test('a missing language falls back to the original', () => {
  assert.equal(inLanguage({ es: 'hola', en: 'hello' }, 'en'), 'hello');
  assert.equal(inLanguage({ es: 'hola' }, 'fr'), 'hola');
  assert.equal(inLanguage('♥', 'fr'), '♥');
  assert.equal(storyLanguage(['es', 'en'], 'fr'), 'es');
});
