import { useEffect, useState } from 'react';
import { Download, Save } from 'lucide-react';
import {
  buildProjectContextMarkdown,
  downloadTextFile,
  slugifyFilename,
} from '../lib/exporters';
import type { AppSettings, ProjectRecord } from '../types/models';
import ProjectRulesPanel from '../components/ProjectRulesPanel';
import VoiceInputButton from '../components/VoiceInputButton';

interface MemoryViewProps {
  project: ProjectRecord | null;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProject: (updated: ProjectRecord) => void;
}

export default function MemoryView({
  project,
  settings,
  onUpdateSettings,
  onUpdateProject,
}: MemoryViewProps) {
  const [architectureOverview, setArchitectureOverview] = useState('');
  const [folderStructure, setFolderStructure] = useState('');
  const [databaseNotes, setDatabaseNotes] = useState('');
  const [decisionsText, setDecisionsText] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [defaultInstructions, setDefaultInstructions] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!project) return;
    setArchitectureOverview(project.architectureOverview);
    setFolderStructure(project.folderStructure);
    setDatabaseNotes(project.databaseSchemaNotes);
    setDecisionsText(project.decisions.join('\n'));
    setCustomNotes(project.customNotes);
    setDefaultInstructions(project.defaultInstructions ?? '');
    setSavedNotice(false);
  }, [project?.id]);

  if (!project) {
    return (
      <div className="card-studio-subtle border-dashed px-6 py-16 text-center text-sm text-ink-muted">
        Select a project from the Dashboard to inspect and edit its isolated memory document.
      </div>
    );
  }

  function handleSave() {
    if (!project) return;
    onUpdateProject({
      ...project,
      architectureOverview: architectureOverview.trim(),
      folderStructure,
      databaseSchemaNotes: databaseNotes.trim(),
      decisions: decisionsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      customNotes: customNotes.trim(),
      defaultInstructions: defaultInstructions.trim(),
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  }

  function handleExportMarkdown() {
    if (!project) return;
    downloadTextFile(
      `${slugifyFilename(project.name)}-context.md`,
      buildProjectContextMarkdown(project),
      'text/markdown;charset=utf-8'
    );
  }

  function handleExportJson() {
    if (!project) return;
    downloadTextFile(
      `${slugifyFilename(project.name)}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), project }, null, 2),
      'application/json;charset=utf-8'
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-deep-teal">Isolated Project Memory</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{project.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="btn-secondary-studio inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Export Context (.md)</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="btn-secondary-studio inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn-canva-gradient inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savedNotice ? 'Saved' : 'Save Memory'}</span>
          </button>
        </div>
      </div>

      <div className="card-studio p-6 sm:p-7">
        <ProjectRulesPanel
          rules={project.rules ?? []}
          defaultInstructions={defaultInstructions}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onChangeRules={(nextRules) =>
            onUpdateProject({
              ...project,
              rules: nextRules,
              updatedAt: new Date().toISOString(),
            })
          }
          onChangeDefaultInstructions={(text) => {
            setDefaultInstructions(text);
            onUpdateProject({
              ...project,
              defaultInstructions: text,
              updatedAt: new Date().toISOString(),
            });
          }}
        />
      </div>

      <div className="card-studio space-y-5 p-6 sm:p-7">
        <div>
          <h2 className="text-xs font-bold text-ink-muted">Original Idea (Immutable Seed)</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{project.originalIdea}</p>
        </div>

        <div className="border-t border-line pt-5">
          <label htmlFor="mem-arch" className="mb-1.5 block text-xs font-bold text-ink">
            Architecture Overview
          </label>
          <textarea
            id="mem-arch"
            rows={4}
            value={architectureOverview}
            onChange={(e) => setArchitectureOverview(e.target.value)}
            className="input-studio w-full p-3.5 text-sm"
          />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <label htmlFor="mem-folder" className="mb-1.5 block text-xs font-bold text-ink">
              Project Folder Structure
            </label>
            <textarea
              id="mem-folder"
              rows={7}
              value={folderStructure}
              onChange={(e) => setFolderStructure(e.target.value)}
              className="input-studio w-full p-3.5 font-mono text-xs"
            />
          </div>

          <div>
            <label htmlFor="mem-db" className="mb-1.5 block text-xs font-bold text-ink">
              Database Schema Notes
            </label>
            <textarea
              id="mem-db"
              rows={7}
              value={databaseNotes}
              onChange={(e) => setDatabaseNotes(e.target.value)}
              className="input-studio w-full p-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="mem-decisions" className="mb-1.5 block text-xs font-bold text-ink">
            Important Architectural Decisions (one per line)
          </label>
          <textarea
            id="mem-decisions"
            rows={4}
            value={decisionsText}
            onChange={(e) => setDecisionsText(e.target.value)}
            className="input-studio w-full p-3.5 text-sm"
          />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="mem-notes" className="text-xs font-bold text-ink">
              Ongoing Notes & Modifications
            </label>
            <VoiceInputButton
              voiceLanguage={settings.voiceLanguage}
              onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
              engine={settings.voiceEngine}
              onTranscript={(spoken) =>
                setCustomNotes((prev) => (prev.trim() ? `${prev.trim()}\n- ${spoken}` : `- ${spoken}`))
              }
            />
          </div>
          <textarea
            id="mem-notes"
            rows={5}
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="Record changes, constraints, or decisions made during development..."
            className="input-studio w-full p-3.5 text-sm"
          />
        </div>
      </div>

      {/* Live Preview of Project Context Document */}
      <div className="card-studio p-6 sm:p-7">
        <h3 className="text-sm font-bold text-ink">Live Context Document Preview</h3>
        <p className="mt-1 text-xs text-ink-muted">
          Retrieved automatically before generating every prompt so context never mixes across projects.
        </p>
        <pre className="code-surface mt-3 max-h-80 overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed">
          {buildProjectContextMarkdown(project)}
        </pre>
      </div>
    </div>
  );
}
