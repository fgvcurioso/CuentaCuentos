import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compilePage } from '../src/core/compile';
import { STAGE } from '../src/core/types';
import { validateStory } from '../src/core/validate';
import { inLanguage } from '../src/core/text';
import { readArt, readLibrary, readStories } from '../tools/build-stories';

const library = readLibrary();
const CAPTION_TOP = STAGE.height - 134;

for (const story of [...readStories(), ...readStories('examples')]) {
  test(`${story.id}: nothing is broken`, () => assert.deepEqual(validateStory(story, library), []));

  test(`${story.id}: panels stay on the page, clear of the caption and each other`, () => {
    for (const page of story.pages) {
      page.panels.forEach(({ id, rect: [x, y, w, h] }, i) => {
        assert.ok(x >= 0 && y >= 0 && x + w <= STAGE.width && y + h <= CAPTION_TOP, `${page.id}/${id}`);
        for (const { id: other, rect: [a, b, c, d] } of page.panels.slice(i + 1)) {
          assert.ok(x + w <= a || a + c <= x || y + h <= b || b + d <= y, `${page.id}: ${id} and ${other} overlap`);
        }
      });
    }
  });

  test(`${story.id}: speech bubbles stay on the page`, () => {
    for (const page of story.pages) for (const { bubble, text: all } of page.beats) for (const language of story.languages) {
      if (!bubble) continue;
      const text = inLanguage(all, language);
      const panel = page.panels.find(p => p.id === bubble.panel)!;
      const left = panel.rect[0] + bubble.x - bubble.width / 2 + (bubble.shift ?? 0);
      const lines = Math.ceil((text.length * 21) / (bubble.width - 64));
      assert.ok(left >= 0 && left + bubble.width <= STAGE.width, `"${text}" is off to the side`);
      assert.ok(panel.rect[1] + bubble.y - 78 - lines * 47 >= 0, `"${text}" is cut off at the top`);
    }
  });

  test(`${story.id}: captions fit on two lines in every language`, () => {
    for (const page of story.pages) for (const { bubble, text } of page.beats) for (const language of story.languages) {
      if (!bubble) assert.ok(inLanguage(text, language).length <= 145, inLanguage(text, language));
    }
  });

  test(`${story.id}: a page takes less than a minute`, () => {
    for (const page of story.pages) assert.ok(compilePage(page, library).duration < 60, page.id);
  });
}

test('a drawing is split into its groups, and ids do not clash between drawings', () => {
  const art = readArt('a', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs>
    <g id="one"><rect x="10" y="20" width="30" height="40" fill="url(#g)"/></g><g id="two"><circle cx="70" cy="70" r="10"/></g></svg>`, { parts: { two: { parent: 'one', pivot: [70, 60] } } });
  assert.deepEqual(art.parts.map(p => p.id), ['one', 'two']);
  assert.deepEqual(art.parts[0]!.box, [2, 12, 46, 56]);
  assert.match(art.parts[0]!.xml, /url\(#a-g\)/);
  assert.match(art.parts[0]!.xml, /id="a-g"/);
  assert.throws(() => readArt('a', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9"/></svg>', { parts: { wing: {} } }), /no part "wing"/);
});
