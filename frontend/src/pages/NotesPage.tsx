import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  Bookmark,
  Copy,
  Download,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Plus,
  Search,
  StickyNote,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import type { SmartNote } from "../types/studymate";
import { downloadTextFile, formatRelativeDate } from "../utils/format";

function extractPlainText(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent || div.innerText || "").trim();
}

function extractHighlights(html: string): string[] {
  const div = document.createElement("div");
  div.innerHTML = html;
  return Array.from(div.querySelectorAll("mark"))
    .map((el) => (el.textContent || "").trim())
    .filter(Boolean);
}

export function NotesPage() {
  const { notes, activeNoteId, setActiveNoteId, createNote, saveNote, deleteNote, logSession } =
    useStudy();
  const { pushToast } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "bookmarked">("all");
  const [titleDraft, setTitleDraft] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty">("saved");
  const [deleteTarget, setDeleteTarget] = useState<SmartNote | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const autosaveTimer = useRef<number | null>(null);
  const activeNoteRef = useRef<SmartNote | null>(null);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? null,
    [notes, activeNoteId]
  );

  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  // Sync editor DOM when activeNote changes
  useEffect(() => {
    if (activeNote) {
      setTitleDraft(activeNote.title);
      if (editorRef.current && editorRef.current.innerHTML !== activeNote.contentHtml) {
        editorRef.current.innerHTML = activeNote.contentHtml || "<p></p>";
      }
      setSaveState("saved");
    } else {
      setTitleDraft("");
      if (editorRef.current) editorRef.current.innerHTML = "";
    }
  }, [activeNote?.id]);

  const flushSave = async (noteOverride?: SmartNote | null, titleOverride?: string) => {
    const target = noteOverride ?? activeNoteRef.current;
    if (!target || !editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const title = (titleOverride ?? titleDraft).trim() || "Untitled Note";
    const updated: SmartNote = {
      ...target,
      title,
      contentHtml: html,
      plainText: extractPlainText(html),
      highlights: extractHighlights(html),
      updatedAt: new Date().toISOString(),
    };
    setSaveState("saving");
    await saveNote(updated);
    setSaveState("saved");
  };

  const scheduleAutosave = (nextTitle?: string) => {
    setSaveState("dirty");
    if (autosaveTimer.current) {
      window.clearTimeout(autosaveTimer.current);
    }
    autosaveTimer.current = window.setTimeout(() => {
      void flushSave(activeNoteRef.current, nextTitle);
    }, 550);
  };

  const titleDraftRef = useRef(titleDraft);
  useEffect(() => {
    titleDraftRef.current = titleDraft;
  }, [titleDraft]);

  const saveStateRef = useRef(saveState);
  useEffect(() => {
    saveStateRef.current = saveState;
  }, [saveState]);

  // Flush unsaved edits on page unload or route unmount
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStateRef.current === "dirty" || saveStateRef.current === "saving") {
        void flushSave(activeNoteRef.current, titleDraftRef.current);
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
      if (saveStateRef.current === "dirty" && activeNoteRef.current && editorRef.current) {
        void flushSave(activeNoteRef.current, titleDraftRef.current);
      }
    };
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterMode === "bookmarked" && !n.bookmarked) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.plainText.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, searchQuery, filterMode]);

  const handleSelectNote = async (note: SmartNote) => {
    if (saveState === "dirty" && activeNote) {
      await flushSave(activeNote);
    }
    setActiveNoteId(note.id);
  };

  const handleCreateNote = async () => {
    if (saveState === "dirty" && activeNote) {
      await flushSave(activeNote);
    }
    const created = await createNote({ title: "New Study Note" });
    await logSession({ type: "notes", label: "Created a Smart Note", documentId: null });
    setActiveNoteId(created.id);
  };

  const applyFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    scheduleAutosave();
  };

  const applyHighlight = () => {
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      pushToast({
        title: "Select text first",
        description: "Highlight text in your note, then click Highlight.",
        tone: "info",
      });
      return;
    }
    const range = selection.getRangeAt(0);
    const mark = document.createElement("mark");
    try {
      range.surroundContents(mark);
    } catch {
      const text = selection.toString();
      document.execCommand("insertHTML", false, `<mark>${text}</mark>`);
    }
    scheduleAutosave();
  };

  const handleToggleBookmark = async () => {
    if (!activeNote) return;
    await saveNote({
      ...activeNote,
      title: titleDraft.trim() || activeNote.title,
      bookmarked: !activeNote.bookmarked,
      updatedAt: new Date().toISOString(),
    });
    pushToast({
      title: activeNote.bookmarked ? "Removed bookmark" : "Bookmarked for Revision Room",
      tone: "success",
    });
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote) return;
    const tag = tagInput.trim().toLowerCase();
    if (!tag || activeNote.tags.includes(tag)) {
      setTagInput("");
      return;
    }
    await saveNote({
      ...activeNote,
      tags: [...activeNote.tags, tag],
      updatedAt: new Date().toISOString(),
    });
    setTagInput("");
  };

  const handleRemoveTag = async (tag: string) => {
    if (!activeNote) return;
    await saveNote({
      ...activeNote,
      tags: activeNote.tags.filter((t) => t !== tag),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Smart Notes</h1>
          <p className="page-subtitle">
            Rich study notes with highlights, tags, bookmarks, and instant autosave.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void handleCreateNote()}>
          <Plus size={16} />
          <span>New Note</span>
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(250px, 310px) minmax(0, 1fr)",
          gap: "var(--space-5)",
          alignItems: "start",
        }}
        className="notes-layout"
      >
        {/* Notes Sidebar List */}
        <aside className="surface-card" style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ position: "relative" }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search notes or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${filterMode === "all" ? "btn-primary" : "btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setFilterMode("all")}
            >
              All ({notes.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filterMode === "bookmarked" ? "btn-primary" : "btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setFilterMode("bookmarked")}
            >
              Bookmarked ({notes.filter((n) => n.bookmarked).length})
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 500, overflowY: "auto" }}>
            {filteredNotes.length === 0 ? (
              <div style={{ padding: "24px 10px", textAlign: "center", fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
                {notes.length === 0 ? "No notes yet. Create one to start writing." : "No matching notes."}
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isActive = activeNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => void handleSelectNote(note)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: "var(--radius-md)",
                      border: `1px solid ${isActive ? "var(--accent-primary)" : "var(--border-subtle)"}`,
                      background: isActive ? "var(--accent-soft)" : "var(--bg-subtle)",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: "var(--text-sm)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {note.title || "Untitled Note"}
                      </span>
                      {note.bookmarked && (
                        <Bookmark size={13} style={{ color: "var(--accent-primary)", flexShrink: 0 }} />
                      )}
                    </div>
                    <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {note.plainText || "Empty note"}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {formatRelativeDate(note.updatedAt)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Note Editor */}
        {!activeNote ? (
          <div className="empty-state">
            <div className="empty-icon">
              <StickyNote size={20} />
            </div>
            <div style={{ fontWeight: 600 }}>Create your first Smart Note</div>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 360 }}>
              Draft lecture notes with headings, lists, and highlights—or save AI summaries directly from AI Workspace.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCreateNote()}>
              Create Note
            </button>
          </div>
        ) : (
          <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <input
                aria-label="Note title"
                value={titleDraft}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitleDraft(next);
                  scheduleAutosave(next);
                }}
                placeholder="Note title..."
                style={{
                  flex: "1 1 200px",
                  minWidth: 0,
                  width: "100%",
                  border: "none",
                  background: "transparent",
                  fontSize: "var(--text-xl)",
                  fontWeight: 700,
                  outline: "none",
                }}
              />

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <span className="pill">
                  {saveState === "saving"
                    ? "Saving..."
                    : saveState === "dirty"
                    ? "Unsaved edits"
                    : "Saved"}
                </span>
                <button
                  type="button"
                  className={`btn btn-sm ${activeNote.bookmarked ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => void handleToggleBookmark()}
                  title="Bookmark for Revision Room"
                >
                  <Bookmark size={14} />
                  <span>{activeNote.bookmarked ? "Bookmarked" : "Bookmark"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      `${titleDraft}\n\n${extractPlainText(editorRef.current?.innerHTML ?? "")}`
                    );
                    pushToast({ title: "Note copied to clipboard", tone: "success" });
                  }}
                >
                  <Copy size={14} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    downloadTextFile(
                      `${titleDraft || "note"}.md`,
                      `# ${titleDraft}\n\n${extractPlainText(editorRef.current?.innerHTML ?? "")}`,
                      "text/markdown;charset=utf-8"
                    )
                  }
                >
                  <Download size={14} />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setDeleteTarget(activeNote)}
                  aria-label="Delete note"
                  title="Delete note"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {/* Formatting Toolbar */}
            <div
              role="toolbar"
              aria-label="Rich text formatting"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 4,
                padding: 6,
                borderRadius: "var(--radius-md)",
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("formatBlock", "H2")} title="Heading 2">
                <Heading2 size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("formatBlock", "H3")} title="Heading 3">
                <Heading3 size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("bold")} title="Bold">
                <Bold size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("italic")} title="Italic">
                <Italic size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("insertUnorderedList")} title="Bullet List">
                <List size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyFormat("insertOrderedList")} title="Numbered List">
                <ListOrdered size={15} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={applyHighlight} title="Highlight selected text">
                <Highlighter size={15} />
                <span>Highlight</span>
              </button>
            </div>

            {/* Editable Surface */}
            <div
              ref={editorRef}
              className="note-editor-surface"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Note content editor"
              onInput={() => scheduleAutosave()}
            />

            {/* Tags & Highlights */}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <Tag size={14} style={{ color: "var(--text-muted)" }} />
              {activeNote.tags.map((tag) => (
                <span key={tag} className="pill">
                  #{tag}
                  <button
                    type="button"
                    onClick={() => void handleRemoveTag(tag)}
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0, display: "inline-flex" }}
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              <form onSubmit={(e) => void handleAddTag(e)} style={{ display: "inline-flex", gap: 6 }}>
                <input
                  className="input"
                  style={{ width: 130, padding: "4px 8px", fontSize: "var(--text-xs)" }}
                  placeholder="Add tag..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                />
              </form>
            </div>

            {activeNote.highlights.length > 0 && (
              <div style={{ padding: 12, borderRadius: "var(--radius-md)", background: "var(--bg-subtle)" }}>
                <div style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>
                  HIGHLIGHTED SNIPPETS ({activeNote.highlights.length})
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {activeNote.highlights.map((h, i) => (
                    <span key={i} className="pill" style={{ background: "var(--highlight-bg)" }}>
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete note?"
        description={`"${deleteTarget?.title || "Untitled Note"}" will be permanently removed.`}
        confirmLabel="Delete Note"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteNote(deleteTarget.id);
            pushToast({ title: "Note deleted", tone: "info" });
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
