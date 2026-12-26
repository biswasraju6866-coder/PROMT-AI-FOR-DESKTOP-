import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  analyzePhaseFeedback,
  generatePhasePrompt,
  refinePromptText,
} from '../lib/api';
import { createId } from '../lib/storage';
import type {
  AppSettings,
  DevelopmentPhase,
  GeneratedPrompt,
  PhaseFeedback,
  PhaseStatus,
  ProjectRecord,
  TargetEnvironment,
} from '../types/models';
import PromptViewer from '../components/PromptViewer';
import VoiceInputButton from '../components/VoiceInputButton';

interface WorkspaceViewProps {
  project: ProjectRecord | null;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProject: (updated: ProjectRecord) => void;
  onStartNewProject: () => void;
  onOpenFixForProblem: (prefill: string) => void;
}

const STATUS_LABEL: Record<PhaseStatus, { text: string; cls: string }> = {
  pending: { text: 'Pending', cls: 'text-ink-muted' },
  in_progress: { text: 'In Progress', cls: 'text-deep-teal font-semibold' },
  needs_fix: { text: 'Needs Fix', cls: 'text-[#881B25] font-semibold' },
  completed: { text: 'Completed', cls: 'text-emerald font-semibold' },
};

export default function WorkspaceView({
  project,
  settings,
  onUpdateSettings,
  onUpdateProject,
  onStartNewProject,
  onOpenFixForProblem,
}: WorkspaceViewProps) {
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(null);
  const [extraInstructions, setExtraInstructions] = useState('');
  const [targetEnv, setTargetEnv] = useState<TargetEnvironment>(
    project?.targetEnvironment ?? settings.defaultEnvironment
  );
  const [feedbackReport, setFeedbackReport] = useState('');
  const [feedbackInterim, setFeedbackInterim] = useState('');

  const [generating, setGenerating] = useState(false);
  const [refiningAction, setRefiningAction] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);

  useEffect(() => {
    if (!project) {
      setSelectedPhaseId(null);
      return;
    }
    setTargetEnv(project.targetEnvironment);
    const active =
      project.phases.find((p) => p.status !== 'completed') ?? project.phases[0] ?? null;
    setSelectedPhaseId(active?.id ?? null);
    setExplanation(null);
    setError(null);
  }, [project?.id]);

  if (!project) {
    return (
      <div className="card-studio-subtle mx-auto max-w-2xl border-dashed px-6 py-16 text-center">
        <h2 className="text-lg font-bold text-ink">No Active Project Selected</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Create a new project or pick an existing project from the Dashboard to generate phase-wise prompts.
        </p>
        <button
          type="button"
          onClick={onStartNewProject}
          className="btn-canva-gradient mt-6 inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold"
        >
          <span>Create New Project</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const phase: DevelopmentPhase | undefined =
    project.phases.find((p) => p.id === selectedPhaseId) ?? project.phases[0];

  const activePrompt: GeneratedPrompt | undefined = phase
    ? [...project.prompts]
        .reverse()
        .find((pr) => pr.id === phase.activePromptId || pr.phaseId === phase.id)
    : undefined;

  async function handleGeneratePrompt() {
    if (!project || !phase) return;
    setGenerating(true);
    setError(null);
    setExplanation(null);
    try {
      const res = await generatePhasePrompt({
        project,
        phase,
        targetEnvironment: targetEnv,
        extraInstructions: extraInstructions.trim(),
        language: settings.language,
        model: settings.model,
        thinkingLevel: settings.thinkingLevel,
      });

      const newPrompt: GeneratedPrompt = {
        id: createId('pr'),
        projectId: project.id,
        phaseId: phase.id,
        phaseNumber: phase.phaseNumber,
        phaseName: phase.name,
        kind: 'phase',
        title: res.data.promptTitle,
        text: res.data.promptText,
        summaryForUser: res.data.summaryForUser,
        targetEnvironment: targetEnv,
        qualityCheck: res.data.qualityCheck,
        estimatedFocusFiles: res.data.estimatedFocusFiles,
        createdAt: new Date().toISOString(),
      };

      const nextPhases = project.phases.map((p) =>
        p.id === phase.id
          ? {
              ...p,
              status: p.status === 'completed' ? 'completed' : ('in_progress' as PhaseStatus),
              activePromptId: newPrompt.id,
            }
          : p
      );

      onUpdateProject({
        ...project,
        targetEnvironment: targetEnv,
        phases: nextPhases,
        prompts: [...project.prompts, newPrompt],
        updatedAt: new Date().toISOString(),
      });
      setExtraInstructions('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate phase prompt.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleRefine(action: 'improve' | 'shorten' | 'explain' | 'regenerate') {
    if (!project || !phase || !activePrompt) return;
    setRefiningAction(action);
    setError(null);
    try {
      const res = await refinePromptText({
        action,
        promptText: activePrompt.text,
        projectSummary: project.summary,
        targetEnvironment: targetEnv,
        language: settings.language,
        model: settings.model,
      });

      if (action === 'explain') {
        setExplanation(res.result);
      } else {
        const refinedPrompt: GeneratedPrompt = {
          ...activePrompt,
          id: createId('pr'),
          kind: 'refined',
          title: `${activePrompt.title} (${action})`,
          text: res.result,
          createdAt: new Date().toISOString(),
        };
        const nextPhases = project.phases.map((p) =>
          p.id === phase.id ? { ...p, activePromptId: refinedPrompt.id } : p
        );
        onUpdateProject({
          ...project,
          phases: nextPhases,
          prompts: [...project.prompts, refinedPrompt],
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt refinement failed.');
    } finally {
      setRefiningAction(null);
    }
  }

  function markPhaseCompleted(phaseId: string) {
    if (!project) return;
    const nextPhases = project.phases.map((p) =>
      p.id === phaseId ? { ...p, status: 'completed' as PhaseStatus } : p
    );
    const allDone = nextPhases.every((p) => p.status === 'completed');
    const firstPending = nextPhases.find((p) => p.status === 'pending');
    const normalizedPhases = nextPhases.map((p) =>
      firstPending && p.id === firstPending.id ? { ...p, status: 'in_progress' as PhaseStatus } : p
    );

    onUpdateProject({
      ...project,
      status: allDone ? 'completed' : 'active',
      phases: normalizedPhases,
      updatedAt: new Date().toISOString(),
    });
    if (firstPending) {
      setSelectedPhaseId(firstPending.id);
    }
  }

  async function handleSubmitFeedback() {
    if (!project || !phase || feedbackReport.trim().length < 5) return;
    setEvaluating(true);
    setError(null);
    try {
      const res = await analyzePhaseFeedback({
        project,
        phase,
        userReport: feedbackReport.trim(),
        language: settings.language,
        model: settings.model,
      });

      const fb: PhaseFeedback = {
        id: createId('fb'),
        userReport: feedbackReport.trim(),
        outcome: res.data.outcome,
        analysis: res.data.analysis,
        verifiedCriteria: res.data.verifiedCriteria,
        missingOrBroken: res.data.missingOrBroken,
        recommendedNextStep: res.data.recommendedNextStep,
        correctivePrompt: res.data.correctivePrompt,
        createdAt: new Date().toISOString(),
      };

      const nextPrompts = [...project.prompts];
      let newActivePromptId = phase.activePromptId;

      if (res.data.correctivePrompt.trim()) {
        const fixPr: GeneratedPrompt = {
          id: createId('pr'),
          projectId: project.id,
          phaseId: phase.id,
          phaseNumber: phase.phaseNumber,
          phaseName: phase.name,
          kind: 'fix',
          title: `Phase ${String(phase.phaseNumber).padStart(2, '0')} Fix Prompt — ${phase.name}`,
          text: res.data.correctivePrompt,
          summaryForUser: res.data.recommendedNextStep,
          targetEnvironment: targetEnv,
          qualityCheck: [],
          estimatedFocusFiles: [],
          createdAt: new Date().toISOString(),
        };
        nextPrompts.push(fixPr);
        newActivePromptId = fixPr.id;
      }

      const nextPhases = project.phases.map((p) =>
        p.id === phase.id
          ? {
              ...p,
              status:
                res.data.outcome === 'completed'
                  ? ('completed' as PhaseStatus)
                  : ('needs_fix' as PhaseStatus),
              activePromptId: newActivePromptId,
              feedbackHistory: [...p.feedbackHistory, fb],
            }
          : p
      );

      const allDone = nextPhases.every((p) => p.status === 'completed');
      const nextPending =
        res.data.outcome === 'completed'
          ? nextPhases.find((p) => p.status === 'pending')
          : undefined;

      const updatedPhases = nextPhases.map((p) =>
        nextPending && p.id === nextPending.id ? { ...p, status: 'in_progress' as PhaseStatus } : p
      );

      const nextNotes = res.data.memoryUpdateNote
        ? `${project.customNotes ? project.customNotes + '\n' : ''}- [Phase ${phase.phaseNumber}] ${res.data.memoryUpdateNote}`
        : project.customNotes;

      onUpdateProject({
        ...project,
        status: allDone ? 'completed' : 'active',
        phases: updatedPhases,
        prompts: nextPrompts,
        customNotes: nextNotes,
        updatedAt: new Date().toISOString(),
      });
      setFeedbackReport('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze development feedback.');
    } finally {
      setEvaluating(false);
    }
  }

  const completedCount = project.phases.filter((p) => p.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-deep-teal">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {completedCount} of {project.phases.length} phases complete
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{project.name}</h1>
        </div>

        <select
          aria-label="Target coding environment"
          value={targetEnv}
          onChange={(e) => setTargetEnv(e.target.value as TargetEnvironment)}
          className="input-studio h-10 rounded-full px-4 text-xs font-medium text-ink-secondary"
        >
          <option value="Google AI Studio">Target: Google AI Studio</option>
          <option value="Google Antigravity">Target: Google Antigravity</option>
          <option value="Cursor / VS Code">Target: Cursor / VS Code</option>
          <option value="Python / PySide6 Desktop">Target: Python / PySide6 Desktop</option>
          <option value="Custom AI Coding Agent">Target: Custom Agent</option>
        </select>
      </div>

      {error && <div className="banner-canva-error px-4 py-3 text-sm">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Sequential Phase Navigator */}
        <div className="space-y-2.5 lg:col-span-4">
          <p className="px-1 text-xs font-bold text-ink-muted">Development Phases</p>
          <div className="card-studio divide-y divide-line overflow-hidden">
            {project.phases.map((ph) => {
              const selected = ph.id === phase?.id;
              const statusMeta = STATUS_LABEL[ph.status];
              return (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => {
                    setSelectedPhaseId(ph.id);
                    setExplanation(null);
                  }}
                  className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors ${
                    selected
                      ? 'bg-gradient-to-r from-[#00C4CC]/14 via-[#10B981]/10 to-transparent'
                      : 'hover:bg-white/18'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {ph.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald" />
                    ) : ph.status === 'needs_fix' ? (
                      <AlertTriangle className="h-4 w-4 text-[#881B25]" />
                    ) : ph.status === 'in_progress' ? (
                      <Play className="h-4 w-4 text-deep-teal" />
                    ) : (
                      <Circle className="h-4 w-4 text-ink-muted/60" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                        Phase {String(ph.phaseNumber).padStart(2, '0')}
                      </span>
                      <span className={`text-[11px] ${statusMeta.cls}`}>{statusMeta.text}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-ink">{ph.name}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Active Phase Details, Prompt Generator & Continuous Feedback Loop */}
        {phase && (
          <div className="space-y-6 lg:col-span-8">
            <div className="card-studio space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Phase {String(phase.phaseNumber).padStart(2, '0')} · {STATUS_LABEL[phase.status].text}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-ink">{phase.name}</h2>
                </div>
                {phase.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => onOpenFixForProblem(`Issue during Phase ${phase.phaseNumber} (${phase.name}): `)}
                    className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3.5 text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-deep-teal" />
                    <span>Report Bug</span>
                  </button>
                )}
              </div>

              <p className="text-sm leading-relaxed text-ink-secondary">{phase.objective}</p>

              <div className="grid gap-5 border-t border-line pt-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-bold text-ink">Tasks</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-ink-secondary">
                    {phase.tasks.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="font-bold text-ink">Expected Output</p>
                    <p className="mt-1 text-ink-secondary">{phase.expectedOutput}</p>
                  </div>
                  <div>
                    <p className="font-bold text-ink">Completion Criteria</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-muted">
                      {phase.completionCriteria.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-line pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="extra-inst" className="text-xs font-semibold text-ink-secondary">
                    Optional Instructions for This Prompt
                  </label>
                  <VoiceInputButton
                    voiceLanguage={settings.voiceLanguage}
                    engine={settings.voiceEngine}
                    showLangSelector={false}
                    compact
                    onTranscript={(spoken) =>
                      setExtraInstructions((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                    }
                  />
                </div>
                <input
                  id="extra-inst"
                  type="text"
                  value={extraInstructions}
                  onChange={(e) => setExtraInstructions(e.target.value)}
                  placeholder="e.g., Add Bengali labels, keep bundle lightweight, focus on mobile layout..."
                  className="input-studio h-10 w-full px-3.5 text-sm"
                />

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGeneratePrompt}
                    className="btn-canva-gradient inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold whitespace-nowrap shrink-0"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>
                      {generating
                        ? 'Building Validated Prompt...'
                        : activePrompt
                        ? 'Generate Fresh Phase Prompt'
                        : 'Generate Copy-Ready Prompt'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {activePrompt && (
              <PromptViewer
                prompt={activePrompt}
                onRefine={handleRefine}
                refiningAction={refiningAction}
                explanation={explanation}
                onMarkPhaseCompleted={() => markPhaseCompleted(phase.id)}
                phaseAlreadyCompleted={phase.status === 'completed'}
              />
            )}

            {/* Continuous Development Feedback Loop */}
            <div className="card-studio space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">
                    Submit Development Result (Feedback Loop)
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    After running the prompt in {targetEnv}, paste or speak the result here. Prompt Master AI verifies completion before moving forward.
                  </p>
                </div>
                <VoiceInputButton
                  voiceLanguage={settings.voiceLanguage}
                  onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
                  engine={settings.voiceEngine}
                  onInterim={setFeedbackInterim}
                  onTranscript={(spoken) =>
                    setFeedbackReport((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                  }
                />
              </div>

              <textarea
                rows={4}
                value={feedbackReport}
                onChange={(e) => setFeedbackReport(e.target.value)}
                placeholder="Example: Login works properly, but clicking Dashboard shows a blank screen... অথবা বাংলায় লিখুন/বলুন কী তৈরি হয়েছে আর কী সমস্যা হচ্ছে।"
                className="input-studio w-full p-3.5 text-sm"
              />
              {feedbackInterim && (
                <p className="text-xs font-medium text-deep-teal italic">{feedbackInterim}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-ink-muted">
                  Phases are never auto-completed until verified.
                </span>
                <button
                  type="button"
                  disabled={evaluating || feedbackReport.trim().length < 5}
                  onClick={handleSubmitFeedback}
                  className="btn-secondary-studio inline-flex h-9 items-center gap-2 px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {evaluating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                  ) : (
                    <Send className="h-3.5 w-3.5 text-deep-teal" />
                  )}
                  <span>{evaluating ? 'Analyzing Result...' : 'Analyze Result & Decide Next Step'}</span>
                </button>
              </div>

              {phase.feedbackHistory.length > 0 && (
                <div className="space-y-3 border-t border-line pt-4">
                  <h4 className="text-xs font-bold text-ink-muted">Feedback History</h4>
                  {[...phase.feedbackHistory].reverse().map((fb) => (
                    <div
                      key={fb.id}
                      className="glass-subsurface space-y-1.5 rounded-xl p-4 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-bold capitalize ${
                            fb.outcome === 'completed'
                              ? 'text-emerald'
                              : fb.outcome === 'needs_fix'
                              ? 'text-[#881B25]'
                              : 'text-deep-teal'
                          }`}
                        >
                          {fb.outcome.replace('_', ' ')}
                        </span>
                        <span className="text-ink-muted tabular-nums">
                          {new Date(fb.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-ink-secondary">{fb.analysis}</p>
                      <p className="text-ink-muted">Next step: {fb.recommendedNextStep}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
