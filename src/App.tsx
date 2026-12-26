import { useEffect, useState } from 'react';
import {
  Bug,
  Database,
  History,
  LayoutDashboard,
  Layers,
  Menu,
  Monitor,
  Plus,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import FloatingWidget from './components/FloatingWidget';
import {
  createId,
  loadWorkspaceStore,
  saveWorkspaceStore,
  trimPrompts,
} from './lib/storage';
import type {
  ActiveRoute,
  AppSettings,
  ErrorIssue,
  ProjectRecord,
  WorkspaceStore,
} from './types/models';
import DashboardView from './views/DashboardView';
import FixProblemView from './views/FixProblemView';
import HistoryView from './views/HistoryView';
import MemoryView from './views/MemoryView';
import NewProjectView from './views/NewProjectView';
import SettingsView from './views/SettingsView';
import WindowsBlueprintView from './views/WindowsBlueprintView';
import WorkspaceView from './views/WorkspaceView';

const NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-project', label: 'New Project', icon: Plus },
  { id: 'workspace', label: 'Workspace', icon: Layers },
  { id: 'fix-problem', label: 'Fix Problem', icon: Bug },
  { id: 'memory', label: 'Project Memory', icon: Database },
  { id: 'history', label: 'Prompt History', icon: History },
  { id: 'windows-blueprint', label: 'Windows .EXE Plan', icon: Monitor },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [store, setStore] = useState<WorkspaceStore>(() => loadWorkspaceStore());
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefilledIdea, setPrefilledIdea] = useState('');
  const [prefilledProblem, setPrefilledProblem] = useState('');

  useEffect(() => {
    saveWorkspaceStore(store);
  }, [store]);

  const activeProject =
    store.projects.find((p) => p.id === store.activeProjectId) ?? null;

  function updateSettings(patch: Partial<AppSettings>) {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }

  function updateProject(updated: ProjectRecord) {
    const normalized: ProjectRecord = {
      ...updated,
      rules: Array.isArray(updated.rules) ? updated.rules : [],
      defaultInstructions: updated.defaultInstructions ?? '',
      prompts: trimPrompts(updated.prompts),
    };
    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === normalized.id ? normalized : p)),
    }));
  }

  function handleProjectCreated(project: ProjectRecord) {
    setStore((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      activeProjectId: project.id,
    }));
    setRoute('workspace');
  }

  function handleOpenProject(id: string) {
    setStore((prev) => ({ ...prev, activeProjectId: id }));
    setRoute('workspace');
  }

  function handleDuplicateProject(id: string) {
    const src = store.projects.find((p) => p.id === id);
    if (!src) return;
    const now = new Date().toISOString();
    const copy: ProjectRecord = {
      ...src,
      id: createId('proj'),
      name: `${src.name} (Copy)`,
      rules: Array.isArray(src.rules) ? src.rules.map((r) => ({ ...r })) : [],
      defaultInstructions: src.defaultInstructions ?? '',
      prompts: trimPrompts(src.prompts),
      createdAt: now,
      updatedAt: now,
    };
    setStore((prev) => ({
      ...prev,
      projects: [copy, ...prev.projects],
    }));
  }

  function handleToggleArchive(id: string) {
    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id
          ? {
              ...p,
              status: p.status === 'archived' ? 'active' : 'archived',
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  }

  function handleDeleteProject(id: string) {
    setStore((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== id);
      return {
        ...prev,
        projects: remaining,
        activeProjectId:
          prev.activeProjectId === id ? remaining[0]?.id ?? null : prev.activeProjectId,
      };
    });
  }

  function handleImportProjectJson(project: ProjectRecord) {
    const now = new Date().toISOString();
    const imported: ProjectRecord = {
      ...project,
      id: createId('proj'),
      rules: Array.isArray(project.rules) ? project.rules : [],
      defaultInstructions:
        typeof project.defaultInstructions === 'string' ? project.defaultInstructions : '',
      prompts: trimPrompts(Array.isArray(project.prompts) ? project.prompts : []),
      updatedAt: now,
    };
    setStore((prev) => ({
      ...prev,
      projects: [imported, ...prev.projects],
      activeProjectId: imported.id,
    }));
    setRoute('workspace');
  }

  function handleIssueLogged(projectId: string | null, issue: ErrorIssue) {
    if (projectId) {
      setStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                issues: [issue, ...p.issues],
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
    } else {
      setStore((prev) => ({
        ...prev,
        standaloneIssues: [issue, ...prev.standaloneIssues],
      }));
    }
  }

  function handleToggleIssueResolved(projectId: string | null, issueId: string) {
    if (projectId) {
      setStore((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                issues: p.issues.map((i) =>
                  i.id === issueId
                    ? { ...i, status: i.status === 'resolved' ? 'open' : 'resolved' }
                    : i
                ),
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
    } else {
      setStore((prev) => ({
        ...prev,
        standaloneIssues: prev.standaloneIssues.map((i) =>
          i.id === issueId
            ? { ...i, status: i.status === 'resolved' ? 'open' : 'resolved' }
            : i
        ),
      }));
    }
  }

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === route)?.label ?? 'Dashboard';

  function navigateTo(next: ActiveRoute) {
    setRoute(next);
    setMobileMenuOpen(false);
  }

  return (
    <div className="flex min-h-screen text-ink">
      {/* Desktop Sidebar */}
      <aside className="glass-sidebar hidden w-64 shrink-0 flex-col lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/55 px-5">
          <div className="brand-canva-mark flex h-9 w-9 items-center justify-center rounded-xl text-white">
            <Terminal className="h-4 w-4" />
          </div>
          <span className="font-display text-sm font-bold tracking-tight text-ink whitespace-nowrap">
            Prompt Master AI
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'glass-capsule text-deep-teal font-semibold'
                    : 'text-ink-muted hover:bg-white/18 hover:text-ink'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {activeProject && (
          <div className="glass-subsurface m-3 rounded-2xl p-4">
            <p className="text-[11px] font-medium text-ink-muted">Active Project</p>
            <p className="mt-1 truncate text-xs font-semibold text-ink">
              {activeProject.name}
            </p>
            <div className="glass-track mt-2.5 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className="progress-canva-fill h-full rounded-full transition-all duration-300"
                style={{
                  width: `${
                    activeProject.phases.length
                      ? Math.round(
                          (activeProject.phases.filter((p) => p.status === 'completed').length /
                            activeProject.phases.length) *
                            100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
              {activeProject.phases.filter((p) => p.status === 'completed').length} /{' '}
              {activeProject.phases.length} phases done
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#08201E]/10 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="glass-panel relative z-10 flex w-68 flex-col border-y-0 border-l-0 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/55 px-4">
              <div className="flex items-center gap-2.5">
                <div className="brand-canva-mark flex h-8 w-8 items-center justify-center rounded-xl text-white">
                  <Terminal className="h-4 w-4" />
                </div>
                <span className="font-display text-sm font-bold text-ink">
                  Prompt Master AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-white/18 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'glass-capsule text-deep-teal font-semibold'
                        : 'text-ink-muted hover:bg-white/18 hover:text-ink'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-emerald' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="glass-capsule flex h-9 w-9 items-center justify-center rounded-xl text-ink-secondary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-ink-muted sm:inline whitespace-nowrap">
                Prompt Master AI
              </span>
              <span className="hidden text-ink-muted/60 sm:inline">/</span>
              <span className="truncate font-semibold text-ink whitespace-nowrap">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {store.projects.length > 0 && route !== 'dashboard' && route !== 'new-project' && (
              <select
                aria-label="Switch active project"
                value={store.activeProjectId ?? ''}
                onChange={(e) =>
                  setStore((prev) => ({ ...prev, activeProjectId: e.target.value || null }))
                }
                className="input-studio hidden h-9 max-w-[220px] rounded-full px-3 text-xs font-medium text-ink-secondary md:block"
              >
                {store.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => navigateTo('new-project')}
              className="btn-canva-gradient inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Project</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {route === 'dashboard' && (
            <DashboardView
              projects={store.projects}
              standaloneIssuesCount={store.standaloneIssues.length}
              activeProjectId={store.activeProjectId}
              onOpenProject={handleOpenProject}
              onNewProject={() => navigateTo('new-project')}
              onDuplicateProject={handleDuplicateProject}
              onToggleArchive={handleToggleArchive}
              onDeleteProject={handleDeleteProject}
              onImportProjectJson={handleImportProjectJson}
            />
          )}

          {route === 'new-project' && (
            <NewProjectView
              settings={store.settings}
              prefilledIdea={prefilledIdea}
              onConsumePrefill={() => setPrefilledIdea('')}
              onUpdateSettings={updateSettings}
              onProjectCreated={handleProjectCreated}
            />
          )}

          {route === 'workspace' && (
            <WorkspaceView
              project={activeProject}
              settings={store.settings}
              onUpdateSettings={updateSettings}
              onUpdateProject={updateProject}
              onStartNewProject={() => navigateTo('new-project')}
              onOpenFixForProblem={(text) => {
                setPrefilledProblem(text);
                navigateTo('fix-problem');
              }}
            />
          )}

          {route === 'fix-problem' && (
            <FixProblemView
              projects={store.projects}
              activeProjectId={store.activeProjectId}
              standaloneIssues={store.standaloneIssues}
              settings={store.settings}
              prefilledProblem={prefilledProblem}
              onConsumePrefill={() => setPrefilledProblem('')}
              onUpdateSettings={updateSettings}
              onIssueLogged={handleIssueLogged}
              onToggleIssueResolved={handleToggleIssueResolved}
            />
          )}

          {route === 'memory' && (
            <MemoryView
              project={activeProject}
              settings={store.settings}
              onUpdateSettings={updateSettings}
              onUpdateProject={updateProject}
            />
          )}

          {route === 'history' && (
            <HistoryView
              projects={store.projects}
              activeProjectId={store.activeProjectId}
            />
          )}

          {route === 'windows-blueprint' && <WindowsBlueprintView />}

          {route === 'settings' && (
            <SettingsView
              store={store}
              onUpdateSettings={updateSettings}
              onRestoreBackup={(next) => setStore(next)}
            />
          )}
        </main>
      </div>

      {/* Draggable Floating Corner Mini-Widget */}
      <FloatingWidget
        settings={store.settings}
        activeProject={activeProject}
        onUpdateSettings={updateSettings}
        onNavigate={navigateTo}
        onQuickIdeaSubmit={(ideaText) => {
          setPrefilledIdea(ideaText);
          navigateTo('new-project');
        }}
        onQuickProblemSubmit={(problemText) => {
          setPrefilledProblem(problemText);
          navigateTo('fix-problem');
        }}
      />
    </div>
  );
}
