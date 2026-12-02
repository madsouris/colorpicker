import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Seed for the deterministic PRNG injected into the page. Seed 2 produces
// saturated base colors both for single-hex formulas and for the RGB triple
// used by the monochromatic generator, which keeps color-theory assertions stable.
const SEED = 2;

// Replace Math.random with a small LCG so palettes are reproducible. Tests can
// re-seed immediately before generating when they assert on hue relationships.
test.beforeEach(async ({ page }) => {
  await page.addInitScript((seed) => {
    let state = seed >>> 0;
    Math.random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    window.__seedRandom = (nextSeed) => {
      state = nextSeed >>> 0;
    };
  }, SEED);
});

const colorCards = (page) => page.locator('[data-testid^="color-card-"]');

async function seedRandom(page, seed = SEED) {
  await page.evaluate((value) => window.__seedRandom(value), seed);
}

async function waitForAppReady(page) {
  await page.waitForFunction(() => document.documentElement.dataset.appReady === 'true');
}

async function startApp(page) {
  await page.goto('/');
  await waitForAppReady(page);
  await expect(page.getByTestId('welcome-modal')).toBeVisible();
  await page.getByTestId('start-button').click();
  await expect(page.getByTestId('welcome-modal')).toBeHidden();
  await expect(colorCards(page)).toHaveCount(5);
}

async function selectFormula(page, formula) {
  await page.getByTestId('formula-select').click();
  await page.getByTestId(`formula-option-${formula}`).click();
  await expect(page.getByTestId('formula-select')).toHaveAttribute('data-value', formula);
}

async function hexValues(page) {
  return (await page.locator('[data-testid^="hex-"]').allTextContents()).map((text) => text.trim());
}

async function rgbValues(page) {
  return (await page.locator('[data-testid^="rgb-"]').allTextContents()).map((text) => text.trim());
}

function hexToHsl(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s: s * 100, l: l * 100 };
}

