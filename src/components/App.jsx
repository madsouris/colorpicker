import { useCallback, useEffect, useRef, useState } from 'react';
import WelcomeModal from './WelcomeModal.jsx';
import { generatePalette, getContrastingTextColor, createPaletteSvg, hexToRgb } from '../logic/colorGenerator.js';

// Formulas that produce a real palette (Random picks one of these)
const REAL_FORMULAS = ['monochromatic', 'analogous', 'complementary', 'triadic'];

function getRandomHexColor() {
    const hex = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    return hex;
}

// Generate analogous palette
/**
 * Generate an analogous color palette (colors next to each other on the color wheel).
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
function generateAnalogousPalette(hex, count = 5, lockedColors = []) {
    // Convert hex to HSL
    const hsl = hexToHSL(hex);
    const colors = [];
    // Center color
    const center = Math.floor(count / 2);
    for (let i = 0; i < count; i++) {
        if (lockedColors && lockedColors[i]) {
            colors.push(lockedColors[i]);
        } else {
            const offset = (i - center) * 30; // 30 degree step
            const hue = (hsl.h + offset + 360) % 360;
            const colorHex = hslToHex(hue, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({
                hex: colorHex,
                rgb: rgbStr,
                hsl: { h: hue, s: hsl.s, l: hsl.l },
                locked: false
            });
        }
    }
    return colors;
}

// Generate triadic palette
/**
 * Generate a triadic color palette (three colors 120° apart).
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
function generateTriadicPalette(hex, count = 5, lockedColors = []) {
    const hsl = hexToHSL(hex);
    const triad1 = hsl.h;
    const triad2 = (hsl.h + 120) % 360;
    const triad3 = (hsl.h + 240) % 360;
    const colors = [];
    // We'll use base color, two triad colors, and tints/shades for the rest
    // Place base at center, triad2 and triad3 at left/right, rest are tints/shades
    // Example order: [tint, triad2, base, triad3, shade]
    const baseIdx = 2;
    const triad2Idx = 1;
    const triad3Idx = 3;
    for (let i = 0; i < count; i++) {
        if (lockedColors && lockedColors[i]) {
            colors.push(lockedColors[i]);
        } else if (i === baseIdx) {
            const colorHex = hslToHex(triad1, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: triad1, s: hsl.s, l: hsl.l }, locked: false });
        } else if (i === triad2Idx) {
            const colorHex = hslToHex(triad2, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: triad2, s: hsl.s, l: hsl.l }, locked: false });
        } else if (i === triad3Idx) {
            const colorHex = hslToHex(triad3, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: triad3, s: hsl.s, l: hsl.l }, locked: false });
        } else {
            // Fill with tints and shades of base
            const lMod = (i < baseIdx) ? 15 * (baseIdx - i) : -15 * (i - baseIdx);
            const useL = Math.max(0, Math.min(100, hsl.l + lMod));
            const colorHex = hslToHex(triad1, hsl.s, useL);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: triad1, s: hsl.s, l: useL }, locked: false });
        }
    }
    return colors;
}

// Generate complementary palette
/**
 * Generate a complementary color palette (base + opposite on color wheel).
 * @param {string} hex - Base hex color.
 * @param {number} count - Number of colors in palette.
 * @param {Array} lockedColors - Array of locked color objects or nulls.
 * @returns {Array} Array of color objects.
 */
function generateComplementaryPalette(hex, count = 5, lockedColors = []) {
    const hsl = hexToHSL(hex);
    const compHue = (hsl.h + 180) % 360;
    const colors = [];
    // We'll use base color, complementary, and tints/shades for the rest
    // Place base at center, complementary at next slot, rest are tints/shades
    const baseIdx = 2; // center
    const compIdx = 3; // next to center
    for (let i = 0; i < count; i++) {
        if (lockedColors && lockedColors[i]) {
            colors.push(lockedColors[i]);
        } else if (i === baseIdx) {
            const colorHex = hslToHex(hsl.h, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { ...hsl }, locked: false });
        } else if (i === compIdx) {
            const colorHex = hslToHex(compHue, hsl.s, hsl.l);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: compHue, s: hsl.s, l: hsl.l }, locked: false });
        } else {
            // Fill with tints and shades of base and complementary
            // For simplicity, alternate lighter/darker versions
            let lMod = 0;
            if (i < baseIdx) lMod = 15 * (baseIdx - i); // lighter
            else if (i > compIdx) lMod = -15 * (i - compIdx); // darker
            const useHue = (i < baseIdx) ? hsl.h : compHue;
            const useL = Math.max(0, Math.min(100, hsl.l + lMod));
            const colorHex = hslToHex(useHue, hsl.s, useL);
            const rgbObj = hexToRgb(colorHex);
            const rgbStr = rgbObj ? `rgb(${rgbObj.r},${rgbObj.g},${rgbObj.b})` : '';
            colors.push({ hex: colorHex, rgb: rgbStr, hsl: { h: useHue, s: hsl.s, l: useL }, locked: false });
        }
    }
    return colors;
}

