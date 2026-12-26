import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Primary server-side Gemini client using the Interactions API
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for gemini-3.5-transcribe audio transcription
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
const ALLOWED_THINKING = new Set(['minimal', 'low', 'medium', 'high']);

function resolveModel(requested?: unknown): string {
  if (typeof requested === 'string' && ALLOWED_MODELS.has(requested)) {
    return requested;
  }
  return 'gemini-helium';
}

function resolveThinkingLevel(requested: unknown, model: string): 'minimal' | 'low' | 'medium' | 'high' | undefined {
  if (typeof requested !== 'string' || !ALLOWED_THINKING.has(requested)) {
    return undefined;
  }
  if (requested === 'minimal' && model === 'gemini-4-hydrogen') {
    return 'low';
  }
  return requested as 'minimal' | 'low' | 'medium' | 'high';
}

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please check the Settings > Secrets panel.',
    });
    return false;
  }
  return true;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait briefly or switch to gemini-3.5-flash-lite.',
    };
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 504,
      message: 'The AI request timed out. Please retry with a shorter prompt or lower thinking level.',
    };
  }
  return {
    status: 500,
    message: raw.slice(0, 320) || 'Failed to complete AI request.',
  };
}

function safeJsonParse<T>(text: string | undefined): T {
  const trimmed = (text ?? '').trim();
  if (!trimmed) {
    throw new Error('The AI returned an empty response. Please retry.');
  }
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isRetryable =
        msg.includes('503') || msg.includes('502') || msg.includes('500') || msg.includes('temporarily');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '12mb' }));

// Health & model info (never exposes API keys)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    models: ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
  });
});

// Connection test endpoint
app.post('/api/ai/test', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const model = resolveModel(req.body?.model);
  try {
    const start = Date.now();
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        input: 'Reply with exactly: Ready.',
        generation_config: { thinking_level: 'minimal' === resolveThinkingLevel('minimal', model) ? 'minimal' : 'low' },
        store: false,
      })
    );
    const elapsedMs = Date.now() - start;
    res.json({
      ok: true,
      model,
      reply: (interaction.output_text ?? 'Ready.').trim(),
      elapsedMs,
      usage: (interaction as { usage?: unknown }).usage ?? null,
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ ok: false, error: message });
  }
});

// 1. Intelligent Project Understanding Engine
app.post('/api/ai/analyze', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const { idea, language = 'en', model: reqModel, thinkingLevel: reqThinking } = req.body ?? {};
  if (typeof idea !== 'string' || idea.trim().length < 5) {
    res.status(400).json({ error: 'Please describe your project idea in at least a few words.' });
    return;
  }
  const model = resolveModel(reqModel);
  const thinking_level = resolveThinkingLevel(reqThinking ?? 'medium', model);

  const schema = {
    type: 'object',
    properties: {
      projectName: { type: 'string' },
      category: { type: 'string' },
      summary: { type: 'string' },
      requirements: {
        type: 'object',
        properties: {
          objective: { type: 'string' },
          businessPurpose: { type: 'string' },
          targetUsers: { type: 'string' },
          mainFeatures: { type: 'array', items: { type: 'string' } },
          functionalRequirements: { type: 'array', items: { type: 'string' } },
          nonFunctionalRequirements: { type: 'array', items: { type: 'string' } },
          technologyRequirements: { type: 'string' },
          frontendRequirements: { type: 'string' },
          backendRequirements: { type: 'string' },
          databaseRequirements: { type: 'string' },
          apiRequirements: { type: 'string' },
          authRequirements: { type: 'string' },
          securityRequirements: { type: 'string' },
          hostingRequirements: { type: 'string' },
          deploymentRequirements: { type: 'string' },
          expectedOutput: { type: 'string' },
        },
        required: [
          'objective',
          'businessPurpose',
          'targetUsers',
          'mainFeatures',
          'functionalRequirements',
          'nonFunctionalRequirements',
          'technologyRequirements',
          'frontendRequirements',
          'backendRequirements',
          'databaseRequirements',
          'apiRequirements',
          'authRequirements',
          'securityRequirements',
          'hostingRequirements',
          'deploymentRequirements',
          'expectedOutput',
        ],
      },
      needsClarification: { type: 'boolean' },
      clarificationQuestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            question: { type: 'string' },
            whyItMatters: { type: 'string' },
            suggestedOptions: { type: 'array', items: { type: 'string' } },
          },
          required: ['id', 'question', 'whyItMatters', 'suggestedOptions'],
        },
      },
      recommendedStack: { type: 'array', items: { type: 'string' } },
      keyRisks: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'projectName',
      'category',
      'summary',
      'requirements',
      'needsClarification',
      'clarificationQuestions',
      'recommendedStack',
      'keyRisks',
    ],
  };

  const langRule =
    language === 'bn'
      ? 'Write summary, clarification questions, whyItMatters, and suggestedOptions in clear, beginner-friendly Bengali (বাংলা), while keeping technical names/stack terms readable in English.'
      : language === 'mixed'
      ? 'Write in clear English with concise Bengali explanations only where helpful for a beginner.'
      : 'Write in clear, concise, beginner-friendly English (understand the user idea even if written in Bengali or informal mixed language).';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI, a Principal Software Architect and Automation Engineer.
