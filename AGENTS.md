# AGENTS.md

Guidance for agents and contributors working in this repository.

## Project

`color.v` is a free, browser-only color palette generator for designers. The site
is statically generated with Astro and the interactive UI is a React island.
It is deployed at <https://color.chassis.work/>.

Each generation produces **5 colors**. Users can select a color-theory formula,
regenerate, lock individual colors, click a HEX/RGB value to copy it, and
download the palette as an SVG.

## Tech stack

- **Astro 7** — static site generation and page shell
- **React 19** — interactive UI (`App.jsx`, `WelcomeModal.jsx`, `FormulaSelect.jsx`)
- **Glisse** — Apple Liquid Glass React components (`Glass`, `Button`, `Dialog`)
- **Tailwind CSS 4** — styling, loaded through the `@tailwindcss/vite` plugin
- **Geist** — SF-like UI font, loaded from Google Fonts in `Layout.astro`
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
│   ├── App.jsx               # Main UI: glass controls, palette grid, copy/lock/download
│   ├── FormulaSelect.jsx     # Custom Glass listbox for the color formula
│   └── WelcomeModal.jsx      # Glisse Dialog shown on first visit
├── layouts/Layout.astro      # HTML shell, SEO/meta tags
├── logic/colorGenerator.js   # Conversions + all four palette generators + SVG export
├── pages/index.astro         # Renders <App client:load />
└── styles/global.css         # Tailwind import + app layout/helper styles
tests/
└── palette.spec.js           # Playwright E2E coverage
playwright.config.js          # Playwright config (system Chromium)
```

## Color logic

`src/logic/colorGenerator.js` contains the shared conversions
(`hexToRgb`, `rgbToHsl`, `hslToRgb`, `rgbToHex`, `hexToHsl`, `hslToHex`), the
contrast helper, `getRandomHexColor`, all four palette generators
(monochromatic, analogous, complementary, triadic), and `createPaletteSvg`.
`App.jsx` only imports these; keep new color math in the logic module.

The monochromatic branch of `generatePalette` is the only formula handled there;
other names fall through to random colors. `App.jsx` dispatches analogous,
complementary and triadic to their own generators. `getRandomHexColor`
intentionally makes a single `Math.random` call so the Playwright seed stays
deterministic.

Palette shape is an array of objects (every generator fills all fields):

```js
{ hex: '#RRGGBB', rgb: 'rgb(r,g,b)', hsl: { h, s, l }, locked: boolean }
```

## Testing

Playwright tests are in `tests/`. They run against the real Astro dev server,
which the config starts automatically via `pnpm dev` on port **1996**.

- **System Chromium only.** `playwright.config.js` resolves an installed
  browser: Google Chrome, Chromium, Edge or Brave in `/Applications` on macOS,
  and Chromium/Chrome in `/usr/bin` or `/snap/bin` on Linux. Playwright browsers
  are intentionally not downloaded.
  Override with `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium`.
- No `pnpm exec playwright install` is required or desired.
- Tests inject a deterministic `Math.random` LCG (seed `2`) so palette output is
  predictable. Call `seedRandom(page)` immediately before generating whenever a
  test asserts on hue relationships.
- UI elements used by tests expose `data-testid` attributes (`formula-select`,
  `formula-option-<value>`, `regenerate-button`, `reset-button`,
  `download-button`, `color-card-N`, `hex-N`, `rgb-N`, `lock-N`,
  `welcome-modal`, `start-button`). Keep them stable.
- The formula picker is the custom `FormulaSelect` listbox, not a native
  `<select>`. Tests open it by clicking `formula-select` and choose an item with
  `formula-option-<value>` — do not use `selectOption()`.
- The welcome dialog is dismissed permanently via `localStorage` key
  `colorv:welcome-dismissed`; tests run in fresh contexts so it still appears.
- Clipboard tests rely on the `clipboard-read`/`clipboard-write` permissions
  granted in the Playwright config.

## Conventions

- The UI is Liquid Glass, built with Glisse. Prefer `Glass`, `Button` and
  `Dialog` over hand-rolled glass or blur effects. The formula picker is a
  purpose-built Glass listbox in `FormulaSelect.jsx` (Glisse's native `Select`
  did not render well here). Do not wrap controls in `Glass` — they are already
  glass. Theme with the `--lg-*` custom properties in `src/styles/global.css`,
  not by restyling the components.
- The header is intentionally naked (no glass container); the chassis studio
  sponsor card is a separate `Glass` sibling.
- Persist one-time UI state in `localStorage` (for example the welcome
  dismissal) rather than showing it on every reload.
- The page's dynamic palette gradient is marked with `data-glisse-backdrop=""`
  so the glass can refract it in every browser. Keep that marker on the element
  directly behind the glass, and give glass a `borderRadius` (its shape).
- Palette swatches are `Glass` cards. Their exact swatch color is set as an
  inline `backgroundColor` so the visible color matches the HEX, and they mark
  themselves as backdrops for the glass copy/lock buttons. Copy and lock buttons
  set `tint={getContrastingTextColor(color.hex)}` so labels stay readable on
  both light and dark swatches.
- Keep color calculations in plain JavaScript; React components should stay
  focused on state and rendering.
- Preserve the 5-color palette contract unless the product spec changes.
- All palette updates must return new arrays/objects (no mutation) so locks and
  React re-renders behave correctly.
- Spacebar regenerates the palette unless focus is on a control that consumes
  Space (input, textarea, select, button, link, or listbox). The global handler
  skips those targets, `defaultPrevented` events, key repeats and modifier
  chords.
- Locked colors must survive regeneration; Reset sets the formula to `random`,
  unlocks everything, and regenerates.
- Use Tailwind utility classes for styling; component-specific non-utility rules
  live in `src/styles/global.css`.
- Run `pnpm build` and `pnpm test` before finishing a change.
