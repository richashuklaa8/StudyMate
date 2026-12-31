import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Brain,
  FileText,
  HelpCircle,
  Layers,
  Search,
  Sparkles,
  StickyNote,
  X,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import type { NavRoute } from "../types/studymate";

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchResultItem {
  id: string;
  label: string;
  meta: string;
  category: "Navigation" | "Document" | "Note" | "Deck" | "Quiz" | "Revision";
  onSelect: () => void;
}

export function CommandSearchModal({ open, onClose }: CommandSearchModalProps) {
  const {
    documents,
    notes,
    decks,
    quizzes,
    revisionItems,
    setActiveRoute,
    setActiveDocumentId,
    setActiveNoteId,
    setActiveDeckId,
    setActiveQuizId,
    touchDocument,
  } = useStudy();

  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();

    const navRoutes: { route: NavRoute; label: string; meta: string }[] = [
      { route: "home", label: "Home Dashboard", meta: "Overview & recent activity" },
      { route: "library", label: "My Library", meta: "Upload & manage PDFs" },
      { route: "workspace", label: "AI Workspace", meta: "Summaries & Document Q&A" },
      { route: "notes", label: "Smart Notes", meta: "Rich notes & highlights" },
      { route: "flashcards", label: "Flashcards", meta: "Decks & spaced review" },
      { route: "quiz", label: "Quiz Studio", meta: "MCQs & mistake review" },
      { route: "revision", label: "Revision Room", meta: "Concepts, bookmarks & weak spots" },
      { route: "settings", label: "Settings", meta: "Themes, accents & backend" },
    ];

    const list: SearchResultItem[] = [];

    for (const nav of navRoutes) {
      if (!q || nav.label.toLowerCase().includes(q) || nav.meta.toLowerCase().includes(q)) {
        list.push({
          id: `nav_${nav.route}`,
          label: nav.label,
          meta: nav.meta,
          category: "Navigation",
          onSelect: () => {
            setActiveRoute(nav.route);
            onClose();
          },
        });
      }
    }

    for (const doc of documents) {
      if (
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        doc.extractedText.toLowerCase().includes(q)
      ) {
        list.push({
          id: doc.id,
          label: doc.title,
          meta: `${doc.fileName} • ${doc.pageCount} pages`,
          category: "Document",
          onSelect: () => {
            setActiveDocumentId(doc.id);
            void touchDocument(doc.id);
            setActiveRoute("workspace");
            onClose();
          },
        });
      }
    }

    for (const note of notes) {
      if (
        !q ||
        note.title.toLowerCase().includes(q) ||
        note.plainText.toLowerCase().includes(q) ||
        note.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        list.push({
          id: note.id,
          label: note.title || "Untitled Note",
          meta: note.plainText.slice(0, 72) || "Empty note",
          category: "Note",
          onSelect: () => {
            setActiveNoteId(note.id);
            setActiveRoute("notes");
            onClose();
          },
        });
      }
    }

    for (const deck of decks) {
      if (!q || deck.title.toLowerCase().includes(q) || deck.description.toLowerCase().includes(q)) {
        list.push({
          id: deck.id,
          label: deck.title,
          meta: deck.description || "Flashcard deck",
          category: "Deck",
          onSelect: () => {
            setActiveDeckId(deck.id);
            setActiveRoute("flashcards");
            onClose();
          },
        });
      }
    }

    for (const quiz of quizzes) {
      if (!q || quiz.title.toLowerCase().includes(q) || quiz.topic.toLowerCase().includes(q)) {
        list.push({
          id: quiz.id,
          label: quiz.title,
          meta: `${quiz.questions.length} questions`,
          category: "Quiz",
          onSelect: () => {
            setActiveQuizId(quiz.id);
            setActiveRoute("quiz");
            onClose();
          },
        });
      }
    }

    for (const rev of revisionItems) {
      if (!q || rev.title.toLowerCase().includes(q) || rev.content.toLowerCase().includes(q)) {
        list.push({
          id: rev.id,
          label: rev.title,
          meta: rev.kind === "concept" ? "Saved concept" : "Saved difficult question",
          category: "Revision",
          onSelect: () => {
            setActiveRoute("revision");
            onClose();
          },
        });
      }
    }

    return list.slice(0, 18);
  }, [
    query,
    documents,
    notes,
    decks,
    quizzes,
    revisionItems,
    setActiveRoute,
    setActiveDocumentId,
    setActiveNoteId,
    setActiveDeckId,
    setActiveQuizId,
    touchDocument,
    onClose,
  ]);

  if (!open) return null;

  const iconFor = (category: SearchResultItem["category"]) => {
    switch (category) {
      case "Document":
        return <FileText size={16} />;
      case "Note":
        return <StickyNote size={16} />;
      case "Deck":
        return <Layers size={16} />;
      case "Quiz":
        return <HelpCircle size={16} />;
      case "Revision":
        return <Bookmark size={16} />;
      default:
        return <Sparkles size={16} />;
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      onClick={onClose}
    >
      <div
        className="modal-panel"
        style={{ padding: 0, overflow: "hidden", maxWidth: 620 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 16px",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <Search size={18} style={{ color: "var(--text-muted)" }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents, notes, flashcards, quizzes, or jump to a section..."
            style={{
              flex: 1,
              border: "none",
              background: "transparent",
              outline: "none",
              fontSize: "var(--text-base)",
            }}
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search">
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: 420, overflowY: "auto", padding: 8 }}>
          {results.length === 0 ? (
            <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontSize: "var(--text-sm)" }}>
              <Brain size={22} style={{ marginBottom: 8, opacity: 0.6 }} />
              <div>No matching items found for "{query}".</div>
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-item"
                style={{ padding: "10px 12px" }}
                onClick={item.onSelect}
              >
                <span style={{ color: "var(--accent-primary)", display: "inline-flex" }}>
                  {iconFor(item.category)}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.meta}
                  </div>
                </div>
                <span className="pill">{item.category}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
