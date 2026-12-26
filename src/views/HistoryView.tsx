import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import type { GeneratedPrompt, ProjectRecord } from '../types/models';
import { MAX_SAVED_PROMPTS } from '../lib/storage';
import {
  copyToClipboard,
  downloadTextFile,
  exportProjectPromptHistoryMarkdown,
  slugifyFilename,
} from '../lib/exporters';

interface HistoryViewProps {
  projects: ProjectRecord[];
  activeProjectId: string | null;
}

export default function HistoryView({ projects, activeProjectId }: HistoryViewProps) {
  const [scope, setScope] = useState<'active' | 'all'>(activeProjectId ? 'active' : 'all');
  const [kindFilter, setKindFilter] = useState<'all' | 'phase' | 'fix' | 'refined'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const entries = useMemo(() => {
    const source: Array<GeneratedPrompt & { projectName: string }> = [];
    const targetProjects = scope === 'active' && activeProject ? [activeProject] : projects;
    for (const p of targetProjects) {
      for (const pr of p.prompts) {
        source.push({ ...pr, projectName: p.name });
      }
    }
    const q = search.trim().toLowerCase();
    return source
      .filter((item) => {
        if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.text.toLowerCase().includes(q) ||
          item.projectName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [projects, activeProject, scope, kindFilter, search]);

  const selected = entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;

  async function handleCopy(item: GeneratedPrompt) {
    const ok = await copyToClipboard(item.text);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">Prompt History</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Only the last <span className="font-semibold text-deep-teal tabular-nums">{MAX_SAVED_PROMPTS}</span> prompts per project are saved — older prompts are automatically removed.
          </p>
        </div>

        {activeProject && activeProject.prompts.length > 0 && (
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `${slugifyFilename(activeProject.name)}-prompt-history.md`,
                exportProjectPromptHistoryMarkdown(activeProject),
                'text/markdown;charset=utf-8'
              )
            }
            className="btn-secondary-studio inline-flex h-9 items-center gap-1.5 px-4 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Export Active History (.md)</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts..."
            className="input-studio h-10 w-64 rounded-full pl-10 pr-4 text-sm"
          />
        </div>

        <div className="glass-capsule inline-flex rounded-full p-1">
          <button
            type="button"
            disabled={!activeProject}
            onClick={() => setScope('active')}
            className={`h-8 rounded-full px-3.5 text-xs font-semibold transition-all ${
              scope === 'active'
                ? 'bg-gradient-to-r from-[#00C4CC]/18 to-[#10B981]/18 text-deep-teal'
                : 'text-ink-muted hover:text-ink'
            } disabled:opacity-40`}
          >
            Active Project
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`h-8 rounded-full px-3.5 text-xs font-semibold transition-all ${
              scope === 'all'
                ? 'bg-gradient-to-r from-[#00C4CC]/18 to-[#10B981]/18 text-deep-teal'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            All Projects
          </button>
        </div>

        <select
          aria-label="Filter prompt type"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
          className="input-studio h-10 rounded-full px-4 text-xs font-medium text-ink-secondary"
        >
          <option value="all">All types</option>
          <option value="phase">Phase prompts</option>
          <option value="fix">Fix prompts</option>
          <option value="refined">Refined prompts</option>
        </select>

        <span className="ml-auto text-xs font-medium text-ink-muted tabular-nums">
          {scope === 'active' && activeProject
            ? `${activeProject.prompts.length} / ${MAX_SAVED_PROMPTS} saved`
            : `${entries.length} showing (max ${MAX_SAVED_PROMPTS} per project)`}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="card-studio-subtle border-dashed px-6 py-16 text-center text-sm text-ink-muted">
          No prompts recorded yet. Generate your first phase prompt inside the Workspace or analyze an error in Fix Problem.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="card-studio max-h-[600px] divide-y divide-line overflow-y-auto lg:col-span-4">
            {entries.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full px-4 py-4 text-left transition-colors ${
                  selected?.id === item.id
                    ? 'bg-gradient-to-r from-[#00C4CC]/14 via-[#10B981]/10 to-transparent'
                    : 'hover:bg-white/18'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span className="font-semibold capitalize text-deep-teal">{item.kind}</span>
                  <span className="tabular-nums">{new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-ink">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-ink-muted">{item.projectName}</p>
              </button>
            ))}
          </div>

          {selected && (
            <div className="card-studio space-y-4 p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="text-xs text-ink-muted">
                    {selected.projectName} · {selected.targetEnvironment} ·{' '}
                    {new Date(selected.createdAt).toLocaleString()}
                  </p>
                  <h2 className="mt-1 text-base font-bold text-ink">{selected.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(`${slugifyFilename(selected.title)}.txt`, selected.text)
                    }
                    className="btn-secondary-studio h-9 px-3.5 text-xs font-medium"
                  >
                    Export TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(selected)}
                    className="btn-canva-gradient inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                  >
                    {copiedId === selected.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === selected.id ? 'Copied' : 'Copy Prompt'}</span>
                  </button>
                </div>
              </div>

              <pre className="code-surface max-h-[500px] overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[13px] leading-relaxed">
                {selected.text}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
