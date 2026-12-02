import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button, Glass } from "glisse";
import FormulaSelect from "./FormulaSelect.jsx";
import WelcomeModal from "./WelcomeModal.jsx";
import {
  generatePalette,
  generateAnalogousPalette,
  generateComplementaryPalette,
  generateTriadicPalette,
  getRandomHexColor,
  getContrastingTextColor,
  createPaletteSvg,
} from "../logic/colorGenerator.js";

// Formulas that produce a real palette (Random picks one of these)
const REAL_FORMULAS = [
  "monochromatic",
  "analogous",
  "complementary",
  "triadic",
];

const WELCOME_STORAGE_KEY = "colorv:welcome-dismissed";

// useLayoutEffect runs before paint on the client; useEffect avoids SSR warnings.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const FORMULA_OPTIONS = [
  { value: "random", label: "Random" },
  { value: "monochromatic", label: "Monochromatic" },
  { value: "analogous", label: "Analogous" },
  { value: "complementary", label: "Complementary" },
  { value: "triadic", label: "Triadic" },
];

const SparklesIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5l1.8 5.2 5.2 1.8-5.2 1.8L12 16.5l-1.8-5.2L5 9.5l5.2-1.8L12 2.5z" />
    <path d="M19 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9L19 15z" />
  </svg>
);

const ResetIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const DownloadIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);

const LockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const UnlockIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
  </svg>
);

// Controls consume Space themselves (typing, native activation, listbox
// selection), so the global shortcut must stay out of their way.
const SPACE_HANDLING_SELECTOR =
  'input, textarea, select, button, a[href], [contenteditable="true"], [role="button"], [role="listbox"], [role="option"], [role="combobox"], [role="textbox"]';

function handlesSpace(target) {
  if (!(target instanceof Element)) return true;
  return Boolean(target.closest(SPACE_HANDLING_SELECTOR));
}

// A vivid, palette-driven backdrop so the glass has something to bend and frost.
function paletteBackground(palette) {
  const fallback = ["#0f172a", "#312e81", "#7c3aed", "#db2777", "#f97316"];
  const colors =
    palette.length > 0 ? palette.map((color) => color.hex) : fallback;
  const at = (index) => colors[index % colors.length];

  return [
    "linear-gradient(140deg, rgba(2, 6, 23, 0.62), rgba(2, 6, 23, 0.38))",
    `radial-gradient(55% 55% at 8% 12%, ${at(0)} 0%, transparent 68%)`,
    `radial-gradient(50% 50% at 92% 10%, ${at(1)} 0%, transparent 68%)`,
    `radial-gradient(55% 55% at 10% 88%, ${at(2)} 0%, transparent 68%)`,
    `radial-gradient(60% 60% at 90% 86%, ${at(3)} 0%, transparent 70%)`,
    `linear-gradient(135deg, ${at(4)} 0%, ${at(0)} 100%)`,
  ].join(", ");
}

