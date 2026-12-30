import type { Recording } from '../core/recordings';
import type { SavedRecording } from './recordings';

/** In the browser, voices last until the page is closed. */
const kept = new Map<string, SavedRecording[]>();

export async function listRecordings(story: string): Promise<SavedRecording[]> { return kept.get(story) ?? []; }
export async function saveRecording(story: string, recording: Recording, source: string): Promise<SavedRecording> {
  const saved = { ...recording, uri: source };
  kept.set(story, [...(kept.get(story) ?? []), saved]);
  return saved;
}
export async function deleteRecording(recording: SavedRecording): Promise<void> {
  for (const [story, all] of kept) kept.set(story, all.filter(r => r.uri !== recording.uri));
}
export async function deleteRecordings(story: string): Promise<void> { kept.delete(story); }
