import { compilePage, StoryError } from './compile';
import type { Library, Panel, Story } from './types';

function checkBackdrop(panel: Panel, library: Library) {
  const at = panel.backdropAt;
  const art = panel.backdrop && library[panel.backdrop];
  if (!at || !art) return;
  const [, , w, h] = panel.rect;
  const width = (at.height * art.width) / art.height;
  if (at.x - width / 2 > 0 || at.x + width / 2 < w || at.y - at.height / 2 > 0 || at.y + at.height / 2 < h) {
    throw new StoryError(`The backdrop of panel "${panel.id}" does not fill it`);
  }
}

/** Every problem in a story, in words its author can act on. */
export function validateStory(story: Story, library: Library): string[] {
  const problems: string[] = [];
  const attempt = (where: string, work: () => void) => {
    try { work(); } catch (e) {
      if (!(e instanceof StoryError)) throw e;
      problems.push(`${story.id} / ${where}: ${e.message}`);
    }
  };
  if (story.pages.length === 0) problems.push(`${story.id}: the story has no pages`);
  if (!story.voices[story.narrator]) problems.push(`${story.id}: the narrator "${story.narrator}" has no voice`);
  attempt('cover', () => checkBackdrop(story.cover, library));
  attempt('cover', () => compilePage({ id: 'cover', title: '', panels: [story.cover], beats: [] }, library));

  const ids = new Set<string>();
  for (const page of story.pages) {
    if (ids.has(page.id)) problems.push(`${story.id}: two pages are called "${page.id}"`);
    ids.add(page.id);
    if (page.beats.length === 0) problems.push(`${story.id} / ${page.id}: the page has no beats`);
    for (const beat of page.beats) {
      if (!story.voices[beat.speaker]) problems.push(`${story.id} / ${page.id}: "${beat.speaker}" has no voice`);
    }
    for (const panel of page.panels) attempt(page.id, () => checkBackdrop(panel, library));
    attempt(page.id, () => compilePage(page, library));
  }
  return problems;
}