function hexToRgbString(hex) {
  const value = hex.replace('#', '');
  return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)})`;
}

function circularDistance(a, b) {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

test.describe('color.v app shell', () => {
  test('shows the welcome modal and starts the app', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);

    await expect(page.getByTestId('welcome-modal')).toBeVisible();
    await expect(page.getByTestId('welcome-modal')).toContainText('Welcome!');
    await expect(page.getByTestId('start-button')).toBeVisible();

    await page.getByTestId('start-button').click();

    await expect(page.getByTestId('welcome-modal')).toBeHidden();
    await expect(page.getByTestId('formula-select')).toBeVisible();
  });

  test('remembers the welcome dismissal across reloads', async ({ page }) => {
    await startApp(page);

    await page.reload();
    await waitForAppReady(page);

    await expect(page.getByTestId('welcome-modal')).toBeHidden();
    await expect(colorCards(page)).toHaveCount(5);
  });

  test('renders five colors with hex, rgb and matching swatch backgrounds', async ({ page }) => {
    await startApp(page);

    await expect(colorCards(page)).toHaveCount(5);
    const hexes = await hexValues(page);
    const rgbs = await rgbValues(page);

    expect(hexes).toHaveLength(5);
    expect(rgbs).toHaveLength(5);

    for (let index = 0; index < 5; index += 1) {
      expect(hexes[index]).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(rgbs[index]).toMatch(/^rgb\(\d+,\d+,\d+\)$/);

      const background = await colorCards(page)
        .nth(index)
        .evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(background).toBe(hexToRgbString(hexes[index]));
    }
  });

  test('loads without console or page errors', async ({ page }) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await startApp(page);
    await page.getByTestId('regenerate-button').click();
    await expect(colorCards(page)).toHaveCount(5);

    expect(errors).toEqual([]);
  });

  test('exposes canonical URL and social metadata', async ({ page }) => {
    await page.goto('/');
    await waitForAppReady(page);

    await expect(page).toHaveTitle('color.v — Free Color Palette Generator');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://color.chassis.work/'
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://color.chassis.work/'
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://color.chassis.work/feature.jpg'
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image'
    );

    const structuredData = JSON.parse(
      await page.locator('script[type="application/ld+json"]').textContent()
    );
    expect(structuredData['@type']).toBe('WebApplication');
    expect(structuredData.url).toBe('https://color.chassis.work/');
  });
});

test.describe('generation', () => {
  test('Regenerate button creates a new palette', async ({ page }) => {
    await startApp(page);
    const before = (await hexValues(page)).join(',');

    await page.getByTestId('regenerate-button').click();

    await expect
      .poll(async () => (await hexValues(page)).join(','))
      .not.toBe(before);
    await expect(colorCards(page)).toHaveCount(5);
  });

  test('Space key creates a new palette', async ({ page }) => {
    await startApp(page);
    const before = (await hexValues(page)).join(',');

    await page.keyboard.press('Space');

    await expect
      .poll(async () => (await hexValues(page)).join(','))
      .not.toBe(before);
    await expect(colorCards(page)).toHaveCount(5);
  });

  test('Space on a focused control does not regenerate the palette', async ({ page }) => {
    await startApp(page);
    const before = (await hexValues(page)).join(',');

    const trigger = page.getByTestId('formula-select');
    await trigger.click();
    await expect(page.getByTestId('formula-option-random')).toBeFocused();

    // Move focus to the last option and choose it with Space. The global
    // shortcut must leave the key to the listbox instead of regenerating.
    await page.keyboard.press('End');
    await expect(page.getByTestId('formula-option-triadic')).toBeFocused();
    await page.keyboard.press('Space');

    await expect(trigger).toHaveAttribute('data-value', 'triadic');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect((await hexValues(page)).join(',')).toBe(before);
  });

  test('formula dropdown exposes every formula', async ({ page }) => {
    await startApp(page);
    const trigger = page.getByTestId('formula-select');

    await expect(trigger).toHaveAttribute('data-value', 'random');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    const formulas = [
      ['random', 'Random'],
      ['monochromatic', 'Monochromatic'],
      ['analogous', 'Analogous'],
      ['complementary', 'Complementary'],
      ['triadic', 'Triadic'],
    ];

    for (const [value, label] of formulas) {
      await trigger.click();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(trigger.locator('svg')).toHaveCSS('width', '16px');
      await expect(page.locator('[data-testid^="formula-option-"]')).toHaveCount(5);
      await expect(page.getByTestId(`formula-option-${value}`)).toBeVisible();
      await expect(page.locator('[data-testid^="formula-option-"] svg')).toHaveCSS('width', '16px');

      await page.getByTestId(`formula-option-${value}`).click();

      await expect(trigger).toHaveAttribute('data-value', value);
      await expect(trigger).toContainText(label);
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    }
  });

  test('formula dropdown pops over the page instead of pushing it down', async ({ page }) => {
    await startApp(page);
    const palette = page.getByTestId('palette');
    const before = await palette.boundingBox();

    const trigger = page.getByTestId('formula-select');
    const triggerBox = await trigger.boundingBox();
    await trigger.click();

    const menu = page.getByTestId('formula-menu');
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS('position', 'absolute');

    const menuBox = await menu.boundingBox();
    expect(menuBox.y).toBeGreaterThan(triggerBox.y);
    expect(menuBox.y).toBeLessThan(triggerBox.y + triggerBox.height + 24);

    const after = await palette.boundingBox();
    expect(after.y).toBeCloseTo(before.y, 1);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('monochromatic palette shares one hue and varies lightness', async ({ page }) => {
    await startApp(page);
    await selectFormula(page, 'monochromatic');
    await seedRandom(page);
    await page.getByTestId('regenerate-button').click();
    await expect(colorCards(page)).toHaveCount(5);

    const colors = (await hexValues(page)).map(hexToHsl);
    const baseHue = colors[0].h;

    for (const color of colors) {
      expect(circularDistance(color.h, baseHue)).toBeLessThanOrEqual(4);
    }

    // Slots 1..4 use the fixed lightness steps [70, 50, 30, 10].
    const lightness = colors.slice(1).map((color) => color.l);
    for (let index = 0; index < lightness.length - 1; index += 1) {
      expect(lightness[index]).toBeGreaterThan(lightness[index + 1] + 10);
    }
  });

  test('analogous palette follows 30° hue steps', async ({ page }) => {
    await startApp(page);
    await selectFormula(page, 'analogous');
    await seedRandom(page);
    await page.getByTestId('regenerate-button').click();
    await expect(colorCards(page)).toHaveCount(5);

    const hues = (await hexValues(page)).map((hex) => hexToHsl(hex).h);
    const baseHue = hues[2];

    hues.forEach((hue, index) => {
      const expected = (baseHue + (index - 2) * 30 + 360) % 360;
      expect(circularDistance(hue, expected)).toBeLessThanOrEqual(4);
    });
  });

  test('complementary palette includes the opposite hue', async ({ page }) => {
    await startApp(page);
    await selectFormula(page, 'complementary');
    await seedRandom(page);
    await page.getByTestId('regenerate-button').click();
    await expect(colorCards(page)).toHaveCount(5);

    const hues = (await hexValues(page)).map((hex) => hexToHsl(hex).h);
    const baseHue = hues[2];
    const complementaryHue = (baseHue + 180) % 360;

    expect(circularDistance(hues[0], baseHue)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[1], baseHue)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[3], complementaryHue)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[4], complementaryHue)).toBeLessThanOrEqual(4);
  });

  test('triadic palette includes hues 120° apart', async ({ page }) => {
    await startApp(page);
    await selectFormula(page, 'triadic');
    await seedRandom(page);
    await page.getByTestId('regenerate-button').click();
    await expect(colorCards(page)).toHaveCount(5);

    const hues = (await hexValues(page)).map((hex) => hexToHsl(hex).h);
    const baseHue = hues[2];

    expect(circularDistance(hues[0], baseHue)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[1], (baseHue + 120) % 360)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[3], (baseHue + 240) % 360)).toBeLessThanOrEqual(4);
    expect(circularDistance(hues[4], baseHue)).toBeLessThanOrEqual(4);
  });
});

test.describe('color actions', () => {
  test('locking a color keeps it across regeneration', async ({ page }) => {
    await startApp(page);
    const lockedHex = (await hexValues(page))[0];
    const lockButton = page.getByTestId('lock-0');

    await lockButton.click();
    await expect(lockButton).toHaveAttribute('data-locked', 'true');
    await expect(lockButton).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('regenerate-button').click();

    await expect.poll(async () => (await hexValues(page))[0]).toBe(lockedHex);

    await lockButton.click();
    await expect(lockButton).toHaveAttribute('data-locked', 'false');
    await expect(lockButton).toHaveAttribute('aria-pressed', 'false');
  });

  test('Reset returns to random and unlocks every color', async ({ page }) => {
    await startApp(page);
    await selectFormula(page, 'triadic');

    const lockButton = page.getByTestId('lock-2');
    await lockButton.click();
    await expect(lockButton).toHaveAttribute('data-locked', 'true');

    await page.getByTestId('reset-button').click();

    await expect(page.getByTestId('formula-select')).toHaveAttribute('data-value', 'random');
    await expect(page.getByTestId('lock-2')).toHaveAttribute('data-locked', 'false');
    await expect(colorCards(page)).toHaveCount(5);
  });

  test('clicking the hex code copies it and shows feedback', async ({ page }) => {
    await startApp(page);
    const hex = (await hexValues(page))[0];
    const hexCode = page.getByTestId('hex-0');

    await hexCode.click();

    await expect.poll(() => hexCode.textContent()).toBe('HEX copied!');
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(hex);

    await expect.poll(() => hexCode.textContent(), { timeout: 3_000 }).toBe(hex);
  });

  test('clicking the rgb code copies it and shows feedback', async ({ page }) => {
    await startApp(page);
    const rgb = (await rgbValues(page))[0];
    const rgbCode = page.getByTestId('rgb-0');

    await rgbCode.click();

    await expect.poll(() => rgbCode.textContent()).toBe('RGB copied!');
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(rgb);

    await expect.poll(() => rgbCode.textContent(), { timeout: 3_000 }).toBe(rgb);
  });

  test('downloads the palette as an SVG file', async ({ page }) => {
    await startApp(page);
    const hexes = await hexValues(page);

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-button').click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('color-palette.svg');

    const filePath = await download.path();
    const svg = readFileSync(filePath, 'utf8');

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.match(/<rect/g)).toHaveLength(5);

    const upperSvg = svg.toUpperCase();
    for (const hex of hexes) {
      expect(upperSvg).toContain(hex.toUpperCase());
    }
  });
});
