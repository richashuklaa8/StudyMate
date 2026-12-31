import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { checkBackendHealth } from "../api/client";
import { createId, DEFAULT_SETTINGS, studyRepo } from "../storage/repository";
import type { DerivedAccentTokens, ResolvedMode } from "../theme/colorUtils";
import { applyAppearanceToDocument, getSystemPrefersDark } from "../theme/themeEngine";
import type {
  BackendCapabilities,
  DocumentCollection,
  Flashcard,
  FlashcardDeck,
  NavRoute,
  Quiz,
  QuizAttempt,
  RevisionItem,
  SmartNote,
  StudyDocument,
  StudySession,
  UserSettings,
  WorkspaceMessage,
} from "../types/studymate";

interface StudyContextValue {
  ready: boolean;
  activeRoute: NavRoute;
  setActiveRoute: (route: NavRoute) => void;
  settings: UserSettings;
  resolvedMode: ResolvedMode;
  derivedAccent: DerivedAccentTokens | null;
  updateSettings: (patch: Partial<UserSettings>) => void;
  resetAppearance: () => void;
  toggleTheme: () => void;

  backendStatus: BackendCapabilities | null;
  checkingBackend: boolean;
  refreshBackendStatus: (urlOverride?: string) => Promise<BackendCapabilities>;