Analyze the user's raw software or automation idea (it may be in English, Bengali, Banglish, or informal/incomplete prose).
Extract all 16 requirement dimensions clearly. Do not overwhelm beginners with jargon.
Ask 3 to 5 high-impact clarification questions ONLY if important choices are genuinely missing (target platform, users, data storage, automation triggers, or integrations). Set needsClarification true when questions would meaningfully improve the architecture.
${langRule}`,
        input: `User Project Idea:\n${idea.trim()}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: thinking_level ? { thinking_level } : undefined,
        store: false,
      })
    );
    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text);
    res.json({ ok: true, data, usage: (interaction as { usage?: unknown }).usage ?? null });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 2. Automatic Development Phase Engine (Architecture + Dynamic Phases)
app.post('/api/ai/plan', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const {
    projectName,
    idea,
    requirements,
    clarificationAnswers = [],
    targetEnvironment = 'Google AI Studio',
    language = 'en',
    model: reqModel,
    thinkingLevel: reqThinking,
  } = req.body ?? {};

  if (!idea || !projectName) {
    res.status(400).json({ error: 'Project name and idea are required to generate the phased plan.' });
    return;
  }

  const model = resolveModel(reqModel);
  const thinking_level = resolveThinkingLevel(reqThinking ?? 'medium', model);

  const schema = {
    type: 'object',
    properties: {
      architectureOverview: { type: 'string' },
      selectedTechStack: { type: 'array', items: { type: 'string' } },
      folderStructure: { type: 'string' },
      databaseSchemaNotes: { type: 'string' },
      mvpScope: { type: 'array', items: { type: 'string' } },
      decisions: { type: 'array', items: { type: 'string' } },
      phases: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            phaseNumber: { type: 'integer' },
            name: { type: 'string' },
            objective: { type: 'string' },
            tasks: { type: 'array', items: { type: 'string' } },
            expectedOutput: { type: 'string' },
            dependencies: { type: 'array', items: { type: 'string' } },
            completionCriteria: { type: 'array', items: { type: 'string' } },
            potentialRisks: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'phaseNumber',
            'name',
            'objective',
            'tasks',
            'expectedOutput',
            'dependencies',
            'completionCriteria',
            'potentialRisks',
          ],
        },
      },
    },
    required: [
      'architectureOverview',
      'selectedTechStack',
      'folderStructure',
      'databaseSchemaNotes',
      'mvpScope',
      'decisions',
      'phases',
    ],
  };

  const answersText = Array.isArray(clarificationAnswers) && clarificationAnswers.length
    ? clarificationAnswers.map((a: { question: string; answer: string }) => `- Q: ${a.question}\n  A: ${a.answer}`).join('\n')
    : 'No extra clarification answers supplied; make sensible production-grade defaults.';

  const langRule =
    language === 'bn'
      ? 'Write architectureOverview, phase objectives, tasks, expectedOutput, completionCriteria, and potentialRisks in clear Bengali (বাংলা) while keeping code paths, filenames, and technical identifiers in English.'
      : 'Write in clear, concise, actionable English.';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI, designing a complete, realistic system architecture and dynamic phase-by-phase build plan.
