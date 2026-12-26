import type { AppSettings, ProjectRecord, WorkspaceStore } from '../types/models';

const STORAGE_KEY = 'prompt_master_ai_workspace_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  model: 'gemini-helium',
  thinkingLevel: 'medium',
  language: 'en',
  voiceLanguage: 'bn-BD',
  voiceEngine: 'auto',
  defaultEnvironment: 'Google AI Studio',
  autoAppendVoice: true,
  widgetCorner: 'bottom-right',
  widgetVisible: true,
};

function createStarterProject(): ProjectRecord {
  const now = new Date().toISOString();
  return {
    id: 'starter-prompt-master-win',
    name: 'Prompt Master AI — Windows Portable Edition',
    category: 'Windows Desktop Software',
    originalIdea:
      'Build a portable Windows 10/11 floating corner assistant (.exe / .bat / setup) that stays minimized in any screen corner, opens on click, uses Google Gemini API, supports Bengali & English voice typing, remembers every project separately, splits ideas into logical phases, generates copy-ready prompts for Google AI Studio / Antigravity, and analyzes errors/screenshots to generate surgical fix prompts.',
    summary:
      'Portable PySide6 + SQLite + Gemini desktop architect with draggable always-on-top corner widget, bilingual voice typing, isolated project memory, and continuous error-fix feedback loop.',
    targetEnvironment: 'Python / PySide6 Desktop',
    status: 'active',
    requirements: {
      objective:
        'Guide technical and non-technical users from natural language idea to complete software via phase-wise, copy-ready prompts.',
      businessPurpose:
        'Eliminate repetitive re-explaining and broken single-shot AI prompts when building automation or software.',
      targetUsers: 'Solo builders, automation engineers, and non-technical beginners on Windows 10/11.',
      mainFeatures: [
        'Draggable always-on-top corner mini-widget & system tray',
        'Global keyboard shortcut & remembered screen position',
        'Bengali & English voice typing across all input fields',
        'Intelligent requirement analysis & clarification questions',
        'Dynamic phase-wise 12-section prompt generator with QC checks',
        'Isolated SQLite project memory & Markdown context export',
        'Error, log, and screenshot analysis with targeted fix prompts',
      ],
      functionalRequirements: [
        'Create, search, filter, duplicate, archive, import, and export projects',
        'Validate every prompt before display and require user feedback before advancing phases',
        'Support portable .exe, .bat dev launcher, and Setup installer packaging',
      ],
      nonFunctionalRequirements: [
        'Non-blocking UI during Gemini requests and audio transcription',
        'Fast startup and DPI-aware positioning across multiple Windows monitors',
      ],
      technologyRequirements: 'Python 3.12, PySide6, SQLite 3 (WAL), google-genai SDK, keyring, PyInstaller.',
      frontendRequirements: 'Frameless floating icon, compact popup panel, and dark dashboard main window.',
      backendRequirements: 'Modular local services running async worker threads with retries and timeouts.',
      databaseRequirements: 'SQLite database with strict project_id isolation separated from app binaries.',
      apiRequirements: 'Google Gemini API behind a modular AI provider adapter.',
      authRequirements: 'User-owned Gemini API key stored in Windows Credential Manager.',
      securityRequirements: 'No hardcoded keys; never export credentials in backups or Markdown.',
      hostingRequirements: 'Runs locally on Windows 10/11 without mandatory Python installation after packaging.',
      deploymentRequirements: 'PyInstaller portable bundle, .bat dev script, and Inno Setup installer.',
      expectedOutput: 'Tested Windows portable executable with persistent project memory and clean uninstall.',
    },
    clarificationQuestions: [],
    architectureOverview:
      'Layered desktop architecture: PySide6 floating overlay and dashboard UI talk to thread-pooled core engines (AI Provider, Project Manager, Memory Engine, Prompt Generator, Error Analyzer, Voice Service), backed by a local WAL-mode SQLite database and Windows Credential Manager.',
    selectedTechStack: ['Python 3.12', 'PySide6 (Qt6)', 'SQLite 3', 'google-genai SDK', 'keyring', 'PyInstaller'],
    folderStructure: `PROMPT_MASTER_AI/
├── main.py
├── run_dev.bat
├── requirements.txt
├── config/settings.py
├── core/
│   ├── ai_engine.py
│   ├── prompt_engine.py
│   ├── project_manager.py
│   ├── memory_engine.py
│   ├── error_analyzer.py
│   ├── context_manager.py
│   └── voice_service.py
├── database/db.py
├── ui/
│   ├── floating_widget.py
│   └── main_window.py
├── services/credentials.py
├── tests/
└── build/`,
    databaseSchemaNotes:
      'Isolated relational tables: projects, phases, prompts, issues, and settings with ON DELETE CASCADE foreign keys and WAL journaling.',
    mvpScope: [
      'SQLite isolated project store & credential helper',
      'Floating corner mini-widget with drag memory & tray',
      'Gemini requirement analysis & dynamic phase planner',
      '12-section copy-ready prompt generator with Copy/Export',
      'Error analysis & targeted fix prompt workflow',
    ],
    decisions: [
      'Store user data in %APPDATA%\\PromptMasterAI\\ (or ./data/ in portable mode) so updates never erase memory.',
      'Use QThreadPool workers for all Gemini API and transcription calls to prevent UI freezing.',
      'Test PyInstaller --onedir build on a clean Windows environment before distributing --onefile or Setup EXE.',
    ],
    keyRisks: [
      'Multi-monitor DPI scaling can place restored widgets off-screen if not clamped.',
      'PyInstaller --onefile builds may trigger slower cold starts or false-positive AV scans.',
    ],
    customNotes:
      'Generated from the initial Prompt Master AI specification. Use the Workspace view to generate copy-ready prompts phase by phase.',
    rules: [
      {
        id: 'rule-starter-1',
        text: 'Never overwrite existing working features or user data; prefer minimal, targeted edits.',
        enabled: true,
        category: 'constraint',
        createdAt: now,
      },
      {
        id: 'rule-starter-2',
        text: 'Keep all Gemini API and audio calls off the main UI thread so the floating widget never freezes.',
        enabled: true,
        category: 'rule',
        createdAt: now,
      },
      {
        id: 'rule-starter-3',
        text: 'Include concise testing steps and acceptance criteria at the end of every prompt.',
        enabled: true,
        category: 'instruction',
        createdAt: now,
      },
    ],
    defaultInstructions: '',
    phases: [
      {
        id: 'phase-01',
        phaseNumber: 1,
        name: 'Foundation, SQLite Memory & Security',
        objective: 'Create project structure, isolated SQLite database layer, portable path resolution, and Windows Credential Manager integration.',
        tasks: [
          'Scaffold folder layout, requirements.txt, and run_dev.bat',
          'Implement database/db.py with WAL mode and schema migrations',
          'Implement core/project_manager.py and isolated memory queries',
          'Wrap keyring in services/credentials.py with key validation helper',
          'Write unit tests verifying project context isolation',
        ],
        expectedOutput: 'Working local database, credential adapter, and passing isolation tests.',
        dependencies: [],
        completionCriteria: [
          'All 5 SQLite tables initialize cleanly on first launch',
          'Unit tests confirm Project A context never leaks into Project B',
          'No API key is written to disk in plain text',
        ],
        potentialRisks: ['Windows path permissions when running from Program Files without APPDATA fallback'],
        status: 'in_progress',
        feedbackHistory: [],
      },
      {
        id: 'phase-02',
        phaseNumber: 2,
        name: 'Modular Gemini AI Engine',
        objective: 'Build the async Gemini provider adapter with model selection, retries, timeouts, and token reporting.',
        tasks: [
          'Create BaseAIProvider interface and GeminiProvider implementation',
          'Support retry with exponential backoff and request cancellation',
          'Add Test Connection diagnostic and token usage parser',
        ],
        expectedOutput: 'Reliable, non-blocking AI engine module tested against live API responses.',
        dependencies: ['Phase 01'],
        completionCriteria: [
          'Invalid key and rate-limit errors return clear user-facing messages',
          'Requests execute inside background worker threads without blocking UI',
        ],
        potentialRisks: ['Model quota errors on free-tier keys if heavy models are selected by default'],
        status: 'pending',
        feedbackHistory: [],
      },
      {
        id: 'phase-03',
        phaseNumber: 3,
        name: 'Floating Corner Widget & System Tray',
        objective: 'Deliver the draggable always-on-top mini-widget, corner snapping, tray menu, and global hotkey.',
        tasks: [
          'Create frameless rounded circular Prompt Master AI floating button',
          'Persist screen coordinates with multi-monitor bounds clamping',
          'Implement compact popup menu with quick actions and minimize-to-corner',
          'Add system tray integration, global shortcut, and Start with Windows toggle',
        ],
        expectedOutput: 'Responsive Windows corner assistant behaving smoothly alongside other apps.',
        dependencies: ['Phase 01'],
        completionCriteria: [
          'Position survives app restart and stays visible after monitor disconnect',
          'Minimize button collapses back to corner icon instead of exiting',
        ],
        potentialRisks: ['Global hotkey conflicts with existing Windows shortcuts'],
        status: 'pending',
        feedbackHistory: [],
      },
      {
        id: 'phase-04',
        phaseNumber: 4,
        name: 'Voice Typing & Bilingual Input Layer',
        objective: 'Add Bengali and English voice dictation buttons across idea, error, and feedback input fields.',
        tasks: [
          'Create microphone recorder component using QtMultimedia',
          'Connect recorded clips to audio transcription service',
          'Provide bn-BD, bn-IN, and en-US language toggle with clear listening indicator',
        ],
        expectedOutput: 'Reusable voice typing button usable in both main window and floating panel.',
        dependencies: ['Phase 02'],
        completionCriteria: [
          'Dictated Bengali and English phrases append cleanly without losing typed text',
          'Missing microphone permission shows a helpful recovery message',
        ],
        potentialRisks: ['Background noise reducing Bengali transcription accuracy'],
        status: 'pending',
        feedbackHistory: [],
      },
      {
        id: 'phase-05',
        phaseNumber: 5,
        name: 'Prompt Engine, Error Analyzer & Feedback Loop',
        objective: 'Connect project understanding, dynamic phase prompts, QC validation, screenshot error analysis, and feedback verification.',
        tasks: [
          'Build 12-section prompt generator with Quality Control checks',
          'Add Copy, Regenerate, Improve, Shorten, Explain, and Export TXT actions',
          'Implement screenshot/log error analyzer producing minimal fix prompts',
          'Implement result verification gate before advancing phases',
        ],
        expectedOutput: 'Complete continuous development workflow from raw idea to completion.',
        dependencies: ['Phase 02', 'Phase 03'],
        completionCriteria: [
          'Every generated prompt preserves prior completed phases and project decisions',
          'Fix prompts never instruct rebuilding the entire application',
        ],
        potentialRisks: ['Prompt drift if long project histories exceed optimal context budget'],
        status: 'pending',
        feedbackHistory: [],
      },
      {
        id: 'phase-06',
        phaseNumber: 6,
        name: 'Portable .EXE & Setup Installer Packaging',
        objective: 'Package, verify on a clean Windows environment, and document clean install/uninstall.',
        tasks: [
          'Create PyInstaller spec bundling Qt6 plugins and assets',
          'Build and smoke-test portable distribution without Python installed',
          'Create Inno Setup .iss installer keeping user data safe across updates',
        ],
        expectedOutput: 'Verified portable Windows EXE, .bat launcher, and Setup EXE installer.',
        dependencies: ['Phase 04', 'Phase 05'],
        completionCriteria: [
          'App launches cleanly on a machine without Python',
          'Updating binaries preserves existing SQLite projects and settings',
        ],
        potentialRisks: ['Missing DLL/Qt platform plugin errors on clean Windows machines'],
        status: 'pending',
        feedbackHistory: [],
      },
    ],
    prompts: [],
    issues: [],
    createdAt: now,
    updatedAt: now,
  };
}

