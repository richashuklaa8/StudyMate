import { useState } from "react";
import {
  Download,
  Loader2,
  RefreshCw,
  Server,
  Trash2,
} from "lucide-react";
import { AppearanceStudio } from "../components/AppearanceStudio";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { DEFAULT_PRODUCTION_API_URL, studyRepo } from "../storage/repository";
import { downloadTextFile } from "../utils/format";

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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", maxWidth: 980 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Customize appearance, accessibility, backend API connection, and local storage.
          </p>
        </div>
      </div>

      {/* Appearance Studio */}
      <AppearanceStudio />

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