Never force unnecessary phases. Dynamically pick 6 to 12 logical sequential phases tailored precisely to this project (from Requirement Analysis / Architecture through Core Build, Integrations, Testing, Error Fixing, Security Audit, Deployment, and Documentation as appropriate).
Optimize the architecture and folder structure for the target environment: ${targetEnvironment}.
${langRule}`,
        input: `Project Name: ${projectName}\nOriginal Idea:\n${idea}\n\nExtracted Requirements:\n${JSON.stringify(requirements ?? {}, null, 2)}\n\nClarification Answers:\n${answersText}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: thinking_level ? { thinking_level } : undefined,
        store: false,
      })
    );
    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text);
    res.json({ ok: true, data, usage: (interaction as { usage?: unknown }).usage ?? null });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 3. Copy-Ready 12-Section Prompt Generator + Quality Control Engine
app.post('/api/ai/generate-prompt', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const {
    project,
    phase,
    targetEnvironment = 'Google AI Studio',
    extraInstructions = '',
    language = 'en',
    model: reqModel,
    thinkingLevel: reqThinking,
  } = req.body ?? {};

  if (!project || !phase) {
    res.status(400).json({ error: 'Project context and target phase are required.' });
    return;
  }

  const model = resolveModel(reqModel);
  const thinking_level = resolveThinkingLevel(reqThinking ?? 'medium', model);

  const schema = {
    type: 'object',
    properties: {
      promptTitle: { type: 'string' },
      promptText: { type: 'string' },
      qualityCheck: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            criterion: { type: 'string' },
            passed: { type: 'boolean' },
            note: { type: 'string' },
          },
          required: ['criterion', 'passed', 'note'],
        },
      },
      summaryForUser: { type: 'string' },
      estimatedFocusFiles: { type: 'array', items: { type: 'string' } },
    },
    required: ['promptTitle', 'promptText', 'qualityCheck', 'summaryForUser', 'estimatedFocusFiles'],
  };

  const completedPhases = Array.isArray(project.phases)
    ? project.phases
        .filter((p: { status: string }) => p.status === 'completed')
        .map((p: { phaseNumber: number; name: string; expectedOutput: string }) => `Phase ${p.phaseNumber}: ${p.name} — Output: ${p.expectedOutput}`)
    : [];

  const fixedIssues = Array.isArray(project.issues)
    ? project.issues
        .filter((i: { status: string }) => i.status === 'resolved')
        .slice(-5)
        .map((i: { summary: string }) => `- ${i.summary}`)
    : [];

  const activeRules = Array.isArray(project.rules)
    ? project.rules
        .filter((r: { enabled?: boolean; text?: string }) => r && r.enabled && typeof r.text === 'string' && r.text.trim())
        .map((r: { category?: string; text: string }) => `- [${(r.category || 'rule').toUpperCase()}] ${r.text.trim()}`)
    : [];

  const persistentInstructions =
    typeof project.defaultInstructions === 'string' ? project.defaultInstructions.trim() : '';

  const memoryContext = `
PROJECT NAME: ${project.name}
CATEGORY: ${project.category}
TARGET ENVIRONMENT: ${targetEnvironment}
ORIGINAL IDEA: ${project.originalIdea}
ARCHITECTURE OVERVIEW: ${project.architectureOverview || 'Not yet finalized'}
TECH STACK: ${(project.selectedTechStack || []).join(', ') || 'To be decided'}
FOLDER STRUCTURE:\n${project.folderStructure || 'Standard modular structure'}
DATABASE NOTES: ${project.databaseSchemaNotes || 'None specified'}
KEY DECISIONS:\n${(project.decisions || []).map((d: string) => `- ${d}`).join('\n') || '- Keep changes modular and minimal'}
COMPLETED PHASES:\n${completedPhases.length ? completedPhases.join('\n') : 'None yet (this is an early phase)'}
RECENTLY FIXED ISSUES:\n${fixedIssues.length ? fixedIssues.join('\n') : 'None'}
CUSTOM MEMORY NOTES:\n${project.customNotes || 'None'}
MANDATORY PROJECT RULES (MUST OBEY IN EVERY PROMPT):\n${activeRules.length ? activeRules.join('\n') : '- None defined'}
PERSISTENT DEFAULT PROJECT INSTRUCTIONS:\n${persistentInstructions || 'None'}
`;

  const langRule =
    language === 'bn'
      ? 'Write summaryForUser and qualityCheck notes in Bengali (বাংলা). Write promptText in crisp English optimized for AI coding agents (so Google AI Studio / Antigravity executes with maximum accuracy), adding a brief Bengali explanation only where helpful.'
      : 'Write both promptText and summaryForUser in crisp, exact, actionable English.';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI's Copy-Ready Prompt Generator & Quality Control Engine.
