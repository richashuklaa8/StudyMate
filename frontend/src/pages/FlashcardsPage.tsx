import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  Loader2,
  Plus,
  RotateCw,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { generateFlashcardsFromText } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { useStudy } from "../context/StudyContext";
import { useToast } from "../context/ToastContext";
import type { Flashcard, FlashcardDeck } from "../types/studymate";

export function FlashcardsPage() {
  const {
    settings,
    documents,
    decks,
    cards,
    activeDeckId,
    setActiveDeckId,
    createDeck,
    deleteDeck,
    createCards,
    saveCard,
    deleteCard,
    logSession,
  } = useStudy();
  const { pushToast } = useToast();

  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id ?? "");
  const [generating, setGenerating] = useState(false);

  const [frontInput, setFrontInput] = useState("");
  const [backInput, setBackInput] = useState("");
  const [hintInput, setHintInput] = useState("");

  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [deckToDelete, setDeckToDelete] = useState<FlashcardDeck | null>(null);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId]
  );

  const deckCards = useMemo(() => {
    if (!activeDeck) return [];
    const list = cards.filter((c) => c.deckId === activeDeck.id);
    if (!shuffledOrder) return list;
    const byId = new Map(list.map((c) => [c.id, c]));
    return shuffledOrder.map((id) => byId.get(id)).filter((c): c is Flashcard => Boolean(c));
  }, [cards, activeDeck, shuffledOrder]);

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
    setShuffledOrder(null);
  }, [activeDeck?.id]);

  useEffect(() => {
    if (cardIndex >= deckCards.length && deckCards.length > 0) {
      setCardIndex(deckCards.length - 1);
    }
  }, [deckCards.length, cardIndex]);

  const currentCard = deckCards[cardIndex] ?? null;

  // Keyboard navigation inside active deck
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!currentCard) return;

      if (e.key === "ArrowRight") {
        setFlipped(false);
        setCardIndex((i) => Math.min(deckCards.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setFlipped(false);
        setCardIndex((i) => Math.max(0, i - 1));
      } else if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentCard, deckCards.length]);

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newDeckTitle.trim();
    if (!title) return;
    const deck = await createDeck({
      title,
      description: "Custom study deck",
      documentId: null,
    });
    setNewDeckTitle("");
    setActiveDeckId(deck.id);
    pushToast({ title: "Deck created", description: deck.title, tone: "success" });
  };

  const handleGenerateFromDoc = async () => {
    const doc = documents.find((d) => d.id === selectedDocId) ?? documents[0];
    if (!doc) {
      pushToast({ title: "Upload a PDF first", tone: "warning" });
      return;
    }
    if (!doc.extractedText.trim()) {
      pushToast({
        title: "No extracted text available",
        description: "Open the document in AI Workspace to extract or summarize it first.",
        tone: "warning",
      });
      return;
    }

    setGenerating(true);
    try {
      const generated = await generateFlashcardsFromText(settings.apiBaseUrl, {
        text: doc.extractedText,
        title: doc.title,
        count: 8,
      });
      const deck = await createDeck({
        title: `${doc.title} Deck`,
        description: `AI generated from ${doc.fileName}`,
        documentId: doc.id,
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
        label: `Generated ${generated.length} flashcards for ${doc.title}`,
        documentId: doc.id,
      });
      setActiveDeckId(deck.id);
      pushToast({ title: "Flashcards generated", description: `${generated.length} cards added.`, tone: "success" });
    } catch (err) {
      pushToast({
        title: "Generation failed",
        description: err instanceof Error ? err.message : "Could not generate flashcards.",
        tone: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleAddManualCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck) return;
    if (!frontInput.trim() || !backInput.trim()) return;
    await createCards([
      {
        deckId: activeDeck.id,
        front: frontInput.trim(),
        back: backInput.trim(),
        hint: hintInput.trim(),
        needsReview: false,
        reviewCount: 0,
        lastReviewedAt: null,
      },
    ]);
    setFrontInput("");
    setBackInput("");
    setHintInput("");
    pushToast({ title: "Flashcard added", tone: "success" });
  };

  const handleShuffle = () => {
    const ids = deckCards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setFlipped(false);
    pushToast({ title: "Deck shuffled", tone: "info" });
  };

  const handleToggleReview = async (card: Flashcard) => {
    await saveCard({
      ...card,
      needsReview: !card.needsReview,
      reviewCount: card.reviewCount + 1,
      lastReviewedAt: new Date().toISOString(),
    });
    pushToast({
      title: card.needsReview ? "Review mark cleared" : "Marked for Revision Room",
      tone: "success",
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Flashcards</h1>
          <p className="page-subtitle">
            Build decks manually or generate active-recall cards from your uploaded documents.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {documents.length > 0 && (
            <>
              <select
                aria-label="Source document for flashcards"
                className="select"
                style={{ width: "auto", maxWidth: 220 }}
                value={selectedDocId || documents[0]?.id}
                onChange={(e) => setSelectedDocId(e.target.value)}
              >
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleGenerateFromDoc()}
                disabled={generating}
              >
                {generating ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                <span>Generate from PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Decks bar */}
      <section className="surface-card" style={{ padding: "var(--space-4)", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        {decks.map((deck) => {
          const count = cards.filter((c) => c.deckId === deck.id).length;
          const active = activeDeck?.id === deck.id;
          return (
            <div key={deck.id} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
              <button
                type="button"
                className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setActiveDeckId(deck.id)}
              >
                <Layers size={13} />
                <span>{deck.title} ({count})</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setDeckToDelete(deck)}
                aria-label={`Delete deck ${deck.title}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          );
        })}

        <form onSubmit={(e) => void handleCreateDeck(e)} style={{ display: "inline-flex", gap: 6, marginLeft: "auto" }}>
          <input
            className="input"
            style={{ width: 190, padding: "6px 10px", fontSize: "var(--text-xs)" }}
            placeholder="New deck title..."
            value={newDeckTitle}
            onChange={(e) => setNewDeckTitle(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            <Plus size={14} />
            <span>Create Deck</span>
          </button>
        </form>
      </section>

      {!activeDeck ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Layers size={20} />
          </div>
          <div style={{ fontWeight: 600 }}>Create a flashcard deck to start practicing</div>
          <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)", maxWidth: 380 }}>
            Use the deck creator above or generate cards directly from any PDF in your library.
          </p>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: "start" }}>
          {/* Interactive Card Player */}
          <section className="surface-card" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <div>
                <h2 style={{ fontSize: "var(--text-lg)", fontWeight: 600 }}>{activeDeck.title}</h2>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                  {deckCards.length === 0
                    ? "No cards yet"
                    : `Card ${cardIndex + 1} of ${deckCards.length} • Click card or press Space to flip`}
                </div>
              </div>
              {deckCards.length > 1 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleShuffle}>
                  <Shuffle size={14} />
                  <span>Shuffle</span>
                </button>
              )}
            </div>

            {!currentCard ? (
              <div className="empty-state" style={{ padding: "var(--space-8)" }}>
                <div style={{ fontWeight: 600 }}>This deck has no cards yet</div>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--text-secondary)" }}>
                  Add your first card using the form on the right.
                </p>
              </div>
            ) : (
              <>
                <div className="flashcard-scene">
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={flipped ? "Showing answer. Press to show question." : "Showing question. Press to reveal answer."}
                    className={`flashcard-inner ${flipped ? "flipped" : ""}`}
                    onClick={() => setFlipped((f) => !f)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setFlipped((f) => !f);
                      }
                    }}
                  >
                    <div className="flashcard-face">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span className="pill pill-accent">Prompt</span>
                        {currentCard.needsReview && <span className="pill pill-warning">Needs Review</span>}
                      </div>
                      <div style={{ fontSize: "var(--text-xl)", fontWeight: 600, textAlign: "center", lineHeight: 1.45 }}>
                        {currentCard.front}
                      </div>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", textAlign: "center" }}>
                        {currentCard.hint ? `Hint: ${currentCard.hint}` : "Click to flip"}
                      </div>
                    </div>

                    <div className="flashcard-face flashcard-back">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span className="pill pill-success">Answer</span>
                        <span style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                          Click to flip back
                        </span>
                      </div>
                      <div style={{ fontSize: "var(--text-md)", textAlign: "center", lineHeight: 1.6 }}>
                        {currentCard.back}
                      </div>
                      <div />
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={cardIndex === 0}
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => Math.max(0, i - 1));
                      }}
                    >
                      <ChevronLeft size={15} />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setFlipped((f) => !f)}
                    >
                      <RotateCw size={14} />
                      <span>Flip</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={cardIndex >= deckCards.length - 1}
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((i) => Math.min(deckCards.length - 1, i + 1));
                      }}
                    >
                      <span>Next</span>
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-sm ${currentCard.needsReview ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => void handleToggleReview(currentCard)}
                  >
                    <Flag size={14} />
                    <span>{currentCard.needsReview ? "Marked for Review" : "Mark for Review"}</span>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Add Card + Card List */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <section className="surface-card" style={{ padding: "var(--space-5)" }}>
              <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: 12 }}>
                Add Card Manually
              </h3>
              <form onSubmit={(e) => void handleAddManualCard(e)} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input
                  className="input"
                  placeholder="Front (question or concept)..."
                  value={frontInput}
                  onChange={(e) => setFrontInput(e.target.value)}
                />
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Back (answer or explanation)..."
                  value={backInput}
                  onChange={(e) => setBackInput(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Optional hint..."
                  value={hintInput}
                  onChange={(e) => setHintInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={!frontInput.trim() || !backInput.trim()}
                >
                  <Plus size={14} />
                  <span>Add Flashcard</span>
                </button>
              </form>
            </section>

            {deckCards.length > 0 && (
              <section className="surface-card" style={{ padding: "var(--space-5)" }}>
                <h3 style={{ fontSize: "var(--text-md)", fontWeight: 600, marginBottom: 10 }}>
                  Cards in Deck ({deckCards.length})
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }}>
                  {deckCards.map((card, idx) => (
                    <div
                      key={card.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: "var(--radius-md)",
                        background: idx === cardIndex ? "var(--accent-soft)" : "var(--bg-subtle)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFlipped(false);
                          setCardIndex(idx);
                        }}
                        style={{
                          flex: 1,
                          border: "none",
                          background: "transparent",
                          textAlign: "left",
                          cursor: "pointer",
                          minWidth: 0,
                        }}
                      >
                        <div style={{ fontSize: "var(--text-sm)", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {card.front}
                        </div>
                      </button>
                      {card.needsReview && <span className="pill pill-warning">Review</span>}
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 26, height: 26 }}
                        onClick={() => void deleteCard(card.id)}
                        aria-label="Delete flashcard"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deckToDelete)}
        title="Delete flashcard deck?"
        description={`"${deckToDelete?.title ?? ""}" and all its flashcards will be removed.`}
        confirmLabel="Delete Deck"
        danger
        onCancel={() => setDeckToDelete(null)}
        onConfirm={() => {
          if (deckToDelete) {
            void deleteDeck(deckToDelete.id);
            pushToast({ title: "Deck deleted", tone: "info" });
          }
          setDeckToDelete(null);
        }}
      />
    </div>
  );
}
