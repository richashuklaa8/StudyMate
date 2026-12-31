import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Compass,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  X,
} from "lucide-react";
import { useStudy } from "../context/StudyContext";
import { getPaletteById } from "../theme/palettes";
import type { NavRoute } from "../types/studymate";
import { CommandSearchModal } from "./CommandSearchModal";

interface NavItemDef {
  route: NavRoute;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  badge?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeRoute,
    setActiveRoute,
    settings,
    resolvedMode,
    updateSettings,
    toggleTheme,
    backendStatus,
    documents,
    notes,
    cards,
    quizzes,
    revisionItems,
    quizAttempts,
  } = useStudy();

  const activePalette = getPaletteById(settings.palette);
  const modeDisplayLabel =
    settings.appearanceMode === "system"
      ? `${activePalette.name} · Auto (${resolvedMode === "dark" ? "Dark" : "Light"})`
      : `${activePalette.name} · ${resolvedMode === "dark" ? "Dark" : "Light"}`;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const reviewCardCount = cards.filter((c) => c.needsReview).length;
  const mistakeCount = quizAttempts.reduce((acc, a) => acc + a.incorrectQuestionIds.length, 0);
  const revisionTotal = revisionItems.length + reviewCardCount + notes.filter((n) => n.bookmarked).length + mistakeCount;

  const navItems: NavItemDef[] = [
    { route: "home", label: "Home", icon: Home },
    { route: "library", label: "My Library", icon: FolderOpen, badge: documents.length || undefined },
    { route: "workspace", label: "AI Workspace", icon: Sparkles },
    { route: "notes", label: "Smart Notes", icon: StickyNote, badge: notes.length || undefined },
    { route: "flashcards", label: "Flashcards", icon: Layers, badge: cards.length || undefined },
    { route: "quiz", label: "Quiz Studio", icon: HelpCircle, badge: quizzes.length || undefined },
    { route: "revision", label: "Revision Room", icon: BookOpen, badge: revisionTotal || undefined },
    { route: "settings", label: "Settings", icon: Settings },
  ];

  // Global keyboard shortcuts: Ctrl/Cmd+K for search, Ctrl/Cmd+\ for sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [settings.sidebarCollapsed, updateSettings]);

  const currentNav = navItems.find((item) => item.route === activeRoute);
  const isCollapsed = settings.sidebarCollapsed;
  const initials = settings.userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "S";

  const handleNavClick = (route: NavRoute) => {
    setActiveRoute(route);
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileOpen ? "open" : ""}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={`sidebar ${isCollapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <GraduationCap size={18} />
            </div>
            {!isCollapsed && (
              <div className="brand-text">
                <span className="brand-name">StudyMate</span>
                <span className="brand-tag">Learning Workspace</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn desktop-only"
            onClick={() => updateSettings({ sidebarCollapsed: !isCollapsed })}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar (Ctrl+\\)" : "Collapse sidebar (Ctrl+\\)"}
          >
            {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="sidebar-search-btn"
          onClick={() => setSearchOpen(true)}
          title="Search workspace (Ctrl+K)"
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Search size={15} />
            {!isCollapsed && <span>Quick search...</span>}
          </span>
          {!isCollapsed && <span className="kbd">Ctrl K</span>}
        </button>

        <nav className="sidebar-nav">
          {!isCollapsed && <div className="nav-section-label">Workspace</div>}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                className={`nav-item ${active ? "active" : ""}`}
                onClick={() => handleNavClick(item.route)}
                title={isCollapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                {!isCollapsed && <span style={{ flex: 1 }}>{item.label}</span>}
                {!isCollapsed && item.badge !== undefined && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!isCollapsed ? (
            <div className="profile-card">
              <div className="avatar" aria-hidden="true">
                {initials}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: "var(--text-sm)",
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {settings.userName || "Student"}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {modeDisplayLabel}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={toggleTheme}
                aria-label={resolvedMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
                title={resolvedMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
              >
                {resolvedMode === "light" ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="icon-btn"
              style={{ margin: "0 auto" }}
              onClick={toggleTheme}
              aria-label={resolvedMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
              title={resolvedMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
            >
              {resolvedMode === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          )}
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Compass size={16} style={{ color: "var(--accent-primary)" }} />
              <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>
                {currentNav?.label ?? "StudyMate"}
              </span>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setActiveRoute("settings")}
              title={backendStatus?.message || "Check backend connection"}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: backendStatus?.reachable
                    ? backendStatus.version === "v2"
                      ? "var(--status-success)"
                      : "var(--status-warning)"
                    : "var(--status-danger)",
                }}
              />
              <span className="desktop-only">
                {backendStatus?.reachable
                  ? backendStatus.version === "v2"
                    ? "AI Ready (v2)"
                    : "Render v1 Connected"
                  : "Backend Offline"}
              </span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={14} />
              <span className="desktop-only">Search</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={resolvedMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
              title={
                resolvedMode === "light"
                  ? "Switch to dark mode"
                  : "Switch to light mode"
              }
            >
              {resolvedMode === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          </div>
        </header>

        <main className="page-container" key={activeRoute}>
          {children}
        </main>
      </div>

      <CommandSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