  collections: DocumentCollection[];
  documents: StudyDocument[];
  messages: WorkspaceMessage[];
  notes: SmartNote[];
  decks: FlashcardDeck[];
  cards: Flashcard[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  revisionItems: RevisionItem[];
  sessions: StudySession[];

  activeDocumentId: string | null;
  setActiveDocumentId: (id: string | null) => void;
  activeNoteId: string | null;
  setActiveNoteId: (id: string | null) => void;
  activeDeckId: string | null;
  setActiveDeckId: (id: string | null) => void;
  activeQuizId: string | null;
  setActiveQuizId: (id: string | null) => void;

  addCollection: (name: string, color?: string) => Promise<DocumentCollection>;
  deleteCollection: (id: string) => Promise<void>;

  saveDocument: (doc: StudyDocument, pdfBlob?: Blob | null) => Promise<void>;
  updateDocument: (id: string, patch: Partial<StudyDocument>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  touchDocument: (id: string) => Promise<void>;
  getDocumentPdfBlob: (id: string) => Promise<Blob | null>;

  addMessage: (msg: Omit<WorkspaceMessage, "id" | "createdAt">) => Promise<WorkspaceMessage>;
  clearDocumentMessages: (documentId: string) => Promise<void>;

  saveNote: (note: SmartNote) => Promise<void>;
  createNote: (partial?: Partial<SmartNote>) => Promise<SmartNote>;
  deleteNote: (id: string) => Promise<void>;

  createDeck: (deck: Omit<FlashcardDeck, "id" | "createdAt" | "updatedAt">) => Promise<FlashcardDeck>;
  deleteDeck: (id: string) => Promise<void>;
  saveCard: (card: Flashcard) => Promise<void>;
  createCards: (cards: Omit<Flashcard, "id" | "createdAt">[]) => Promise<Flashcard[]>;
  deleteCard: (id: string) => Promise<void>;

  saveQuiz: (quiz: Quiz) => Promise<void>;
  deleteQuiz: (id: string) => Promise<void>;
  saveQuizAttempt: (attempt: Omit<QuizAttempt, "id" | "completedAt">) => Promise<QuizAttempt>;

  addRevisionItem: (item: Omit<RevisionItem, "id" | "createdAt">) => Promise<RevisionItem>;
  deleteRevisionItem: (id: string) => Promise<void>;

  logSession: (session: Omit<StudySession, "id" | "timestamp">) => Promise<void>;
  resetWorkspaceData: () => Promise<void>;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [activeRoute, setActiveRoute] = useState<NavRoute>("home");
  const [settings, setSettings] = useState<UserSettings>(() => studyRepo.loadSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());

  const [backendStatus, setBackendStatus] = useState<BackendCapabilities | null>(null);
  const [checkingBackend, setCheckingBackend] = useState(false);

  const [collections, setCollections] = useState<DocumentCollection[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);
  const [notes, setNotes] = useState<SmartNote[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [revisionItems, setRevisionItems] = useState<RevisionItem[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);

  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);

  // Listen for OS color-scheme changes so System mode updates live
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Apply and persist theme tokens whenever settings or OS scheme changes
  const appliedAppearance = useMemo(
    () =>
      applyAppearanceToDocument(
        settings,
        typeof document !== "undefined" ? document.documentElement : null,
        systemPrefersDark
      ),
    [settings, systemPrefersDark]
  );

  useEffect(() => {
    studyRepo.saveSettings(settings);
  }, [settings]);

  const refreshBackendStatus = useCallback(
    async (urlOverride?: string) => {
      setCheckingBackend(true);
      try {
        const res = await checkBackendHealth(urlOverride ?? settings.apiBaseUrl);
        setBackendStatus(res);
        return res;
      } finally {
        setCheckingBackend(false);
      }
    },
    [settings.apiBaseUrl]
  );

  // Hydrate persisted IndexedDB stores on mount
  useEffect(() => {
    let active = true;
    async function hydrate() {
      const [
        cols,
        docs,
        msgs,
        nts,
        dks,
        cds,
        qzs,
        atts,
        revs,
        sess,
      ] = await Promise.all([
        studyRepo.getAll<DocumentCollection>("collections"),
        studyRepo.getAll<StudyDocument>("documents"),
        studyRepo.getAll<WorkspaceMessage>("messages"),
        studyRepo.getAll<SmartNote>("notes"),
        studyRepo.getAll<FlashcardDeck>("decks"),
        studyRepo.getAll<Flashcard>("cards"),
        studyRepo.getAll<Quiz>("quizzes"),
        studyRepo.getAll<QuizAttempt>("quizAttempts"),
        studyRepo.getAll<RevisionItem>("revisionItems"),
        studyRepo.getAll<StudySession>("sessions"),
      ]);

      if (!active) return;

      docs.sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));
      nts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      dks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      qzs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      atts.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
      sess.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      msgs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      revs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setCollections(cols);
      setDocuments(docs);
      setMessages(msgs);
      setNotes(nts);
      setDecks(dks);
      setCards(cds);
      setQuizzes(qzs);
      setQuizAttempts(atts);
      setRevisionItems(revs);
      setSessions(sess);

      if (docs[0]) setActiveDocumentId(docs[0].id);
      if (nts[0]) setActiveNoteId(nts[0].id);
      if (dks[0]) setActiveDeckId(dks[0].id);
      if (qzs[0]) setActiveQuizId(qzs[0].id);
      setReady(true);
    }

    hydrate();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refreshBackendStatus();
  }, [refreshBackendStatus]);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAppearance = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      appearanceMode: DEFAULT_SETTINGS.appearanceMode,
      palette: DEFAULT_SETTINGS.palette,
      customAccent: DEFAULT_SETTINGS.customAccent,
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setSettings((prev) => {
      const currentResolved =
        prev.appearanceMode === "system"
          ? getSystemPrefersDark()
            ? "dark"
            : "light"
          : prev.appearanceMode;
      return {
        ...prev,
        appearanceMode: currentResolved === "light" ? "dark" : "light",
      };
    });
  }, []);

  const logSession = useCallback(async (session: Omit<StudySession, "id" | "timestamp">) => {
    const item: StudySession = {
      ...session,
      id: createId("sess"),
      timestamp: new Date().toISOString(),
    };
    await studyRepo.put("sessions", item);
    setSessions((prev) => [item, ...prev].slice(0, 60));
  }, []);

  const addCollection = useCallback(async (name: string, color = "#4a7c59") => {
    const col: DocumentCollection = {
      id: createId("col"),
      name: name.trim(),
      color,
      createdAt: new Date().toISOString(),
    };
    await studyRepo.put("collections", col);
    setCollections((prev) => [...prev, col]);
    return col;
  }, []);

  const deleteCollection = useCallback(
    async (id: string) => {
      await studyRepo.remove("collections", id);
      setCollections((prev) => prev.filter((c) => c.id !== id));
      const affected = documents.filter((d) => d.collectionId === id);
      for (const doc of affected) {
        const updated = { ...doc, collectionId: null };
        await studyRepo.put("documents", updated);
      }
      setDocuments((prev) =>
        prev.map((d) => (d.collectionId === id ? { ...d, collectionId: null } : d))
      );
    },
    [documents]
  );

  const saveDocument = useCallback(async (doc: StudyDocument, pdfBlob?: Blob | null) => {
    if (pdfBlob) {
      await studyRepo.savePdfBlob(doc.id, pdfBlob);
    }
    await studyRepo.put("documents", doc);
    setDocuments((prev) => {
      const next = [doc, ...prev.filter((d) => d.id !== doc.id)];
      next.sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));
      return next;
    });
    setActiveDocumentId(doc.id);
  }, []);

  const updateDocument = useCallback(async (id: string, patch: Partial<StudyDocument>) => {
    setDocuments((prev) => {
      const existing = prev.find((d) => d.id === id);
      if (!existing) return prev;
      const updated = { ...existing, ...patch };
      void studyRepo.put("documents", updated);
      return prev.map((d) => (d.id === id ? updated : d));
    });
  }, []);

  const touchDocument = useCallback(
    async (id: string) => {
      await updateDocument(id, { lastOpenedAt: new Date().toISOString() });
    },
    [updateDocument]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      await studyRepo.remove("documents", id);
      await studyRepo.remove("pdfBlobs", id);
      const docMsgs = messages.filter((m) => m.documentId === id);
      for (const msg of docMsgs) {
        await studyRepo.remove("messages", msg.id);
      }
      setMessages((prev) => prev.filter((m) => m.documentId !== id));
      setDocuments((prev) => {
        const remaining = prev.filter((d) => d.id !== id);
        if (activeDocumentId === id) {
          setActiveDocumentId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeDocumentId, messages]
  );

  const getDocumentPdfBlob = useCallback(async (id: string) => {
    return studyRepo.getPdfBlob(id);
  }, []);

  const addMessage = useCallback(async (msg: Omit<WorkspaceMessage, "id" | "createdAt">) => {
    const item: WorkspaceMessage = {
      ...msg,
      id: createId("msg"),
      createdAt: new Date().toISOString(),
    };
    await studyRepo.put("messages", item);
    setMessages((prev) => [...prev, item]);
    return item;
  }, []);

  const clearDocumentMessages = useCallback(
    async (documentId: string) => {
      const toRemove = messages.filter((m) => m.documentId === documentId);
      for (const m of toRemove) {
        await studyRepo.remove("messages", m.id);
      }
      setMessages((prev) => prev.filter((m) => m.documentId !== documentId));
    },
    [messages]
  );

  const saveNote = useCallback(async (note: SmartNote) => {
    await studyRepo.put("notes", note);
    setNotes((prev) => {
      const next = [note, ...prev.filter((n) => n.id !== note.id)];
      next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return next;
    });
  }, []);

  const createNote = useCallback(
    async (partial?: Partial<SmartNote>) => {
      const now = new Date().toISOString();
      const note: SmartNote = {
        id: createId("note"),
        title: partial?.title ?? "Untitled Note",
        contentHtml: partial?.contentHtml ?? "<p></p>",
        plainText: partial?.plainText ?? "",
        documentId: partial?.documentId ?? null,
        tags: partial?.tags ?? [],
        bookmarked: partial?.bookmarked ?? false,
        highlights: partial?.highlights ?? [],
        createdAt: now,
        updatedAt: now,
      };
      await saveNote(note);
      setActiveNoteId(note.id);
      return note;
    },
    [saveNote]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      await studyRepo.remove("notes", id);
      setNotes((prev) => {
        const remaining = prev.filter((n) => n.id !== id);
        if (activeNoteId === id) {
          setActiveNoteId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeNoteId]
  );

  const createDeck = useCallback(
    async (deck: Omit<FlashcardDeck, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: FlashcardDeck = {
        ...deck,
        id: createId("deck"),
        createdAt: now,
        updatedAt: now,
      };
      await studyRepo.put("decks", created);
      setDecks((prev) => [created, ...prev]);
      setActiveDeckId(created.id);
      return created;
    },
    []
  );

  const deleteDeck = useCallback(
    async (id: string) => {
      await studyRepo.remove("decks", id);
      const deckCards = cards.filter((c) => c.deckId === id);
      for (const card of deckCards) {
        await studyRepo.remove("cards", card.id);
      }
      setCards((prev) => prev.filter((c) => c.deckId !== id));
      setDecks((prev) => {
        const remaining = prev.filter((d) => d.id !== id);
        if (activeDeckId === id) {
          setActiveDeckId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeDeckId, cards]
  );

  const saveCard = useCallback(async (card: Flashcard) => {
    await studyRepo.put("cards", card);
    setCards((prev) => {
      const exists = prev.some((c) => c.id === card.id);
      return exists ? prev.map((c) => (c.id === card.id ? card : c)) : [...prev, card];
    });
  }, []);

  const createCards = useCallback(async (items: Omit<Flashcard, "id" | "createdAt">[]) => {
    const now = new Date().toISOString();
    const created: Flashcard[] = items.map((item) => ({
      ...item,
      id: createId("card"),
      createdAt: now,
    }));
    for (const c of created) {
      await studyRepo.put("cards", c);
    }
    setCards((prev) => [...prev, ...created]);
    return created;
  }, []);

  const deleteCard = useCallback(async (id: string) => {
    await studyRepo.remove("cards", id);
    setCards((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const saveQuiz = useCallback(async (quiz: Quiz) => {
    await studyRepo.put("quizzes", quiz);
    setQuizzes((prev) => [quiz, ...prev.filter((q) => q.id !== quiz.id)]);
    setActiveQuizId(quiz.id);
  }, []);

  const deleteQuiz = useCallback(
    async (id: string) => {
      await studyRepo.remove("quizzes", id);
      const relatedAttempts = quizAttempts.filter((a) => a.quizId === id);
      for (const att of relatedAttempts) {
        await studyRepo.remove("quizAttempts", att.id);
      }
      setQuizAttempts((prev) => prev.filter((a) => a.quizId !== id));
      setQuizzes((prev) => {
        const remaining = prev.filter((q) => q.id !== id);
        if (activeQuizId === id) {
          setActiveQuizId(remaining[0]?.id ?? null);
        }
        return remaining;
      });
    },
    [activeQuizId, quizAttempts]
  );

  const saveQuizAttempt = useCallback(
    async (attempt: Omit<QuizAttempt, "id" | "completedAt">) => {
      const record: QuizAttempt = {
        ...attempt,
        id: createId("attempt"),
        completedAt: new Date().toISOString(),
      };
      await studyRepo.put("quizAttempts", record);
      setQuizAttempts((prev) => [record, ...prev]);
      return record;
    },
    []
  );

  const addRevisionItem = useCallback(
    async (item: Omit<RevisionItem, "id" | "createdAt">) => {
      const created: RevisionItem = {
        ...item,
        id: createId("rev"),
        createdAt: new Date().toISOString(),
      };
      await studyRepo.put("revisionItems", created);
      setRevisionItems((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const deleteRevisionItem = useCallback(async (id: string) => {
    await studyRepo.remove("revisionItems", id);
    setRevisionItems((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const resetWorkspaceData = useCallback(async () => {
    await studyRepo.clearAllData();
    setCollections([]);
    setDocuments([]);
    setMessages([]);
    setNotes([]);
    setDecks([]);
    setCards([]);
    setQuizzes([]);
    setQuizAttempts([]);
    setRevisionItems([]);
    setSessions([]);
    setActiveDocumentId(null);
    setActiveNoteId(null);
    setActiveDeckId(null);
    setActiveQuizId(null);
  }, []);

  return (
    <StudyContext.Provider
      value={{
        ready,
        activeRoute,
        setActiveRoute,
        settings,
        resolvedMode: appliedAppearance.resolvedMode,
        derivedAccent: appliedAppearance.derivedAccent,
        updateSettings,
        resetAppearance,
        toggleTheme,
        backendStatus,
        checkingBackend,
        refreshBackendStatus,
        collections,
        documents,
        messages,
        notes,
        decks,
        cards,
        quizzes,
        quizAttempts,
        revisionItems,
        sessions,
        activeDocumentId,
        setActiveDocumentId,
        activeNoteId,
        setActiveNoteId,
        activeDeckId,
        setActiveDeckId,
        activeQuizId,
        setActiveQuizId,
        addCollection,
        deleteCollection,
        saveDocument,
        updateDocument,
        deleteDocument,
        touchDocument,
        getDocumentPdfBlob,
        addMessage,
        clearDocumentMessages,
        saveNote,
        createNote,
        deleteNote,
        createDeck,
        deleteDeck,
        saveCard,
        createCards,
        deleteCard,
        saveQuiz,
        deleteQuiz,
        saveQuizAttempt,
        addRevisionItem,
        deleteRevisionItem,
        logSession,
        resetWorkspaceData,
      }}
    >
      {children}
    </StudyContext.Provider>
  );
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error("useStudy must be used within StudyProvider");
  return ctx;
}
