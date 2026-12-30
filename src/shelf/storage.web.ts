import * as DocumentPicker from 'expo-document-picker';
import type { Book } from '../core/types';
import type { Settings } from './storage';

/** The browser is only for trying the app out: it keeps stories if it can. */
const PREFIX = 'cuentacuentos/';
const read = (key: string) => { try { return localStorage.getItem(PREFIX + key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(PREFIX + key, value); } catch { /* not kept */ } };

export async function savedBooks(): Promise<string[]> {
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(`${PREFIX}book/`)).sort().map(k => localStorage.getItem(k)!);
  } catch { return []; }
}
export async function saveBook(book: Book): Promise<void> { write(`book/${book.story.id}`, JSON.stringify(book)); }
export async function removeBook(id: string): Promise<void> { try { localStorage.removeItem(`${PREFIX}book/${id}`); } catch { /* nothing kept */ } }

export async function shareBook(book: Book): Promise<void> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(book)]));
  link.download = `${book.story.id}.cuento`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function pickBook(): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ base64: false });
  return picked.canceled ? null : picked.assets[0]!.file!.text();
}

export async function loadSettings(): Promise<Settings> { return JSON.parse(read('settings') ?? '{}'); }
export async function saveSettings(value: Settings): Promise<void> { write('settings', JSON.stringify(value)); }
