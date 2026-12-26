export type AppLanguage = 'en' | 'bn' | 'mixed';
export type VoiceLanguage = 'bn-BD' | 'bn-IN' | 'en-US';
export type VoiceEngine = 'auto' | 'browser' | 'gemini';
export type TargetEnvironment =
  | 'Google AI Studio'
  | 'Google Antigravity'
  | 'Cursor / VS Code'
  | 'Python / PySide6 Desktop'
  | 'Custom AI Coding Agent';

export type GeminiModelOption = 'gemini-helium' | 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
export type ThinkingLevelOption = 'minimal' | 'low' | 'medium' | 'high';

export type ActiveRoute =
  | 'dashboard'
  | 'new-project'
  | 'workspace'
  | 'fix-problem'
  | 'memory'
  | 'history'
  | 'windows-blueprint'
  | 'settings';

export type WidgetCorner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface ProjectRequirements {
  objective: string;
  businessPurpose: string;
  targetUsers: string;
  mainFeatures: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  technologyRequirements: string;
  frontendRequirements: string;
  backendRequirements: string;
  databaseRequirements: string;
  apiRequirements: string;
  authRequirements: string;
  securityRequirements: string;
  hostingRequirements: string;
  deploymentRequirements: string;
  expectedOutput: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  whyItMatters: string;
  suggestedOptions: string[];
  answer?: string;
}

export interface QualityCheckItem {
  criterion: string;
  passed: boolean;
  note: string;
}

export interface GeneratedPrompt {
  id: string;
  projectId: string;
  phaseId?: string;
  phaseNumber?: number;
  phaseName?: string;
  kind: 'phase' | 'fix' | 'refined';
  title: string;
  text: string;
  summaryForUser: string;
  targetEnvironment: TargetEnvironment;
  qualityCheck: QualityCheckItem[];
  estimatedFocusFiles: string[];
  createdAt: string;
  tokensUsed?: number;
}

export interface PhaseFeedback {
  id: string;
  userReport: string;
  outcome: 'completed' | 'partial' | 'needs_fix';
  analysis: string;
  verifiedCriteria: string[];
  missingOrBroken: string[];
  recommendedNextStep: string;
  correctivePrompt: string;
  createdAt: string;
}

export type PhaseStatus = 'pending' | 'in_progress' | 'needs_fix' | 'completed';

export interface DevelopmentPhase {
  id: string;
  phaseNumber: number;
  name: string;
  objective: string;
  tasks: string[];
  expectedOutput: string;
  dependencies: string[];
  completionCriteria: string[];
  potentialRisks: string[];
  status: PhaseStatus;
  activePromptId?: string;
  feedbackHistory: PhaseFeedback[];
}

export interface ErrorIssue {
  id: string;
  projectId?: string;
  summary: string;
  reportedProblem: string;
  logs: string;
  hadScreenshot: boolean;
  rootCauseAnalysis: string;
  affectedComponents: string[];
  recommendedSolution: string;
  fixPrompt: string;
  testingInstructions: string[];
  sideEffectsToWatch: string[];
  status: 'open' | 'resolved';
  createdAt: string;
}

export type RuleCategory = 'rule' | 'instruction' | 'constraint' | 'style';

export interface ProjectRule {
  id: string;
  text: string;
  enabled: boolean;
  category: RuleCategory;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  category: string;
  originalIdea: string;
  summary: string;
  targetEnvironment: TargetEnvironment;
  status: 'active' | 'completed' | 'archived';
  requirements: ProjectRequirements;
  clarificationQuestions: ClarificationQuestion[];
  architectureOverview: string;
  selectedTechStack: string[];
  folderStructure: string;
  databaseSchemaNotes: string;
  mvpScope: string[];
  decisions: string[];
  keyRisks: string[];
  customNotes: string;
  rules: ProjectRule[];
  defaultInstructions: string;
  phases: DevelopmentPhase[];
  prompts: GeneratedPrompt[];
  issues: ErrorIssue[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  model: GeminiModelOption;
  thinkingLevel: ThinkingLevelOption;
  language: AppLanguage;
  voiceLanguage: VoiceLanguage;
  voiceEngine: VoiceEngine;
  defaultEnvironment: TargetEnvironment;
  autoAppendVoice: boolean;
  widgetCorner: WidgetCorner;
  widgetVisible: boolean;
}

export interface AnalysisResponse {
  projectName: string;
  category: string;
  summary: string;
  requirements: ProjectRequirements;
  needsClarification: boolean;
  clarificationQuestions: Array<{
    id: string;
    question: string;
    whyItMatters: string;
    suggestedOptions: string[];
  }>;
  recommendedStack: string[];
  keyRisks: string[];
}

export interface PlanResponse {
  architectureOverview: string;
  selectedTechStack: string[];
  folderStructure: string;
  databaseSchemaNotes: string;
  mvpScope: string[];
  decisions: string[];
  phases: Array<{
    phaseNumber: number;
    name: string;
    objective: string;
    tasks: string[];
    expectedOutput: string;
    dependencies: string[];
    completionCriteria: string[];
    potentialRisks: string[];
  }>;
}

export interface PromptGenResponse {
  promptTitle: string;
  promptText: string;
  qualityCheck: QualityCheckItem[];
  summaryForUser: string;
  estimatedFocusFiles: string[];
}

export interface ErrorAnalysisResponse {
  problemSummary: string;
  rootCauseAnalysis: string;
  affectedComponents: string[];
  recommendedSolution: string;
  fixPrompt: string;
  testingInstructions: string[];
  sideEffectsToWatch: string[];
}

export interface FeedbackAnalysisResponse {
  outcome: 'completed' | 'partial' | 'needs_fix';
  analysis: string;
  verifiedCriteria: string[];
  missingOrBroken: string[];
  recommendedNextStep: string;
  correctivePrompt: string;
  memoryUpdateNote: string;
}

export interface WorkspaceStore {
  projects: ProjectRecord[];
  standaloneIssues: ErrorIssue[];
  activeProjectId: string | null;
  settings: AppSettings;
}
