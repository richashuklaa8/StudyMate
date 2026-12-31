import React, { useMemo, useState } from "react";
import {
  BookMarked,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { generateQuizFromText } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { createId } from "../storage/repository";
import type { Quiz, QuizQuestion } from "../types/studymate";

export function QuizStudioPage() {
  const {
    settings,
    documents,
    quizzes,
    quizAttempts,
    activeQuizId,
    setActiveQuizId,
    saveQuiz,
    deleteQuiz,
    saveQuizAttempt,
    addRevisionItem,
    logSession,
  } = useStudy();
  const { pushToast } = useToast();

  const [createMode, setCreateMode] = useState<"document" | "topic" | "manual">("document");
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id ?? "");
  const [topicInput, setTopicInput] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);

  // Manual quiz builder state
  const [manualTitle, setManualTitle] = useState("");
  const [manualQuestions, setManualQuestions] = useState<QuizQuestion[]>([]);
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState("");

  // Active quiz runner state
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showOnlyIncorrect, setShowOnlyIncorrect] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<Quiz | null>(null);

  const activeQuiz = useMemo(
    () => quizzes.find((q) => q.id === activeQuizId) ?? quizzes[0] ?? null,
    [quizzes, activeQuizId]
  );

  const selectQuiz = (quizId: string) => {
    setActiveQuizId(quizId);
    setAnswers({});
    setSubmitted(false);
    setShowOnlyIncorrect(false);
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      if (createMode === "document") {
        const doc = documents.find((d) => d.id === selectedDocId) ?? documents[0];
        if (!doc || !doc.extractedText.trim()) {
          pushToast({
            title: "Document text needed",
            description: "Select a PDF with extracted text (open in AI Workspace first if needed).",
            tone: "warning",
          });
          setGenerating(false);
          return;
        }
        const questions = await generateQuizFromText(settings.apiBaseUrl, {
          text: doc.extractedText,
          title: doc.title,
          count: questionCount,
        });
        const quiz: Quiz = {
          id: createId("quiz"),
          title: `${doc.title} Quiz`,
          topic: doc.title,
          documentId: doc.id,
          sourceType: "document",
          questions,
          createdAt: new Date().toISOString(),
        };
        await saveQuiz(quiz);
        await logSession({ type: "quiz", label: `Created quiz for ${doc.title}`, documentId: doc.id });
        selectQuiz(quiz.id);
        pushToast({ title: "Document quiz ready", tone: "success" });
      } else if (createMode === "topic") {
        if (!topicInput.trim()) return;
        const questions = await generateQuizFromText(settings.apiBaseUrl, {
          topic: topicInput.trim(),
          count: questionCount,
        });
        const quiz: Quiz = {
          id: createId("quiz"),
          title: `${topicInput.trim()} Practice`,
          topic: topicInput.trim(),
          documentId: null,
          sourceType: "manual",
          questions,
          createdAt: new Date().toISOString(),
        };
        await saveQuiz(quiz);
        await logSession({ type: "quiz", label: `Created topic quiz: ${quiz.topic}`, documentId: null });
        setTopicInput("");
        selectQuiz(quiz.id);
        pushToast({ title: "Topic quiz ready", tone: "success" });
      }
    } catch (err) {
      pushToast({
        title: "Quiz generation failed",
        description: err instanceof Error ? err.message : "Could not generate quiz.",
        tone: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleAddManualQuestion = () => {
    const cleanOpts = qOptions.map((o) => o.trim());
    if (!qPrompt.trim() || cleanOpts.some((o) => !o)) {
      pushToast({ title: "Fill out the question and all 4 options", tone: "warning" });
      return;
    }
    setManualQuestions((prev) => [
      ...prev,
      {
        id: createId("q"),
        prompt: qPrompt.trim(),
        options: cleanOpts,
        correctIndex: qCorrect,
        explanation: qExplanation.trim() || "Review your topic notes for details.",
      },
    ]);
    setQPrompt("");
    setQOptions(["", "", "", ""]);
    setQCorrect(0);
    setQExplanation("");
  };

  const handleSaveManualQuiz = async () => {
    if (!manualTitle.trim() || manualQuestions.length === 0) {
      pushToast({ title: "Add a title and at least one question", tone: "warning" });
      return;
    }
    const quiz: Quiz = {
      id: createId("quiz"),
      title: manualTitle.trim(),
      topic: manualTitle.trim(),
      documentId: null,
      sourceType: "manual",
      questions: manualQuestions,
      createdAt: new Date().toISOString(),
    };
    await saveQuiz(quiz);
    setManualTitle("");
    setManualQuestions([]);
    selectQuiz(quiz.id);
    pushToast({ title: "Manual quiz saved", tone: "success" });
  };

  const handleSelectOption = (qIndex: number, optIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qIndex]: optIndex }));
  };

  const handleFinishQuiz = async () => {
    if (!activeQuiz) return;
    const answerArray = activeQuiz.questions.map((_, i) => answers[i] ?? -1);
    const incorrectIds = activeQuiz.questions
      .filter((q, i) => answerArray[i] !== q.correctIndex)
      .map((q) => q.id);
    const score = activeQuiz.questions.length - incorrectIds.length;

    await saveQuizAttempt({
      quizId: activeQuiz.id,
      quizTitle: activeQuiz.title,
      answers: answerArray,
      score,
      total: activeQuiz.questions.length,
      incorrectQuestionIds: incorrectIds,
    });
    await logSession({
      type: "quiz",
      label: `Completed ${activeQuiz.title} (${score}/${activeQuiz.questions.length})`,
      documentId: activeQuiz.documentId,
    });
    setSubmitted(true);
    pushToast({
      title: `Quiz complete: ${score} / ${activeQuiz.questions.length}`,
      tone: score === activeQuiz.questions.length ? "success" : "info",
    });
  };

  const retryQuiz = () => {
    setAnswers({});
    setSubmitted(false);
    setShowOnlyIncorrect(false);
  };

  const answeredCount = activeQuiz ? Object.keys(answers).length : 0;
  const currentScore = activeQuiz
    ? activeQuiz.questions.filter((q, i) => answers[i] === q.correctIndex).length
    : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Quiz Studio</h1>
          <p className="page-subtitle">
            Practice multiple-choice questions from your documents or create custom topic quizzes.
          </p>
        </div>
      </div>

      {/* Quiz Builder */}
      <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${createMode === "document" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setCreateMode("document")}
          >
            From Document (AI)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${createMode === "topic" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setCreateMode("topic")}
          >
            From Topic (AI)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${createMode === "manual" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setCreateMode("manual")}
          >
            Manual Authoring
          </button>
        </div>

        {createMode === "document" && (
          <form onSubmit={(e) => void handleGenerateQuiz(e)} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <select
              aria-label="Choose document for quiz"
              className="select"
              style={{ flex: "1 1 240px" }}
              value={selectedDocId || documents[0]?.id || ""}
              onChange={(e) => setSelectedDocId(e.target.value)}
            >
              {documents.length === 0 ? (
                <option value="">No documents in library</option>
              ) : (
                documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))
              )}
            </select>
            <select
              aria-label="Number of questions"
              className="select"
              style={{ width: 130 }}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
            >
              <option value={3}>3 questions</option>
              <option value={5}>5 questions</option>
              <option value={8}>8 questions</option>
              <option value={10}>10 questions</option>
            </select>
            <button type="submit" className="btn btn-primary" disabled={generating || documents.length === 0}>
              {generating ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              <span>Generate Document Quiz</span>
            </button>
          </form>
        )}

        {createMode === "topic" && (
          <form onSubmit={(e) => void handleGenerateQuiz(e)} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <input
              className="input"
              style={{ flex: "1 1 260px" }}
              placeholder="Enter study topic (e.g., Operating Systems Deadlocks, Cellular Respiration)..."
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
            />
            <select
              aria-label="Number of topic questions"
              className="select"
              style={{ width: 130 }}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
            >
              <option value={3}>3 questions</option>
              <option value={5}>5 questions</option>
              <option value={8}>8 questions</option>
            </select>
            <button type="submit" className="btn btn-primary" disabled={generating || !topicInput.trim()}>
              {generating ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              <span>Generate Topic Quiz</span>
            </button>
          </form>
        )}

        {createMode === "manual" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input
              className="input"
              placeholder="Quiz title (e.g., Midterm Review Set 1)..."
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
            />
            <input
              className="input"
              placeholder="Question prompt..."
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
            />
            <div className="grid-2">
              {qOptions.map((opt, idx) => (
                <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    type="radio"
                    name="manual-correct"
                    checked={qCorrect === idx}
                    onChange={() => setQCorrect(idx)}
                    aria-label={`Mark option ${idx + 1} correct`}
                  />
                  <input
                    className="input"
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) =>
                      setQOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                  />
                </div>
              ))}
            </div>
            <input
              className="input"
              placeholder="Explanation shown after answering..."
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddManualQuestion}>
                <Plus size={14} />
                <span>Add Question ({manualQuestions.length})</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleSaveManualQuiz()}
                disabled={!manualTitle.trim() || manualQuestions.length === 0}
              >
                Save Quiz
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Saved Quizzes + Active Quiz Runner */}
      {quizzes.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <HelpCircle size={20} />
          </div>
          <div style={{ fontWeight: 600 }}>No quizzes created yet</div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 380 }}>
            Generate an MCQ quiz from your uploaded study material or author custom questions above.
          </p>
        </div>
      ) : (
        <div
          className="notes-layout"
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(240px, 290px) minmax(0, 1fr)",
            gap: "var(--space-5)",
            alignItems: "start",
          }}
        >
          <aside className="surface-card" style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>Saved Quizzes</div>
            {quizzes.map((quiz) => {
              const active = activeQuiz?.id === quiz.id;
              return (
                <div
                  key={quiz.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 10px",
                    borderRadius: "var(--radius-md)",
                    border: `1px solid ${active ? "var(--accent-primary)" : "var(--border-subtle)"}`,
                    background: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => selectQuiz(quiz.id)}
                    style={{
                      flex: 1,
                      border: "none",
                      background: "transparent",
                      textAlign: "left",
                      cursor: "pointer",
                      minWidth: 0,
                    }}
                  >
                    <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {quiz.title}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {quiz.questions.length} MCQs • {quiz.sourceType}
                    </div>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 26, height: 26 }}
                    onClick={() => setQuizToDelete(quiz)}
                    aria-label={`Delete ${quiz.title}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}

            {quizAttempts.length > 0 && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border-subtle)" }}>
                <div style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>
                  RECENT ATTEMPTS
                </div>
                {quizAttempts.slice(0, 4).map((att) => (
                  <div
                    key={att.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "var(--text-xs)",
                      padding: "4px 0",
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {att.quizTitle}
                    </span>
                    <span style={{ fontWeight: 600 }}>
                      {att.score}/{att.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </aside>

          {activeQuiz && (
            <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <div>
                  <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>{activeQuiz.title}</h2>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                    {answeredCount} of {activeQuiz.questions.length} answered
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  {submitted && (
                    <>
                      <button
                        type="button"
                        className={`btn btn-sm ${showOnlyIncorrect ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setShowOnlyIncorrect((v) => !v)}
                      >
                        {showOnlyIncorrect ? "Show All" : "Review Incorrect"}
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={retryQuiz}>
                        <RotateCcw size={14} />
                        <span>Retry Quiz</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {submitted && (
                <div
                  style={{
                    padding: "var(--space-4)",
                    borderRadius: "var(--radius-md)",
                    background: "var(--accent-soft)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "var(--text-lg)" }}>
                      Result: {currentScore} / {activeQuiz.questions.length} (
                      {Math.round((currentScore / activeQuiz.questions.length) * 100)}%)
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)" }}>
                      Missed questions are recorded in your Revision Room for focused review.
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {activeQuiz.questions.map((q, qIdx) => {
                  const chosen = answers[qIdx];
                  const hasAnswered = chosen !== undefined;
                  const isCorrect = chosen === q.correctIndex;

                  if (submitted && showOnlyIncorrect && isCorrect) return null;

                  return (
                    <article
                      key={q.id}
                      style={{
                        padding: "var(--space-4)",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-subtle)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
                          {qIdx + 1}. {q.prompt}
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 28, height: 28, flexShrink: 0 }}
                          title="Save difficult question to Revision Room"
                          onClick={() => {
                            void addRevisionItem({
                              kind: "question",
                              title: q.prompt,
                              content: q.explanation,
                              answer: q.options[q.correctIndex],
                              documentId: activeQuiz.documentId,
                            });
                            pushToast({ title: "Saved to Revision Room", tone: "success" });
                          }}
                        >
                          <BookMarked size={14} />
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isRightOption = optIdx === q.correctIndex;
                          let bg = "var(--bg-surface)";
                          let border = "var(--border-subtle)";

                          if (hasAnswered) {
                            if (isRightOption) {
                              bg = "var(--status-success-soft)";
                              border = "var(--status-success)";
                            } else if (isSelected && !isRightOption) {
                              bg = "var(--status-danger-soft)";
                              border = "var(--status-danger)";
                            }
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={submitted}
                              onClick={() => handleSelectOption(qIdx, optIdx)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                padding: "10px 12px",
                                borderRadius: "var(--radius-md)",
                                border: `1px solid ${border}`,
                                background: bg,
                                textAlign: "left",
                                cursor: submitted ? "default" : "pointer",
                                fontSize: "var(--text-sm)",
                              }}
                            >
                              <span>{opt}</span>
                              {hasAnswered && isRightOption && (
                                <CheckCircle2 size={16} style={{ color: "var(--status-success)", flexShrink: 0 }} />
                              )}
                              {hasAnswered && isSelected && !isRightOption && (
                                <XCircle size={16} style={{ color: "var(--status-danger)", flexShrink: 0 }} />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {hasAnswered && (
                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--bg-surface)",
                            fontSize: "var(--text-xs)",
                            color: "var(--text-secondary)",
                            lineHeight: 1.55,
                          }}
                        >
                          <strong style={{ color: isCorrect ? "var(--status-success)" : "var(--status-danger)" }}>
                            {isCorrect ? "Correct — " : "Explanation — "}
                          </strong>
                          {q.explanation}
                          {q.sourceNote && (
                            <div style={{ marginTop: 4, color: "var(--text-muted)" }}>
                              Source context: {q.sourceNote}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {!submitted && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void handleFinishQuiz()}
                    disabled={answeredCount < activeQuiz.questions.length}
                  >
                    Finish & Save Results
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(quizToDelete)}
        title="Delete quiz?"
        description={`"${quizToDelete?.title ?? ""}" and its attempt history will be permanently removed.`}
        confirmLabel="Delete Quiz"
        danger
        onCancel={() => setQuizToDelete(null)}
        onConfirm={() => {
          if (quizToDelete) {
            void deleteQuiz(quizToDelete.id);
            pushToast({ title: "Quiz deleted", tone: "info" });
          }
          setQuizToDelete(null);
        }}
      />
    </div>
  );
}
