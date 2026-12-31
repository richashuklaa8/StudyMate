import React, { useEffect, useState } from "react";
import {
  Check,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { normalizeHex } from "../theme/colorUtils";
import { getPaletteById, PALETTES } from "../theme/palettes";
import type { AppearanceMode, PaletteId } from "../types/studymate";

const MODE_OPTIONS: {
  id: AppearanceMode;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { id: "light", label: "Light", hint: "Bright paper surfaces", icon: Sun },
  { id: "dark", label: "Dark", hint: "Low-glare study contrast", icon: Moon },
  { id: "system", label: "System", hint: "Matches device OS", icon: Monitor },
];

export function AppearanceStudio() {
  const {
    settings,
    resolvedMode,
    derivedAccent,
    updateSettings,
    resetAppearance,
  } = useStudy();
  const { pushToast } = useToast();

  const activePalette = getPaletteById(settings.palette);
  const currentTokens = activePalette[resolvedMode];

  const [hexDraft, setHexDraft] = useState<string>(
    settings.customAccent ?? currentTokens.accentPrimary
  );
  const [previewSampleText, setPreviewSampleText] = useState("Organic Chemistry — Ch. 4");

  useEffect(() => {
    setHexDraft(settings.customAccent ?? currentTokens.accentPrimary);
  }, [settings.customAccent, currentTokens.accentPrimary]);

  const handleModeChange = (mode: AppearanceMode) => {
    updateSettings({ appearanceMode: mode });
  };

  const handlePaletteSelect = (paletteId: PaletteId) => {
    updateSettings({ palette: paletteId });
  };

  const handleColorPickerChange = (raw: string) => {
    const normalized = normalizeHex(raw);
    if (!normalized) return;
    setHexDraft(normalized);
    updateSettings({ customAccent: normalized });
  };

  const handleHexInputChange = (raw: string) => {
    setHexDraft(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      updateSettings({ customAccent: normalized });
    }
  };

  const handleResetAccent = () => {
    updateSettings({ customAccent: null });
    pushToast({
      title: "Accent reset",
      description: `Using ${activePalette.name}'s default accent.`,
      tone: "info",
    });
  };

  const handleResetAll = () => {
    resetAppearance();
    pushToast({
      title: "Appearance reset to defaults",
      description: "Restored Monochrome in System mode.",
      tone: "info",
    });
  };

  const isDefaultState =
    settings.appearanceMode === "system" &&
    settings.palette === "monochrome" &&
    settings.customAccent === null;

  return (
    <section
      className="surface-card"
      aria-labelledby="appearance-studio-heading"
      style={{
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-5)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Palette size={18} style={{ color: "var(--accent-primary)" }} />
            <h2 id="appearance-studio-heading" style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>
              Appearance Studio
            </h2>
          </div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", marginTop: 4 }}>
            Personalize your study atmosphere across light, dark, or system mode with coordinated palettes and contrast-safe accents.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleResetAll}
          disabled={isDefaultState}
          aria-label="Reset appearance settings to defaults"
        >
          <RotateCcw size={14} />
          <span>Reset to defaults</span>
        </button>
      </div>

      {/* 1. Appearance Mode Selector */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <span id="mode-group-label" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Appearance Mode
          </span>
          <span className="pill">
            {settings.appearanceMode === "system"
              ? `Following OS (${resolvedMode === "dark" ? "Dark" : "Light"})`
              : `Active: ${resolvedMode === "dark" ? "Dark" : "Light"}`}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="mode-group-label"
          className="appearance-mode-grid"
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = settings.appearanceMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="surface-card interactive"
                onClick={() => handleModeChange(opt.id)}
                style={{
                  padding: "12px 14px",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? "var(--accent-primary)" : "var(--border-default)",
                  background: selected ? "var(--accent-soft)" : "var(--bg-surface)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    width: "100%",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: "var(--radius-md)",
                        background: selected ? "var(--accent-primary)" : "var(--bg-subtle)",
                        color: selected ? "var(--accent-contrast)" : "var(--text-secondary)",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={15} />
                    </div>
                    <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{opt.label}</span>
                  </div>

                  {selected && (
                    <span className="pill pill-accent" style={{ flexShrink: 0 }} aria-hidden="true">
                      <Check size={11} />
                      <span>Selected</span>
                    </span>
                  )}
                </div>

                <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                  {opt.hint}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Built-in Coordinated Palettes */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <span id="palette-group-label" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
            Color Palettes
          </span>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
            Each palette adapts to both Light and Dark modes
          </span>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="palette-group-label"
          className="appearance-palette-grid"
        >
          {PALETTES.map((palette) => {
            const selected = settings.palette === palette.id;
            const previewTokens = palette[resolvedMode];
            return (
              <button
                key={palette.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${palette.name} palette${palette.badge ? ` (${palette.badge})` : ""}`}
                className="surface-card interactive"
                onClick={() => handlePaletteSelect(palette.id)}
                style={{
                  padding: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? "var(--accent-primary)" : "var(--border-default)",
                  background: selected ? "var(--accent-soft)" : "var(--bg-surface)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 8,
                    width: "100%",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
                      {palette.name}
                    </div>
                    {palette.badge && (
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>
                        {palette.badge}
                      </div>
                    )}
                  </div>

                  {selected && (
                    <span className="pill pill-accent" style={{ flexShrink: 0 }}>
                      <Check size={11} />
                      <span>Active</span>
                    </span>
                  )}
                </div>

                {/* Actual palette swatches for current mode */}
                <div
                  aria-hidden="true"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 6,
                    width: "100%",
                  }}
                >
                  <span
                    title="Main background"
                    style={{
                      height: 20,
                      borderRadius: 5,
                      background: previewTokens.bgCanvas,
                      border: `1px solid ${previewTokens.borderStrong}`,
                    }}
                  />
                  <span
                    title="Sidebar background"
                    style={{
                      height: 20,
                      borderRadius: 5,
                      background: previewTokens.bgSidebar,
                      border: `1px solid ${previewTokens.borderStrong}`,
                    }}
                  />
                  <span
                    title="Card surface"
                    style={{
                      height: 20,
                      borderRadius: 5,
                      background: previewTokens.bgSurface,
                      border: `1px solid ${previewTokens.borderStrong}`,
                    }}
                  />
                  <span
                    title="Primary accent"
                    style={{
                      height: 20,
                      borderRadius: 5,
                      background: previewTokens.accentPrimary,
                      border: `1px solid ${previewTokens.borderStrong}`,
                    }}
                  />
                </div>

                <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", lineHeight: 1.45 }}>
                  {palette.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Custom Accent Color */}
      <div
        style={{
          padding: "var(--space-4)",
          borderRadius: "var(--radius-lg)",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-subtle)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>Custom Accent Color</div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
              Pick any color—hover, soft tint, button text, and focus rings adapt automatically for WCAG AA readability.
            </div>
          </div>

          {settings.customAccent && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetAccent}
            >
              <RotateCcw size={13} />
              <span>Reset accent</span>
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 10px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border-default)",
              background: "var(--bg-surface)",
              cursor: "pointer",
              fontSize: "var(--text-xs)",
              fontWeight: 500,
            }}
          >
            <input
              type="color"
              aria-label="Custom accent color picker"
              value={normalizeHex(hexDraft) ?? currentTokens.accentPrimary}
              onChange={(e) => handleColorPickerChange(e.target.value)}
              style={{
                width: 26,
                height: 24,
                border: "none",
                background: "transparent",
                padding: 0,
                cursor: "pointer",
              }}
            />
            <span>Pick color</span>
          </label>

          <input
            type="text"
            aria-label="Custom accent hex value"
            className="input"
            style={{ width: 112, fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}
            value={hexDraft}
            onChange={(e) => handleHexInputChange(e.target.value)}
            placeholder="#3f6d4e"
            maxLength={7}
          />

          <div style={{ display: "flex", alignItems: "center", gap: 6 }} aria-label="Quick accent suggestions">
            {activePalette.recommendedAccents.map((hex) => {
              const isSelected = settings.customAccent?.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => handleColorPickerChange(hex)}
                  aria-label={`Apply accent ${hex}`}
                  aria-pressed={isSelected}
                  title={hex}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "var(--radius-full)",
                    background: hex,
                    border: isSelected
                      ? "2px solid var(--text-primary)"
                      : "1px solid var(--border-strong)",
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                    color: "#ffffff",
                  }}
                >
                  {isSelected && <Check size={12} />}
                </button>
              );
            })}
          </div>

          {derivedAccent && (
            <span
              className={`pill ${derivedAccent.wasAdjusted ? "pill-warning" : "pill-success"}`}
              style={{ marginLeft: "auto" }}
            >
              <ShieldCheck size={12} />
              <span>
                {derivedAccent.wasAdjusted
                  ? `Contrast-tuned for AA (${derivedAccent.contrastOnSurface}:1)`
                  : `WCAG AA Contrast (${derivedAccent.contrastOnSurface}:1)`}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* 4. Live Interactive Preview */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>Live Workspace Preview</span>
          <span style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
            Updates immediately across all controls
          </span>
        </div>

        <div
          aria-label="Live appearance preview"
          style={{
            borderRadius: "var(--radius-lg)",
            border: "1px solid var(--border-default)",
            background: "var(--bg-canvas)",
            overflow: "hidden",
            display: "grid",
            gridTemplateColumns: "minmax(130px, 165px) minmax(0, 1fr)",
          }}
          className="appearance-preview-shell"
        >
          {/* Mini Sidebar */}
          <div
            style={{
              background: "var(--bg-sidebar, var(--bg-subtle))",
              borderRight: "1px solid var(--border-subtle)",
              padding: 12,
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em" }}>
              SIDEBAR
            </div>
            <div
              style={{
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                background: "var(--accent-soft)",
                color: "var(--accent-primary)",
                fontSize: "var(--text-xs)",
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Sparkles size={13} />
              <span>AI Workspace</span>
            </div>
            <div
              style={{
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-secondary)",
                fontSize: "var(--text-xs)",
              }}
            >
              Smart Notes
            </div>
            <div
              style={{
                padding: "7px 10px",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-secondary)",
                fontSize: "var(--text-xs)",
              }}
            >
              Flashcards
            </div>
          </div>

          {/* Mini Main Content */}
          <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-md)",
                padding: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
                boxShadow: "var(--shadow-xs)",
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "var(--text-sm)", color: "var(--text-primary)" }}>
                    Study Session Summary
                  </div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)" }}>
                    Primary and secondary text stay crisp against card surfaces.
                  </div>
                </div>
                <span className="pill pill-accent">{activePalette.name}</span>
              </div>

              <input
                aria-label="Preview study note title input"
                className="input"
                value={previewSampleText}
                onChange={(e) => setPreviewSampleText(e.target.value)}
              />

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <button type="button" className="btn btn-primary btn-sm">
                  Generate Summary
                </button>
                <button type="button" className="btn btn-secondary btn-sm">
                  Save Note
                </button>
                <span className="pill pill-success">Synced</span>
                <span className="pill pill-warning">Review</span>
                <span className="pill pill-danger">Missed</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
