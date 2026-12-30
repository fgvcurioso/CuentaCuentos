import type { Localized } from './types';

/** The text in a language, or in the first one it has. */
export function inLanguage(text: Localized, language: string): string {
  return typeof text === 'string' ? text : text[language] ?? Object.values(text)[0] ?? '';
}

export const versions = (text: Localized): string[] => (typeof text === 'string' ? [text] : Object.values(text));

/** The language to tell a story in: the wanted one, or the original when the story lacks it. */
export const storyLanguage = (languages: string[], wanted: string): string =>
  languages.includes(wanted) ? wanted : languages[0]!;