Generate ONE independently understandable, copy-ready implementation prompt for the requested phase ONLY — never instruct the coding agent to build the entire project at once, and never break or overwrite previously completed work.
Strictly embed and honor every MANDATORY PROJECT RULE and PERSISTENT DEFAULT PROJECT INSTRUCTION supplied by the user — especially inside Section 5 (Implementation Instructions), Section 6 (Technical Requirements), and Section 9 (Restrictions & Non-Destructive Guardrails).

The promptText MUST contain all 12 numbered sections clearly labeled:
1. Project Context
2. Current Development Status
3. Previous Completed Tasks
4. Current Phase Objective
5. Exact Implementation Instructions
6. Technical Requirements
7. Files or Modules to Create or Modify
8. Expected Behaviour
9. Restrictions & Non-Destructive Guardrails
10. Testing Instructions
11. Acceptance Criteria
12. Instructions for Reporting Results

Also run the Quality Control Engine across 9 checks (Objective clarity, Context completeness, Technical specificity, Dependencies identified, Clear file modifications, Testing instructions, Measurable acceptance criteria, Non-destructive safety, Environment suitability for ${targetEnvironment}). If any weakness would exist, fix it BEFORE returning promptText.
Avoid vague instructions like "make it better" or "add nice styling". Be concrete and surgical.
${langRule}`,
        input: `${memoryContext}\n\nACTIVE PHASE TO GENERATE PROMPT FOR:\nPhase ${phase.phaseNumber}: ${phase.name}\nObjective: ${phase.objective}\nTasks:\n${(phase.tasks || []).map((t: string) => `- ${t}`).join('\n')}\nExpected Output: ${phase.expectedOutput}\nDependencies: ${(phase.dependencies || []).join(', ') || 'None'}\nCompletion Criteria:\n${(phase.completionCriteria || []).map((c: string) => `- ${c}`).join('\n')}\n\nOne-Time Run Instructions (for this prompt generation):\n${extraInstructions || 'None'}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: thinking_level ? { thinking_level } : undefined,
        store: false,
      })
    );
    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text);
    res.json({ ok: true, data, usage: (interaction as { usage?: unknown }).usage ?? null });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 4. Prompt Refinement Actions (Regenerate / Improve / Shorten / Explain)