// Helpers: hexToHSL and hslToHex
function hexToHSL(H) {
    // Convert hex to RGB first
    let r = 0, g = 0, b = 0;
    if (H.length == 4) {
        r = "0x" + H[1] + H[1];
        g = "0x" + H[2] + H[2];
        b = "0x" + H[3] + H[3];
    } else if (H.length == 7) {
        r = "0x" + H[1] + H[2];
        g = "0x" + H[3] + H[4];
        b = "0x" + H[5] + H[6];
    }
    r /= 255;
    g /= 255;
    b /= 255;
    const cmin = Math.min(r, g, b), cmax = Math.max(r, g, b), delta = cmax - cmin;
    let h = 0, s = 0, l = 0;
    if (delta === 0)
        h = 0;
    else if (cmax === r)
        h = ((g - b) / delta) % 6;
    else if (cmax === g)
        h = (b - r) / delta + 2;
    else
        h = (r - g) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
    l = (cmax + cmin) / 2;
    s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
    s = +(s * 100).toFixed(1);
    l = +(l * 100).toFixed(1);
    return { h, s, l };
}

function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s,
        x = c * (1 - Math.abs((h / 60) % 2 - 1)),
        m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (0 <= h && h < 60) {
        r = c; g = x; b = 0;
    } else if (60 <= h && h < 120) {
        r = x; g = c; b = 0;
    } else if (120 <= h && h < 180) {
        r = 0; g = c; b = x;
    } else if (180 <= h && h < 240) {
        r = 0; g = x; b = c;
    } else if (240 <= h && h < 300) {
        r = x; g = 0; b = c;
    } else if (300 <= h && h < 360) {
        r = c; g = 0; b = x;
    }
    r = Math.round((r + m) * 255);
    g = Math.round((g + m) * 255);
    b = Math.round((b + m) * 255);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

