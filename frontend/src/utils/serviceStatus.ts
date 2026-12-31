import type { BackendCapabilities } from "../types/studymate";

export type ServiceStatusKind = "checking" | "operational" | "unavailable";

export interface ServiceStatusSummary {
  kind: ServiceStatusKind;
  label: string;
  shortLabel: string;
  description: string;
  pillClass: string;
  dotColor: string;
}

export function getServiceStatusSummary(
  backendStatus: BackendCapabilities | null,
  checkingBackend: boolean
): ServiceStatusSummary {
  if (checkingBackend || !backendStatus) {
    return {
      kind: "checking",
      label: "Checking service availability...",
      shortLabel: "Checking services...",
      description: "Verifying connection to StudyMate AI study services.",
      pillClass: "pill",
      dotColor: "var(--text-muted)",
    };
  }

  const aiUnavailable =
    backendStatus.aiConfigured === false ||
    backendStatus.aiStatus === "unconfigured" ||
    backendStatus.aiStatus === "degraded";

  if (backendStatus.reachable && !aiUnavailable) {
    return {
      kind: "operational",
      label: "All systems operational",
      shortLabel: "All systems operational",
      description: "AI summaries, document Q&A, flashcards, and quiz generation are ready.",
      pillClass: "pill pill-success",
      dotColor: "var(--status-success)",
    };
  }

  return {
    kind: "unavailable",
    label: "Some services are temporarily unavailable",
    shortLabel: "Services unavailable",
    description:
      "AI generation is temporarily unreachable. Your library, notes, flashcards, and saved quizzes remain available.",
    pillClass: "pill pill-warning",
    dotColor: "var(--status-warning)",
  };
}