app.post('/api/ai/refine-prompt', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const {
    action,
    promptText,
    projectSummary = '',
    targetEnvironment = 'Google AI Studio',
    language = 'en',
    model: reqModel,
  } = req.body ?? {};

  if (!promptText || !['improve', 'shorten', 'explain', 'regenerate'].includes(action)) {
    res.status(400).json({ error: 'Valid prompt text and refinement action are required.' });
    return;
  }

  const model = resolveModel(reqModel);
  const actionMap: Record<string, string> = {
    improve:
      'Tighten ambiguity, strengthen concrete file/module instructions, edge cases, testing steps, and non-destructive guardrails while keeping all 12 numbered sections intact.',
    shorten:
      'Distill this prompt into a tighter, high-signal version that keeps all critical constraints, files, exact tasks, and acceptance criteria while cutting redundant phrasing by ~40%.',
    explain:
      language === 'bn'
        ? 'Explain clearly in beginner-friendly Bengali (বাংলা) what this prompt tells the AI coding agent to build, which parts are safest to verify after running, and what to paste back if anything goes wrong.'
        : 'Explain clearly in beginner-friendly language what this prompt tells the AI coding agent to build, what to check once it finishes, and what result to report back.',
    regenerate:
      `Produce a fresh, cleanly structured 12-section implementation prompt tailored specifically for ${targetEnvironment}, preserving every requirement and previous completed task.`,
  };

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI refining an engineering prompt. Return only the improved/shortened/regenerated prompt text (or clear beginner explanation if action is explain). Do not wrap in markdown code fences around the entire response.`,
        input: `Action: ${action}\nInstruction: ${actionMap[action]}\nProject Context: ${projectSummary}\n\nExisting Prompt:\n${promptText}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      })
    );
    res.json({
      ok: true,
      result: (interaction.output_text ?? '').trim(),
      usage: (interaction as { usage?: unknown }).usage ?? null,
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 5. Error Analysis & Automatic Targeted Fix Prompt Engine (supports optional screenshot!)
app.post('/api/ai/analyze-error', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const {
    problemDescription,
    logs = '',
    screenshotBase64,
    screenshotMimeType,
    project,
    targetEnvironment = 'Google AI Studio',
    language = 'en',
    model: reqModel,
    thinkingLevel: reqThinking,
  } = req.body ?? {};

  if (!problemDescription || typeof problemDescription !== 'string' || problemDescription.trim().length < 5) {
    res.status(400).json({ error: 'Please describe the error, unexpected behavior, or missing feature.' });
    return;
  }

  const model = resolveModel(reqModel);
  const thinking_level = resolveThinkingLevel(reqThinking ?? 'high', model);

  const schema = {
    type: 'object',
    properties: {
      problemSummary: { type: 'string' },
      rootCauseAnalysis: { type: 'string' },
      affectedComponents: { type: 'array', items: { type: 'string' } },
      recommendedSolution: { type: 'string' },
      fixPrompt: { type: 'string' },
      testingInstructions: { type: 'array', items: { type: 'string' } },
      sideEffectsToWatch: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'problemSummary',
      'rootCauseAnalysis',
      'affectedComponents',
      'recommendedSolution',
      'fixPrompt',
      'testingInstructions',
      'sideEffectsToWatch',
    ],
  };

  const projectRulesText = project && Array.isArray(project.rules)
    ? project.rules
        .filter((r: { enabled?: boolean; text?: string }) => r && r.enabled && typeof r.text === 'string' && r.text.trim())
        .map((r: { category?: string; text: string }) => `- [${(r.category || 'rule').toUpperCase()}] ${r.text.trim()}`)
        .join('\n')
    : '';

  const contextBlock = project
    ? `Project: ${project.name} (${project.category})\nOriginal Idea: ${project.originalIdea}\nTech Stack: ${(project.selectedTechStack || []).join(', ')}\nArchitecture: ${project.architectureOverview || 'N/A'}\nCurrent Phase: ${
        (project.phases || []).find((p: { status: string }) => p.status !== 'completed')?.name || 'Maintenance'
      }\nRecent Decisions: ${(project.decisions || []).join('; ')}\nMandatory Project Rules:\n${projectRulesText || 'None'}\nPersistent Instructions: ${project.defaultInstructions || 'None'}`
    : 'Standalone troubleshooting session (no project linked).';

  const langRule =
    language === 'bn'
      ? 'Write problemSummary, rootCauseAnalysis, recommendedSolution, testingInstructions, and sideEffectsToWatch in clear Bengali (বাংলা). Write fixPrompt in precise, actionable English for the AI coding agent so it applies the exact fix cleanly.'
      : 'Write everything in clear, concise, actionable English.';

  const contentBlocks: Array<
    { type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (screenshotBase64 && typeof screenshotBase64 === 'string' && screenshotMimeType) {
    contentBlocks.push({
      type: 'image',
      mime_type: screenshotMimeType,
      data: screenshotBase64,
    });
  }

  contentBlocks.push({
    type: 'text',
    text: `${contextBlock}\nTarget Environment: ${targetEnvironment}\n\nReported Problem:\n${problemDescription.trim()}\n\nLogs / Code / Output:\n${logs.trim() || 'None provided'}`,
  });

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI's Error Analysis & Targeted Fix Prompt Engine.
Diagnose the exact issue against the project context (and attached screenshot if provided).
CRITICAL RULES for fixPrompt:
- NEVER tell the coding agent to rebuild the entire application.
- Prefer minimal, surgical, reversible edits.
- Explicitly list what existing working functionality MUST be preserved untouched.
- Include root cause, exact files/modules to inspect, exact change required, verification steps, and instructions for reporting the result back.
${langRule}`,
        input: contentBlocks,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: thinking_level ? { thinking_level } : undefined,
        store: false,
      })
    );
    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text);
    res.json({ ok: true, data, usage: (interaction as { usage?: unknown }).usage ?? null });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 6. Continuous Development Feedback Loop Analyzer
app.post('/api/ai/analyze-feedback', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const {
    project,
    phase,
    userReport,
    language = 'en',
    model: reqModel,
  } = req.body ?? {};

  if (!userReport || !project || !phase) {
    res.status(400).json({ error: 'Project, active phase, and implementation result report are required.' });
    return;
  }

  const model = resolveModel(reqModel);
  const schema = {
    type: 'object',
    properties: {
      outcome: { type: 'string', enum: ['completed', 'partial', 'needs_fix'] },
      analysis: { type: 'string' },
      verifiedCriteria: { type: 'array', items: { type: 'string' } },
      missingOrBroken: { type: 'array', items: { type: 'string' } },
      recommendedNextStep: { type: 'string' },
      correctivePrompt: { type: 'string' },
      memoryUpdateNote: { type: 'string' },
    },
    required: [
      'outcome',
      'analysis',
      'verifiedCriteria',
      'missingOrBroken',
      'recommendedNextStep',
      'correctivePrompt',
      'memoryUpdateNote',
    ],
  };

  const langRule =
    language === 'bn'
      ? 'Write analysis, recommendedNextStep, and memoryUpdateNote in clear Bengali (বাংলা). If correctivePrompt is non-empty, write it in precise English for the coding agent.'
      : 'Write in clear, concise English.';

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        system_instruction: `You are Prompt Master AI evaluating the user's real implementation result from an AI coding agent before allowing progression to the next phase.
Compare the reported result strictly against the phase's completion criteria.
Never assume success if errors, missing behaviors, or partial completions are mentioned.
If outcome is "needs_fix" or "partial", populate correctivePrompt with a surgical, non-destructive fix prompt. If "completed", leave correctivePrompt empty string "".
${langRule}`,
        input: `Project: ${project.name}\nActive Phase ${phase.phaseNumber}: ${phase.name}\nExpected Output: ${phase.expectedOutput}\nCompletion Criteria:\n${(phase.completionCriteria || []).map((c: string) => `- ${c}`).join('\n')}\n\nUser Implementation Result / Report:\n${userReport}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: { thinking_level: 'medium' },
        store: false,
      })
    );
    const data = safeJsonParse<Record<string, unknown>>(interaction.output_text);
    res.json({ ok: true, data, usage: (interaction as { usage?: unknown }).usage ?? null });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

// 7. Gemini Audio Transcription endpoint for Voice Typing (English & Bengali)
app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;
  const { audioBase64, mimeType = 'audio/webm', languageHint = 'auto' } = req.body ?? {};
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    res.status(400).json({ error: 'Audio data is required for transcription.' });
    return;
  }

  const hintText =
    languageHint === 'bn-BD' || languageHint === 'bn-IN'
      ? 'Transcribe this spoken audio accurately in Bengali (বাংলা), keeping English technical terms in English when spoken.'
      : languageHint === 'en-US'
      ? 'Transcribe this spoken audio accurately in English.'
      : 'Transcribe this spoken audio accurately in its original language (Bengali or English).';

  try {
    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: `${hintText} Return only the clean transcription text with punctuation, no extra commentary.`,
          },
        ],
        store: false,
      })
    );
    res.json({
      ok: true,
      transcript: (interaction.output_text ?? '').trim(),
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    res.status(status).json({ error: message });
  }
});

async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prompt Master AI server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
