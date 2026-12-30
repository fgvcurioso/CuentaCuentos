/**
 * Reads library/ and stories/, checks them, and writes src/generated/content.ts.
 *
 * A drawing is an SVG file. If all its top-level shapes are <g id="..."> groups, each
 * group becomes a part that can move on its own. An optional .json file with the
 * same name says where each part turns (`pivot`), what it hangs from (`parent`),
 * the drawing's `anchor`, movement it always has (`loops`), and names for its `colors`.
 * People share `library/skeletons/person.json`, so that hair or clothes made for one fit the others.
 */
import { DOMParser, XMLSerializer, type Element as XElement } from '@xmldom/xmldom';
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { libraryProblems } from '../src/core/art';
import { validateStory } from '../src/core/validate';
import type { Art, ArtPart, Library, Loop, Story } from '../src/core/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

interface Rig {
  skeleton?: string;
  colors?: Record<string, string>;
  anchor?: [number, number];
  parts?: Record<string, { pivot?: [number, number]; parent?: string }>;
  loops?: Loop[];
}

const round = (n: number) => Math.round(n * 10) / 10;

export function readArt(id: string, svg: string, own: Rig, skeleton?: Rig): Art {
  const rig: Rig = { ...skeleton, ...own };
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement!;
  const viewBox = (doc.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  if (viewBox.length !== 4 || viewBox[0] !== 0 || viewBox[1] !== 0) throw new Error(`${id}: the viewBox must be "0 0 width height"`);
  const width = viewBox[2]!, height = viewBox[3]!;
  const out = new XMLSerializer();
  // Several drawings can share a page, so ids that are pointed at must not repeat.
  const named = (xml: string) => Object.entries(rig.colors ?? {}).reduce((s, [name, hex]) => {
    if (!new RegExp(hex, 'i').test(svg)) throw new Error(`${id}.json: the drawing has no color ${hex} (${name})`);
    return s.replace(new RegExp(hex, 'gi'), `{${name}}`);
  }, xml);
  const text = (e: XElement) => out.serializeToString(e)
    .replace(/ xmlns="[^"]*"/g, '')
    .replace(/url\(#([^)]+)\)/g, `url(#${id}-$1)`)
    .replace(/(<(?:linearGradient|radialGradient|clipPath)[^>]*? id=")/g, `$1${id}-`)
    .replace(/>\s+</g, '><');

  const children = Array.from(doc.childNodes).filter((n): n is XElement => n.nodeType === 1);
  const defs = children.filter(c => c.tagName === 'defs').map(text).join('');
  const shapes = children.filter(c => c.tagName !== 'defs' && c.tagName !== 'title');
  const rigged = shapes.length > 0 && shapes.every(s => s.tagName === 'g' && s.getAttribute('id'));
  const groups = rigged
    ? shapes.map(s => ({ id: s.getAttribute('id')!, body: text(s) }))
    : [{ id: 'all', body: shapes.map(text).join('') }];

  const names = new Set(groups.map(g => g.id));
  // A skeleton may have joints that this drawing does not use.
  const joints = { ...Object.fromEntries(Object.entries(skeleton?.parts ?? {}).filter(([name]) => names.has(name))), ...own.parts };
  for (const [name, p] of Object.entries(joints)) {
    if (!names.has(name)) throw new Error(`${id}.json: the drawing has no part "${name}"`);
    if (p.parent && !names.has(p.parent)) throw new Error(`${id}.json: the drawing has no part "${p.parent}"`);
  }

  const parts = groups.map((g): ArtPart => {
    const wrap = (box: number[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}">${defs}${g.body}</svg>`;
    const b = new Resvg(wrap([0, 0, width, height])).getBBox();
    if (!b) throw new Error(`${id}: the part "${g.id}" is empty`);
    const box: ArtPart['box'] = [Math.floor(b.x) - 8, Math.floor(b.y) - 8, Math.ceil(b.width) + 16, Math.ceil(b.height) + 16];
    const joint = joints[g.id];
    return {
      id: g.id, xml: named(wrap(box)), box,
      pivot: joint?.pivot ?? [round(b.x + b.width / 2), round(b.y + b.height / 2)],
      ...(joint?.parent ? { parent: joint.parent } : {}),
    };
  });
  return { id, width, height, anchor: rig.anchor ?? [width / 2, height / 2], parts, loops: rig.loops ?? [], colors: rig.colors ?? {} };
}

export function readLibrary(dir = join(root, 'library')): Library {
  const library: Library = {};
  for (const kind of readdirSync(dir).filter(k => k !== 'skeletons')) {
    for (const file of readdirSync(join(dir, kind)).filter(f => f.endsWith('.svg')).sort()) {
      const id = basename(file, '.svg');
      if (library[id]) throw new Error(`Two drawings are called "${id}"`);
      const rigFile = join(dir, kind, `${id}.json`);
      const rig: Rig = existsSync(rigFile) ? JSON.parse(readFileSync(rigFile, 'utf8')) : {};
      const skeleton: Rig | undefined = rig.skeleton ? JSON.parse(readFileSync(join(dir, 'skeletons', `${rig.skeleton}.json`), 'utf8')) : undefined;
      library[id] = readArt(id, readFileSync(join(dir, kind, file), 'utf8'), rig, skeleton);
    }
  }
  return library;
}

export function readStories(dir = join(root, 'stories')): Story[] {
  return readdirSync(dir).sort().map(id => {
    const story = JSON.parse(readFileSync(join(dir, id, 'story.json'), 'utf8'));
    return { ...story, id } as Story;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const library = readLibrary();
  const stories = readStories();
  const problems = libraryProblems(library).concat(stories.flatMap(s => validateStory(s, library)));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  mkdirSync(join(root, 'src/generated'), { recursive: true });
  writeFileSync(join(root, 'src/generated/content.ts'), [
    '// Written by tools/build-stories.ts. Do not edit.',
    "import type { Library, Story } from '../core/types';",
    `export const library = ${JSON.stringify(library)} as unknown as Library;`,
    `export const stories = ${JSON.stringify(stories)} as unknown as Story[];`,
    '',
  ].join('\n'));
  console.log(`${stories.length} ${stories.length === 1 ? 'story' : 'stories'}, ${Object.keys(library).length} drawings`);
}
