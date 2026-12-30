import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Book } from '../core/types';

/** Files on the device. storage.web.ts does the same for the browser. */
const shelf = () => new Directory(Paths.document, 'stories');
const fileOf = (id: string) => new File(shelf(), `${id}.cuento`);
const settings = () => new File(Paths.document, 'settings.json');

let last: Promise<unknown> = Promise.resolve();

/**
 * Writes beside the old file and then swaps, so that a crash never leaves half a story.
 * Writes happen one after another: two at once could mix their files.
 */
function replaceFile(target: File, text: string): Promise<void> {
  const work = last.catch(() => {}).then(async () => {
    const fresh = new File(target.parentDirectory, `${target.name}.new`);
    if (fresh.exists) fresh.delete();
    fresh.create();
    await fresh.write(text);
    if (target.exists) target.delete();
    await fresh.move(new File(target.uri));
  });
  last = work;
  return work;
}

export async function savedBooks(): Promise<string[]> {
  if (!shelf().exists) return [];
  const files = shelf().list().filter((f): f is File => f instanceof File);
  const names = new Set(files.map(f => f.name));
  // A leftover without its original is a finished write whose swap was interrupted.
  const whole = files.filter(f => f.name.endsWith('.cuento') || (f.name.endsWith('.cuento.new') && !names.has(f.name.slice(0, -4))));
  return Promise.all(whole.sort((a, b) => a.name.localeCompare(b.name)).map(f => f.text()));
}

export async function saveBook(book: Book): Promise<void> {
  if (!shelf().exists) shelf().create({ intermediates: true });
  await replaceFile(fileOf(book.story.id), JSON.stringify(book));
}

export async function removeBook(id: string): Promise<void> {
  for (const file of [fileOf(id), new File(shelf(), `${id}.cuento.new`)]) if (file.exists) file.delete();
}

export async function shareBook(book: Book): Promise<void> {
  const copy = new File(Paths.cache, `${book.story.id}.cuento`);
  await replaceFile(copy, JSON.stringify(book));
  await Sharing.shareAsync(copy.uri, { mimeType: 'application/octet-stream' });
}

const LARGEST = 8_000_000;

/** Lets the user choose a file. Returns null when they change their mind. */
export async function pickBook(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const { uri, size } = picked.assets[0]!;
  return (size ?? 0) > LARGEST ? '' : new File(uri).text();
}

export interface Settings { language?: string }

export async function loadSettings(): Promise<Settings> {
  try { return settings().exists ? JSON.parse(await settings().text()) : {}; } catch { return {}; }
}

export async function saveSettings(value: Settings): Promise<void> {
  await replaceFile(settings(), JSON.stringify(value));
}
