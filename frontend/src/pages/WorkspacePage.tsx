import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  ApiError,
  askDocumentQuestion,
  extractPdfContent,
  generateFlashcardsFromText,
  generateQuizFromText,
  summarizeMaterial,
} from "../api/client";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { createId } from "../storage/repository";
import type { StudyDocument, SummarySections } from "../types/studymate";
import {
  downloadTextFile,
  formatBytes,
  parseRawSummaryToSections,
  summarySectionsToHtml,
  summarySectionsToMarkdown,
  validatePdfFile,
} from "../utils/format";

type SectionKey = keyof SummarySections;

const SECTION_META: { key: SectionKey; title: string; subtitle: string }[] = [
  { key: "shortOverview", title: "Short Overview", subtitle: "High-level scope and core thesis" },
  { key: "keyConcepts", title: "Key Concepts", subtitle: "Essential terms and definitions" },
  { key: "importantPoints", title: "Important Points", subtitle: "Key facts and takeaways" },
  { key: "examRevisionFocus", title: "Exam & Revision Focus", subtitle: "High-yield topics to memorize" },
  { key: "simpleExplanation", title: "Simple Explanation", subtitle: "Plain-language intuition" },
];

export function WorkspacePage() {
  const {
    settings,
    documents,
    activeDocumentId,
    setActiveDocumentId,
    saveDocument,
    updateDocument,
    getDocumentPdfBlob,
    messages,
    addMessage,
    clearDocumentMessages,
    createNote,
    setActiveNoteId,
    setActiveRoute,
    createDeck,
    createCards,
    setActiveDeckId,
    saveQuiz,
    setActiveQuizId,
    addRevisionItem,
    logSession,
  } = useStudy();
  const { pushToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [generatingTool, setGeneratingTool] = useState<"flashcards" | "quiz" | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [expandedSections, setExpandedSections] = useState<Record<SectionKey, boolean>>({
    shortOverview: true,
    keyConcepts: true,
    importantPoints: true,
    examRevisionFocus: true,
    simpleExplanation: true,
  });
  const [showSourceText, setShowSourceText] = useState(false);

  const [qaMode, setQaMode] = useState<"qa" | "explain" | "revision">("qa");
  const [questionInput, setQuestionInput] = useState("");

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) ?? documents[0] ?? null,
    [documents, activeDocumentId]
  );

  const docMessages = useMemo(
    () => (activeDoc ? messages.filter((m) => m.documentId === activeDoc.id) : []),
    [messages, activeDoc]
  );

  const handleUploadPdf = async (file: File | undefined) => {
    if (!file) return;
    setWorkspaceError(null);
    const errMsg = validatePdfFile(file);
    if (errMsg) {
      setWorkspaceError(errMsg);
      pushToast({ title: "Invalid PDF", description: errMsg, tone: "error" });
      return;
    }

    setUploading(true);
    const now = new Date().toISOString();
    let extractedText = "";
    let pageCount = 0;
    let truncated = false;

    try {
      const res = await extractPdfContent(settings.apiBaseUrl, file);
      extractedText = res.text;
      pageCount = res.pageCount;
      truncated = res.truncated;
    } catch (err) {
      if (!(err instanceof ApiError && err.code === "V1_BACKEND")) {
        const msg = err instanceof Error ? err.message : "Failed to extract PDF.";
        setWorkspaceError(msg);
        setUploading(false);
        return;
      }
    }

    const doc: StudyDocument = {
      id: createId("doc"),
      title: file.name.replace(/\.pdf$/i, ""),
      fileName: file.name,
      fileSize: file.size,
      pageCount,
      collectionId: null,
      extractedText,
      textTruncated: truncated,
      summarySections: null,
      rawSummary: "",
      hasPdfBlob: true,
      uploadedAt: now,
      lastOpenedAt: now,
    };

    await saveDocument(doc, file);
    await logSession({ type: "upload", label: `Loaded ${doc.title} in AI Workspace`, documentId: doc.id });
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    pushToast({ title: "PDF ready in workspace", description: doc.title, tone: "success" });
  };

  const handleGenerateSummary = async () => {
    if (!activeDoc) return;
    setWorkspaceError(null);
    setSummarizing(true);

    try {
      let resp;
      if (activeDoc.extractedText.trim()) {
        try {
          resp = await summarizeMaterial(settings.apiBaseUrl, {
            text: activeDoc.extractedText,
            title: activeDoc.title,
          });
        } catch (err) {
          // If connected to v1 backend that only accepts multipart file upload:
          const blob = await getDocumentPdfBlob(activeDoc.id);
          if (blob) {
            const file = new File([blob], activeDoc.fileName, { type: "application/pdf" });
            resp = await summarizeMaterial(settings.apiBaseUrl, { file, title: activeDoc.title });
          } else {
            throw err;
          }
        }
      } else {
        const blob = await getDocumentPdfBlob(activeDoc.id);
        if (!blob) {
          throw new Error("No extracted text or PDF file is available for this document.");
        }
        const file = new File([blob], activeDoc.fileName, { type: "application/pdf" });
        resp = await summarizeMaterial(settings.apiBaseUrl, { file, title: activeDoc.title });
      }

      const sections = resp.sections ?? parseRawSummaryToSections(resp.summary);
      await updateDocument(activeDoc.id, {
        summarySections: sections,
        rawSummary: resp.summary,
        extractedText: resp.extractedText || activeDoc.extractedText,
        pageCount: resp.pageCount ?? activeDoc.pageCount,
        textTruncated: resp.truncated ?? activeDoc.textTruncated,
        lastOpenedAt: new Date().toISOString(),
      });

      await logSession({
        type: "summary",
        label: `Summarized ${activeDoc.title}`,
        documentId: activeDoc.id,
      });

      pushToast({ title: "Structured summary generated", tone: "success" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not generate summary.";
      setWorkspaceError(msg);
      pushToast({ title: "Summarization failed", description: msg, tone: "error" });
    } finally {
      setSummarizing(false);
    }
  };

  const handleAsk = async (e: React.FormEvent, presetPrompt?: string) => {
    e.preventDefault();
    if (!activeDoc) return;
    const question = (presetPrompt ?? questionInput).trim();
    if (!question) return;

    if (!activeDoc.extractedText.trim()) {
      setWorkspaceError(
        "Document text has not been extracted yet. Click Generate Summary or re-upload with the StudyMate 2.0 backend to extract text for Q&A."
      );
      return;
    }

    setWorkspaceError(null);
    if (!presetPrompt) setQuestionInput("");
    await addMessage({
      documentId: activeDoc.id,
      role: "user",
      content: question,
      mode: qaMode,
    });

    setAsking(true);
    try {
      const res = await askDocumentQuestion(settings.apiBaseUrl, {
        text: activeDoc.extractedText,
        question,
        mode: qaMode,
        title: activeDoc.title,
      });
      await addMessage({
        documentId: activeDoc.id,
        role: "assistant",
        content: res.answer,
        grounded: res.grounded,
        insufficientContext: res.insufficientContext,
        mode: qaMode,
      });
      await logSession({
        type: "qa",
        label: `Asked AI about ${activeDoc.title}`,
        documentId: activeDoc.id,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to answer question.";
      setWorkspaceError(msg);
      await addMessage({
        documentId: activeDoc.id,
        role: "assistant",
        content: `Error: ${msg}`,
        grounded: false,
      });
    } finally {
      setAsking(false);
    }
  };

  const handleSaveToNotes = async () => {
    if (!activeDoc?.summarySections) return;
    const html = summarySectionsToHtml(activeDoc.title, activeDoc.summarySections);
    const plain = summarySectionsToMarkdown(activeDoc.title, activeDoc.summarySections);
    const note = await createNote({
      title: `${activeDoc.title} — Study Summary`,
      contentHtml: html,
      plainText: plain,
      documentId: activeDoc.id,
      tags: ["summary"],
    });
    await logSession({
      type: "notes",
      label: `Saved summary to Smart Notes`,
      documentId: activeDoc.id,
    });
    setActiveNoteId(note.id);
    pushToast({
      title: "Saved to Smart Notes",
      description: "Opening your editable note.",
      tone: "success",
    });
    setActiveRoute("notes");
  };

  const handleCreateFlashcards = async () => {
    if (!activeDoc?.extractedText.trim()) {
      pushToast({
        title: "Document text required",
        description: "Extract or summarize the PDF first so flashcards stay grounded in your document.",
        tone: "warning",
      });
      return;
    }

    setGeneratingTool("flashcards");
    try {
      const generated = await generateFlashcardsFromText(settings.apiBaseUrl, {
        text: activeDoc.extractedText,
        title: activeDoc.title,
        count: 8,
      });
      const deck = await createDeck({
        title: `${activeDoc.title} Deck`,
        description: `Generated from ${activeDoc.fileName}`,
        documentId: activeDoc.id,
      });
      await createCards(
        generated.map((c) => ({
          deckId: deck.id,
          front: c.front,
          back: c.back,
          hint: c.hint || "",
          needsReview: false,
          reviewCount: 0,
          lastReviewedAt: null,
        }))
      );
      await logSession({
        type: "flashcards",
        label: `Generated ${generated.length} flashcards for ${activeDoc.title}`,
        documentId: activeDoc.id,
      });
      setActiveDeckId(deck.id);
      pushToast({
        title: "Flashcard deck created",
        description: `${generated.length} cards ready to study.`,
        tone: "success",
      });
      setActiveRoute("flashcards");
    } catch (err) {
      pushToast({
        title: "Could not generate flashcards",
        description: err instanceof Error ? err.message : "Try again later.",
        tone: "error",
      });
    } finally {
      setGeneratingTool(null);
    }
  };

  const handleCreateQuiz = async () => {
    if (!activeDoc?.extractedText.trim()) {
      pushToast({
        title: "Document text required",
        description: "Extract or summarize the PDF first to generate a grounded quiz.",
        tone: "warning",
      });
      return;
    }

    setGeneratingTool("quiz");
    try {
      const questions = await generateQuizFromText(settings.apiBaseUrl, {
        text: activeDoc.extractedText,
        title: activeDoc.title,
        count: 5,
      });
      const quiz = {
        id: createId("quiz"),
        title: `${activeDoc.title} Quiz`,
        topic: activeDoc.title,
        documentId: activeDoc.id,
        sourceType: "document" as const,
        questions,
        createdAt: new Date().toISOString(),
      };
      await saveQuiz(quiz);
      await logSession({
        type: "quiz",
        label: `Generated quiz from ${activeDoc.title}`,
        documentId: activeDoc.id,
      });
      setActiveQuizId(quiz.id);
      pushToast({
        title: "Quiz generated",
        description: `${questions.length} MCQs ready in Quiz Studio.`,
        tone: "success",
      });
      setActiveRoute("quiz");
    } catch (err) {
      pushToast({
        title: "Could not generate quiz",
        description: err instanceof Error ? err.message : "Try again later.",
        tone: "error",
      });
    } finally {
      setGeneratingTool(null);
    }
  };

  const copyText = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    pushToast({ title: `${label} copied`, tone: "success" });
  };

  const formatSectionValue = (sections: SummarySections, key: SectionKey): string => {
    const val = sections[key];
    return Array.isArray(val) ? val.map((item) => `• ${item}`).join("\n") : val;
  };

  const toggleSection = (key: SectionKey) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Workspace</h1>
          <p className="page-subtitle">
            Extract PDFs, generate structured study guides, and ask document-grounded questions.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: "none" }}
            onChange={(e) => void handleUploadPdf(e.target.files?.[0])}
          />
          {documents.length > 0 && (
            <select
              aria-label="Select active study document"
              className="select"
              style={{ width: "auto", maxWidth: 260 }}
              value={activeDoc?.id ?? ""}
              onChange={(e) => setActiveDocumentId(e.target.value)}
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
            <span>{uploading ? "Reading PDF..." : "Upload PDF"}</span>
          </button>
        </div>
      </div>

      {workspaceError && (
        <div
          role="alert"
          className="surface-card"
          style={{
            padding: "12px 16px",
            borderColor: "var(--status-danger)",
            background: "var(--status-danger-soft)",
            color: "var(--status-danger)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: "var(--text-sm)",
          }}
        >
          <AlertCircle size={17} style={{ flexShrink: 0 }} />
          <span>{workspaceError}</span>
        </div>
      )}

      {!activeDoc ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Sparkles size={20} />
          </div>
          <div style={{ fontWeight: 600 }}>Upload a PDF to begin studying</div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 420 }}>
            Upload lecture slides, research papers, or textbook chapters. StudyMate extracts the text and builds structured summaries, grounded answers, flashcards, and quizzes.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <UploadCloud size={16} />
            <span>Choose PDF Document</span>
          </button>
        </div>
      ) : (
        <>
          {/* Source Document Context Bar */}
          <section
            className="surface-card"
            style={{
              padding: "var(--space-4)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: "var(--radius-md)",
                  background: "var(--accent-soft)",
                  color: "var(--accent-primary)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <FileText size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeDoc.title}
                </div>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <span>{activeDoc.fileName}</span>
                  <span>• {formatBytes(activeDoc.fileSize)}</span>
                  {activeDoc.pageCount > 0 && <span>• {activeDoc.pageCount} pages</span>}
                  {activeDoc.extractedText && (
                    <span>• {activeDoc.extractedText.length.toLocaleString()} chars extracted</span>
                  )}
                  {activeDoc.textTruncated && (
                    <span className="pill pill-warning">Truncated to 50k chars</span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowSourceText((v) => !v)}
              >
                {showSourceText ? "Hide Source Context" : "Inspect Extracted Text"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleCreateFlashcards()}
                disabled={generatingTool !== null}
              >
                {generatingTool === "flashcards" ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <Layers size={14} />
                )}
                <span>Flashcards</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleCreateQuiz()}
                disabled={generatingTool !== null}
              >
                {generatingTool === "quiz" ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <HelpCircle size={14} />
                )}
                <span>Quiz</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleGenerateSummary()}
                disabled={summarizing}
              >
                {summarizing ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                <span>{activeDoc.summarySections ? "Regenerate Summary" : "Generate Summary"}</span>
              </button>
            </div>
          </section>

          {showSourceText && (
            <section className="surface-card" style={{ padding: "var(--space-4)" }}>
              <div style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--text-muted)", marginBottom: 8 }}>
                SOURCE DOCUMENT CONTEXT
              </div>
              <pre
                style={{
                  maxHeight: 240,
                  overflowY: "auto",
                  margin: 0,
                  padding: 12,
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  fontSize: "var(--text-xs)",
                  fontFamily: "var(--font-mono)",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.55,
                }}
              >
                {activeDoc.extractedText || "No extracted text stored yet."}
              </pre>
            </section>
          )}

          {/* Split Workspace: Structured Summary + Grounded Q&A */}
          <div className="grid-2" style={{ alignItems: "start" }}>
            {/* Left: Structured Summary */}
            <section
              className="surface-card"
              style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>Structured Summary</h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                    5-part revision breakdown grounded in your document
                  </p>
                </div>

                {activeDoc.summarySections && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        void copyText(
                          summarySectionsToMarkdown(activeDoc.title, activeDoc.summarySections!),
                          "Full summary"
                        )
                      }
                    >
                      <Copy size={13} />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        downloadTextFile(
                          `${activeDoc.title}-summary.md`,
                          summarySectionsToMarkdown(activeDoc.title, activeDoc.summarySections!),
                          "text/markdown;charset=utf-8"
                        )
                      }
                    >
                      <Download size={13} />
                      <span>Export .md</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void handleSaveToNotes()}
                    >
                      <StickyNote size={13} />
                      <span>Save to Notes</span>
                    </button>
                  </div>
                )}
              </div>

              {summarizing ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className="skeleton" style={{ height: 74 }} />
                  <div className="skeleton" style={{ height: 110 }} />
                  <div className="skeleton" style={{ height: 96 }} />
                </div>
              ) : !activeDoc.summarySections ? (
                <div className="empty-state" style={{ padding: "var(--space-8)" }}>
                  <div className="empty-icon">
                    <Sparkles size={19} />
                  </div>
                  <div style={{ fontWeight: 600 }}>Ready to summarize</div>
                  <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 340 }}>
                    Generate a structured study breakdown with key concepts, exam focus, and a simple explanation.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => void handleGenerateSummary()}
                  >
                    Generate Structured Summary
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {SECTION_META.map((sec) => {
                    const isOpen = expandedSections[sec.key];
                    const rawVal = activeDoc.summarySections![sec.key];
                    const formatted = formatSectionValue(activeDoc.summarySections!, sec.key);
                    const isEmpty = Array.isArray(rawVal) ? rawVal.length === 0 : !rawVal.trim();

                    return (
                      <div
                        key={sec.key}
                        style={{
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "var(--radius-md)",
                          background: "var(--bg-subtle)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "10px 12px",
                            background: "var(--bg-surface)",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => toggleSection(sec.key)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              border: "none",
                              background: "transparent",
                              cursor: "pointer",
                              fontWeight: 600,
                              fontSize: "var(--text-sm)",
                              textAlign: "left",
                              flex: 1,
                            }}
                            aria-expanded={isOpen}
                          >
                            {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                            <span>{sec.title}</span>
                          </button>
                          <div style={{ display: "flex", gap: 4 }}>
                            {!isEmpty && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{ width: 28, height: 28 }}
                                  title="Save section to Revision Room"
                                  onClick={() => {
                                    void addRevisionItem({
                                      kind: "concept",
                                      title: `${activeDoc.title}: ${sec.title}`,
                                      content: formatted,
                                      documentId: activeDoc.id,
                                    });
                                    pushToast({
                                      title: "Saved to Revision Room",
                                      description: sec.title,
                                      tone: "success",
                                    });
                                  }}
                                >
                                  <BookMarked size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{ width: 28, height: 28 }}
                                  title={`Copy ${sec.title}`}
                                  onClick={() => void copyText(formatted, sec.title)}
                                >
                                  <Copy size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {isOpen && (
                          <div
                            style={{
                              padding: "12px 14px",
                              fontSize: "var(--text-sm)",
                              lineHeight: 1.65,
                              color: "var(--text-secondary)",
                            }}
                          >
                            {isEmpty ? (
                              <span style={{ color: "var(--text-muted)" }}>No details extracted for this section.</span>
                            ) : Array.isArray(rawVal) ? (
                              <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                                {rawVal.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <p style={{ whiteSpace: "pre-wrap" }}>{rawVal}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Grounded Document Q&A & Concept Tutor */}
            <section
              className="surface-card"
              style={{
                padding: "var(--space-5)",
                display: "flex",
                flexDirection: "column",
                gap: 14,
                minHeight: 500,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>Ask Your Document</h2>
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                    Answers stay grounded in the uploaded material
                  </p>
                </div>

                {docMessages.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void clearDocumentMessages(activeDoc.id)}
                  >
                    <Trash2 size={13} />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Mode Selector */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {[
                  { id: "qa", label: "Document Q&A" },
                  { id: "explain", label: "Explain Concept" },
                  { id: "revision", label: "Revision Material" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`btn btn-sm ${qaMode === m.id ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => setQaMode(m.id as typeof qaMode)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Quick Prompts */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {[
                  "What are the main definitions in this document?",
                  "Explain the hardest concept simply.",
                  "List 5 likely exam questions from this text.",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="pill"
                    style={{ cursor: "pointer" }}
                    onClick={(e) => void handleAsk(e, prompt)}
                    disabled={asking}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Conversation Thread */}
              <div
                style={{
                  flex: 1,
                  minHeight: 260,
                  maxHeight: 430,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "4px 2px",
                }}
              >
                {docMessages.length === 0 ? (
                  <div
                    style={{
                      margin: "auto",
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: "var(--text-sm)",
                      padding: 20,
                    }}
                  >
                    <MessageSquare size={22} style={{ marginBottom: 8, opacity: 0.6 }} />
                    <div>Ask a question about "{activeDoc.title}" or request a simple explanation.</div>
                  </div>
                ) : (
                  docMessages.map((msg) => (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: msg.role === "user" ? "flex-end" : "stretch",
                        maxWidth: msg.role === "user" ? "85%" : "100%",
                        padding: "10px 14px",
                        borderRadius: "var(--radius-md)",
                        background:
                          msg.role === "user" ? "var(--accent-primary)" : "var(--bg-subtle)",
                        color:
                          msg.role === "user" ? "var(--accent-contrast)" : "var(--text-primary)",
                        border:
                          msg.role === "assistant" ? "1px solid var(--border-subtle)" : "none",
                        fontSize: "var(--text-sm)",
                        lineHeight: 1.6,
                      }}
                    >
                      {msg.role === "assistant" && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: 6,
                          }}
                        >
                          <span
                            className={`pill ${
                              msg.insufficientContext ? "pill-warning" : "pill-success"
                            }`}
                          >
                            {msg.insufficientContext
                              ? "Not enough info in document"
                              : "Grounded in document"}
                          </span>
                          <div style={{ display: "flex", gap: 4 }}>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ width: 26, height: 26 }}
                              title="Save to Revision Room"
                              onClick={() => {
                                void addRevisionItem({
                                  kind: "question",
                                  title: `Q&A from ${activeDoc.title}`,
                                  content: msg.content,
                                  documentId: activeDoc.id,
                                });
                                pushToast({ title: "Saved to Revision Room", tone: "success" });
                              }}
                            >
                              <BookMarked size={13} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ width: 26, height: 26 }}
                              title="Copy answer"
                              onClick={() => void copyText(msg.content, "Answer")}
                            >
                              <Copy size={13} />
                            </button>
                          </div>
                        </div>
                      )}
                      <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                    </div>
                  ))
                )}

                {asking && (
                  <div className="skeleton" style={{ height: 64, width: "100%" }} />
                )}
              </div>

              <form onSubmit={(e) => void handleAsk(e)} style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder={
                    qaMode === "explain"
                      ? "Which concept from this PDF should I simplify?"
                      : qaMode === "revision"
                      ? "Which topic do you want revision notes for?"
                      : "Ask a question about this document..."
                  }
                  disabled={asking}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={asking || !questionInput.trim()}
                  aria-label="Send question"
                >
                  {asking ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                </button>
              </form>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
