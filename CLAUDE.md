# CuentaCuentos

Animated storybooks for Fidel's kids. He writes the stories now; later, the kids will make their own inside the app.
So a story must stay plain data (`stories/*/story.json`), and nothing in `src/` may know about a particular one.

- README.md explains the structure and how to write stories and drawings.
- Before committing: `npm run typecheck && npm test`.
- `src/core/` has no React and no platform code. `src/generated/` is built: never edit it.
- Animate only transforms and opacity, so that everything can run on the native driver. Redrawing an SVG per frame is too slow.
- App text and stories are in Spanish; code and docs are in English.
- Stories are for young children: no blood, and nobody dies on screen.
- Look at a changed page in the browser (`npm run web`) at 914 x 411, not only at the tests.
