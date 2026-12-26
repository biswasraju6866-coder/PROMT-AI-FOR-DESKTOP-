export const WINDOWS_EXE_ARCHITECTURE_SECTIONS = [
  {
    id: 'step-1',
    title: '01. Specification Analysis',
    body: `PROMPT MASTER AI is a continuous AI software architecture & prompt engineering assistant designed for Windows 10/11. Unlike a single-shot prompt generator, it tracks an isolated Project Memory per application, breaks complex ideas (in Bengali or English, typed or dictated by voice) into dynamic sequential phases, validates every prompt through a Quality Control checklist, and turns reported bugs/screenshots into targeted, non-destructive fix prompts until completion criteria are met.`,
  },
  {
    id: 'step-2',
    title: '02. Technical Risks & Key Decisions',
    items: [
      'PySide6 Frameless Always-On-Top Window: On Windows multi-monitor setups with mixed DPI scaling (100%–200%), clamp restored coordinates against available QScreen geometries so the floating icon never spawns off-screen.',
      'Credential Security: Store the user-supplied Google Gemini API key via Windows Credential Manager (`keyring` library with win32 backend), never in plain-text SQLite or JSON exports.',
      'UI Responsiveness: Execute every Gemini SDK request, retry/backoff loop, and audio transcription call inside `QThreadPool` / `QRunnable` workers with cancel/timeout signals so the desktop overlay never freezes.',
      'Context Isolation: Every SQLite query scopes phases, prompts, errors, and notes by `project_id` with foreign-key enforcement (`PRAGMA foreign_keys = ON`).',
      'Portable Data Separation: Keep `prompt_master.db` and user settings in `%APPDATA%\\PromptMasterAI\\` (or `./data/` when `portable.flag` exists next to the EXE) so upgrades never erase project memory.',
      'Voice Typing Reliability: Combine offline/system mic capture (`sounddevice` / `QtMultimedia` WAV recording) with Gemini audio transcription (`gemini-3.5-transcribe`) so Bengali (`bn-BD`/`bn-IN`) and English (`en-US`) dictation works reliably without fragile browser dependencies.',
      'PyInstaller Packaging: Bundle Qt plugins cleanly with `--onedir` first for fast startup and reliable antivirus behavior, then offer `--onefile` portable EXE and Inno Setup installer EXE only after testing on a clean Windows VM without Python installed.',
    ],
  },
  {
    id: 'step-3',
    title: '03. Final Windows Desktop Technology Stack',
    items: [
      'Runtime: Python 3.12 (64-bit)',
      'Desktop UI & Floating Widget: PySide6 (Qt6) with frameless rounded floating button, draggable position memory, QSystemTrayIcon, QShortcut / Win32 global hotkey (`RegisterHotKey`), and Windows Startup Registry toggle.',
      'AI Engine: Official `google-genai` Python SDK behind a modular provider interface (`BaseAIProvider` → `GeminiProvider`, future `OpenAIProvider`/`ClaudeProvider`).',
      'Local Persistence: SQLite 3 (WAL mode) with isolated per-project tables and automated JSON/Markdown backups.',
      'Secret Storage: `keyring` (Windows Credential Manager).',
      'Voice Typing: `PySide6.QtMultimedia` (`QMediaRecorder` / `QAudioSource`) sending short recorded clips to Gemini audio transcription (`gemini-3.5-transcribe`) or optional local Whisper fallback.',
      'Packaging: PyInstaller + `.bat` dev launcher + Inno Setup script (`.iss`) for clean Setup EXE install/uninstall.',
    ],
  },
  {
    id: 'step-4',
    title: '04. Development Roadmap (10 Phases)',
    items: [
      'Phase 01 — Foundation, SQLite schema, isolated project repository, config & logging.',
      'Phase 02 — Windows Credential Manager + modular Gemini AI Provider (`test`, retries, timeouts, token count).',
      'Phase 03 — Floating mini-widget overlay, corner snapping, drag memory, system tray & global hotkey.',
      'Phase 04 — Main dashboard UI, search/sort/filter, archive/duplicate & dark theme design system.',
      'Phase 05 — Intelligent Project Understanding Engine (English/Bengali + clarification questions).',
      'Phase 06 — Automatic Dynamic Phase Engine & Project Context Markdown document.',
      'Phase 07 — Copy-Ready 12-Section Prompt Generator + Quality Control checklist + actions (Copy/Improve/Shorten/Explain/Export).',
      'Phase 08 — Error Analysis, Screenshot attachment, Targeted Fix Prompt Engine & Continuous Feedback Loop.',
      'Phase 09 — Voice Typing module (Bengali & English mic recording + transcription into any text field).',
      'Phase 10 — Export/Backup/Restore, clean-Windows packaging (`.bat`, Portable `.exe`, Inno Setup `.exe`), and QA.',
    ],
  },
  {
    id: 'step-5',
    title: '05. SQLite Database Schema',
    code: `PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  original_idea TEXT NOT NULL,
  summary TEXT,
  target_environment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active | completed | archived
  architecture_overview TEXT,
  tech_stack_json TEXT,
  folder_structure TEXT,
  database_schema_notes TEXT,
  requirements_json TEXT,
  decisions_json TEXT,
  custom_notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE phases (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  phase_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  tasks_json TEXT NOT NULL,
  expected_output TEXT NOT NULL,
  dependencies_json TEXT,
  completion_criteria_json TEXT,
  risks_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | in_progress | needs_fix | completed
  UNIQUE(project_id, phase_number)
);

CREATE TABLE prompts (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  phase_id TEXT REFERENCES phases(id) ON DELETE SET NULL,
  kind TEXT NOT NULL, -- phase | fix | refined
  title TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  summary_for_user TEXT,
  target_environment TEXT,
  quality_check_json TEXT,
  tokens_used INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE issues (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  reported_problem TEXT NOT NULL,
  logs_text TEXT,
  screenshot_path TEXT,
  root_cause TEXT,
  affected_components_json TEXT,
  recommended_solution TEXT,
  fix_prompt TEXT,
  testing_instructions_json TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open | resolved
  created_at TEXT NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);`,
  },
];

