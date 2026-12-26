import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Trash2,
  Wrench,
} from 'lucide-react';
import { analyzeProblemError } from '../lib/api';
import { copyToClipboard, downloadTextFile, slugifyFilename } from '../lib/exporters';
import { createId } from '../lib/storage';
import type {
  AppSettings,
  ErrorIssue,
  ProjectRecord,
  TargetEnvironment,
} from '../types/models';
import VoiceInputButton from '../components/VoiceInputButton';

interface FixProblemViewProps {
  projects: ProjectRecord[];
  activeProjectId: string | null;
  standaloneIssues: ErrorIssue[];
  settings: AppSettings;
  prefilledProblem?: string;
  onConsumePrefill?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onIssueLogged: (projectId: string | null, issue: ErrorIssue) => void;
  onToggleIssueResolved: (projectId: string | null, issueId: string) => void;
}

export default function FixProblemView({
  projects,
  activeProjectId,
  standaloneIssues,
  settings,
  prefilledProblem,
  onConsumePrefill,
  onUpdateSettings,
  onIssueLogged,
  onToggleIssueResolved,
}: FixProblemViewProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(activeProjectId ?? '');
  const [targetEnv, setTargetEnv] = useState<TargetEnvironment>(settings.defaultEnvironment);
  const [problemDescription, setProblemDescription] = useState('');
  const [interimText, setInterimText] = useState('');
  const [logs, setLogs] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [screenshotBase64, setScreenshotBase64] = useState<string | undefined>(undefined);
  const [screenshotMimeType, setScreenshotMimeType] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestIssue, setLatestIssue] = useState<ErrorIssue | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (prefilledProblem) {
      setProblemDescription(prefilledProblem);
      onConsumePrefill?.();
    }
  }, [prefilledProblem, onConsumePrefill]);

  const linkedProject = projects.find((p) => p.id === selectedProjectId) ?? null;

  const allIssues = [
    ...(linkedProject ? linkedProject.issues : []),
    ...(!linkedProject ? standaloneIssues : []),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  function handleScreenshotChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a PNG, JPEG, or WebP screenshot.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setScreenshotPreview(dataUrl);
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setScreenshotBase64(base64);
      setScreenshotMimeType(file.type);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleAnalyze() {
    if (problemDescription.trim().length < 5) {
      setError('Please describe what went wrong (by typing or voice typing).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await analyzeProblemError({
        problemDescription: problemDescription.trim(),
        logs: logs.trim(),
        screenshotBase64,
        screenshotMimeType,
        project: linkedProject,
        targetEnvironment: linkedProject?.targetEnvironment ?? targetEnv,
        language: settings.language,
        model: settings.model,
        thinkingLevel: settings.thinkingLevel,
      });

      const issue: ErrorIssue = {
        id: createId('iss'),
        projectId: linkedProject?.id,
        summary: res.data.problemSummary,
        reportedProblem: problemDescription.trim(),
        logs: logs.trim(),
        hadScreenshot: Boolean(screenshotBase64),
        rootCauseAnalysis: res.data.rootCauseAnalysis,
        affectedComponents: res.data.affectedComponents,
        recommendedSolution: res.data.recommendedSolution,
        fixPrompt: res.data.fixPrompt,
        testingInstructions: res.data.testingInstructions,
        sideEffectsToWatch: res.data.sideEffectsToWatch,
        status: 'open',
        createdAt: new Date().toISOString(),
      };

      onIssueLogged(linkedProject?.id ?? null, issue);
      setLatestIssue(issue);
      setProblemDescription('');
      setLogs('');
      setScreenshotPreview(null);
      setScreenshotBase64(undefined);
      setScreenshotMimeType(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze the problem.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyFix(issue: ErrorIssue) {
    const ok = await copyToClipboard(issue.fixPrompt);
    if (ok) {
      setCopiedId(issue.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Fix Existing Problem</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Submit error messages, screenshots, logs, or wrong behavior — get a minimal, surgical fix prompt that protects existing working features.
        </p>
      </div>

      {error && <div className="banner-canva-error px-4 py-3 text-sm">{error}</div>}

      <div className="card-studio space-y-5 p-6 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fix-project" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Project Context (keeps fixes aligned)
            </label>
            <select
              id="fix-project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="input-studio h-10 w-full px-3 text-sm"
            >
              <option value="">Standalone (No linked project)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="fix-env" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
              Target Environment
            </label>
            <select
              id="fix-env"
              value={linkedProject?.targetEnvironment ?? targetEnv}
              disabled={Boolean(linkedProject)}
              onChange={(e) => setTargetEnv(e.target.value as TargetEnvironment)}
              className="input-studio h-10 w-full px-3 text-sm disabled:opacity-60"
            >
              <option value="Google AI Studio">Google AI Studio</option>
              <option value="Google Antigravity">Google Antigravity</option>
              <option value="Cursor / VS Code">Cursor / VS Code</option>
              <option value="Python / PySide6 Desktop">Python / PySide6 Desktop</option>
              <option value="Custom AI Coding Agent">Custom AI Coding Agent</option>
            </select>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="fix-problem-desc" className="text-sm font-semibold text-ink">
              What is broken or different from what you expected?
            </label>
            <VoiceInputButton
              voiceLanguage={settings.voiceLanguage}
              onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
              engine={settings.voiceEngine}
              onInterim={setInterimText}
              onTranscript={(spoken) =>
                setProblemDescription((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            id="fix-problem-desc"
            rows={4}
            value={problemDescription}
            onChange={(e) => setProblemDescription(e.target.value)}
            placeholder="Example: The login works, but after login the dashboard does not open... অথবা বাংলায় বলুন বা লিখুন কী সমস্যা হচ্ছে।"
            className="input-studio w-full p-3.5 text-sm"
          />
          {interimText && (
            <p className="mt-1 text-xs font-medium text-deep-teal italic">{interimText}</p>
          )}
        </div>

        <div>
          <label htmlFor="fix-logs" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
            Error Logs, Stack Trace, or Code Snippet (Optional)
          </label>
          <textarea
            id="fix-logs"
            rows={4}
            value={logs}
            onChange={(e) => setLogs(e.target.value)}
            placeholder="Paste console errors, API error responses, or affected code here..."
            className="input-studio w-full p-3.5 font-mono text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleScreenshotChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary-studio inline-flex h-9 items-center gap-2 px-4 text-xs font-medium"
            >
              <ImagePlus className="h-4 w-4 text-deep-teal" />
              <span>{screenshotPreview ? 'Replace Screenshot' : 'Attach Screenshot'}</span>
            </button>

            {screenshotPreview && (
              <div className="flex items-center gap-2">
                <img
                  src={screenshotPreview}
                  alt="Uploaded error screenshot preview"
                  className="h-9 w-14 rounded-lg border border-line object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setScreenshotPreview(null);
                    setScreenshotBase64(undefined);
                    setScreenshotMimeType(undefined);
                  }}
                  className="text-ink-muted hover:text-[#881B25]"
                  title="Remove screenshot"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={loading || problemDescription.trim().length < 5}
            onClick={handleAnalyze}
            className="btn-canva-gradient inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
            <span>{loading ? 'Analyzing Problem...' : 'Analyze & Generate Fix Prompt'}</span>
          </button>
        </div>
      </div>

      {/* Latest Generated Diagnosis & Fix Prompt */}
      {latestIssue && (
        <div className="card-studio-active space-y-5 p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald">Diagnosis Complete</p>
              <h2 className="mt-0.5 text-lg font-bold text-ink">{latestIssue.summary}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(`${slugifyFilename(latestIssue.summary)}-fix.txt`, latestIssue.fixPrompt)
                }
                className="btn-secondary-studio h-9 px-4 text-xs font-medium"
              >
                Export TXT
              </button>
              <button
                type="button"
                onClick={() => handleCopyFix(latestIssue)}
                className="btn-canva-gradient inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold"
              >
                {copiedId === latestIssue.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === latestIssue.id ? 'Copied' : 'Copy Fix Prompt'}</span>
              </button>
            </div>
          </div>

          <div className="grid gap-4 border-t border-line pt-4 text-xs sm:grid-cols-2">
            <div>
              <p className="font-bold text-ink">Root Cause Analysis</p>
              <p className="mt-1 leading-relaxed text-ink-secondary">{latestIssue.rootCauseAnalysis}</p>
            </div>
            <div>
              <p className="font-bold text-ink">Recommended Solution</p>
              <p className="mt-1 leading-relaxed text-ink-secondary">{latestIssue.recommendedSolution}</p>
            </div>
            <div>
              <p className="font-bold text-ink">Affected Components</p>
              <p className="mt-1 font-mono text-ink-muted">
                {latestIssue.affectedComponents.join(' · ')}
              </p>
            </div>
            <div>
              <p className="font-bold text-ink">Side Effects to Watch</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                {latestIssue.sideEffectsToWatch.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-ink">Copy-Ready Targeted Fix Prompt</p>
            <pre className="code-surface max-h-96 overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[13px] leading-relaxed">
              {latestIssue.fixPrompt}
            </pre>
          </div>

          <div className="border-t border-line pt-4 text-xs">
            <p className="font-bold text-ink">Testing Instructions</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-ink-secondary">
              {latestIssue.testingInstructions.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Logged Issues History */}
      {allIssues.length > 0 && (
        <div className="card-studio overflow-hidden">
          <div className="border-b border-line px-6 py-4">
            <h3 className="text-sm font-bold text-ink">
              Logged Issues ({allIssues.length})
            </h3>
          </div>
          <div className="divide-y divide-line">
            {allIssues.map((iss) => (
              <div key={iss.id} className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span
                      className={`font-semibold ${
                        iss.status === 'resolved' ? 'text-emerald' : 'text-deep-teal'
                      }`}
                    >
                      {iss.status === 'resolved' ? 'Resolved' : 'Open'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{new Date(iss.createdAt).toLocaleString()}</span>
                    {iss.hadScreenshot && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>With screenshot</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink">{iss.summary}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{iss.rootCauseAnalysis}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyFix(iss)}
                    className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
                  >
                    {copiedId === iss.id ? <Check className="h-3.5 w-3.5 text-emerald" /> : <Copy className="h-3.5 w-3.5 text-deep-teal" />}
                    <span>{copiedId === iss.id ? 'Copied' : 'Copy Fix'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleIssueResolved(linkedProject?.id ?? null, iss.id)}
                    className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                    <span>{iss.status === 'resolved' ? 'Reopen' : 'Mark Fixed'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
