# AGENTS.md

Guidance for agents and contributors working in this repository.

## Project

`color.v` is a free, browser-only color palette generator for designers. The site
is statically generated with Astro and the interactive UI is a React island.
It is deployed at <https://color.vannrith.com/>.

Each generation produces **5 colors**. Users can select a color-theory formula,
regenerate, lock individual colors, click a HEX/RGB value to copy it, and
download the palette as an SVG.

## Tech stack

- **Astro 7** — static site generation and page shell
- **React 19** — interactive UI (`App.jsx`, `WelcomeModal.jsx`)
- **Tailwind CSS 4** — styling, loaded through the `@tailwindcss/vite` plugin
- **Plain JavaScript** — color logic in `src/logic/colorGenerator.js`
- **Playwright** — end-to-end tests

## Commands

Use **pnpm** exclusively. The lockfile is `pnpm-lock.yaml`; do not use npm or yarn.

```sh
pnpm install       # install dependencies
pnpm dev           # dev server at http://localhost:1996
pnpm build         # production build to ./dist
pnpm preview       # preview the production build at http://localhost:1996
pnpm test          # run Playwright E2E tests (headless)
pnpm test:headed   # run Playwright tests with a visible browser
pnpm test:ui       # open the Playwright UI mode
```

## Structure

```
src/
├── components/
│   ├── App.jsx               # Main UI: controls, palette grid, copy/lock/download
│   └── WelcomeModal.jsx      # Initial welcome/start modal
├── layouts/Layout.astro      # HTML shell, SEO/meta tags
├── logic/colorGenerator.js   # Color conversions, monochromatic generator, SVG export
├── pages/index.astro         # Renders <App client:load />
└── styles/global.css         # Tailwind import + app layout/helper styles
tests/
└── palette.spec.js           # Playwright E2E coverage
playwright.config.js          # Playwright config (system Chromium)
```

## Color logic

`src/logic/colorGenerator.js` contains the shared conversions
(`hexToRgb`, `rgbToHsl`, `hslToRgb`, `rgbToHex`), contrast helper,
`generatePalette` (monochromatic), and `createPaletteSvg`.

The analogous, complementary, and triadic generators currently live in
`App.jsx` along with `hexToHSL`/`hslToHex`. If you move them, keep the UI
behavior identical and update the tests.

Palette shape is an array of objects:

```js
{ hex: '#RRGGBB', rgb: 'rgb(r,g,b)', hsl: { h, s, l }, locked: boolean }
```

## Testing

Playwright tests are in `tests/`. They run against the real Astro dev server,
which the config starts automatically via `pnpm dev` on port **1996**.

- **System Chromium only.** `playwright.config.js` resolves an installed
  Chromium (`/usr/bin/chromium`, `/usr/bin/chromium-browser`, Chrome, or
  `/snap/bin/chromium`). Playwright browsers are intentionally not downloaded.
  Override with `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium`.
- No `pnpm exec playwright install` is required or desired.
- Tests inject a deterministic `Math.random` LCG (seed `2`) so palette output is
  predictable. Call `seedRandom(page)` immediately before generating whenever a
  test asserts on hue relationships.
- UI elements used by tests expose `data-testid` attributes (`formula-select`,
  `regenerate-button`, `reset-button`, `download-button`, `color-card-N`,
  `hex-N`, `rgb-N`, `lock-N`, `welcome-modal`, `start-button`). Keep them stable.
- Clipboard tests rely on the `clipboard-read`/`clipboard-write` permissions
  granted in the Playwright config.

## Conventions

- Keep color calculations in plain JavaScript; React components should stay
  focused on state and rendering.
- Preserve the 5-color palette contract unless the product spec changes.
- All palette updates must return new arrays/objects (no mutation) so locks and
  React re-renders behave correctly.
- Spacebar regenerates the palette unless focus is in an `input` or `select`.
- Locked colors must survive regeneration; Reset sets the formula to `random`,
  unlocks everything, and regenerates.
- Use Tailwind utility classes for styling; component-specific non-utility rules
  live in `src/styles/global.css`.
- Run `pnpm build` and `pnpm test` before finishing a change.
