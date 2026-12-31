export type ResolvedMode = "light" | "dark";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface DerivedAccentTokens {
  accentPrimary: string;
  accentHover: string;
  accentSoft: string;
  accentSoftHover: string;
  accentSecondary: string;
  accentContrast: string;
  focusRing: string;
  wasAdjusted: boolean;
  contrastOnSurface: number;
  contrastOnButton: number;
}

export function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.split("");
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex) ?? "#000000";
  const value = normalized.slice(1);
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function rgbaString(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b)
  );
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
}

function pickBestContrastText(bgHex: string): { color: string; ratio: number } {
  const white = "#ffffff";
  const dark = "#0f1117";
  const whiteRatio = getContrastRatio(bgHex, white);
  const darkRatio = getContrastRatio(bgHex, dark);
  return whiteRatio >= darkRatio
    ? { color: white, ratio: whiteRatio }
    : { color: dark, ratio: darkRatio };
}

/**
 * Ensures any user-chosen custom accent maintains WCAG 2.2 AA (>= 4.5:1)
 * against both the card surface (for accented text/links/indicators) and
 * its button label color, while preserving the user's hue as closely as possible.
 */
export function deriveAccentTokens(
  rawHex: string,
  mode: ResolvedMode,
  surfaceHex: string,
  canvasHex: string
): DerivedAccentTokens {
  const base = normalizeHex(rawHex) ?? (mode === "light" ? "#3e6b4c" : "#8b7cf6");
  let tuned = base;
  let wasAdjusted = false;

  const targetSurfaceContrast = 4.5;
  const targetCanvasContrast = 4.2;

  const meetsConstraints = (candidate: string): boolean => {
    const surfaceRatio = getContrastRatio(candidate, surfaceHex);
    const canvasRatio = getContrastRatio(candidate, canvasHex);
    const btn = pickBestContrastText(candidate);
    return (
      surfaceRatio >= targetSurfaceContrast &&
      canvasRatio >= targetCanvasContrast &&
      btn.ratio >= 4.5
    );
  };

  if (!meetsConstraints(tuned)) {
    const targetMix = mode === "light" ? "#0b0d0c" : "#f7f9fc";
    for (let step = 1; step <= 40; step++) {
      const candidate = mixHex(base, targetMix, step / 40);
      if (meetsConstraints(candidate)) {
        tuned = candidate;
        wasAdjusted = candidate !== base;
        break;
      }
    }
    if (!meetsConstraints(tuned)) {
      tuned = mode === "light" ? mixHex(base, "#0b0d0c", 0.72) : mixHex(base, "#ffffff", 0.72);
      wasAdjusted = true;
    }
  }

  const { color: accentContrast, ratio: contrastOnButton } = pickBestContrastText(tuned);
  const contrastOnSurface = getContrastRatio(tuned, surfaceHex);

  const hoverMixTarget = mode === "light" ? "#000000" : "#ffffff";
  const accentHover = mixHex(tuned, hoverMixTarget, mode === "light" ? 0.16 : 0.14);
  const accentSecondary = mixHex(tuned, mode === "light" ? "#ffffff" : "#94a3b8", 0.25);

  // Focus ring needs >= 3:1 against both surface and canvas
  let focusRing = tuned;
  if (getContrastRatio(focusRing, canvasHex) < 3.1 || getContrastRatio(focusRing, surfaceHex) < 3.1) {
    focusRing = mixHex(tuned, mode === "light" ? "#000000" : "#ffffff", 0.25);
  }

  return {
    accentPrimary: tuned,
    accentHover,
    accentSoft: rgbaString(tuned, mode === "light" ? 0.12 : 0.18),
    accentSoftHover: rgbaString(tuned, mode === "light" ? 0.2 : 0.27),
    accentSecondary,
    accentContrast,
    focusRing,
    wasAdjusted,
    contrastOnSurface: Number(contrastOnSurface.toFixed(2)),
    contrastOnButton: Number(contrastOnButton.toFixed(2)),
  };
}
