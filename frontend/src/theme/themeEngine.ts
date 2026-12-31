import type { AppearanceMode, PaletteId, UserSettings } from "../types/studymate";
import {
  deriveAccentTokens,
  normalizeHex,
  type DerivedAccentTokens,
  type ResolvedMode,
} from "./colorUtils";
import {
  DEFAULT_PALETTE_ID,
  getPaletteById,
  type PaletteDefinition,
  type PaletteTokens,
} from "./palettes";

export const THEME_CACHE_KEY = "studymate_theme_cache_v1";

const LEGACY_ACCENT_HEX: Record<string, string | null> = {
  default: null,
  sage: "#3f6d4e",
  violet: "#6a4cc2",
  cobalt: "#2d66d4",
  amber: "#a9631d",
  rose: "#b54861",
};

export function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveAppearanceMode(
  mode: AppearanceMode,
  systemPrefersDark = getSystemPrefersDark()
): ResolvedMode {
  if (mode === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return mode;
}

export function migrateAppearanceSettings(raw: Record<string, unknown>): Partial<UserSettings> {
  const migrated: Partial<UserSettings> = {};

  if (raw.appearanceMode === "light" || raw.appearanceMode === "dark" || raw.appearanceMode === "system") {
    migrated.appearanceMode = raw.appearanceMode;
  } else if (raw.theme === "midnight-focus") {
    migrated.appearanceMode = "dark";
  } else if (raw.theme === "morning-studio") {
    migrated.appearanceMode = "light";
  }

  if (typeof raw.palette === "string") {
    migrated.palette = getPaletteById(raw.palette).id as PaletteId;
  } else if (raw.theme === "midnight-focus") {
    migrated.palette = "midnight-focus";
  } else if (raw.theme === "morning-studio") {
    migrated.palette = "sage-garden";
  }

  if (raw.customAccent === null) {
    migrated.customAccent = null;
  } else if (typeof raw.customAccent === "string") {
    migrated.customAccent = normalizeHex(raw.customAccent);
  } else if (typeof raw.accent === "string" && raw.accent in LEGACY_ACCENT_HEX) {
    migrated.customAccent = LEGACY_ACCENT_HEX[raw.accent];
  }

  return migrated;
}

export function tokensToCssVarMap(
  tokens: PaletteTokens,
  derivedAccent: DerivedAccentTokens | null
): Record<string, string> {
  const accentPrimary = derivedAccent?.accentPrimary ?? tokens.accentPrimary;
  const accentHover = derivedAccent?.accentHover ?? tokens.accentHover;
  const accentSoft = derivedAccent?.accentSoft ?? tokens.accentSoft;
  const accentSoftHover = derivedAccent?.accentSoftHover ?? tokens.accentSoftHover;
  const accentSecondary = derivedAccent?.accentSecondary ?? tokens.accentSecondary;
  const accentContrast = derivedAccent?.accentContrast ?? tokens.accentContrast;
  const focusRing = derivedAccent?.focusRing ?? tokens.focusRing;

  return {
    "--bg-canvas": tokens.bgCanvas,
    "--bg-subtle": tokens.bgSubtle,
    "--bg-sidebar": tokens.bgSidebar,
    "--bg-surface": tokens.bgSurface,
    "--bg-elevated": tokens.bgElevated,
    "--bg-hover": tokens.bgHover,
    "--bg-active": tokens.bgActive,
    "--bg-glass": tokens.bgGlass,

    "--text-primary": tokens.textPrimary,
    "--text-secondary": tokens.textSecondary,
    "--text-muted": tokens.textMuted,
    "--text-inverse": tokens.textInverse,

    "--border-subtle": tokens.borderSubtle,
    "--border-default": tokens.borderDefault,
    "--border-strong": tokens.borderStrong,

    "--accent-primary": accentPrimary,
    "--accent-hover": accentHover,
    "--accent-soft": accentSoft,
    "--accent-soft-hover": accentSoftHover,
    "--accent-secondary": accentSecondary,
    "--accent-contrast": accentContrast,
    "--focus-ring": focusRing,

    "--status-success": tokens.statusSuccess,
    "--status-success-soft": tokens.statusSuccessSoft,
    "--status-warning": tokens.statusWarning,
    "--status-warning-soft": tokens.statusWarningSoft,
    "--status-danger": tokens.statusDanger,
    "--status-danger-soft": tokens.statusDangerSoft,
    "--status-info": tokens.statusInfo,
    "--status-info-soft": tokens.statusInfoSoft,

    "--highlight-bg": tokens.highlightBg,
    "--ambient-glow": tokens.ambientGlow,

    "--shadow-xs": tokens.shadowXs,
    "--shadow-sm": tokens.shadowSm,
    "--shadow-md": tokens.shadowMd,
    "--shadow-lg": tokens.shadowLg,
  };
}

export interface AppliedAppearanceResult {
  resolvedMode: ResolvedMode;
  palette: PaletteDefinition;
  tokens: PaletteTokens;
  derivedAccent: DerivedAccentTokens | null;
}

export function applyAppearanceToDocument(
  settings: Pick<UserSettings, "appearanceMode" | "palette" | "customAccent" | "reducedMotion">,
  root: HTMLElement | null = typeof document !== "undefined" ? document.documentElement : null,
  systemPrefersDark = getSystemPrefersDark()
): AppliedAppearanceResult {
  const resolvedMode = resolveAppearanceMode(settings.appearanceMode, systemPrefersDark);
  const palette = getPaletteById(settings.palette ?? DEFAULT_PALETTE_ID);
  const baseTokens = palette[resolvedMode];

  const validCustom = settings.customAccent ? normalizeHex(settings.customAccent) : null;
  const derivedAccent = validCustom
    ? deriveAccentTokens(validCustom, resolvedMode, baseTokens.bgSurface, baseTokens.bgCanvas)
    : null;

  const cssVars = tokensToCssVarMap(baseTokens, derivedAccent);

  if (root) {
    root.dataset.palette = palette.id;
    root.dataset.mode = resolvedMode;
    root.dataset.appearanceMode = settings.appearanceMode;
    root.dataset.reducedMotion = settings.reducedMotion ? "true" : "false";
    root.style.colorScheme = resolvedMode;

    for (const [key, value] of Object.entries(cssVars)) {
      root.style.setProperty(key, value);
    }
  }

  // Persist lightweight exact CSS snapshot so index.html <head> restores it before first paint
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        THEME_CACHE_KEY,
        JSON.stringify({
          palette: palette.id,
          mode: resolvedMode,
          appearanceMode: settings.appearanceMode,
          reducedMotion: settings.reducedMotion,
          vars: cssVars,
        })
      );
    } catch {
      // Ignore storage failures
    }
  }

  return {
    resolvedMode,
    palette,
    tokens: baseTokens,
    derivedAccent,
  };
}
