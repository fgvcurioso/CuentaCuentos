import { Directory, File, Paths } from 'expo-file-system';
import { fileName, readFileName, type Recording } from '../core/recordings';

export interface SavedRecording extends Recording { uri: string }

/** Voices stay in the app's own folder on this device. recordings.web.ts does the same for the browser. */
const root = () => new Directory(Paths.document, 'recordings');
const folder = (story: string) => new Directory(root(), story);

export async function listRecordings(story: string): Promise<SavedRecording[]> {
  if (!folder(story).exists) return [];
  return folder(story).list().flatMap(f => {
    const known = f instanceof File ? readFileName(f.name) : null;
    return known ? [{ ...known, uri: f.uri }] : [];
  });
}

/** Moves a fresh recording in. The name is new each time, so the old one is safe until this one is in place. */
export async function saveRecording(story: string, recording: Recording, source: string): Promise<SavedRecording> {
  if (!folder(story).exists) folder(story).create({ intermediates: true });
  const target = new File(folder(story), fileName(recording));
  const uri = target.uri;
  await new File(source).move(target);
  return { ...recording, uri };
}

export async function deleteRecording(recording: SavedRecording): Promise<void> {
  const file = new File(recording.uri);
  if (file.exists) file.delete();
}

export async function deleteRecordings(story: string): Promise<void> {
  if (folder(story).exists) folder(story).delete();
}