const App = () => {
  const [isWelcomeVisible, setIsWelcomeVisible] = useState(true);
  const [palette, setPalette] = useState([]);
  // Default to 'random' formula
  const [selectedFormula, setSelectedFormula] = useState("random");
  // Tracks which color code was just copied so its label can show feedback
  const [copied, setCopied] = useState(null);
  const copyTimeout = useRef(null);

  /**
   * Regenerate the color palette based on the selected formula.
   * If 'Random' is selected, randomly pick a real formula each time.
   * Preserves locked colors and fills unlocked slots with new colors.
   */
  const regeneratePalette = useCallback(
    (formulaOverride) => {
      setPalette((prev) => {
        // Collect locked colors for all formulas
        const lockedColors = prev.map((color) =>
          color && color.locked ? color : null,
        );
        let formula = formulaOverride ?? selectedFormula;
        if (formula === "random") {
          // Pick one randomly
          formula =
            REAL_FORMULAS[Math.floor(Math.random() * REAL_FORMULAS.length)];
        }
        if (formula === "analogous") {
          return generateAnalogousPalette(getRandomHexColor(), 5, lockedColors);
        }
        if (formula === "complementary") {
          return generateComplementaryPalette(
            getRandomHexColor(),
            5,
            lockedColors,
          );
        }
        if (formula === "triadic") {
          return generateTriadicPalette(getRandomHexColor(), 5, lockedColors);
        }
        return generatePalette(formula, null, lockedColors);
      });
    },
    [selectedFormula],
  );

  /**
   * Reset the palette: set formula to random, unlock all colors, and regenerate.
   */
  const resetPalette = () => {
    setSelectedFormula("random");
    // Unlock all colors
    setPalette((prev) => prev.map((color) => ({ ...color, locked: false })));
    regeneratePalette("random");
  };

  const handleStart = () => {
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "true");
    } catch {
      // Storage can be unavailable (private mode); still dismiss this time.
    }
    setIsWelcomeVisible(false);
  };

  const toggleLock = (index) => {
    setPalette((prev) =>
      prev.map((color, i) =>
        i === index ? { ...color, locked: !color.locked } : color,
      ),
    );
  };

  const copyToClipboard = (text, index, type) => {
    setCopied({ index, type });
    if (copyTimeout.current) clearTimeout(copyTimeout.current);

    navigator.clipboard
      .writeText(text)
      .then(() => {
        console.log("Copied to clipboard:", text);
        // Revert back to the code after 1 second
        copyTimeout.current = setTimeout(() => setCopied(null), 1000);
      })
      .catch((err) => {
        console.error("Failed to copy:", err);
        // Revert back immediately on error
        setCopied(null);
      });
  };

  const downloadPalette = () => {
    // Create SVG content
    const svgContent = createPaletteSvg(palette);

    // Create a Blob with the SVG content
    const blob = new Blob([svgContent], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);

    // Create a temporary link and trigger download
    const link = document.createElement("a");
    link.href = url;
    link.download = "color-palette.svg";
    document.body.appendChild(link);
    link.click();

    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Returning visitors skip the welcome dialog; this runs before the first paint.
  useIsomorphicLayoutEffect(() => {
    try {
      if (window.localStorage.getItem(WELCOME_STORAGE_KEY) === "true") {
        setIsWelcomeVisible(false);
      }
    } catch {
      // Storage can be unavailable (private mode); keep showing the welcome.
    }
  }, []);

  // Generate the initial palette once on mount
  useEffect(() => {
    regeneratePalette(); // Generate initial random palette
    // Signal that React has hydrated and the app is interactive (used by E2E tests)
    document.documentElement.dataset.appReady = "true";
    return () => {
      delete document.documentElement.dataset.appReady;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Space key regenerates the palette once the welcome modal is dismissed
  useEffect(() => {
    if (isWelcomeVisible) return undefined;

    const handleKeyPress = (event) => {
      if (event.code !== "Space") return;
      // Leave keys the focused control already handled (or is about to handle).
      if (event.defaultPrevented || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (handlesSpace(event.target)) return;

      event.preventDefault();
      regeneratePalette();
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [isWelcomeVisible, regeneratePalette]);

  // Clean up any pending copy-feedback timeout on unmount
  useEffect(
    () => () => {
      if (copyTimeout.current) clearTimeout(copyTimeout.current);
    },
    [],
  );

  return (
    <div
      id="color-v-app"
      data-theme="dark"
      className="relative isolate min-h-screen overflow-hidden bg-slate-950 text-white"
    >
      <div
        data-glisse-backdrop=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20"
        style={{ background: paletteBackground(palette) }}
      />

      <WelcomeModal open={isWelcomeVisible} onStart={handleStart} />

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-4 p-4 sm:p-6 lg:p-8">
        {/* Header and sponsor */}
        <div className="flex shrink-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <header
            className="flex items-center gap-3"
            style={{ textShadow: "0 2px 18px rgba(2, 6, 23, 0.65)" }}
          >
            <img
              src="/favicon.svg"
              alt="Color Generator logo"
              width="48"
              height="48"
              className="h-12 w-12 shrink-0"
              style={{
                filter:
                  "drop-shadow(0 2px 3px rgba(2, 6, 23, 0.45)) drop-shadow(0 14px 24px rgba(2, 6, 23, 0.55))",
              }}
            />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                ColorPalette.Gen
              </h1>
              <p className="mt-1 text-sm opacity-70 uppercase">
                by{" "}
                <a
                  href="https://chassis.work"
                  rel="noreferrer"
                  target="_blank"
                  className="font-medium underline underline-offset-4"
                >
                  chassis studio
                </a>
              </p>
            </div>
          </header>

          <aside
            aria-label="Sponsored by chassis studio"
            className="w-full lg:w-[380px]"
          >
            <Glass style={{ borderRadius: 24, padding: "0.9rem 1rem" }}>
              <div className="flex items-center gap-3">
                <img
                  src="/chassis-white.svg"
                  alt="chassis logo"
                  className="h-11 shrink-0 place-items-center"
                />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.18em] opacity-75">
                    Powered by chassis studio
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-snug">
                    Design for Ambitious Digital Products.
                  </p>
                  <a
                    href="https://chassis.work/services"
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 opacity-90"
                  >
                    Explore Services
                    <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
            </Glass>
          </aside>
        </div>

        {/* Controls */}
        <nav aria-label="Palette controls" className="shrink-0">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-white/70">
                Color Formula
              </span>
              <FormulaSelect
                value={selectedFormula}
                options={FORMULA_OPTIONS}
                onChange={setSelectedFormula}
              />
            </div>
            <Button
              data-testid="regenerate-button"
              variant="filled"
              icon={<SparklesIcon />}
              onClick={() => regeneratePalette()}
            >
              <span className="flex items-center gap-2">
                Regenerate
                <kbd className="rounded-md border border-white/30 bg-white/15 px-1.5 py-0.5 font-sans text-[10px] font-semibold leading-none tracking-wide text-white/90">
                  Space
                </kbd>
              </span>
            </Button>
            <Button
              data-testid="reset-button"
              icon={<ResetIcon />}
              onClick={resetPalette}
            >
              Reset
            </Button>
            <Button
              data-testid="download-button"
              className="sm:ml-auto"
              icon={<DownloadIcon />}
              onClick={downloadPalette}
            >
              Download SVG
            </Button>
          </div>
          <p className="mt-2 text-xs text-white/60">
            Lock colors to keep them between generations.
          </p>
        </nav>

        {/* Palette */}
        <main
          data-testid="palette"
          className="grid flex-grow grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          {palette.length > 0 ? (
            palette.map((color, index) => (
              <Glass
                key={index}
                data-testid={`color-card-${index}`}
                data-glisse-backdrop=""
                style={{
                  backgroundColor: color.hex,
                  borderRadius: 28,
                  padding: "1rem",
                }}
                className="relative flex min-h-[150px] flex-col items-center justify-center gap-2 lg:min-h-[52vh]"
              >
                <div className="absolute right-4 top-4">
                  <Button
                    variant="glass"
                    size="sm"
                    data-testid={`lock-${index}`}
                    data-locked={color.locked}
                    aria-pressed={color.locked}
                    aria-label={color.locked ? "Unlock color" : "Lock color"}
                    tint={getContrastingTextColor(color.hex)}
                    icon={color.locked ? <LockIcon /> : <UnlockIcon />}
                    onClick={() => toggleLock(index)}
                  />
                </div>

                <Button
                  variant="glass"
                  size="lg"
                  data-testid={`hex-${index}`}
                  className="w-full max-w-[240px]"
                  tint={getContrastingTextColor(color.hex)}
                  onClick={() => copyToClipboard(color.hex, index, "hex")}
                >
                  <span className="font-mono text-sm font-semibold tracking-tight sm:text-base">
                    {copied && copied.index === index && copied.type === "hex"
                      ? "HEX copied!"
                      : color.hex}
                  </span>
                </Button>
                <Button
                  variant="glass"
                  size="sm"
                  data-testid={`rgb-${index}`}
                  className="w-full max-w-[240px]"
                  tint={getContrastingTextColor(color.hex)}
                  onClick={() => copyToClipboard(color.rgb, index, "rgb")}
                >
                  <span className="font-mono text-[10px] tracking-tight sm:text-xs">
                    {copied && copied.index === index && copied.type === "rgb"
                      ? "RGB copied!"
                      : color.rgb}
                  </span>
                </Button>
              </Glass>
            ))
          ) : (
            <div className="col-span-full flex min-h-[40vh] items-center justify-center">
              <Glass style={{ borderRadius: 24, padding: "1rem 1.5rem" }}>
                Generating your palette...
              </Glass>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
