import { AppShell } from "./components/AppShell";
import { StudyProvider, useStudy } from "./context/StudyContext";
import { ToastProvider } from "./context/ToastContext";
import { FlashcardsPage } from "./pages/FlashcardsPage";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { NotesPage } from "./pages/NotesPage";
import { QuizStudioPage } from "./pages/QuizStudioPage";
import { RevisionRoomPage } from "./pages/RevisionRoomPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WorkspacePage } from "./pages/WorkspacePage";

function WorkspaceRouter() {
  const { activeRoute, ready } = useStudy();

  if (!ready) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="skeleton" style={{ height: 110 }} />
        <div className="grid-4">
          <div className="skeleton" style={{ height: 96 }} />
          <div className="skeleton" style={{ height: 96 }} />
          <div className="skeleton" style={{ height: 96 }} />
          <div className="skeleton" style={{ height: 96 }} />
        </div>
      </div>
    );
  }

  switch (activeRoute) {
    case "home":
      return <HomePage />;
    case "library":
      return <LibraryPage />;
    case "workspace":
      return <WorkspacePage />;
    case "notes":
      return <NotesPage />;
    case "flashcards":
      return <FlashcardsPage />;
    case "quiz":
      return <QuizStudioPage />;
    case "revision":
      return <RevisionRoomPage />;
    case "settings":
      return <SettingsPage />;
  }
}

export function App() {
  return (
    <ToastProvider>
      <StudyProvider>
        <AppShell>
          <WorkspaceRouter />
        </AppShell>
      </StudyProvider>
    </ToastProvider>
  );
}

export default App;
