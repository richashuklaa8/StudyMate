export type NavRoute =
  | "home"
  | "library"
  | "workspace"
  | "notes"
  | "flashcards"
  | "quiz"
  | "revision"
  | "settings";

export type AppearanceMode = "light" | "dark" | "system";
export type PaletteId =
  | "sage-garden"
  | "midnight-focus"
  | "lavender-dream"
  | "ocean-breeze"
  | "peach-bloom"
  | "monochrome"
  | "midnight-blue";

export interface UserSettings {
  appearanceMode: AppearanceMode;
  palette: PaletteId;
  customAccent: string | null;
  sidebarCollapsed: boolean;
  reducedMotion: boolean;
  userName: string;
  apiBaseUrl: string;
}

export interface DocumentCollection {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface SummarySections {
  shortOverview: string;
  keyConcepts: string[];
  importantPoints: string[];
  examRevisionFocus: string[];
  simpleExplanation: string;
}

export interface StudyDocument {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  collectionId: string | null;
  extractedText: string;
  textTruncated: boolean;
  summarySections: SummarySections | null;
  rawSummary: string;
  hasPdfBlob: boolean;
  uploadedAt: string;
  lastOpenedAt: string;
}

export interface WorkspaceMessage {
  id: string;
  documentId: string;
  role: "user" | "assistant";
  content: string;
  grounded?: boolean;
  insufficientContext?: boolean;
  mode?: "qa" | "explain" | "revision";
  createdAt: string;
}

export interface SmartNote {
  id: string;
  title: string;
  contentHtml: string;
  plainText: string;
  documentId: string | null;
  tags: string[];
  bookmarked: boolean;
  highlights: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  description: string;
  documentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint: string;
  needsReview: boolean;
  reviewCount: number;
  lastReviewedAt: string | null;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceNote?: string;
}

export interface Quiz {
  id: string;
  title: string;
  topic: string;
  documentId: string | null;
  sourceType: "document" | "manual";
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  answers: number[];
  score: number;
  total: number;
  incorrectQuestionIds: string[];
  completedAt: string;
}

export interface RevisionItem {
  id: string;
  kind: "concept" | "question";
  title: string;
  content: string;
  answer?: string;
  documentId: string | null;
  createdAt: string;
}

export interface StudySession {
  id: string;
  type: "summary" | "qa" | "notes" | "flashcards" | "quiz" | "revision" | "upload";
  label: string;
  documentId: string | null;
  timestamp: string;
}

export interface BackendCapabilities {
  reachable: boolean;
  version: "v2" | "v1" | "unknown";
  aiConfigured: boolean | null;
  aiVerified?: boolean | null;
  aiStatus?: "unconfigured" | "configured_unverified" | "available" | "degraded" | null;
  model: string | null;
  message: string;
  checkedAt: string;
}

export interface WorkspaceBackup {
  version: 2;
  exportedAt: string;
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
}
