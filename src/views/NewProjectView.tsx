import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { analyzeProjectIdea, generateProjectPlan } from '../lib/api';
import { createId } from '../lib/storage';
import type {
  AnalysisResponse,
  AppSettings,
  PlanResponse,
  ProjectRecord,
  ProjectRule,
  TargetEnvironment,
} from '../types/models';
import VoiceInputButton from '../components/VoiceInputButton';

interface NewProjectViewProps {
  settings: AppSettings;
  prefilledIdea?: string;
  onConsumePrefill?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onProjectCreated: (project: ProjectRecord) => void;
}

const TARGET_ENVS: TargetEnvironment[] = [
  'Google AI Studio',
  'Google Antigravity',
  'Cursor / VS Code',
  'Python / PySide6 Desktop',
  'Custom AI Coding Agent',
];

const STARTER_IDEAS = [
  {
    label: 'WhatsApp Business Automation',
    text: 'Build a WhatsApp customer auto-reply and lead tracking automation dashboard with Google Sheets sync, follow-up reminders, and daily sales summary.',
  },
  {
    label: 'AI Inventory & Billing System',
    text: 'Create a simple shop billing, stock alert, and invoice PDF application for a small retail business with daily profit reporting.',
  },
  {
    label: 'Bengali Voice Task Assistant',
    text: 'একটা বাংলা ও ইংরেজি ভয়েস টাস্ক ম্যানেজার এবং রিমাইন্ডার অ্যাপ বানাতে চাই যেখানে আমি কথা বলে কাজ লিখে রাখতে পারবো এবং প্রতিদিন রিপোর্ট দেখতে পারবো।',
  },
  {
    label: 'Client CRM & Proposal Portal',
    text: 'Build a freelance agency CRM with lead pipeline stages, client notes, proposal generator, invoice tracking, and automated follow-up tasks.',
  },
];