export const WINDOWS_MASTER_BUILDER_PROMPT = `# MASTER PROMPT — BUILD PROMPT MASTER AI (PORTABLE WINDOWS DESKTOP .EXE)

## 1. Project Context
Build **PROMPT MASTER AI** ("Your AI Automation Architect") as a lightweight, native Windows 10/11 floating desktop application packaged as a portable \`.exe\`, optional \`.bat\` launcher, and Windows Setup installer. The app guides both technical and non-technical users (in **English and Bengali**) from a raw idea to finished software/automation through sequential, copy-ready prompts, isolated project memory, voice typing, error/screenshot analysis, and continuous feedback loops.

## 2. Architecture & Technology Stack
- **Language:** Python 3.12 (64-bit)
- **Desktop UI:** PySide6 (Qt6) — dark premium theme, frameless rounded floating mini-widget (always-on-top, draggable, remembers screen position, snaps to any corner, minimizes to system tray, global hotkey \`Ctrl+Shift+M\`, optional "Start with Windows" Registry toggle).
- **AI Engine:** Official \`google-genai\` SDK behind a modular \`BaseAIProvider\` interface.
- **Credential Security:** Store user's Gemini API key exclusively in Windows Credential Manager via \`keyring\`. Never hardcode or export keys.
- **Database:** Local SQLite 3 (WAL mode) with strict \`project_id\` isolation. Store data in \`%APPDATA%\\PromptMasterAI\\\` (or \`./data/\` when \`portable.flag\` exists beside the EXE).
- **Voice Typing:** \`QMediaRecorder\` / \`QtMultimedia\` microphone button inside Idea, Clarification, Error, and Feedback text fields supporting Bengali (\`bn-BD\`, \`bn-IN\`) and English (\`en-US\`) transcription via Gemini audio transcription.
- **Packaging:** PyInstaller (\`--onedir\` tested first, then portable \`--onefile\`), \`run_dev.bat\` launcher, and Inno Setup \`.iss\` installer script.

## 3. Folder Structure
\`\`\`text
PROMPT_MASTER_AI/
├── main.py
├── run_dev.bat
├── requirements.txt
├── config/settings.py
├── core/
│   ├── ai_engine.py
│   ├── project_manager.py
│   ├── memory_engine.py
│   ├── prompt_engine.py
│   ├── error_analyzer.py
│   ├── context_manager.py
│   └── voice_service.py
├── database/db.py
├── ui/
│   ├── floating_widget.py
│   ├── main_window.py
│   ├── views/
│   └── theme.qss
├── services/credentials.py
├── services/win_startup.py
├── exports/
├── tests/
└── build/build_exe.bat
\`\`\`

## 4. Phase 01 Implementation Scope (Build ONLY Phase 01 First)
1. Create the modular folder layout above with clean \`requirements.txt\` and \`run_dev.bat\`.
2. Implement \`database/db.py\` with WAL mode, foreign keys, automatic schema creation (\`projects\`, \`phases\`, \`prompts\`, \`issues\`, \`settings\`), and portable vs APPDATA path detection.
3. Implement \`core/project_manager.py\` and \`core/memory_engine.py\` with full CRUD, isolated \`project_id\` queries, duplicate, archive, search, and Markdown context export.
4. Implement \`services/credentials.py\` wrapping \`keyring\` for secure Gemini API key storage + test helper.
5. Add \`tests/test_db_and_memory.py\` verifying two projects never leak memory into each other.
6. Keep UI minimal for Phase 01 (boot check / smoke test script) and report exact created files, test results, and readiness for Phase 02.

## 5. Non-Destructive Guardrails & Reporting
- Execute one phase at a time. Never build all 10 phases in a single pass.
- Do not hardcode API keys or save them in SQLite/JSON backups.
- Keep all AI/network work off the Qt main thread using \`QThreadPool\`.
- At the end of this phase, report: completed tasks, created/modified files, test results, known limitations, and next phase plan.`;
