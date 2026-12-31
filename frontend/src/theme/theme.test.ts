import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SETTINGS_KEY, studyRepo } from "../storage/repository";
import { deriveAccentTokens, getContrastRatio, normalizeHex } from "./colorUtils";
import { PALETTES } from "./palettes";
import {
  applyAppearanceToDocument,
  migrateAppearanceSettings,
  resolveAppearanceMode,
} from "./themeEngine";

function createMockLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("Appearance Studio & Palettes", () => {
  beforeEach(() => {
    const mockStorage = createMockLocalStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: mockStorage },
      configurable: true,
    });
  });

  it("defaults new users to Monochrome in System mode and uses subtle layered tones", () => {
    const fresh = studyRepo.loadSettings();
    expect(fresh.palette).toBe("monochrome");
    expect(fresh.appearanceMode).toBe("system");
    expect(fresh.customAccent).toBeNull();

    // Non-appearance settings alone should still default appearance to Monochrome + System
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ userName: "Richa" }));
    const partial = studyRepo.loadSettings();
    expect(partial.userName).toBe("Richa");
    expect(partial.palette).toBe("monochrome");
    expect(partial.appearanceMode).toBe("system");

    const mono = PALETTES.find((p) => p.id === "monochrome")!;
    expect(mono.light.bgCanvas).not.toBe(mono.light.bgSidebar);
    expect(mono.light.bgSidebar).not.toBe(mono.light.bgSurface);
    expect(mono.dark.bgCanvas).not.toBe(mono.dark.bgSidebar);
    expect(mono.dark.bgSidebar).not.toBe(mono.dark.bgSurface);
  });

  it("includes all 7 coordinated palettes with Monochrome default and Morning Studio / Midnight Focus preserved", () => {
    const ids = PALETTES.map((p) => p.id);
    expect(ids).toEqual([
      "monochrome",
      "sage-garden",
      "midnight-focus",
      "lavender-dream",
      "ocean-breeze",
      "peach-bloom",
      "midnight-blue",
    ]);
  });

  it("meets WCAG 2.2 AA contrast across all palettes in both light and dark modes", () => {
    for (const palette of PALETTES) {
      for (const mode of ["light", "dark"] as const) {
        const t = palette[mode];
        expect(
          getContrastRatio(t.textPrimary, t.bgCanvas),
          `${palette.id} ${mode} textPrimary vs bgCanvas`
        ).toBeGreaterThanOrEqual(7);
        expect(
          getContrastRatio(t.textPrimary, t.bgSurface),
          `${palette.id} ${mode} textPrimary vs bgSurface`
        ).toBeGreaterThanOrEqual(7);
        expect(
          getContrastRatio(t.textSecondary, t.bgSurface),
          `${palette.id} ${mode} textSecondary vs bgSurface`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          getContrastRatio(t.textMuted, t.bgSurface),
          `${palette.id} ${mode} textMuted vs bgSurface`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          getContrastRatio(t.accentPrimary, t.bgSurface),
          `${palette.id} ${mode} accentPrimary vs bgSurface`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          getContrastRatio(t.accentContrast, t.accentPrimary),
          `${palette.id} ${mode} accentContrast vs accentPrimary`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("resolves Light, Dark, and System modes while preserving palette", () => {
    expect(resolveAppearanceMode("light", true)).toBe("light");
    expect(resolveAppearanceMode("dark", false)).toBe("dark");
    expect(resolveAppearanceMode("system", false)).toBe("light");
    expect(resolveAppearanceMode("system", true)).toBe("dark");

    const lightApplied = applyAppearanceToDocument(
      { appearanceMode: "system", palette: "ocean-breeze", customAccent: null, reducedMotion: false },
      null,
      false
    );
    expect(lightApplied.resolvedMode).toBe("light");
    expect(lightApplied.palette.id).toBe("ocean-breeze");

    const darkApplied = applyAppearanceToDocument(
      { appearanceMode: "system", palette: "ocean-breeze", customAccent: null, reducedMotion: false },
      null,
      true
    );
    expect(darkApplied.resolvedMode).toBe("dark");
    expect(darkApplied.palette.id).toBe("ocean-breeze");
  });

  it("tunes extreme custom accent colors to preserve WCAG AA contrast in light and dark modes", () => {
    expect(normalizeHex("abc")).toBe("#aabbcc");
    expect(normalizeHex("invalid")).toBeNull();

    // Extremely bright yellow in light mode must be darkened for AA contrast
    const brightInLight = deriveAccentTokens("#ffff00", "light", "#ffffff", "#f8f6f1");
    expect(brightInLight.wasAdjusted).toBe(true);
    expect(brightInLight.contrastOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(brightInLight.contrastOnButton).toBeGreaterThanOrEqual(4.5);

    // Extremely dark color in dark mode must be lightened for AA contrast
    const darkInDark = deriveAccentTokens("#09090b", "dark", "#181d2a", "#0f1117");
    expect(darkInDark.wasAdjusted).toBe(true);
    expect(darkInDark.contrastOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(darkInDark.contrastOnButton).toBeGreaterThanOrEqual(4.5);
  });

  it("persists palette, mode, and custom accent in localStorage without affecting workspace data", async () => {
    const saved = {
      ...DEFAULT_SETTINGS,
      appearanceMode: "system" as const,
      palette: "lavender-dream" as const,
      customAccent: "#7a3fb5",
    };
    studyRepo.saveSettings(saved);

    const reloaded = studyRepo.loadSettings();
    expect(reloaded.appearanceMode).toBe("system");
    expect(reloaded.palette).toBe("lavender-dream");
    expect(reloaded.customAccent).toBe("#7a3fb5");

    // Verify note storage remains untouched across palette changes
    await studyRepo.put("notes", {
      id: "note_1",
      title: "Biology",
      contentHtml: "<p>Cell cycle</p>",
      plainText: "Cell cycle",
      documentId: null,
      tags: [],
      bookmarked: false,
      highlights: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    studyRepo.saveSettings({ ...reloaded, palette: "midnight-blue", appearanceMode: "dark" });
    const note = await studyRepo.getById<{ id: string; title: string }>("notes", "note_1");
    expect(note?.title).toBe("Biology");
  });

  it("migrates legacy Morning Studio / Midnight Focus settings cleanly", () => {
    const migrated = migrateAppearanceSettings({
      theme: "midnight-focus",
      accent: "cobalt",
    });
    expect(migrated.appearanceMode).toBe("dark");
    expect(migrated.palette).toBe("midnight-focus");
    expect(migrated.customAccent).toBe("#2d66d4");

    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ theme: "morning-studio", accent: "default" })
    );
    const loaded = studyRepo.loadSettings();
    expect(loaded.appearanceMode).toBe("light");
    expect(loaded.palette).toBe("sage-garden");
    expect(loaded.customAccent).toBeNull();

    // Explicitly saved v2 preferences must also be preserved over Monochrome default
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ appearanceMode: "light", palette: "sage-garden", customAccent: null })
    );
    const explicitV2 = studyRepo.loadSettings();
    expect(explicitV2.appearanceMode).toBe("light");
    expect(explicitV2.palette).toBe("sage-garden");
  });
});
