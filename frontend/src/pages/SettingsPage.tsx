import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  Trash2,
  WifiOff,
} from "lucide-react";
import { AppearanceStudio } from "../components/AppearanceStudio";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { studyRepo } from "../storage/repository";
import { downloadTextFile, formatRelativeDate } from "../utils/format";
import { getServiceStatusSummary } from "../utils/serviceStatus";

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
  const [confirmReset, setConfirmReset] = useState(false);

  const serviceStatus = getServiceStatusSummary(backendStatus, checkingBackend);

  const handleSaveProfile = () => {
    updateSettings({ userName: nameInput.trim() || "Student" });
    pushToast({ title: "Profile updated", tone: "success" });
  };

  const handleRefreshStatus = async () => {
    const status = await refreshBackendStatus();
    pushToast({
      title: status.reachable
        ? "All systems operational"
        : "Some services are temporarily unavailable",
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

  const StatusIcon =
    serviceStatus.kind === "checking"
      ? Loader2
      : serviceStatus.kind === "operational"
      ? CheckCircle2
      : WifiOff;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", maxWidth: 980 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Customize appearance, accessibility, service status, and local storage.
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

      {/* Service Status */}
      <section
        className="surface-card"
        aria-labelledby="service-status-heading"
        style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Activity size={17} style={{ color: "var(--accent-primary)" }} aria-hidden="true" />
            <h2 id="service-status-heading" style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
              Service Status
            </h2>
          </div>

          <span className={serviceStatus.pillClass} role="status" aria-live="polite">
            <StatusIcon
              size={13}
              className={serviceStatus.kind === "checking" ? "spin" : undefined}
              aria-hidden="true"
            />
            <span>{serviceStatus.label}</span>
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 14px",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: "1 1 260px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  background: serviceStatus.dotColor,
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: "var(--text-sm)", fontWeight: 500 }}>
                {serviceStatus.label}
              </span>
            </div>
            <p style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", lineHeight: 1.5 }}>
              {serviceStatus.description}
            </p>
            {backendStatus?.checkedAt && !checkingBackend && (
              <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                Last checked {formatRelativeDate(backendStatus.checkedAt)}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleRefreshStatus()}
            disabled={checkingBackend}
            aria-label="Check service availability"
          >
            {checkingBackend ? (
              <Loader2 size={14} className="spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{checkingBackend ? "Checking..." : "Check Status"}</span>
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
