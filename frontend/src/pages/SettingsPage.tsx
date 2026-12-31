import { useState } from "react";
import {
  Check,
  Download,
  Loader2,
  Moon,
  RefreshCw,
  Server,
  Sun,
  Trash2,
} from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { DEFAULT_PRODUCTION_API_URL, studyRepo } from "../storage/repository";
import type { AccentId, ThemeId } from "../types/studymate";
import { downloadTextFile } from "../utils/format";

const ACCENT_OPTIONS: { id: AccentId; label: string; lightSwatch: string; darkSwatch: string }[] = [
  { id: "default", label: "Theme Default", lightSwatch: "#4a7c59", darkSwatch: "#8b7cf6" },
  { id: "sage", label: "Sage Green", lightSwatch: "#4a7c59", darkSwatch: "#5ec489" },
  { id: "violet", label: "Muted Violet", lightSwatch: "#6b5bd2", darkSwatch: "#8b7cf6" },
  { id: "cobalt", label: "Focus Blue", lightSwatch: "#2d66d4", darkSwatch: "#60a5fa" },
  { id: "amber", label: "Warm Amber", lightSwatch: "#a9631d", darkSwatch: "#f5b041" },
  { id: "rose", label: "Editorial Rose", lightSwatch: "#b54861", darkSwatch: "#f47292" },
];

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    backendStatus,
    checkingBackend,
    refreshBackendStatus,
    resetWorkspaceData,
  } = useStudy();
  const { pushToast } = useToast();

  const [nameInput, setNameInput] = useState(settings.userName);
  const [apiInput, setApiInput] = useState(settings.apiBaseUrl);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveProfile = () => {
    updateSettings({ userName: nameInput.trim() || "Student" });
    pushToast({ title: "Profile updated", tone: "success" });
  };

  const handleSaveBackend = async (urlToUse?: string) => {
    const cleaned = (urlToUse ?? apiInput).trim().replace(/\/+$/, "");
    if (!cleaned) return;
    setApiInput(cleaned);
    updateSettings({ apiBaseUrl: cleaned });
    const status = await refreshBackendStatus(cleaned);
    pushToast({
      title: status.reachable ? "Backend connected" : "Backend unreachable",
      description: status.message,
      tone: status.reachable ? "success" : "warning",
    });
  };

  const handleExportBackup = async () => {
    const backup = await studyRepo.exportBackup();
    downloadTextFile(
      `studymate-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(backup, null, 2),
      "application/json"
    );
    pushToast({ title: "Workspace exported", description: "Downloaded JSON backup.", tone: "success" });
  };

  const selectTheme = (theme: ThemeId) => {
    updateSettings({ theme });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", maxWidth: 920 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Customize appearance, accessibility, backend API connection, and local storage.
          </p>
        </div>
      </div>

      {/* Theme Selection */}
      <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Theme Studio</h2>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", marginTop: 2 }}>
            Choose between Morning Studio and Midnight Focus. Your preference is saved automatically.
          </p>
        </div>

        <div className="grid-2">
          <button
            type="button"
            className="surface-card interactive"
            onClick={() => selectTheme("morning-studio")}
            style={{
              padding: "var(--space-4)",
              textAlign: "left",
              cursor: "pointer",
              borderWidth: settings.theme === "morning-studio" ? 2 : 1,
              borderColor:
                settings.theme === "morning-studio" ? "var(--accent-primary)" : "var(--border-default)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                <Sun size={16} />
                <span>Morning Studio</span>
              </div>
              {settings.theme === "morning-studio" && (
                <span className="pill pill-accent">
                  <Check size={12} /> Active
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#f8f6f1", border: "1px solid #d7d2c8" }} />
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#ffffff", border: "1px solid #d7d2c8" }} />
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#4a7c59" }} />
            </div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)" }}>
              Warm ivory canvas, soft white surfaces, and muted sage green accents.
            </div>
          </button>

          <button
            type="button"
            className="surface-card interactive"
            onClick={() => selectTheme("midnight-focus")}
            style={{
              padding: "var(--space-4)",
              textAlign: "left",
              cursor: "pointer",
              borderWidth: settings.theme === "midnight-focus" ? 2 : 1,
              borderColor:
                settings.theme === "midnight-focus" ? "var(--accent-primary)" : "var(--border-default)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                <Moon size={16} />
                <span>Midnight Focus</span>
              </div>
              {settings.theme === "midnight-focus" && (
                <span className="pill pill-accent">
                  <Check size={12} /> Active
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#0f1117", border: "1px solid #2b334a" }} />
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#181d2a", border: "1px solid #2b334a" }} />
              <span style={{ width: 28, height: 18, borderRadius: 4, background: "#8b7cf6" }} />
            </div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)" }}>
              Deep charcoal canvas, midnight navy surfaces, and muted violet-blue accents.
            </div>
          </button>
        </div>

        {/* Accent Options */}
        <div>
          <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: 10 }}>
            Accent Colour
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {ACCENT_OPTIONS.map((opt) => {
              const swatch =
                settings.theme === "morning-studio" ? opt.lightSwatch : opt.darkSwatch;
              const active = settings.accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => updateSettings({ accent: opt.id })}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: "50%",
                      background: swatch,
                      border: "1px solid rgba(255,255,255,0.45)",
                    }}
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Profile & Accessibility */}
      <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Profile & Accessibility</h2>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 240px" }}>
            <label htmlFor="profile-name" style={{ display: "block", fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginBottom: 6 }}>
              Display Name
            </label>
            <input
              id="profile-name"
              className="input"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleSaveProfile}>
            Save Name
          </button>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 14px",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-subtle)",
            cursor: "pointer",
          }}
        >
          <div>
            <div style={{ fontSize: "var(--text-sm)", fontWeight: 500 }}>Reduce motion & animations</div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
              Disables transitions and flip animations for calmer focus.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
          />
        </label>
      </section>

      {/* Backend Connection */}
      <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Server size={17} style={{ color: "var(--accent-primary)" }} />
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Backend API Connection</h2>
          </div>
          <span
            className={`pill ${
              backendStatus?.reachable
                ? backendStatus.version === "v2"
                  ? "pill-success"
                  : "pill-warning"
                : "pill-danger"
            }`}
          >
            {backendStatus?.reachable
              ? backendStatus.version === "v2"
                ? "StudyMate v2 Connected"
                : "Render v1 Connected"
              : "Disconnected"}
          </span>
        </div>

        <div style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
          {backendStatus?.message ?? "Checking backend availability..."}
          {backendStatus?.model && (
            <span style={{ marginLeft: 8, fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}>
              Model: {backendStatus.model}
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <input
            aria-label="Backend API URL"
            className="input"
            style={{ flex: "1 1 280px", fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}
            value={apiInput}
            onChange={(e) => setApiInput(e.target.value)}
            placeholder="https://studymate-05kf.onrender.com"
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleSaveBackend()}
            disabled={checkingBackend}
          >
            {checkingBackend ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
            <span>Save & Test</span>
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            title={DEFAULT_PRODUCTION_API_URL}
            onClick={() => void handleSaveBackend(DEFAULT_PRODUCTION_API_URL)}
          >
            Use Render Production
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleSaveBackend("/api")}
          >
            Use Local Vite Proxy (/api)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleSaveBackend("http://127.0.0.1:5000")}
          >
            Use Local Flask (127.0.0.1:5000)
          </button>
        </div>
      </section>

      {/* Data & Backup */}
      <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Data & Storage</h2>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
          Your documents, notes, flashcard decks, quizzes, and revision items are persisted locally in IndexedDB and localStorage.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={handleExportBackup}>
            <Download size={15} />
            <span>Export Workspace Backup (JSON)</span>
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
            <Trash2 size={15} />
            <span>Clear Local Data</span>
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmReset}
        title="Clear all local workspace data?"
        description="This deletes all uploaded PDFs, notes, flashcards, quizzes, and study history stored in this browser. Export a backup first if you want to keep a copy."
        confirmLabel="Clear Everything"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          void resetWorkspaceData();
          setConfirmReset(false);
          pushToast({ title: "Workspace cleared", tone: "info" });
        }}
      />
    </div>
  );
}
