# CuentaCuentos

Animated, narrated storybooks for Android: comic pages whose characters move and speak.
Expo (React Native), TypeScript. No account, no server.

The first story is *Ariadna, Teseo y el Minotauro*, in five pages.

## Install it on Android

Every push to `main` builds an APK. On the phone, open
<https://github.com/fgvcurioso/CuentaCuentos/releases/download/android/cuentacuentos.apk>, then open the file.

The voice is the phone's own text-to-speech. If it does not speak Spanish, install a Spanish voice in the phone's
text-to-speech settings. The APK is signed with React Native's public debug key, which is fine for personal use.

## Watch a story

- Tap the page to pause and to go on.
- The speaker button switches to the book: the voice is silent, and each tap tells the next line, so that you read aloud.
- The thread on the right shows the pages. Tap a knot to open that page.

## Run it from the code

```sh
npm install
npm start        # scan the code with Expo Go, or press w for the browser
npm test
```

## How it is organized

| Folder | What it holds |
| --- | --- |
| `stories/<id>/story.json` | One story: pages, panels, lines and movement. Data only. |
| `library/` | Drawings that any story can use: characters, props, backdrops. |
| `src/core/` | The story format, the actions, and the compiler from beats to keyframes. No React. |
| `src/player/` | Draws a compiled page, runs its clock and speaks its lines. |
| `src/ui/` | Shelf, reader and buttons. |
| `tools/build-stories.ts` | Checks everything and writes `src/generated/`. |

A new story, drawing or action is a new file or entry. The player does not change.

## Write a story

A **page** has **panels** (the comic frames) and **beats** (one spoken line each, with what moves meanwhile).
The stage is 1600 x 900 units, and the bottom 134 belong to the caption. `src/core/types.ts` documents every field.

```json
{
  "speaker": "ariadna",
  "text": "¡Lo lograste!",
  "show": ["abrazo"],
  "bubble": { "panel": "abrazo", "x": 215, "y": 130, "width": 360 },
  "moves": [
    { "target": "ariadna2", "act": "jump", "for": 0.6 },
    { "target": "teseo2", "x": 440, "for": 1.2 },
    { "target": "teseo2.armF", "rotate": -70 }
  ]
}
```

- `show` reveals panels. `bubble` puts the line in a speech bubble; without it, the line is the caption.
- `target` is an element, a part of one (`teseo.armF`) or a panel's camera (`panel:abrazo`).
- Move with `x`, `y`, `dx`, `dy`, `rotate`, `scale`, `opacity`, `reveal`, `face`, or a ready-made `act`:
  `walk`, `run`, `jump`, `shake`, `quake`, `nod`, `wave`, `slash`, `fall`, `pop`, `vanish`.
- `at` and `for` are seconds from the start of the beat. A beat ends when its voice and its moves have both ended.

After a change, run `npm run stories`. It names any mistake, such as a misspelled part or two moves that overlap.

## Add a drawing

Put an SVG in `library/`, with `viewBox="0 0 width height"`. That is enough for a prop or a backdrop.

To move its parts separately, make every top-level shape a `<g id="...">` and add a `.json` file with the same name:

```json
{
  "anchor": [200, 578],
  "parts": { "body": { "pivot": [200, 470] }, "armF": { "pivot": [152, 296], "parent": "body" } },
  "loops": [{ "part": "body", "prop": "scaleY", "amount": 0.012, "period": 3 }]
}
```

`anchor` is the point that `x` and `y` place, usually the feet. Draw characters facing right.
The actions look for parts called `head`, `body`, `armF`, `armB`, `legF` and `legB` (front and back).
