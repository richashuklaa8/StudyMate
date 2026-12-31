import type { BackendCapabilities, QuizQuestion, SummarySections } from "../types/studymate";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 60000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "The request timed out while waiting for StudyMate AI services. Please try again in a few seconds.",
        408,
        "TIMEOUT"
      );
    }
    throw new ApiError(
      "Unable to reach StudyMate AI services right now. Please check your internet connection and try again.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(
      response.ok
        ? "Received an unexpected non-JSON response from the server."
        : `Server returned status ${response.status}.`,
      response.status
    );
  }
}

export async function checkBackendHealth(baseUrl: string): Promise<BackendCapabilities> {
  const base = normalizeBaseUrl(baseUrl);
  const checkedAt = new Date().toISOString();

  try {
    const v2Resp = await fetchWithTimeout(`${base}/health`, { method: "GET" }, 25000);
    if (v2Resp.ok) {
      const data = await parseJsonSafe<{
        status?: string;
        version?: string;
        ai_configured?: boolean;
        ai_verified?: boolean;
        ai_status?: "unconfigured" | "configured_unverified" | "available" | "degraded";
        model?: string;
        message?: string;
      }>(v2Resp);
      return {
        reachable: true,
        version: data.version === "2.0" ? "v2" : "v1",
        aiConfigured: typeof data.ai_configured === "boolean" ? data.ai_configured : null,
        aiVerified: typeof data.ai_verified === "boolean" ? data.ai_verified : null,
        aiStatus: data.ai_status ?? null,
        model: data.model ?? null,
        message: data.message ?? "StudyMate v2 backend is online.",
        checkedAt,
      };
    }
  } catch {
    // Fallback to v1 root probe below
  }

  try {
    const rootResp = await fetchWithTimeout(`${base}/`, { method: "GET" }, 25000);
    if (rootResp.ok) {
      const data = await parseJsonSafe<{ message?: string }>(rootResp);
      return {
        reachable: true,
        version: "v1",
        aiConfigured: null,
        model: null,
        message:
          data.message ||
          "Connected to StudyMate v1 backend (/summarize available; deploy updated backend for v2 endpoints).",
        checkedAt,
      };
    }
    return {
      reachable: false,
      version: "unknown",
      aiConfigured: null,
      model: null,
      message: `Backend responded with HTTP ${rootResp.status}.`,
      checkedAt,
    };
  } catch (err) {
    return {
      reachable: false,
      version: "unknown",
      aiConfigured: null,
      model: null,
      message: err instanceof Error ? err.message : "Backend unreachable.",
      checkedAt,
    };
  }
}

export interface ExtractPdfResponse {
  success: boolean;
  fileName: string;
  pageCount: number;
  charCount: number;
  truncated: boolean;
  text: string;
}

export async function extractPdfContent(baseUrl: string, file: File): Promise<ExtractPdfResponse> {
  const base = normalizeBaseUrl(baseUrl);
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetchWithTimeout(`${base}/extract`, {
    method: "POST",
    body: formData,
  });

  if (response.status === 404) {
    throw new ApiError(
      "Full document extraction is temporarily unavailable on the connected service. You can still generate summaries from your PDF.",
      404,
      "V1_BACKEND"
    );
  }

  const data = await parseJsonSafe<ExtractPdfResponse & { error?: string }>(response);
  if (!response.ok) {
    throw new ApiError(data.error || "Could not extract text from PDF.", response.status);
  }
  return data;
}

export interface SummarizeResponse {
  success: boolean;
  summary: string;
  sections?: SummarySections;
  extractedText?: string;
  pageCount?: number;
  truncated?: boolean;
}

export async function summarizeMaterial(
  baseUrl: string,
  payload: { file?: File; text?: string; title?: string }
): Promise<SummarizeResponse> {
  const base = normalizeBaseUrl(baseUrl);
  let response: Response;

  if (payload.file) {
    const formData = new FormData();
    formData.append("file", payload.file);
    if (payload.title) formData.append("title", payload.title);
    response = await fetchWithTimeout(`${base}/summarize`, {
      method: "POST",
      body: formData,
    });
  } else {
    response = await fetchWithTimeout(`${base}/summarize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: payload.text ?? "",
        title: payload.title ?? "",
      }),
    });
  }

  const data = await parseJsonSafe<SummarizeResponse & { error?: string }>(response);
  if (!response.ok) {
    throw new ApiError(data.error || "Failed to generate summary.", response.status);
  }
  return data;
}

export interface AskDocumentResponse {
  success: boolean;
  answer: string;
  grounded: boolean;
  insufficientContext: boolean;
}

export async function askDocumentQuestion(
  baseUrl: string,
  payload: {
    text: string;
    question: string;
    mode: "qa" | "explain" | "revision";
    title?: string;
  }
): Promise<AskDocumentResponse> {
  const base = normalizeBaseUrl(baseUrl);
  const response = await fetchWithTimeout(`${base}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 404) {
    throw new ApiError(
      "Document Q&A is temporarily unavailable on the connected service. Please try again after services finish updating.",
      404,
      "V1_BACKEND"
    );
  }

  const data = await parseJsonSafe<AskDocumentResponse & { error?: string }>(response);
  if (!response.ok) {
    throw new ApiError(data.error || "Could not answer question.", response.status);
  }
  return data;
}

export interface GeneratedFlashcard {
  front: string;
  back: string;
  hint: string;
}

export async function generateFlashcardsFromText(
  baseUrl: string,
  payload: { text: string; title?: string; count?: number }
): Promise<GeneratedFlashcard[]> {
  const base = normalizeBaseUrl(baseUrl);
  const response = await fetchWithTimeout(`${base}/generate-flashcards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 404) {
    throw new ApiError(
      "AI flashcard generation is temporarily unavailable on the connected service. You can still create flashcards manually.",
      404,
      "V1_BACKEND"
    );
  }

  const data = await parseJsonSafe<{
    success: boolean;
    flashcards: GeneratedFlashcard[];
    error?: string;
  }>(response);

  if (!response.ok) {
    throw new ApiError(data.error || "Failed to generate flashcards.", response.status);
  }
  return data.flashcards;
}

export async function generateQuizFromText(
  baseUrl: string,
  payload: { text?: string; topic?: string; title?: string; count?: number }
): Promise<QuizQuestion[]> {
  const base = normalizeBaseUrl(baseUrl);
  const response = await fetchWithTimeout(`${base}/generate-quiz`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 404) {
    throw new ApiError(
      "AI quiz generation is temporarily unavailable on the connected service. You can still create quizzes manually.",
      404,
      "V1_BACKEND"
    );
  }

  const data = await parseJsonSafe<{
    success: boolean;
    questions: Omit<QuizQuestion, "id">[];
    error?: string;
  }>(response);

  if (!response.ok) {
    throw new ApiError(data.error || "Failed to generate quiz.", response.status);
  }

  return data.questions.map((q, index) => ({
    ...q,
    id: `q_${Date.now()}_${index}`,
  }));
}
