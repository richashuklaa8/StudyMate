import {
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  FolderPlus,
  HelpCircle,
  Layers,
  Plus,
  Sparkles,
  StickyNote,
  Upload,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { formatRelativeDate } from "../utils/format";

export function HomePage() {
  const {
    settings,
    documents,
    notes,
    decks,
    cards,
    quizzes,
    quizAttempts,
    sessions,
    setActiveRoute,
    setActiveDocumentId,
    setActiveNoteId,
    setActiveDeckId,
    setActiveQuizId,
    touchDocument,
    createNote,
  } = useStudy();

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const recentDocs = documents.slice(0, 4);
  const recentNotes = notes.slice(0, 4);
  const recentSessions = sessions.slice(0, 5);
  const cardsForReview = cards.filter((c) => c.needsReview).length;
  const continueDoc = documents[0] ?? null;
  const continueNote = notes[0] ?? null;

  const handleOpenDoc = (id: string) => {
    setActiveDocumentId(id);
    void touchDocument(id);
    setActiveRoute("workspace");
  };

  const handleNewNote = async () => {
    const note = await createNote({ title: "New Study Note" });
    setActiveNoteId(note.id);
    setActiveRoute("notes");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      {/* Welcome Banner */}
      <section
        className="surface-card"
        style={{
          padding: "var(--space-6)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-5)",
        }}
      >
        <div style={{ maxWidth: 620 }}>
          <div className="pill pill-accent" style={{ marginBottom: 10 }}>
            <Sparkles size={12} />
            <span>StudyMate 2.0 Workspace</span>
          </div>
          <h1 className="page-title" style={{ fontFamily: "var(--font-serif)", fontWeight: 600 }}>
            {greeting}, {settings.userName || "Student"}.
          </h1>
          <p className="page-subtitle" style={{ fontSize: "var(--text-base)", marginTop: 6 }}>
            {documents.length === 0 && notes.length === 0
              ? "Upload a PDF to extract key concepts, ask grounded questions, and build flashcards or practice quizzes."
              : "Pick up where you left off, organize study notes, or turn your reading into active recall."}
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setActiveRoute("library")}
          >
            <Upload size={16} />
            <span>Upload PDF</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setActiveRoute("workspace")}
          >
            <Sparkles size={16} />
            <span>AI Workspace</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleNewNote}>
            <Plus size={16} />
            <span>New Note</span>
          </button>
        </div>
      </section>

      {/* Real Learning Activity Overview (Zero Fake Metrics) */}
      <section className="grid-4" aria-label="Workspace overview">
        <div className="surface-card" style={{ padding: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            <span>Library Documents</span>
            <FileText size={16} />
          </div>
          <div style={{ fontSize: "var(--text-2xl)", fontWeight: 700, marginTop: 8 }}>
            {documents.length}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginTop: 4 }}>
            {documents.filter((d) => d.summarySections).length} summarized
          </div>
        </div>

        <div className="surface-card" style={{ padding: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            <span>Smart Notes</span>
            <StickyNote size={16} />
          </div>
          <div style={{ fontSize: "var(--text-2xl)", fontWeight: 700, marginTop: 8 }}>
            {notes.length}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginTop: 4 }}>
            {notes.filter((n) => n.bookmarked).length} bookmarked
          </div>
        </div>

        <div className="surface-card" style={{ padding: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            <span>Flashcards</span>
            <Layers size={16} />
          </div>
          <div style={{ fontSize: "var(--text-2xl)", fontWeight: 700, marginTop: 8 }}>
            {cards.length}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginTop: 4 }}>
            {cardsForReview} marked for review
          </div>
        </div>

        <div className="surface-card" style={{ padding: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            <span>Quiz Attempts</span>
            <HelpCircle size={16} />
          </div>
          <div style={{ fontSize: "var(--text-2xl)", fontWeight: 700, marginTop: 8 }}>
            {quizAttempts.length}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--text-secondary)", marginTop: 4 }}>
            {quizzes.length} saved quizzes
          </div>
        </div>
      </section>

      {/* Continue Learning + Quick Access */}
      <section className="grid-2">
        <div className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Continue Learning</h2>
            <BookOpen size={16} style={{ color: "var(--accent-primary)" }} />
          </div>

          {continueDoc || continueNote ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {continueDoc && (
                <button
                  type="button"
                  className="surface-card interactive"
                  onClick={() => handleOpenDoc(continueDoc.id)}
                  style={{
                    padding: "var(--space-4)",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--accent-primary)", fontWeight: 600 }}>
                      LAST OPENED DOCUMENT
                    </div>
                    <div style={{ fontWeight: 600, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {continueDoc.title}
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", marginTop: 2 }}>
                      Opened {formatRelativeDate(continueDoc.lastOpenedAt)}
                    </div>
                  </div>
                  <ArrowRight size={16} style={{ flexShrink: 0, color: "var(--text-muted)" }} />
                </button>
              )}

              {continueNote && (
                <button
                  type="button"
                  className="surface-card interactive"
                  onClick={() => {
                    setActiveNoteId(continueNote.id);
                    setActiveRoute("notes");
                  }}
                  style={{
                    padding: "var(--space-4)",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", fontWeight: 600 }}>
                      LATEST NOTE
                    </div>
                    <div style={{ fontWeight: 600, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {continueNote.title || "Untitled Note"}
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", marginTop: 2 }}>
                      Updated {formatRelativeDate(continueNote.updatedAt)}
                    </div>
                  </div>
                  <ArrowRight size={16} style={{ flexShrink: 0, color: "var(--text-muted)" }} />
                </button>
              )}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: "var(--space-6)" }}>
              <div className="empty-icon">
                <FolderPlus size={20} />
              </div>
              <div style={{ fontWeight: 600 }}>Your study desk is ready</div>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 320 }}>
                Upload your first PDF lecture or textbook chapter to unlock AI summaries, Q&A, flashcards, and quizzes.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveRoute("library")}>
                Go to My Library
              </button>
            </div>
          )}
        </div>

        {/* Quick Practice Access */}
        <div className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Flashcards & Quizzes</h2>
            <Layers size={16} style={{ color: "var(--accent-primary)" }} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {decks.length > 0 ? (
              decks.slice(0, 2).map((deck) => {
                const count = cards.filter((c) => c.deckId === deck.id).length;
                return (
                  <button
                    key={deck.id}
                    type="button"
                    className="surface-card interactive"
                    onClick={() => {
                      setActiveDeckId(deck.id);
                      setActiveRoute("flashcards");
                    }}
                    style={{
                      padding: "12px 14px",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      cursor: "pointer",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{deck.title}</div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                        {count} {count === 1 ? "card" : "cards"}
                      </div>
                    </div>
                    <span className="pill">Study Deck</span>
                  </button>
                );
              })
            ) : (
              <div style={{ padding: "12px 14px", borderRadius: "var(--radius-md)", background: "var(--bg-subtle)", fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
                No flashcard decks yet. Create one manually or generate cards from a document.
              </div>
            )}

            {quizzes.length > 0 ? (
              quizzes.slice(0, 2).map((quiz) => (
                <button
                  key={quiz.id}
                  type="button"
                  className="surface-card interactive"
                  onClick={() => {
                    setActiveQuizId(quiz.id);
                    setActiveRoute("quiz");
                  }}
                  style={{
                    padding: "12px 14px",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{quiz.title}</div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                      {quiz.questions.length}{" "}
                      {quiz.questions.length === 1 ? "question" : "questions"}
                    </div>
                  </div>
                  <span className="pill pill-accent">Take Quiz</span>
                </button>
              ))
            ) : (
              <div style={{ padding: "12px 14px", borderRadius: "var(--radius-md)", background: "var(--bg-subtle)", fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
                No quizzes created yet. Generate MCQs in Quiz Studio to test recall.
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: "auto" }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveRoute("flashcards")}>
              Open Flashcards
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveRoute("quiz")}>
              Open Quiz Studio
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute("revision")}>
              Revision Room
            </button>
          </div>
        </div>
      </section>

      {/* Recently Opened Documents, Notes & Sessions */}
      <section className="grid-3">
        <div className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Recent Documents</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute("library")}>
              All
            </button>
          </div>

          {recentDocs.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Uploaded PDFs will appear here.
            </p>
          ) : (
            recentDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                className="nav-item"
                style={{ padding: "8px 10px" }}
                onClick={() => handleOpenDoc(doc.id)}
              >
                <FileText size={16} style={{ color: "var(--accent-primary)", flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {doc.title}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {formatRelativeDate(doc.lastOpenedAt)}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Recent Notes</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute("notes")}>
              All
            </button>
          </div>

          {recentNotes.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Notes and saved AI summaries will appear here.
            </p>
          ) : (
            recentNotes.map((note) => (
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
                <StickyNote size={16} style={{ color: "var(--accent-primary)", flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {note.title || "Untitled Note"}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {formatRelativeDate(note.updatedAt)}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: "var(--text-md)", fontWeight: 600 }}>Recent Study Sessions</h2>
            <Clock size={15} style={{ color: "var(--text-muted)" }} />
          </div>

          {recentSessions.length === 0 ? (
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
              Your recorded summaries, Q&As, quizzes, and reviews will appear here as you study.
            </p>
          ) : (
            recentSessions.map((sess) => (
              <div
                key={sess.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "7px 2px",
                  borderBottom: "1px solid var(--border-subtle)",
                  fontSize: "var(--text-sm)",
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {sess.label}
                </span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", flexShrink: 0 }}>
                  {formatRelativeDate(sess.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
