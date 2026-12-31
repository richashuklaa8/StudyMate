import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  Layers,
  Play,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";

interface SessionItem {
  id: string;
  tag: string;
  prompt: string;
  detail: string;
  onResolve?: () => Promise<void>;
}

export function RevisionRoomPage() {
  const {
    notes,
    cards,
    quizzes,
    quizAttempts,
    revisionItems,
    addRevisionItem,
    deleteRevisionItem,
    saveCard,
    setActiveNoteId,
    setActiveRoute,
    logSession,
  } = useStudy();
  const { pushToast } = useToast();

  const [itemKind, setItemKind] = useState<"concept" | "question">("concept");
  const [titleInput, setTitleInput] = useState("");
  const [contentInput, setContentInput] = useState("");

  const [sessionActive, setSessionActive] = useState(false);
  const [sessionIdx, setSessionIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const bookmarkedNotes = useMemo(() => notes.filter((n) => n.bookmarked), [notes]);
  const reviewCards = useMemo(() => cards.filter((c) => c.needsReview), [cards]);
  const concepts = useMemo(
    () => revisionItems.filter((r) => r.kind === "concept"),
    [revisionItems]
  );
  const difficultQuestions = useMemo(
    () => revisionItems.filter((r) => r.kind === "question"),
    [revisionItems]
  );

  const recentMistakes = useMemo(() => {
    const mistakes: {
      key: string;
      quizTitle: string;
      prompt: string;
      chosen: string;
      correct: string;
      explanation: string;
    }[] = [];

    for (const attempt of quizAttempts.slice(0, 6)) {
      const quiz = quizzes.find((q) => q.id === attempt.quizId);
      if (!quiz) continue;
      quiz.questions.forEach((q, idx) => {
        const chosenIdx = attempt.answers[idx];
        if (chosenIdx !== q.correctIndex) {
          mistakes.push({
            key: `${attempt.id}_${q.id}`,
            quizTitle: quiz.title,
            prompt: q.prompt,
            chosen: chosenIdx >= 0 ? q.options[chosenIdx] ?? "Skipped" : "Skipped",
            correct: q.options[q.correctIndex] ?? "",
            explanation: q.explanation,
          });
        }
      });
    }
    return mistakes.slice(0, 12);
  }, [quizAttempts, quizzes]);

  const sessionQueue = useMemo<SessionItem[]>(() => {
    const queue: SessionItem[] = [];
    for (const card of reviewCards) {
      queue.push({
        id: card.id,
        tag: "Flashcard Review",
        prompt: card.front,
        detail: card.back,
        onResolve: async () => {
          await saveCard({
            ...card,
            needsReview: false,
            reviewCount: card.reviewCount + 1,
            lastReviewedAt: new Date().toISOString(),
          });
        },
      });
    }
    for (const m of recentMistakes) {
      queue.push({
        id: m.key,
        tag: `Quiz Mistake (${m.quizTitle})`,
        prompt: m.prompt,
        detail: `Correct answer: ${m.correct}\n\n${m.explanation}`,
      });
    }
    for (const item of revisionItems) {
      queue.push({
        id: item.id,
        tag: item.kind === "concept" ? "Important Concept" : "Difficult Question",
        prompt: item.title,
        detail: item.answer ? `${item.answer}\n\n${item.content}` : item.content,
      });
    }
    return queue;
  }, [reviewCards, recentMistakes, revisionItems, saveCard]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim() || !contentInput.trim()) return;
    await addRevisionItem({
      kind: itemKind,
      title: titleInput.trim(),
      content: contentInput.trim(),
      documentId: null,
    });
    setTitleInput("");
    setContentInput("");
    pushToast({ title: "Added to Revision Room", tone: "success" });
  };

  const startQuickSession = () => {
    if (sessionQueue.length === 0) {
      pushToast({ title: "Nothing queued for revision yet", tone: "info" });
      return;
    }
    setSessionIdx(0);
    setShowAnswer(false);
    setSessionActive(true);
    void logSession({
      type: "revision",
      label: `Started quick revision (${sessionQueue.length} items)`,
      documentId: null,
    });
  };

  const currentSessionItem = sessionQueue[sessionIdx] ?? null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Revision Room</h1>
          <p className="page-subtitle">
            Calm, focused review of important concepts, difficult questions, bookmarked notes, and recent mistakes.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={startQuickSession}
          disabled={sessionQueue.length === 0}
        >
          <Play size={15} />
          <span>Quick Revision Session ({sessionQueue.length})</span>
        </button>
      </div>

      {/* Quick Revision Session Player */}
      {sessionActive && currentSessionItem && (
        <section
          className="surface-card"
          style={{
            padding: "var(--space-6)",
            borderColor: "var(--accent-primary)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="pill pill-accent">{currentSessionItem.tag}</span>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
              Item {sessionIdx + 1} of {sessionQueue.length}
            </span>
          </div>

          <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>
            {currentSessionItem.prompt}
          </h2>

          {showAnswer ? (
            <div
              style={{
                padding: "var(--space-4)",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-subtle)",
                whiteSpace: "pre-wrap",
                fontSize: "var(--text-sm)",
                lineHeight: 1.65,
              }}
            >
              {currentSessionItem.detail}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ alignSelf: "flex-start" }}
              onClick={() => setShowAnswer(true)}
            >
              Reveal Answer & Notes
            </button>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between" }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSessionActive(false)}>
              Exit Session
            </button>
            <div style={{ display: "flex", gap: 8 }}>
              {currentSessionItem.onResolve && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await currentSessionItem.onResolve?.();
                    setShowAnswer(false);
                    if (sessionIdx >= sessionQueue.length - 1) setSessionActive(false);
                  }}
                >
                  <Check size={14} />
                  <span>Mark Card Reviewed</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setShowAnswer(false);
                  if (sessionIdx < sessionQueue.length - 1) {
                    setSessionIdx((i) => i + 1);
                  } else {
                    setSessionActive(false);
                    pushToast({ title: "Revision session finished", tone: "success" });
                  }
                }}
              >
                <span>{sessionIdx < sessionQueue.length - 1 ? "Next Item" : "Finish Session"}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Add Concept or Difficult Question */}
      <section className="surface-card" style={{ padding: "var(--space-5)" }}>
        <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: 12 }}>
          Save Concept or Difficult Question
        </h2>
        <form onSubmit={(e) => void handleAddItem(e)} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select
              aria-label="Revision item type"
              className="select"
              style={{ width: 200 }}
              value={itemKind}
              onChange={(e) => setItemKind(e.target.value as "concept" | "question")}
            >
              <option value="concept">Important Concept</option>
              <option value="question">Difficult Question</option>
            </select>
            <input
              className="input"
              style={{ flex: "1 1 240px" }}
              placeholder={itemKind === "concept" ? "Concept name..." : "Question you want to revisit..."}
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
            />
          </div>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Key explanation, formula, or answer..."
            value={contentInput}
            onChange={(e) => setContentInput(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-secondary btn-sm"
            style={{ alignSelf: "flex-start" }}
            disabled={!titleInput.trim() || !contentInput.trim()}
          >
            <Plus size={14} />
            <span>Save to Revision Room</span>
          </button>
        </form>
      </section>

      <div className="grid-2">
        {/* Important Concepts */}
        <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <BookOpen size={16} style={{ color: "var(--accent-primary)" }} />
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
              Important Concepts ({concepts.length})
            </h2>
          </div>

          {concepts.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Save key sections from AI Workspace or add concepts above.
            </p>
          ) : (
            concepts.map((c) => (
              <div
                key={c.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{c.title}</div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", whiteSpace: "pre-wrap", marginTop: 4 }}>
                    {c.content}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26, flexShrink: 0 }}
                  onClick={() => void deleteRevisionItem(c.id)}
                  aria-label="Remove concept"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </section>

        {/* Saved Difficult Questions */}
        <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Bookmark size={16} style={{ color: "var(--accent-primary)" }} />
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
              Saved Difficult Questions ({difficultQuestions.length})
            </h2>
          </div>

          {difficultQuestions.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Bookmark tricky questions from AI Workspace or Quiz Studio.
            </p>
          ) : (
            difficultQuestions.map((q) => (
              <div
                key={q.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{q.title}</div>
                  {q.answer && (
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--status-success)", marginTop: 4 }}>
                      Answer: {q.answer}
                    </div>
                  )}
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", whiteSpace: "pre-wrap", marginTop: 4 }}>
                    {q.content}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26, flexShrink: 0 }}
                  onClick={() => void deleteRevisionItem(q.id)}
                  aria-label="Remove question"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </section>

        {/* Flashcards Requiring Review */}
        <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Layers size={16} style={{ color: "var(--accent-primary)" }} />
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
              Flashcards Requiring Review ({reviewCards.length})
            </h2>
          </div>

          {reviewCards.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Cards you mark for review while studying appear here.
            </p>
          ) : (
            reviewCards.map((card) => (
              <div
                key={card.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{card.front}</div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginTop: 2 }}>
                    {card.back}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    void saveCard({
                      ...card,
                      needsReview: false,
                      reviewCount: card.reviewCount + 1,
                      lastReviewedAt: new Date().toISOString(),
                    })
                  }
                >
                  <Check size={13} />
                  <span>Done</span>
                </button>
              </div>
            ))
          )}
        </section>

        {/* Bookmarked Notes & Recent Quiz Mistakes */}
        <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Bookmark size={16} style={{ color: "var(--accent-primary)" }} />
              <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
                Bookmarked Notes ({bookmarkedNotes.length})
              </h2>
            </div>
            {bookmarkedNotes.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
                Bookmark important notes in Smart Notes for quick access here.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {bookmarkedNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    className="nav-item"
                    style={{ padding: "8px 10px" }}
                    onClick={() => {
                      setActiveNoteId(note.id);
                      setActiveRoute("notes");
                    }}
                  >
                    <span style={{ flex: 1, fontWeight: 500, color: "var(--text-primary)" }}>
                      {note.title || "Untitled Note"}
                    </span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <XCircle size={16} style={{ color: "var(--status-danger)" }} />
              <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>
                Recent Quiz Mistakes ({recentMistakes.length})
              </h2>
            </div>
            {recentMistakes.length === 0 ? (
              <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
                Incorrect answers from completed quizzes will appear here to revisit.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {recentMistakes.map((m) => (
                  <div
                    key={m.key}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--bg-subtle)",
                      fontSize: "var(--text-xs)",
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{m.prompt}</div>
                    <div style={{ color: "var(--status-danger)", marginTop: 4 }}>
                      Your answer: {m.chosen}
                    </div>
                    <div style={{ color: "var(--status-success)", marginTop: 2 }}>
                      Correct answer: {m.correct}
                    </div>
                    <div style={{ color: "var(--text-secondary)", marginTop: 4 }}>{m.explanation}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