export const MAX_SAVED_PROMPTS = 10;

export function trimPrompts<T extends { createdAt?: string }>(prompts: T[]): T[] {
  if (!Array.isArray(prompts)) return [];
  if (prompts.length <= MAX_SAVED_PROMPTS) return prompts;
  return prompts.slice(-MAX_SAVED_PROMPTS);
}

function normalizeProject(p: ProjectRecord): ProjectRecord {
  return {
    ...p,
    rules: Array.isArray(p.rules) ? p.rules : [],
    defaultInstructions: typeof p.defaultInstructions === 'string' ? p.defaultInstructions : '',
    prompts: trimPrompts(Array.isArray(p.prompts) ? p.prompts : []),
    issues: Array.isArray(p.issues) ? p.issues : [],
  };
}

export function loadWorkspaceStore(): WorkspaceStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const starter = createStarterProject();
      return {
        projects: [starter],
        standaloneIssues: [],
        activeProjectId: starter.id,
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceStore>;
    const projects = Array.isArray(parsed.projects)
      ? parsed.projects.map(normalizeProject)
      : [];
    const activeProjectId =
      parsed.activeProjectId && projects.some((p) => p.id === parsed.activeProjectId)
        ? parsed.activeProjectId
        : projects[0]?.id ?? null;

    return {
      projects,
      standaloneIssues: Array.isArray(parsed.standaloneIssues) ? parsed.standaloneIssues : [],
      activeProjectId,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    const starter = createStarterProject();
    return {
      projects: [starter],
      standaloneIssues: [],
      activeProjectId: starter.id,
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function saveWorkspaceStore(store: WorkspaceStore): void {
  try {
    const trimmedStore: WorkspaceStore = {
      ...store,
      projects: store.projects.map((p) => ({
        ...p,
        prompts: trimPrompts(p.prompts),
      })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedStore));
  } catch {
    // Gracefully skip if storage quota is full
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
