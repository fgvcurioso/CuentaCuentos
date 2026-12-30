import type { Beat, Page, Story } from './types';

/** `all` is for a sound that needs no translation, such as a roar. */
export const EVERY_LANGUAGE = 'all';

export interface Recording {
  /** The line it belongs to. See lineId. */
  line: string;
  /** A language code or EVERY_LANGUAGE. */
  scope: string;
  /** When it was made. The newest of a line and scope counts. */
  stamp: number;
}

/**
 * Names a line by what it says, so that a recording stays with its line when a story gets new lines,
 * and is not used for a line that says something else now.
 */
export function lineId(story: Story, page: Page, beat: Beat): string {
  const words = typeof beat.text === 'string' ? beat.text : beat.text[story.languages[0]!] ?? '';
  let hash = 0x811c9dc5;
  for (const c of `${page.id}|${beat.speaker}|${words}`) hash = Math.imul(hash ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

export const fileName = ({ line, scope, stamp }: Recording): string => `${line}.${scope}.${stamp}.m4a`;

export function readFileName(name: string): Recording | null {
  const match = /^([0-9a-f]{8})\.([a-z]{2,3})\.(\d+)\.m4a$/.exec(name);
  return match && { line: match[1]!, scope: match[2]!, stamp: Number(match[3]) };
}

/** The recording to play: one in this language, or else one for every language. */
export function pickRecording<T extends Recording>(all: T[], line: string, language: string): T | undefined {
  const newest = (scope: string) => all.filter(r => r.line === line && r.scope === scope).sort((a, b) => b.stamp - a.stamp)[0];
  return newest(language) ?? newest(EVERY_LANGUAGE);
}
