import type {
  AnalysisResponse,
  AppLanguage,
  DevelopmentPhase,
  ErrorAnalysisResponse,
  FeedbackAnalysisResponse,
  GeminiModelOption,
  PlanResponse,
  ProjectRecord,
  ProjectRequirements,
  PromptGenResponse,
  TargetEnvironment,
  ThinkingLevelOption,
} from '../types/models';

async function postJson<T>(url: string, payload: unknown, timeoutMs = 90000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}`);
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Try a shorter input or lower thinking level.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerHealth(): Promise<{ ok: boolean; configured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) return { ok: false, configured: false };
  return (await res.json()) as { ok: boolean; configured: boolean };
}

export async function testAiConnection(model: GeminiModelOption): Promise<{
  ok: boolean;
  model: string;
  reply: string;
  elapsedMs: number;
  usage?: { total_tokens?: number; input_tokens?: number; output_tokens?: number } | null;
}> {
  return postJson('/api/ai/test', { model }, 30000);
}

export async function analyzeProjectIdea(params: {
  idea: string;
  language: AppLanguage;
  model: GeminiModelOption;
  thinkingLevel: ThinkingLevelOption;
}): Promise<{ ok: boolean; data: AnalysisResponse; usage?: unknown }> {
  return postJson('/api/ai/analyze', params);
}

export async function generateProjectPlan(params: {
  projectName: string;
  idea: string;
  requirements: ProjectRequirements;
  clarificationAnswers: Array<{ question: string; answer: string }>;
  targetEnvironment: TargetEnvironment;
  language: AppLanguage;
  model: GeminiModelOption;
  thinkingLevel: ThinkingLevelOption;
}): Promise<{ ok: boolean; data: PlanResponse; usage?: unknown }> {
  return postJson('/api/ai/plan', params);
}

export async function generatePhasePrompt(params: {
  project: ProjectRecord;
  phase: DevelopmentPhase;
  targetEnvironment: TargetEnvironment;
  extraInstructions?: string;
  language: AppLanguage;
  model: GeminiModelOption;
  thinkingLevel: ThinkingLevelOption;
}): Promise<{ ok: boolean; data: PromptGenResponse; usage?: unknown }> {
  return postJson('/api/ai/generate-prompt', params);
}

export async function refinePromptText(params: {
  action: 'improve' | 'shorten' | 'explain' | 'regenerate';
  promptText: string;
  projectSummary: string;
  targetEnvironment: TargetEnvironment;
  language: AppLanguage;
  model: GeminiModelOption;
}): Promise<{ ok: boolean; result: string; usage?: unknown }> {
  return postJson('/api/ai/refine-prompt', params);
}

export async function analyzeProblemError(params: {
  problemDescription: string;
  logs?: string;
  screenshotBase64?: string;
  screenshotMimeType?: string;
  project?: ProjectRecord | null;
  targetEnvironment: TargetEnvironment;
  language: AppLanguage;
  model: GeminiModelOption;
  thinkingLevel: ThinkingLevelOption;
}): Promise<{ ok: boolean; data: ErrorAnalysisResponse; usage?: unknown }> {
  return postJson('/api/ai/analyze-error', params);
}

export async function analyzePhaseFeedback(params: {
  project: ProjectRecord;
  phase: DevelopmentPhase;
  userReport: string;
  language: AppLanguage;
  model: GeminiModelOption;
}): Promise<{ ok: boolean; data: FeedbackAnalysisResponse; usage?: unknown }> {
  return postJson('/api/ai/analyze-feedback', params);
}

export async function transcribeAudioClip(params: {
  audioBase64: string;
  mimeType: string;
  languageHint: string;
}): Promise<{ ok: boolean; transcript: string }> {
  return postJson('/api/ai/transcribe', params, 60000);
}
