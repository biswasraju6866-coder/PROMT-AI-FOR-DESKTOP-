import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  FolderOpen,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ProjectRecord } from '../types/models';
import {
  buildProjectContextMarkdown,
  downloadTextFile,
  slugifyFilename,
} from '../lib/exporters';

interface DashboardViewProps {
  projects: ProjectRecord[];
  standaloneIssuesCount: number;
  activeProjectId: string | null;
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
  onDuplicateProject: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectJson: (project: ProjectRecord) => void;
}

type StatusFilter = 'all' | 'active' | 'completed' | 'archived';
type SortOption = 'updated' | 'name' | 'progress';

export default function DashboardView({
  projects,
  standaloneIssuesCount,
  activeProjectId,
  onOpenProject,
  onNewProject,
  onDuplicateProject,
  onToggleArchive,
  onDeleteProject,
  onImportProjectJson,
}: DashboardViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const metrics = useMemo(() => {
    const active = projects.filter((p) => p.status === 'active').length;
    const completed = projects.filter((p) => p.status === 'completed').length;
    const pendingPhases = projects.reduce(
      (sum, p) => sum + p.phases.filter((ph) => ph.status !== 'completed').length,
      0
    );
    const totalPrompts = projects.reduce((sum, p) => sum + p.prompts.length, 0);
    const fixedIssues =
      projects.reduce(
        (sum, p) => sum + p.issues.filter((i) => i.status === 'resolved').length,
        0
      ) + standaloneIssuesCount;
    return { total: projects.length, active, completed, pendingPhases, totalPrompts, fixedIssues };
  }, [projects, standaloneIssuesCount]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.summary.toLowerCase().includes(q) ||
          p.targetEnvironment.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'progress') {
          const pa = a.phases.length
            ? a.phases.filter((x) => x.status === 'completed').length / a.phases.length
            : 0;
          const pb = b.phases.length
            ? b.phases.filter((x) => x.status === 'completed').length / b.phases.length
            : 0;
          return pb - pa;
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [projects, search, statusFilter, sortBy]);

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate: ProjectRecord | undefined = parsed.project ?? parsed;
        if (!candidate || !candidate.name || !Array.isArray(candidate.phases)) {
          throw new Error('Invalid project JSON format.');
        }
        onImportProjectJson(candidate);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to import JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Project Dashboard</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Manage isolated software and automation projects across every development phase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary-studio inline-flex h-10 items-center gap-2 px-4 text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 text-deep-teal" />
            <span>Import Project</span>
          </button>
          <button
            type="button"
            onClick={onNewProject}
            className="btn-canva-gradient inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="banner-canva-error px-4 py-3 text-sm">{importError}</div>
      )}

      {/* Clean Studio KPI Strip */}
      <div className="card-studio grid grid-cols-2 divide-y divide-line overflow-hidden sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0 lg:divide-x">
        {[
          { label: 'Total Projects', value: metrics.total },
          { label: 'Active', value: metrics.active },
          { label: 'Completed', value: metrics.completed },
          { label: 'Pending Phases', value: metrics.pendingPhases },
          { label: 'Generated Prompts', value: metrics.totalPrompts },
          { label: 'Fixed / Logged Issues', value: metrics.fixedIssues },
        ].map((stat) => (
          <div key={stat.label} className="px-5 py-5">
            <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-ink tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="input-studio h-10 w-64 rounded-full pl-10 pr-4 text-sm"
            />
          </div>

          <div className="glass-capsule inline-flex items-center gap-1 rounded-full p-1">
            {(['all', 'active', 'completed', 'archived'] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`h-8 rounded-full px-3.5 text-xs font-semibold capitalize whitespace-nowrap shrink-0 transition-all ${
                  statusFilter === status
                    ? 'bg-gradient-to-r from-[#00C4CC]/18 to-[#10B981]/18 text-deep-teal'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <select
          aria-label="Sort projects"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="input-studio h-10 rounded-full px-4 text-xs font-medium text-ink-secondary"
        >
          <option value="updated">Sort: Last Updated</option>
          <option value="name">Sort: Name</option>
          <option value="progress">Sort: Progress</option>
        </select>
      </div>

      {/* Project Grid */}
      {filtered.length === 0 ? (
        <div className="card-studio-subtle border-dashed px-6 py-16 text-center">
          <p className="text-base font-semibold text-ink">No matching projects found</p>
          <p className="mt-1.5 text-sm text-ink-muted">
            {projects.length === 0
              ? 'Describe your first software or automation idea (by typing or voice) to generate a complete phased blueprint.'
              : 'Try adjusting your search query or status filter.'}
          </p>
          <button
            type="button"
            onClick={onNewProject}
            className="btn-canva-gradient mt-6 inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((project) => {
            const doneCount = project.phases.filter((p) => p.status === 'completed').length;
            const totalPhases = project.phases.length;
            const percent = totalPhases ? Math.round((doneCount / totalPhases) * 100) : 0;
            const currentPhase = project.phases.find((p) => p.status !== 'completed');
            const isActive = project.id === activeProjectId;

            return (
              <div
                key={project.id}
                className={`flex flex-col transition-all duration-200 ${
                  isActive ? 'card-studio-active' : 'card-studio hover:-translate-y-0.5'
                }`}
              >
                <div className="flex-1 p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{project.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.targetEnvironment}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold capitalize ${
                        project.status === 'completed'
                          ? 'text-emerald'
                          : project.status === 'archived'
                          ? 'text-ink-muted'
                          : 'text-deep-teal'
                      }`}
                    >
                      {project.status}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-lg font-bold text-ink">{project.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-secondary">
                    {project.summary || project.originalIdea}
                  </p>

                  <div className="mt-6">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-ink-secondary">
                        {currentPhase
                          ? `Current: Phase ${String(currentPhase.phaseNumber).padStart(2, '0')} — ${currentPhase.name}`
                          : 'All development phases completed'}
                      </span>
                      <span className="font-mono font-semibold text-deep-teal tabular-nums shrink-0">
                        {doneCount}/{totalPhases} ({percent}%)
                      </span>
                    </div>
                    <div className="glass-track mt-2 h-2 w-full overflow-hidden rounded-full">
                      <div
                        className="progress-canva-fill h-full rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                    <span>Prompts: {project.prompts.length}</span>
                    <span>Issues: {project.issues.length}</span>
                    <span>Updated {new Date(project.updatedAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="btn-canva-gradient inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{currentPhase ? 'Continue Build' : 'Open Project'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Export context as Markdown"
                      onClick={() =>
                        downloadTextFile(
                          `${slugifyFilename(project.name)}-context.md`,
                          buildProjectContextMarkdown(project),
                          'text/markdown;charset=utf-8'
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/18 hover:text-deep-teal"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate project"
                      onClick={() => onDuplicateProject(project.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/18 hover:text-deep-teal"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={project.status === 'archived' ? 'Restore project' : 'Archive project'}
                      onClick={() => onToggleArchive(project.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/18 hover:text-deep-teal"
                    >
                      {project.status === 'archived' ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete project"
                      onClick={() => onDeleteProject(project.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[#fff5f5] hover:text-[#881B25]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