const App = () => {
    const [isWelcomeVisible, setIsWelcomeVisible] = useState(true);
    const [palette, setPalette] = useState([]);
    // Default to 'random' formula
    const [selectedFormula, setSelectedFormula] = useState('random');
    // Tracks which color code was just copied so its label can show feedback
    const [copied, setCopied] = useState(null);
    const copyTimeout = useRef(null);

    /**
     * Regenerate the color palette based on the selected formula.
     * If 'Random' is selected, randomly pick a real formula each time.
     * Preserves locked colors and fills unlocked slots with new colors.
     */
    const regeneratePalette = useCallback((formulaOverride) => {
        setPalette((prev) => {
            // Collect locked colors for all formulas
            const lockedColors = prev.map((color) => (color && color.locked ? color : null));
            let formula = formulaOverride ?? selectedFormula;
            if (formula === 'random') {
                // Pick one randomly
                formula = REAL_FORMULAS[Math.floor(Math.random() * REAL_FORMULAS.length)];
            }
            if (formula === 'analogous') {
                return generateAnalogousPalette(getRandomHexColor(), 5, lockedColors);
            }
            if (formula === 'complementary') {
                return generateComplementaryPalette(getRandomHexColor(), 5, lockedColors);
            }
            if (formula === 'triadic') {
                return generateTriadicPalette(getRandomHexColor(), 5, lockedColors);
            }
            return generatePalette(formula, null, lockedColors);
        });
    }, [selectedFormula]);

    /**
     * Reset the palette: set formula to random, unlock all colors, and regenerate.
     */
    const resetPalette = () => {
        setSelectedFormula('random');
        // Unlock all colors
        setPalette((prev) => prev.map((color) => ({ ...color, locked: false })));
        regeneratePalette('random');
    };

    const handleStart = () => {
        setIsWelcomeVisible(false);
    };

    const toggleLock = (index) => {
        setPalette((prev) =>
            prev.map((color, i) => (i === index ? { ...color, locked: !color.locked } : color))
        );
    };

    const copyToClipboard = (text, index, type) => {
        setCopied({ index, type });
        if (copyTimeout.current) clearTimeout(copyTimeout.current);

        navigator.clipboard
            .writeText(text)
            .then(() => {
                console.log('Copied to clipboard:', text);
                // Revert back to the code after 1 second
                copyTimeout.current = setTimeout(() => setCopied(null), 1000);
            })
            .catch((err) => {
                console.error('Failed to copy:', err);
                // Revert back immediately on error
                setCopied(null);
            });
    };

    const downloadPalette = () => {
        // Create SVG content
        const svgContent = createPaletteSvg(palette);

        // Create a Blob with the SVG content
        const blob = new Blob([svgContent], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);

        // Create a temporary link and trigger download
        const link = document.createElement('a');
        link.href = url;
        link.download = 'color-palette.svg';
        document.body.appendChild(link);
        link.click();

        // Clean up
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Generate the initial palette once on mount
    useEffect(() => {
        document.title = 'ColorPalette.Gen'; // Set webpage title
        regeneratePalette(); // Generate initial random palette
        // Signal that React has hydrated and the app is interactive (used by E2E tests)
        document.documentElement.dataset.appReady = 'true';
        return () => {
            delete document.documentElement.dataset.appReady;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Space key regenerates the palette once the welcome modal is dismissed
    useEffect(() => {
        if (isWelcomeVisible) return undefined;

        const handleKeyPress = (event) => {
            if (event.code === 'Space' && event.target.tagName !== 'INPUT' && event.target.tagName !== 'SELECT') {
                event.preventDefault();
                regeneratePalette();
            }
        };

        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [isWelcomeVisible, regeneratePalette]);

    // Clean up any pending copy-feedback timeout on unmount
    useEffect(() => () => {
        if (copyTimeout.current) clearTimeout(copyTimeout.current);
    }, []);

    return (
        <div id="color-v-app" className="flex flex-col min-h-screen bg-slate-100">
            {isWelcomeVisible && <WelcomeModal onStart={handleStart} />}

            {/* Title Bar */}
            <header className="py-3 border-b border-slate-300 bg-white shadow-sm">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-center">
                        <div className="lg:col-span-2">
                            <h1 className="text-2xl font-semibold text-slate-700 tracking-tight">
                                ColorPalette.Gen
                            </h1>
                            <p className="text-xs text-slate-700 tracking-tight">
                                by vannrith.com
                            </p>
                        </div>
                        <div className="text-right">
                            <div className="flex items-center border border-blue-600 bg-white rounded-lg  px-4 py-2 gap-4 text-left grow-0">
                                <img src="/souris.JPG" alt="Ad" className="w-20 h-20 rounded object-cover " />
                                <div className="flex flex-col justify-center">
                                    <h3 className="text-base font-semibold text-slate-700 leading-tight">
                                        Hire a Design Partner!
                                    </h3>

                                    <p className="text-xs text-slate-500 mb-2">
                                        Available for your next big ideas. High-quality visuals on subscription.
                                    </p>

                                    <a href="//design.vannrith.com" rel="nofollow" className="text-xs font-medium text-blue-600 uppercase tracking-tight ">
                                        See Plans
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* Control Bar */}
            <nav className="py-4 border-b border-slate-300 bg-slate-50">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-end gap-2 w-full">
                        {/* Controls group: selector, regenerate, reset */}
                        <div className="flex flex-row gap-2 items-end flex-shrink-0">
                            <div className="flex flex-col">
                                <label htmlFor="formulaSelect" className="text-xs text-slate-600 mb-1">Color Formula</label>
                                <select id="formulaSelect" data-testid="formula-select" value={selectedFormula}
                                    onChange={(event) => setSelectedFormula(event.target.value)}
                                    className="form-select px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent text-sm cursor-pointer">
                                    <option value="random">Random</option>
                                    <option value="monochromatic">Monochromatic</option>
                                    <option value="analogous">Analogous</option>
                                    <option value="complementary">Complementary</option>
                                    <option value="triadic">Triadic</option>
                                </select>
                            </div>
                            <button onClick={() => regeneratePalette()}
                                data-testid="regenerate-button"
                                className="bg-gradient-to-b from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 active:from-blue-700 active:to-blue-800 text-white font-medium py-2 px-4 md:px-6 rounded-full shadow-md hover:shadow-lg active:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-75 transition-all duration-150 ease-in-out cursor-pointer text-sm flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 512 512" fill="currentColor">
                                    <path d="m320 192l-85.333-32L320 127.968l32-85.301l32.03 85.301L469.333 160l-85.303 32L352 277.333zM149.333 362.667L42.667 320l106.666-42.667L192 170.667l42.667 106.666L341.333 320l-106.666 42.667L192 469.333z" />
                                </svg>
                                <span className="hidden md:inline">Regenerate</span>
                            </button>
                            <button onClick={resetPalette} data-testid="reset-button" className="text-blue-600 hover:text-blue-800 font-medium py-2 px-2 rounded flex items-center gap-1 text-sm focus:outline-none cursor-pointer">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                <span className="hidden md:inline">Reset</span>
                            </button>
                        </div>
                        {/* Download button pushed to end */}
                        <button onClick={downloadPalette}
                            data-testid="download-button"
                            className="ml-auto bg-gradient-to-b from-zinc-50 to-zinc-100 hover:from-zinc-100 hover:to-zinc-200 active:from-zinc-200 active:to-zinc-300 text-zinc-800 font-medium py-2 px-4 md:px-6 rounded-full shadow-md hover:shadow-lg active:shadow-sm focus:outline-none focus:ring-2 focus:ring-zinc-400 focus:ring-opacity-75 transition-all duration-150 ease-in-out cursor-pointer text-sm flex items-center gap-2 border border-zinc-200">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24"
                                stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            <span className="hidden md:inline">Download SVG</span>
                        </button>
                    </div>
                </div>
            </nav>

            {/* Palette Display Area */}
            <main data-testid="palette" className="flex-grow grid grid-cols-1 md:grid-cols-5 overflow-hidden">
                {palette.length > 0 ? (
                    palette.map((color, index) => (
                        <div key={index} data-testid={`color-card-${index}`}
                            style={{ backgroundColor: color.hex, color: getContrastingTextColor(color.hex) }}
                            className="flex flex-row md:flex-col gap-8 justify-between items-center md:justify-center md:items-center text-center p-4 relative">

                            {/* Color Codes */}
                            <div className=" flex flex-col gap-0 md:gap-2 text-left md:text-center items-start md:items-center">
                                <p onClick={() => copyToClipboard(color.hex, index, 'hex')}
                                    data-testid={`hex-${index}`}
                                    className="font-mono font-bold text-sm sm:text-base lg:text-3xl cursor-pointer uppercase tracking-tight p-2 bg-transparent hover:bg-white/10 rounded-lg">
                                    {copied && copied.index === index && copied.type === 'hex' ? 'HEX copied!' : color.hex}
                                </p>
                                <p onClick={() => copyToClipboard(color.rgb, index, 'rgb')}
                                    data-testid={`rgb-${index}`}
                                    className="font-mono tracking-tight text-xs sm:text-sm cursor-pointer uppercase p-2 bg-transparent hover:bg-white/10 rounded-lg">
                                    {copied && copied.index === index && copied.type === 'rgb' ? 'RGB copied!' : color.rgb}
                                </p>
                            </div>

                            {/* Lock/Unlock Button */}
                            <button onClick={() => toggleLock(index)}
                                data-testid={`lock-${index}`}
                                data-locked={color.locked}
                                aria-pressed={color.locked}
                                aria-label={color.locked ? 'Unlock color' : 'Lock color'}
                                className={`p-2 rounded-full transition-colors cursor-pointer ${color.locked ? 'bg-white/20 hover:bg-white/30' : ''}`}>
                                {color.locked ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none"
                                        viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24"
                                        stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                                            d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full flex items-center justify-center text-slate-600 p-10">
                        <p>Generating your palette...</p>
                    </div>
                )}
            </main>
        </div>
    );
};

export default App;
