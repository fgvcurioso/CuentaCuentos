/** Writes every story in stories/ and examples/ as a .cuento file that the app can add to its shelf. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bookOf, readBook } from '../src/core/book';
import { readLibrary, readStories } from './build-stories';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const library = readLibrary();
mkdirSync(join(root, 'build'), { recursive: true });
for (const story of [...readStories(), ...readStories(join(root, 'examples'))]) {
  const text = JSON.stringify(bookOf(story, library));
  const reading = readBook(text);
  if ('problems' in reading) throw new Error(reading.problems.join('\n'));
  writeFileSync(join(root, 'build', `${story.id}.cuento`), text);
  console.log(`build/${story.id}.cuento`);
}
