# color.v

A free, browser-only color palette generator for designers. Pick a color-theory
formula, generate a five-color palette, lock colors you like, copy HEX/RGB
values, and export the palette as an SVG.

Deployed at <https://color.chassis.work/>.

![The color.v palette generator showing five generated color swatches](./public/screenshot.jpeg)

## Stack

- **Astro 7** — static site generation
- **React 19** — interactive UI island
- **Glisse** — Apple Liquid Glass component library
- **Tailwind CSS 4** — styling via `@tailwindcss/vite`
- **Playwright** — end-to-end tests (system Chromium)

## Development

Requires Node 22.23.4+ and **pnpm** (the only supported package manager).

```sh
pnpm install       # install dependencies
pnpm dev           # dev server at http://localhost:1996
pnpm build         # production build to ./dist
pnpm preview       # preview the production build
```

## Testing

```sh
pnpm test          # headless Playwright run
pnpm test:headed   # visible browser
pnpm test:ui       # Playwright UI mode
```

Tests run against the Astro dev server on port **1996** and use the Chromium
installed on your system (no `playwright install` step). On macOS the config
looks for Google Chrome, Chromium, Edge and Brave in `/Applications`; on Linux
it looks for Chromium/Chrome in `/usr/bin` and `/snap/bin`. Override the browser
path with `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium`.

See [AGENTS.md](./AGENTS.md) for architecture, conventions, and test details.
