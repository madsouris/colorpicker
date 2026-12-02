// colorGenerator.js
// Core color utility functions

/**
 * Convert a hex color string to an RGB object.
 * @param {string} hex - Hex color string (e.g. '#ff00ff')
 * @returns {{r:number,g:number,b:number}|null} RGB object or null if invalid.
 */
export function hexToRgb(hex) {
  if (!hex) return null;
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);

  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

// Convert RGB to HSL
/**
 * Convert RGB values to HSL.
 * @param {number} r - Red (0-255)
 * @param {number} g - Green (0-255)
 * @param {number} b - Blue (0-255)
 * @returns {{h:number,s:number,l:number}} Hue (0-360), saturation/lightness (0-100).
 */
export function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }

    h /= 6;
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// Convert HSL to RGB
/**
 * Convert HSL values to RGB.
 * @param {number} h - Hue (0-360)
 * @param {number} s - Saturation (0-100)
 * @param {number} l - Lightness (0-100)
 * @returns {{r:number,g:number,b:number}} RGB object.
 */
export function hslToRgb(h, s, l) {
  h /= 360;
  s /= 100;
  l /= 100;
  let r, g, b;

  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;

    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

export function rgbToHex(r, g, b) {
  return (
    "#" +
    ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()
  );
}

export function getContrastingTextColor(hexColor) {
  const rgb = hexToRgb(hexColor);
  if (!rgb) return "#000000";
  const luminance = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return luminance >= 128 ? "#000000" : "#FFFFFF";
}

/**
 * Convert a hex color to HSL using the shared RGB conversions.
 * @param {string} hex - Hex color string.
 * @returns {{h:number,s:number,l:number}} HSL values.
 */
export function hexToHsl(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 0, l: 0 };
  return rgbToHsl(rgb.r, rgb.g, rgb.b);
}

/**
 * Convert HSL values to a hex color using the shared RGB conversions.
 * @returns {string} Uppercase hex color (e.g. '#FF00FF').
 */
export function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

/**
 * Pick a random hex color. Kept to a single Math.random call so the Playwright
 * tests can seed it deterministically.
 * @returns {string} Lowercase hex color.
 */
