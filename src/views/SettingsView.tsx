import { useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, Upload, Wifi } from 'lucide-react';
import { testAiConnection } from '../lib/api';
import { downloadTextFile, exportWorkspaceBackupJson } from '../lib/exporters';
import type {
  AppLanguage,
  AppSettings,
  GeminiModelOption,
  TargetEnvironment,
  ThinkingLevelOption,
  VoiceEngine,
  VoiceLanguage,
  WidgetCorner,
  WorkspaceStore,
} from '../types/models';

interface SettingsViewProps {
  store: WorkspaceStore;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRestoreBackup: (nextStore: WorkspaceStore) => void;
}

export default function SettingsView({
  store,
  onUpdateSettings,
  onRestoreBackup,
}: SettingsViewProps) {
  const { settings } = store;
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAiConnection(settings.model);
      const tokens = res.usage?.total_tokens;
      setTestResult({
        ok: true,
        message: `Connected to ${res.model} in ${res.elapsedMs}ms${
          typeof tokens === 'number' ? ` · ${tokens} tokens` : ''
        }.`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed.',
      });
    } finally {
      setTesting(false);
    }
  }

  function handleBackupAll() {
    const json = exportWorkspaceBackupJson(store);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`prompt-master-ai-backup-${stamp}.json`, json, 'application/json;charset=utf-8');
    setBackupMessage('Full workspace backup downloaded.');
  }

  function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate: WorkspaceStore = parsed.store ?? parsed;
        if (!Array.isArray(candidate.projects)) {
          throw new Error('Backup JSON does not contain a valid projects array.');
        }
        onRestoreBackup({
          projects: candidate.projects,
          standaloneIssues: Array.isArray(candidate.standaloneIssues) ? candidate.standaloneIssues : [],
          activeProjectId: candidate.activeProjectId ?? candidate.projects[0]?.id ?? null,
          settings: { ...settings, ...(candidate.settings ?? {}) },
        });
        setBackupMessage(`Restored ${candidate.projects.length} project(s) from backup.`);
      } catch (err) {
        setBackupMessage(err instanceof Error ? err.message : 'Invalid backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Configure AI model preferences, bilingual voice typing, floating corner widget behavior, and local backups.
        </p>
      </div>

      {/* AI Engine Configuration (server-side key handled automatically via Secrets) */}
      <section className="card-studio space-y-5 p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Gemini AI Engine</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Credentials are managed securely on the server via environment secrets.
            </p>
          </div>
          <button
            type="button"
            disabled={testing}
            onClick={handleTestConnection}
            className="btn-canva-gradient inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            <span>{testing ? 'Testing...' : 'Test Connection'}</span>
          </button>
        </div>

        {testResult && (
          <div
            className={`flex items-center gap-2 px-4 py-3 text-xs font-medium ${
              testResult.ok ? 'banner-canva-notice' : 'banner-canva-error'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-model" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Primary Model
            </label>
            <select
              id="set-model"
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as GeminiModelOption })}
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="gemini-helium">gemini-helium (Fast balanced architect)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Ultra-light & fast)</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Deeper synthesis)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-think" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Reasoning Depth (Thinking Level)
            </label>
            <select
              id="set-think"
              value={settings.thinkingLevel}
              onChange={(e) =>
                onUpdateSettings({ thinkingLevel: e.target.value as ThinkingLevelOption })
              }
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="minimal">Minimal (Fastest)</option>
              <option value="low">Low</option>
              <option value="medium">Medium (Recommended)</option>
              <option value="high">High (Deep error analysis)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-lang" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Guidance & Explanation Language
            </label>
            <select
              id="set-lang"
              value={settings.language}
              onChange={(e) => onUpdateSettings({ language: e.target.value as AppLanguage })}
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="en">English (understands Bengali input)</option>
              <option value="bn">বাংলা Explanations + English Coding Prompts</option>
              <option value="mixed">Mixed English & বাংলা</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-env" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Default Target Environment
            </label>
            <select
              id="set-env"
              value={settings.defaultEnvironment}
              onChange={(e) =>
                onUpdateSettings({ defaultEnvironment: e.target.value as TargetEnvironment })
              }
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="Google AI Studio">Google AI Studio</option>
              <option value="Google Antigravity">Google Antigravity</option>
              <option value="Cursor / VS Code">Cursor / VS Code</option>
              <option value="Python / PySide6 Desktop">Python / PySide6 Desktop</option>
              <option value="Custom AI Coding Agent">Custom AI Coding Agent</option>
            </select>
          </div>
        </div>
      </section>

      {/* Voice Typing Preferences */}
      <section className="card-studio space-y-4 p-6 sm:p-7">
        <div>
          <h2 className="text-base font-bold text-ink">Voice Typing Options</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Choose your default dictation language and transcription engine for every voice button across the app.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-voice-lang" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Default Dictation Language
            </label>
            <select
              id="set-voice-lang"
              value={settings.voiceLanguage}
              onChange={(e) =>
                onUpdateSettings({ voiceLanguage: e.target.value as VoiceLanguage })
              }
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="bn-BD">বাংলা — Bangladesh (bn-BD)</option>
              <option value="bn-IN">বাংলা — India (bn-IN)</option>
              <option value="en-US">English — US (en-US)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-voice-engine" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Transcription Engine
            </label>
            <select
              id="set-voice-engine"
              value={settings.voiceEngine}
              onChange={(e) => onUpdateSettings({ voiceEngine: e.target.value as VoiceEngine })}
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="auto">Auto (Live browser speech + Gemini fallback)</option>
              <option value="browser">Browser Live Speech (instant streaming)</option>
              <option value="gemini">Gemini Audio Transcription (record & transcribe)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Floating Corner Widget */}
      <section className="card-studio space-y-4 p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Floating Corner Assistant</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Stays pinned in any corner of your screen. Press <code className="font-mono font-semibold text-deep-teal">Ctrl+Shift+M</code> anytime to expand or minimize.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
            <input
              type="checkbox"
              checked={settings.widgetVisible}
              onChange={(e) => onUpdateSettings({ widgetVisible: e.target.checked })}
              className="h-4 w-4 rounded accent-[#10B981]"
            />
            <span>Show Floating Widget</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              { id: 'top-left', label: 'Top Left' },
              { id: 'top-right', label: 'Top Right' },
              { id: 'bottom-left', label: 'Bottom Left' },
              { id: 'bottom-right', label: 'Bottom Right' },
            ] as Array<{ id: WidgetCorner; label: string }>
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onUpdateSettings({ widgetCorner: c.id })}
              className={`h-10 rounded-full text-xs font-semibold transition-all ${
                settings.widgetCorner === c.id
                  ? 'btn-canva-gradient'
                  : 'btn-secondary-studio'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="card-studio space-y-4 p-6 sm:p-7">
        <div>
          <h2 className="text-base font-bold text-ink">Backup & Restore</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Export every project, phase, prompt history, and logged issue into a single portable JSON file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleBackupAll}
            className="btn-secondary-studio inline-flex h-10 items-center gap-2 px-5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Backup All Projects (.json)</span>
          </button>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="btn-secondary-studio inline-flex h-10 items-center gap-2 px-5 text-xs font-semibold"
          >
            <Upload className="h-3.5 w-3.5 text-deep-teal" />
            <span>Restore Backup</span>
          </button>
        </div>

        {backupMessage && (
          <p className="text-xs font-medium text-deep-teal">{backupMessage}</p>
        )}
      </section>
    </div>
  );
}
