import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Edit3,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { ApiError, extractPdfContent } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import { createId } from "../storage/repository";
import type { StudyDocument } from "../types/studymate";
import { formatBytes, formatRelativeDate, validatePdfFile } from "../utils/format";

type SortMode = "opened" | "uploaded" | "title" | "size";

export function LibraryPage() {
  const {
    settings,
    collections,
    documents,
    addCollection,
    deleteCollection,
    saveDocument,
    updateDocument,
    deleteDocument,
    touchDocument,
    getDocumentPdfBlob,
    setActiveDocumentId,
    setActiveRoute,
    logSession,
  } = useStudy();
  const { pushToast } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortMode>("opened");

  const [newCollectionName, setNewCollectionName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<StudyDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<StudyDocument | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"pdf" | "text">("pdf");

  useEffect(() => {
    let url: string | null = null;
    async function loadBlob() {
      if (!previewDoc) {
        setPreviewBlobUrl(null);
        return;
      }
      const blob = await getDocumentPdfBlob(previewDoc.id);
      if (blob) {
        url = URL.createObjectURL(blob);
        setPreviewBlobUrl(url);
        setPreviewTab("pdf");
      } else {
        setPreviewBlobUrl(null);
        setPreviewTab("text");
      }
    }
    void loadBlob();
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [previewDoc, getDocumentPdfBlob]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploadError(null);

    const validationError = validatePdfFile(file);
    if (validationError) {
      setUploadError(validationError);
      pushToast({ title: "Invalid PDF", description: validationError, tone: "error" });
      return;
    }

    setUploading(true);
    setUploadStage("Validating and extracting PDF text...");

    const now = new Date().toISOString();
    const baseTitle = file.name.replace(/\.pdf$/i, "");
    let extractedText = "";
    let pageCount = 0;
    let truncated = false;

    try {
      const extracted = await extractPdfContent(settings.apiBaseUrl, file);
      extractedText = extracted.text;
      pageCount = extracted.pageCount;
      truncated = extracted.truncated;
    } catch (err) {
      if (err instanceof ApiError && err.code === "V1_BACKEND") {
        // v1 backend doesn't expose /extract yet — still allow saving PDF locally for /summarize
        pushToast({
          title: "Saved locally (v1 backend)",
          description: "The PDF was saved to your library. Open it in AI Workspace to summarize.",
          tone: "warning",
        });
      } else {
        const message = err instanceof Error ? err.message : "PDF extraction failed.";
        setUploadError(message);
        pushToast({ title: "Upload failed", description: message, tone: "error" });
        setUploading(false);
        setUploadStage("");
        return;
      }
    }

    setUploadStage("Saving to local library...");
    const newDoc: StudyDocument = {
      id: createId("doc"),
      title: baseTitle,
      fileName: file.name,
      fileSize: file.size,
      pageCount,
      collectionId:
        selectedCollection !== "all" && selectedCollection !== "uncategorized"
          ? selectedCollection
          : null,
      extractedText,
      textTruncated: truncated,
      summarySections: null,
      rawSummary: "",
      hasPdfBlob: true,
      uploadedAt: now,
      lastOpenedAt: now,
    };

    await saveDocument(newDoc, file);
    await logSession({
      type: "upload",
      label: `Uploaded ${newDoc.title}`,
      documentId: newDoc.id,
    });

    setUploading(false);
    setUploadStage("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    pushToast({
      title: "Document added",
      description: `${newDoc.title}${pageCount ? ` (${pageCount} pages)` : ""} is ready.`,
      tone: "success",
    });
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed) return;
    const col = await addCollection(trimmed);
    setNewCollectionName("");
    setSelectedCollection(col.id);
    pushToast({ title: "Collection created", description: col.name, tone: "success" });
  };

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents
      .filter((doc) => {
        if (selectedCollection === "uncategorized" && doc.collectionId !== null) return false;
        if (
          selectedCollection !== "all" &&
          selectedCollection !== "uncategorized" &&
          doc.collectionId !== selectedCollection
        ) {
          return false;
        }
        if (!q) return true;
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.fileName.toLowerCase().includes(q) ||
          doc.extractedText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        switch (sortBy) {
          case "uploaded":
            return b.uploadedAt.localeCompare(a.uploadedAt);
          case "title":
            return a.title.localeCompare(b.title);
          case "size":
            return b.fileSize - a.fileSize;
          default:
            return b.lastOpenedAt.localeCompare(a.lastOpenedAt);
        }
      });
  }, [documents, selectedCollection, searchQuery, sortBy]);

  const commitRename = async (doc: StudyDocument) => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== doc.title) {
      await updateDocument(doc.id, { title: trimmed });
      pushToast({ title: "Document renamed", description: trimmed, tone: "success" });
    }
    setRenamingId(null);
  };

  const handleOpenInWorkspace = (doc: StudyDocument) => {
    setActiveDocumentId(doc.id);
    void touchDocument(doc.id);
    setActiveRoute("workspace");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Library</h1>
          <p className="page-subtitle">
            Upload, organize, preview, and manage your PDF study materials.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? <Loader2 size={16} className="spin" /> : <Plus size={16} />}
          <span>Upload PDF</span>
        </button>
      </div>

      {/* Drag and drop upload zone */}
      <div
        className="surface-card"
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          void handleFiles(e.dataTransfer.files);
        }}
        style={{
          padding: "var(--space-6)",
          borderStyle: "dashed",
          borderWidth: 2,
          borderColor: dragActive ? "var(--accent-primary)" : "var(--border-default)",
          background: dragActive ? "var(--accent-soft)" : "var(--bg-surface)",
          textAlign: "center",
          transition: "all var(--duration-fast) var(--ease-out)",
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          style={{ display: "none" }}
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div className="empty-icon">
            {uploading ? <Loader2 size={20} className="spin" /> : <UploadCloud size={22} />}
          </div>
          <div style={{ fontWeight: 600 }}>
            {uploading ? uploadStage : "Drop a PDF here or browse from your device"}
          </div>
          <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
            Supports readable PDF documents up to 15 MB. Files are stored locally in IndexedDB for preview and study tools.
          </div>
          {!uploading && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose PDF File
            </button>
          )}
          {uploadError && (
            <div
              className="pill pill-danger"
              role="alert"
              style={{ marginTop: 4, padding: "6px 12px" }}
            >
              {uploadError}
            </div>
          )}
        </div>
      </div>

      {/* Collections & Filters */}
      <div
        className="surface-card"
        style={{
          padding: "var(--space-4)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ position: "relative", flex: "1 1 260px", maxWidth: 420 }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search documents by title, filename, or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label htmlFor="sort-select" style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
              Sort:
            </label>
            <select
              id="sort-select"
              className="select"
              style={{ width: "auto" }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="opened">Recently Opened</option>
              <option value="uploaded">Recently Uploaded</option>
              <option value="title">Title (A–Z)</option>
              <option value="size">File Size</option>
            </select>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${selectedCollection === "all" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setSelectedCollection("all")}
          >
            All ({documents.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${selectedCollection === "uncategorized" ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setSelectedCollection("uncategorized")}
          >
            Uncategorized ({documents.filter((d) => !d.collectionId).length})
          </button>

          {collections.map((col) => (
            <div key={col.id} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
              <button
                type="button"
                className={`btn btn-sm ${selectedCollection === col.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setSelectedCollection(col.id)}
              >
                <Folder size={13} />
                <span>{col.name}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => {
                  if (selectedCollection === col.id) setSelectedCollection("all");
                  void deleteCollection(col.id);
                }}
                aria-label={`Delete collection ${col.name}`}
                title="Delete collection"
              >
                <X size={12} />
              </button>
            </div>
          ))}

          <form onSubmit={handleCreateCollection} style={{ display: "inline-flex", gap: 6, marginLeft: "auto" }}>
            <input
              className="input"
              style={{ width: 170, padding: "6px 10px", fontSize: "var(--text-xs)" }}
              placeholder="New collection name..."
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary btn-sm">
              <FolderPlus size={14} />
              <span>Add</span>
            </button>
          </form>
        </div>
      </div>

      {/* Document Grid */}
      {filteredDocuments.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <FileText size={20} />
          </div>
          <div style={{ fontWeight: 600 }}>
            {documents.length === 0 ? "No documents uploaded yet" : "No documents match your filter"}
          </div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 380 }}>
            {documents.length === 0
              ? "Drop a PDF lecture, textbook chapter, or study guide above to store it in your library."
              : "Try clearing the search query or switching collections."}
          </p>
        </div>
      ) : (
        <div className="grid-3">
          {filteredDocuments.map((doc) => {
            const isRenaming = renamingId === doc.id;
            return (
              <article
                key={doc.id}
                className="surface-card interactive"
                style={{
                  padding: "var(--space-5)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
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

                  <div style={{ display: "flex", gap: 4 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setPreviewDoc(doc)}
                      title="Preview document"
                      aria-label={`Preview ${doc.title}`}
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        setRenamingId(doc.id);
                        setRenameDraft(doc.title);
                      }}
                      title="Rename document"
                      aria-label={`Rename ${doc.title}`}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setDeleteTarget(doc)}
                      title="Delete document"
                      aria-label={`Delete ${doc.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {isRenaming ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="input"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void commitRename(doc);
                        if (e.key === "Escape") setRenamingId(null);
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void commitRename(doc)}
                      aria-label="Save title"
                    >
                      <Check size={14} />
                    </button>
                  </div>
                ) : (
                  <div>
                    <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, lineHeight: 1.3 }}>
                      {doc.title}
                    </h3>
                    <div
                      style={{
                        fontSize: "var(--text-xs)",
                        color: "var(--text-muted)",
                        marginTop: 4,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {doc.fileName}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <span className="pill">{formatBytes(doc.fileSize)}</span>
                  {doc.pageCount > 0 && <span className="pill">{doc.pageCount} pages</span>}
                  {doc.summarySections && <span className="pill pill-success">Summarized</span>}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <select
                    aria-label={`Collection for ${doc.title}`}
                    className="select"
                    style={{ fontSize: "var(--text-xs)", padding: "5px 8px" }}
                    value={doc.collectionId ?? ""}
                    onChange={(e) =>
                      void updateDocument(doc.id, {
                        collectionId: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Uncategorized</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  style={{
                    marginTop: "auto",
                    paddingTop: 10,
                    borderTop: "1px solid var(--border-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {formatRelativeDate(doc.lastOpenedAt)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleOpenInWorkspace(doc)}
                  >
                    <Sparkles size={13} />
                    <span>Study with AI</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.title}`}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="modal-panel"
            style={{ maxWidth: 880, width: "100%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>{previewDoc.title}</h2>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                  {previewDoc.fileName} • {formatBytes(previewDoc.fileSize)}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {previewBlobUrl && (
                  <button
                    type="button"
                    className={`btn btn-sm ${previewTab === "pdf" ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => setPreviewTab("pdf")}
                  >
                    PDF View
                  </button>
                )}
                <button
                  type="button"
                  className={`btn btn-sm ${previewTab === "text" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setPreviewTab("text")}
                >
                  Extracted Text
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Close preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {previewTab === "pdf" && previewBlobUrl ? (
              <iframe
                title={`PDF preview of ${previewDoc.title}`}
                src={previewBlobUrl}
                style={{
                  width: "100%",
                  height: 520,
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  background: "#ffffff",
                }}
              />
            ) : (
              <pre
                style={{
                  maxHeight: 520,
                  overflowY: "auto",
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-subtle)",
                  fontSize: "var(--text-xs)",
                  fontFamily: "var(--font-mono)",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6,
                }}
              >
                {previewDoc.extractedText || "No extracted text stored yet for this document."}
              </pre>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete document?"
        description={`"${deleteTarget?.title ?? ""}" and its stored PDF file and AI conversation history will be permanently removed from your local library.`}
        confirmLabel="Delete Document"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteDocument(deleteTarget.id);
            pushToast({ title: "Document deleted", description: deleteTarget.title, tone: "info" });
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
