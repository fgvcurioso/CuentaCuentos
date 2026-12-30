import { useCallback, useEffect, useState } from 'react';
import { bookOf, readBook } from '../core/book';
import type { Book } from '../core/types';
import { library, stories } from '../generated/content';
import { deleteRecordings } from './recordings';
import { pickBook, removeBook, saveBook, savedBooks, shareBook } from './storage';

export interface ShelfBook extends Book { builtIn: boolean }
export type Added = 'added' | 'updated' | 'cancelled' | 'already' | 'unreadable' | 'failed';

const builtIn: ShelfBook[] = stories.map(s => ({ ...bookOf(s, library), builtIn: true }));

/** The stories that come with the app, and the ones added on this device. */
export function useShelf() {
  const [saved, setSaved] = useState<ShelfBook[]>([]);

  useEffect(() => {
    let mounted = true;
    savedBooks().then(texts => {
      if (!mounted) return;
      // A damaged file is left alone on the device, but not shown.
      setSaved(texts.map(readBook).flatMap(r => ('book' in r ? [{ ...r.book, builtIn: false }] : [])));
    }).catch(e => console.warn('Could not read the shelf', e));
    return () => { mounted = false; };
  }, []);

  const add = useCallback(async (): Promise<Added> => {
    try {
      const text = await pickBook();
      if (text === null) return 'cancelled';
      const reading = readBook(text);
      if ('problems' in reading) {
        console.warn('Not a valid story', reading.problems);
        return 'unreadable';
      }
      const { book } = reading;
      if (builtIn.some(b => b.story.id === book.story.id)) return 'already';
      await saveBook(book);
      const known = saved.some(b => b.story.id === book.story.id);
      setSaved(all => [...all.filter(b => b.story.id !== book.story.id), { ...book, builtIn: false }]);
      return known ? 'updated' : 'added';
    } catch (e) {
      console.warn('Could not add a story', e);
      return 'failed';
    }
  }, [saved]);

  const remove = useCallback(async (id: string) => {
    await removeBook(id);
    setSaved(all => all.filter(b => b.story.id !== id));
    await deleteRecordings(id).catch(e => console.warn('Could not delete the recordings', e));
  }, []);

  // Only the book itself: anything extra would make another device refuse the file.
  const share = useCallback(({ format, story, art }: Book) => shareBook({ format, story, art }), []);

  return { books: [...builtIn, ...saved], add, remove, share };
}
