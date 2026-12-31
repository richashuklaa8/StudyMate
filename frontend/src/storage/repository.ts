import { DEFAULT_APPEARANCE_MODE, DEFAULT_PALETTE_ID } from "../theme/palettes";
import { migrateAppearanceSettings } from "../theme/themeEngine";
import type {
  DocumentCollection,
  Flashcard,
  FlashcardDeck,
  Quiz,
  QuizAttempt,
  RevisionItem,
  SmartNote,
  StudyDocument,
  StudySession,
  UserSettings,
  WorkspaceBackup,
  WorkspaceMessage,
} from "../types/studymate";

export const DEFAULT_PRODUCTION_API_URL = "https://studymate-05kf.onrender.com";

export const SETTINGS_KEY = "studymate_settings_v2";

export const DEFAULT_SETTINGS: UserSettings = {
  appearanceMode: DEFAULT_APPEARANCE_MODE,
  palette: DEFAULT_PALETTE_ID,
  customAccent: null,
  sidebarCollapsed: false,
  reducedMotion: false,
  userName: "Student",
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "/api" : DEFAULT_PRODUCTION_API_URL),
};

const DB_NAME = "studymate_v2_db";
const DB_VERSION = 1;

const STORES = [
  "collections",
  "documents",
  "pdfBlobs",
  "messages",
  "notes",
  "decks",
  "cards",
  "quizzes",
  "quizAttempts",
  "revisionItems",
  "sessions",
] as const;

export type StoreName = (typeof STORES)[number];

interface PdfBlobRecord {
  id: string;
  blob: Blob;
}

/**
 * Storage abstraction backed by IndexedDB + localStorage so a future
 * backend database adapter can replace it without changing UI components.
 */
class LocalWorkspaceRepository {
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private memoryFallback = new Map<StoreName, Map<string, unknown>>();

  constructor() {
    for (const store of STORES) {
      this.memoryFallback.set(store, new Map());
    }
  }

  loadSettings(): UserSettings {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const migratedAppearance = migrateAppearanceSettings(parsed);
      return {
        ...DEFAULT_SETTINGS,
        ...(parsed as Partial<UserSettings>),
        ...migratedAppearance,
        apiBaseUrl: DEFAULT_SETTINGS.apiBaseUrl,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings(settings: UserSettings): void {
    try {
      const { apiBaseUrl: _envUrl, ...persisted } = settings;
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors in restricted browsers
    }
  }

  private getDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          for (const store of STORES) {
            if (!db.objectStoreNames.contains(store)) {
              db.createObjectStore(store, { keyPath: "id" });
            }
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    const db = await this.getDb();
    if (!db) {
      return Array.from(this.memoryFallback.get(store)?.values() ?? []) as T[];
    }
    return new Promise((resolve) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result ?? []) as T[]);
      req.onerror = () => resolve([]);
    });
  }

  async getById<T>(store: StoreName, id: string): Promise<T | null> {
    const db = await this.getDb();
    if (!db) {
      return (this.memoryFallback.get(store)?.get(id) as T) ?? null;
    }
    return new Promise((resolve) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).get(id);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  }

  async put<T extends { id: string }>(store: StoreName, item: T): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFallback.get(store)?.set(item.id, item);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const req = tx.objectStore(store).put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async remove(store: StoreName, id: string): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFallback.get(store)?.delete(id);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const req = tx.objectStore(store).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async savePdfBlob(id: string, blob: Blob): Promise<void> {
    await this.put<PdfBlobRecord>("pdfBlobs", { id, blob });
  }

  async getPdfBlob(id: string): Promise<Blob | null> {
    const record = await this.getById<PdfBlobRecord>("pdfBlobs", id);
    return record?.blob ?? null;
  }

  async exportBackup(): Promise<WorkspaceBackup> {
    const [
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
    ] = await Promise.all([
      this.getAll<DocumentCollection>("collections"),
      this.getAll<StudyDocument>("documents"),
      this.getAll<WorkspaceMessage>("messages"),
      this.getAll<SmartNote>("notes"),
      this.getAll<FlashcardDeck>("decks"),
      this.getAll<Flashcard>("cards"),
      this.getAll<Quiz>("quizzes"),
      this.getAll<QuizAttempt>("quizAttempts"),
      this.getAll<RevisionItem>("revisionItems"),
      this.getAll<StudySession>("sessions"),
    ]);

    return {
      version: 2,
      exportedAt: new Date().toISOString(),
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
    };
  }

  async clearAllData(): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      for (const store of STORES) {
        this.memoryFallback.get(store)?.clear();
      }
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(Array.from(STORES), "readwrite");
      for (const store of STORES) {
        tx.objectStore(store).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const studyRepo = new LocalWorkspaceRepository();

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
