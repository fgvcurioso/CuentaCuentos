import type { Art, Library } from './types';

/** Fills in the named colors of a drawing. */
export const paint = (xml: string, colors: Record<string, string>): string =>
  xml.replace(/\{(\w+)\}/g, (whole, name: string) => colors[name] ?? whole);

const TAGS = new Set(['svg', 'g', 'defs', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath']);

/** What is wrong with a drawing. Drawings also come from files, so nothing is taken for granted. */
export function artProblems(id: string, art: Art): string[] {
  const problems: string[] = [];
  const parts = new Map(art.parts.map(p => [p.id, p]));
  if (art.id !== id) problems.push(`the drawing "${id}" calls itself "${art.id}"`);
  if (parts.size !== art.parts.length) problems.push(`the drawing "${id}" has two parts with the same name`);
  for (const part of art.parts) {
    const seen = new Set<string>();
    for (let link: string | undefined = part.id; link; link = parts.get(link)?.parent) {
      if (!parts.has(link)) { problems.push(`the drawing "${id}" has no part "${link}"`); break; }
      if (seen.has(link)) { problems.push(`the part "${part.id}" of "${id}" hangs from itself`); break; }
      seen.add(link);
    }
    for (const [, tag] of part.xml.matchAll(/<\/?\s*([^\s/>]+)/g)) {
      if (!TAGS.has(tag!)) { problems.push(`the drawing "${id}" uses <${tag}>, which is not allowed`); break; }
    }
    if (/\b(href|on\w+)\s*=|url\((?!#)/i.test(part.xml)) problems.push(`the drawing "${id}" points outside itself`);
    for (const [, name] of part.xml.matchAll(/\{(\w+)\}/g)) {
      if (!art.colors[name!]) { problems.push(`the drawing "${id}" has no color "${name}"`); break; }
    }
  }
  for (const loop of art.loops) if (loop.part && !parts.has(loop.part)) problems.push(`the drawing "${id}" has no part "${loop.part}"`);
  return problems;
}

export const libraryProblems = (library: Library): string[] => Object.entries(library).flatMap(([id, art]) => artProblems(id, art));