export default function NewProjectView({
  settings,
  prefilledIdea,
  onConsumePrefill,
  onUpdateSettings,
  onProjectCreated,
}: NewProjectViewProps) {
  const [step, setStep] = useState<'idea' | 'clarify' | 'plan'>('idea');
  const [idea, setIdea] = useState('');
  const [initialRulesText, setInitialRulesText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [targetEnvironment, setTargetEnvironment] = useState<TargetEnvironment>(
    settings.defaultEnvironment
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState<PlanResponse | null>(null);

  useEffect(() => {
    if (prefilledIdea) {
      setIdea(prefilledIdea);
      onConsumePrefill?.();
    }
  }, [prefilledIdea, onConsumePrefill]);

  async function handleAnalyze() {
    if (idea.trim().length < 6) {
      setError('Please describe your idea (by typing or voice) before analyzing.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await analyzeProjectIdea({
        idea: idea.trim(),
        language: settings.language,
        model: settings.model,
        thinkingLevel: settings.thinkingLevel,
      });
      setAnalysis(res.data);
      const initialAnswers: Record<string, string> = {};
      for (const q of res.data.clarificationQuestions) {
        initialAnswers[q.id] = '';
      }
      setAnswers(initialAnswers);
      setStep('clarify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze project idea.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGeneratePlan() {
    if (!analysis) return;
    setLoading(true);
    setError(null);
    try {
      const clarificationAnswers = analysis.clarificationQuestions
        .map((q) => ({ question: q.question, answer: (answers[q.id] ?? '').trim() }))
        .filter((a) => a.answer.length > 0);

      const res = await generateProjectPlan({
        projectName: analysis.projectName,
        idea: idea.trim(),
        requirements: analysis.requirements,
        clarificationAnswers,
        targetEnvironment,
        language: settings.language,
        model: settings.model,
        thinkingLevel: settings.thinkingLevel,
      });
      setPlan(res.data);
      setStep('plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate architecture plan.');
    } finally {
      setLoading(false);
    }
  }

  function handleSaveProject() {
    if (!analysis || !plan) return;
    const now = new Date().toISOString();
    const parsedRules: ProjectRule[] = initialRulesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({
        id: createId('rule'),
        text,
        enabled: true,
        category: 'rule',
        createdAt: now,
      }));

    const project: ProjectRecord = {
      id: createId('proj'),
      name: analysis.projectName,
      category: analysis.category,
      originalIdea: idea.trim(),
      summary: analysis.summary,
      targetEnvironment,
      status: 'active',
      requirements: analysis.requirements,
      clarificationQuestions: analysis.clarificationQuestions.map((q) => ({
        ...q,
        answer: answers[q.id] ?? '',
      })),
      architectureOverview: plan.architectureOverview,
      selectedTechStack: plan.selectedTechStack,
      folderStructure: plan.folderStructure,
      databaseSchemaNotes: plan.databaseSchemaNotes,
      mvpScope: plan.mvpScope,
      decisions: plan.decisions,
      keyRisks: analysis.keyRisks,
      customNotes: '',
      rules: parsedRules,
      defaultInstructions: '',
      phases: plan.phases.map((p, idx) => ({
        id: createId('phase'),
        phaseNumber: p.phaseNumber || idx + 1,
        name: p.name,
        objective: p.objective,
        tasks: p.tasks,
        expectedOutput: p.expectedOutput,
        dependencies: p.dependencies,
        completionCriteria: p.completionCriteria,
        potentialRisks: p.potentialRisks,
        status: idx === 0 ? 'in_progress' : 'pending',
        feedbackHistory: [],
      })),
      prompts: [],
      issues: [],
      createdAt: now,
      updatedAt: now,
    };
    onProjectCreated(project);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">New Project Architect</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Describe any software or automation idea in English or বাংলা — type or use voice dictation.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className={step === 'idea' ? 'font-bold text-deep-teal' : ''}>1. Idea</span>
          <span>/</span>
          <span className={step === 'clarify' ? 'font-bold text-deep-teal' : ''}>2. Clarify</span>
          <span>/</span>
          <span className={step === 'plan' ? 'font-bold text-deep-teal' : ''}>3. Phased Plan</span>
        </div>
      </div>

      {error && <div className="banner-canva-error px-4 py-3 text-sm">{error}</div>}

      {step === 'idea' && (
        <div className="card-studio space-y-6 p-6 sm:p-7">
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="idea-textarea" className="text-sm font-semibold text-ink">
                Your Project Idea
              </label>
              <VoiceInputButton
                voiceLanguage={settings.voiceLanguage}
                onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
                engine={settings.voiceEngine}
                onInterim={setInterimText}
                onTranscript={(spoken) =>
                  setIdea((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>

            <textarea
              id="idea-textarea"
              rows={7}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="Example: I want to build a WhatsApp lead automation tool... অথবা বাংলায় বলুন বা লিখুন আপনি কী সফটওয়্যার বা অটোমেশন বানাতে চান।"
              className="input-studio w-full p-4 text-sm leading-relaxed"
            />
            {interimText && (
              <p className="mt-1.5 text-xs font-medium text-deep-teal italic">
                Listening: {interimText}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="target-env" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
                Target AI Coding Environment
              </label>
              <select
                id="target-env"
                value={targetEnvironment}
                onChange={(e) => setTargetEnvironment(e.target.value as TargetEnvironment)}
                className="input-studio h-10 w-full px-3 text-sm"
              >
                {TARGET_ENVS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="response-lang" className="mb-1.5 block text-xs font-semibold text-ink-secondary">
                Guidance Language
              </label>
              <select
                id="response-lang"
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as AppSettings['language'] })
                }
                className="input-studio h-10 w-full px-3 text-sm"
              >
                <option value="en">English (understands Bengali input)</option>
                <option value="bn">বাংলা Explanations + English Prompts</option>
                <option value="mixed">Mixed English & Bengali</option>
              </select>
            </div>
          </div>

          <div className="border-t border-line pt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="initial-rules" className="text-xs font-semibold text-ink-secondary">
                Optional Project Rules & Standing Instructions (one per line)
              </label>
              <VoiceInputButton
                voiceLanguage={settings.voiceLanguage}
                engine={settings.voiceEngine}
                showLangSelector={false}
                compact
                onTranscript={(spoken) =>
                  setInitialRulesText((prev) =>
                    prev.trim() ? `${prev.trim()}\n${spoken}` : spoken
                  )
                }
              />
            </div>
            <textarea
              id="initial-rules"
              rows={3}
              value={initialRulesText}
              onChange={(e) => setInitialRulesText(e.target.value)}
              placeholder="e.g., Always use Bengali UI labels&#10;Never remove existing features&#10;Keep prompts modular and ready for multiple runs"
              className="input-studio w-full p-3.5 text-xs leading-relaxed"
            />
          </div>

          <div className="border-t border-line pt-5">
            <p className="mb-2.5 text-xs font-medium text-ink-muted">Quick Example Ideas</p>
            <div className="flex flex-wrap gap-2">
              {STARTER_IDEAS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setIdea(preset.text)}
                  className="btn-secondary-studio px-3.5 py-1.5 text-xs font-medium"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={loading || idea.trim().length < 6}
              onClick={handleAnalyze}
              className="btn-canva-gradient inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>{loading ? 'Analyzing Idea...' : 'Analyze Requirements'}</span>
            </button>
          </div>
        </div>
      )}

      {step === 'clarify' && analysis && (
        <div className="space-y-6">
          <div className="card-studio p-6 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span className="font-medium text-deep-teal">{analysis.category}</span>
              <span aria-hidden="true">·</span>
              <span>{targetEnvironment}</span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold text-ink">{analysis.projectName}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{analysis.summary}</p>

            <div className="mt-5 grid gap-4 border-t border-line pt-5 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="font-semibold text-ink">Objective</p>
                <p className="mt-1 text-ink-muted">{analysis.requirements.objective}</p>
              </div>
              <div>
                <p className="font-semibold text-ink">Target Users</p>
                <p className="mt-1 text-ink-muted">{analysis.requirements.targetUsers}</p>
              </div>
              <div>
                <p className="font-semibold text-ink">Recommended Stack</p>
                <p className="mt-1 text-ink-muted">{analysis.recommendedStack.join(', ')}</p>
              </div>
              <div>
                <p className="font-semibold text-ink">Frontend & Backend</p>
                <p className="mt-1 text-ink-muted">
                  {analysis.requirements.frontendRequirements} / {analysis.requirements.backendRequirements}
                </p>
              </div>
              <div>
                <p className="font-semibold text-ink">Database & APIs</p>
                <p className="mt-1 text-ink-muted">
                  {analysis.requirements.databaseRequirements} / {analysis.requirements.apiRequirements}
                </p>
              </div>
              <div>
                <p className="font-semibold text-ink">Auth & Security</p>
                <p className="mt-1 text-ink-muted">
                  {analysis.requirements.authRequirements} / {analysis.requirements.securityRequirements}
                </p>
              </div>
            </div>
          </div>

          {analysis.clarificationQuestions.length > 0 && (
            <div className="card-studio space-y-5 p-6 sm:p-7">
              <div>
                <h3 className="text-base font-bold text-ink">Quick Clarification Questions</h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Answer any questions below (click a suggestion, type, or use voice typing) to tighten the architecture.
                </p>
              </div>

              {analysis.clarificationQuestions.map((q, idx) => (
                <div key={q.id} className="space-y-2.5 border-b border-line pb-5 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {idx + 1}. {q.question}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{q.whyItMatters}</p>
                    </div>
                    <VoiceInputButton
                      voiceLanguage={settings.voiceLanguage}
                      engine={settings.voiceEngine}
                      showLangSelector={false}
                      compact
                      onTranscript={(spoken) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: prev[q.id]?.trim() ? `${prev[q.id].trim()} ${spoken}` : spoken,
                        }))
                      }
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {q.suggestedOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                          answers[q.id] === opt
                            ? 'btn-canva-gradient'
                            : 'btn-secondary-studio'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={answers[q.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Or type your own answer..."
                    className="input-studio h-10 w-full px-3.5 text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep('idea')}
              className="btn-secondary-studio inline-flex h-10 items-center gap-2 px-5 text-sm font-medium"
            >
              <ArrowLeft className="h-4 w-4 text-deep-teal" />
              <span>Edit Idea</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleGeneratePlan}
              className="btn-canva-gradient inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              <span>{loading ? 'Designing Architecture & Phases...' : 'Generate Phased Roadmap'}</span>
            </button>
          </div>
        </div>
      )}

      {step === 'plan' && analysis && plan && (
        <div className="space-y-6">
          <div className="card-studio space-y-5 p-6 sm:p-7">
            <div>
              <h2 className="text-xl font-bold text-ink">{analysis.projectName}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                {plan.architectureOverview}
              </p>
            </div>

            <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <h4 className="text-xs font-bold text-ink">Selected Technology Stack</h4>
                <p className="mt-1 text-xs text-ink-muted">{plan.selectedTechStack.join(' · ')}</p>
                <h4 className="mt-4 text-xs font-bold text-ink">Database Notes</h4>
                <p className="mt-1 text-xs text-ink-muted">{plan.databaseSchemaNotes}</p>
              </div>
              <div>
                <h4 className="text-xs font-bold text-ink">Proposed Structure</h4>
                <pre className="code-surface mt-1.5 max-h-44 overflow-auto p-3.5 font-mono text-[11px]">
                  {plan.folderStructure}
                </pre>
              </div>
            </div>
          </div>

          <div className="card-studio overflow-hidden">
            <div className="border-b border-line px-6 py-4">
              <h3 className="text-base font-bold text-ink">
                Dynamic Development Phases ({plan.phases.length})
              </h3>
            </div>
            <div className="divide-y divide-line">
              {plan.phases.map((ph) => (
                <div key={ph.phaseNumber} className="px-6 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-bold text-ink">
                      Phase {String(ph.phaseNumber).padStart(2, '0')}. {ph.name}
                    </h4>
                    <span className="text-xs font-medium text-deep-teal tabular-nums">
                      {ph.tasks.length} tasks
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{ph.objective}</p>
                  <p className="mt-1 text-xs text-ink-muted">Expected Output: {ph.expectedOutput}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep('clarify')}
              className="btn-secondary-studio inline-flex h-10 items-center gap-2 px-5 text-sm font-medium"
            >
              <ArrowLeft className="h-4 w-4 text-deep-teal" />
              <span>Back to Requirements</span>
            </button>

            <button
              type="button"
              onClick={handleSaveProject}
              className="btn-canva-gradient inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Save Project & Open Workspace</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
