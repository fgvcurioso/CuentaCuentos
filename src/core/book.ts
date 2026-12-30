import { z } from 'zod';
import { acts } from './acts';
import { libraryProblems } from './art';
import type { Book, Library, Panel, Story } from './types';
import { validateStory } from './validate';

/** The shape of a book file. A test keeps it equal to types.ts. */
const id = z.string().regex(/^[\w-]{1,60}$/);
const number = z.number().min(-100000).max(100000);
const positive = z.number().positive().max(100000);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const colors = z.record(id, color);
const localized = z.union([z.string(), z.record(z.string().regex(/^[a-z]{2,3}$/), z.string())]);
const face = z.enum(['left', 'right']);
const loop = z.strictObject({
  part: id.optional(), prop: z.enum(['x', 'y', 'rotate', 'scaleY', 'opacity']), amount: number, period: positive.min(0.1),
  phase: number.optional(), wave: z.enum(['sine', 'blink']).optional(),
});
const element = z.strictObject({
  id, art: id.optional(), text: localized.optional(), color: color.optional(), colors: colors.optional(), x: number, y: number, height: positive.max(5000),
  face: face.optional(), rotate: number.optional(), scale: number.optional(), opacity: number.optional(), reveal: number.optional(),
  pose: z.record(id, number).optional(), hide: z.array(id).optional(), loops: z.array(loop).optional(),
});
const panel = z.strictObject({
  id, rect: z.tuple([number, number, positive, positive]), color: color.optional(), backdrop: id.optional(),
  backdropAt: z.strictObject({ x: number, y: number, height: positive.max(5000) }).optional(), elements: z.array(element).max(60),
});
const target = z.string().max(130);
const move = z.strictObject({
  target: z.union([target, z.array(target)]), at: number.min(0).optional(), for: number.min(0).max(60).optional(),
  ease: z.enum(['linear', 'in', 'out', 'inOut', 'back']).optional(), act: z.enum(Object.keys(acts)).optional(),
  x: number.optional(), y: number.optional(), dx: number.optional(), dy: number.optional(), rotate: number.optional(), scale: number.optional(),
  opacity: number.optional(), reveal: number.optional(), face: face.optional(), amount: number.optional(),
});
const beat = z.strictObject({
  speaker: id, text: localized, seconds: positive.max(60).optional(),
  bubble: z.strictObject({ panel: id, x: number, y: number, width: positive, shift: number.optional() }).optional(),
  show: z.array(id).optional(), moves: z.array(move).max(100).optional(),
});
export const storySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,60}$/), title: localized, subtitle: localized, languages: z.array(z.string().regex(/^[a-z]{2,3}$/)).min(1), narrator: id,
  voices: z.record(id, z.strictObject({ name: localized, pitch: z.number().min(0.1).max(2), rate: z.number().min(0.1).max(2) })),
  cover: panel, pages: z.array(z.strictObject({ id, title: localized, panels: z.array(panel).max(12), beats: z.array(beat).max(40) })).max(40),
});
const pair = z.tuple([number, number]);
const art = z.strictObject({
  id, width: positive, height: positive, anchor: pair, loops: z.array(loop), colors,
  parts: z.array(z.strictObject({ id, xml: z.string().max(200000), box: z.tuple([number, number, positive, positive]), pivot: pair, parent: id.optional() })).max(60),
});
export const bookSchema = z.strictObject({ format: z.literal(1), story: storySchema, art: z.record(id, art) });

/** Packs a story with the drawings it uses. */
export function bookOf(story: Story, library: Library): Book {
  const used = new Set<string>();
  const look = (p: Panel) => {
    if (p.backdrop) used.add(p.backdrop);
    for (const e of p.elements) if (e.art) used.add(e.art);
  };
  look(story.cover);
  for (const page of story.pages) page.panels.forEach(look);
  return { format: 1, story, art: Object.fromEntries([...used].sort().map(name => [name, library[name]!])) };
}

export type Reading = { book: Book } | { problems: string[] };

/** Reads a book file. The file can come from anywhere, so everything in it is checked before use. */
export function readBook(text: string): Reading {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { problems: ['the file is not a story'] }; }
  const shape = bookSchema.safeParse(data);
  if (!shape.success) return { problems: shape.error.issues.slice(0, 10).map(i => `${i.path.join('.') || 'file'}: ${i.message}`) };
  const book = shape.data as Book;
  const problems = [...libraryProblems(book.art), ...validateStory(book.story, book.art)];
  return problems.length > 0 ? { problems } : { book };
}