export function getRandomHexColor() {
  return (
    "#" +
    Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, "0")
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Build the shared palette item shape from an HSL triple.
 * @param {{h:number,s:number,l:number}} hsl
 * @returns {{hex:string,rgb:string,hsl:{h:number,s:number,l:number},locked:boolean}}
 */
function createColor(hsl) {
  const hex = hslToHex(hsl.h, hsl.s, hsl.l);
  const rgb = hexToRgb(hex);
  return {
    hex,
    rgb: rgb ? `rgb(${rgb.r},${rgb.g},${rgb.b})` : "",
    hsl: { h: hsl.h, s: hsl.s, l: hsl.l },
    locked: false,
  };
}

function generateRandomColor() {
  const r = Math.floor(Math.random() * 256);
  const g = Math.floor(Math.random() * 256);
  const b = Math.floor(Math.random() * 256);
  return { r, g, b };
}

/**
 * Generate a monochromatic palette: one hue, lightness stepped from light to
 * dark. Falls back to random colors for unsupported formula names.
 */
export function generatePalette(
  formula = "random",
  baseColorInput = null,
  lockedColors = [],
) {
  const totalColors = 5;
  const colors = [];

  // Use base color if provided, otherwise generate random
  const baseColor = baseColorInput || generateRandomColor();
  const baseHsl = rgbToHsl(baseColor.r, baseColor.g, baseColor.b);

  // Apply locked colors first
  for (let i = 0; i < totalColors; i++) {
    if (lockedColors[i]) {
      colors[i] = lockedColors[i];
    }
  }

  // Generate the first color if not locked
  if (!colors[0]) {
    colors[0] = {
      hex: rgbToHex(baseColor.r, baseColor.g, baseColor.b),
      rgb: `rgb(${baseColor.r},${baseColor.g},${baseColor.b})`,
      hsl: baseHsl,
      locked: false,
    };
  }

  // Generate remaining colors based on formula
  for (let i = 1; i < totalColors; i++) {
    if (colors[i]) continue; // Skip locked colors

    if (formula === "monochromatic") {
      // For monochromatic, vary the lightness while keeping hue and saturation
      const lightnessValues = [90, 70, 50, 30, 10];
      colors[i] = createColor({
        h: baseHsl.h,
        s: baseHsl.s,
        l: lightnessValues[i],
      });
    } else {
      // Random colors for other formulas
      const random = generateRandomColor();
      colors[i] = {
        hex: rgbToHex(random.r, random.g, random.b),
        rgb: `rgb(${random.r},${random.g},${random.b})`,
        hsl: rgbToHsl(random.r, random.g, random.b),
        locked: false,
      };
    }
  }

  return colors;
}

/**
 * Generate an analogous palette (colors next to each other on the color wheel).
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
export function generateAnalogousPalette(hex, count = 5, lockedColors = []) {
  const hsl = hexToHsl(hex);
  const center = Math.floor(count / 2);
  const colors = [];

  for (let i = 0; i < count; i++) {
    if (lockedColors && lockedColors[i]) {
      colors.push(lockedColors[i]);
      continue;
    }

    const offset = (i - center) * 30; // 30 degree step
    const hue = (hsl.h + offset + 360) % 360;
    colors.push(createColor({ h: hue, s: hsl.s, l: hsl.l }));
  }

  return colors;
}

/**
 * Generate a triadic palette (three colors 120° apart). The base sits at the
 * center, the two other triad hues bookend it, and the edges are tints/shades.
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
export function generateTriadicPalette(hex, count = 5, lockedColors = []) {
  const hsl = hexToHsl(hex);
  const triad1 = hsl.h;
  const triad2 = (hsl.h + 120) % 360;
  const triad3 = (hsl.h + 240) % 360;
  const baseIdx = 2;
  const colors = [];

  for (let i = 0; i < count; i++) {
    if (lockedColors && lockedColors[i]) {
      colors.push(lockedColors[i]);
      continue;
    }

    if (i === baseIdx) {
      colors.push(createColor({ h: triad1, s: hsl.s, l: hsl.l }));
    } else if (i === 1) {
      colors.push(createColor({ h: triad2, s: hsl.s, l: hsl.l }));
    } else if (i === 3) {
      colors.push(createColor({ h: triad3, s: hsl.s, l: hsl.l }));
    } else {
      // Fill with tints and shades of base
      const lMod = i < baseIdx ? 15 * (baseIdx - i) : -15 * (i - baseIdx);
      const useL = clamp(hsl.l + lMod, 0, 100);
      colors.push(createColor({ h: triad1, s: hsl.s, l: useL }));
    }
  }

  return colors;
}

/**
 * Generate a complementary palette (base + opposite on the color wheel). The
 * base sits at the center, the complement beside it, and the rest are
 * tints/shades of the two hues.
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
export function generateComplementaryPalette(hex, count = 5, lockedColors = []) {
  const hsl = hexToHsl(hex);
  const compHue = (hsl.h + 180) % 360;
  const baseIdx = 2; // center
  const compIdx = 3; // next to center
  const colors = [];

  for (let i = 0; i < count; i++) {
    if (lockedColors && lockedColors[i]) {
      colors.push(lockedColors[i]);
      continue;
    }

    if (i === baseIdx) {
      colors.push(createColor({ h: hsl.h, s: hsl.s, l: hsl.l }));
    } else if (i === compIdx) {
      colors.push(createColor({ h: compHue, s: hsl.s, l: hsl.l }));
    } else {
      // Lighter tints before the base, darker shades after the complement
      let lMod = 0;
      if (i < baseIdx) lMod = 15 * (baseIdx - i);
      else if (i > compIdx) lMod = -15 * (i - compIdx);

      const useHue = i < baseIdx ? hsl.h : compHue;
      const useL = clamp(hsl.l + lMod, 0, 100);
      colors.push(createColor({ h: useHue, s: hsl.s, l: useL }));
    }
  }

  return colors;
}

// Function to create SVG representation of the palette
export function createPaletteSvg(palette) {
  const width = 800;
  const height = 200;
  const colorWidth = width / palette.length;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;

  // Add color rectangles
  palette.forEach((color, index) => {
    const x = index * colorWidth;
    svg += `<rect x="${x}" y="0" width="${colorWidth}" height="${height}" fill="${color.hex}" />`;

    // Add color code text
    const textColor = getContrastingTextColor(color.hex);
    svg += `<text x="${x + colorWidth / 2}" y="${height / 2}" fill="${textColor}" text-anchor="middle" font-family="monospace" font-size="16">${color.hex}</text>`;
    svg += `<text x="${x + colorWidth / 2}" y="${height / 2 + 24}" fill="${textColor}" text-anchor="middle" font-family="monospace" font-size="12">${color.rgb}</text>`;
  });

  svg += "</svg>";
  return svg;
}
