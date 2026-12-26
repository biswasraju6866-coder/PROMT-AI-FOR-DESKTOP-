import { useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { createId } from '../lib/storage';
import type { AppSettings, ProjectRule, RuleCategory } from '../types/models';
import VoiceInputButton from './VoiceInputButton';

interface ProjectRulesPanelProps {
  rules: ProjectRule[];
  defaultInstructions: string;
  settings: AppSettings;
  compact?: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onChangeRules: (nextRules: ProjectRule[]) => void;
  onChangeDefaultInstructions: (text: string) => void;
}

const CATEGORY_LABELS: Record<RuleCategory, string> = {
  rule: 'Rule',
  instruction: 'Instruction',
  constraint: 'Constraint',
  style: 'Style',
};

export default function ProjectRulesPanel({
  rules,
  defaultInstructions,
  settings,
  compact = false,
  onUpdateSettings,
  onChangeRules,
  onChangeDefaultInstructions,
}: ProjectRulesPanelProps) {
  const [newRuleText, setNewRuleText] = useState('');
  const [newCategory, setNewCategory] = useState<RuleCategory>('rule');

  function handleAddRule() {
    const trimmed = newRuleText.trim();
    if (!trimmed) return;
    const rule: ProjectRule = {
      id: createId('rule'),
      text: trimmed,
      enabled: true,
      category: newCategory,
      createdAt: new Date().toISOString(),
    };
    onChangeRules([...rules, rule]);
    setNewRuleText('');
  }

  function handleToggleRule(id: string) {
    onChangeRules(
      rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }

  function handleDeleteRule(id: string) {
    onChangeRules(rules.filter((r) => r.id !== id));
  }

  const enabledCount = rules.filter((r) => r.enabled).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          <h3 className="text-sm font-bold text-ink">
            Project Rules & Reusable Instructions
          </h3>
        </div>
        <span className="text-xs font-medium text-deep-teal tabular-nums">
          {enabledCount} / {rules.length} active
        </span>
      </div>

      {/* Add new rule row */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Rule category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as RuleCategory)}
            className="input-studio h-9 rounded-full px-3 text-xs font-medium text-ink-secondary"
          >
            {(Object.keys(CATEGORY_LABELS) as RuleCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={newRuleText}
            onChange={(e) => setNewRuleText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRule();
              }
            }}
            placeholder="Add a rule or instruction (applied to every prompt in this project)..."
            className="input-studio h-9 min-w-[200px] flex-1 px-3.5 text-xs"
          />

          <VoiceInputButton
            voiceLanguage={settings.voiceLanguage}
            onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
            engine={settings.voiceEngine}
            showLangSelector={false}
            compact
            onTranscript={(spoken) =>
              setNewRuleText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />

          <button
            type="button"
            disabled={!newRuleText.trim()}
            onClick={handleAddRule}
            className="btn-secondary-studio inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-deep-teal" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Saved rules list */}
      {rules.length === 0 ? (
        <p className="text-xs text-ink-muted">
          No saved rules yet. Add rules here to reuse them automatically whenever you generate prompts for this project.
        </p>
      ) : (
        <div className="divide-y divide-white/35 overflow-hidden rounded-xl border border-white/40 bg-white/10">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="flex items-start justify-between gap-3 px-3.5 py-2.5"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => handleToggleRule(rule.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#10B981]"
                />
                <div className="min-w-0">
                  <span
                    className={`text-xs leading-relaxed ${
                      rule.enabled ? 'font-medium text-ink' : 'text-ink-muted line-through'
                    }`}
                  >
                    {rule.text}
                  </span>
                  <span className="ml-2 text-[11px] font-medium text-deep-teal">
                    {CATEGORY_LABELS[rule.category]}
                  </span>
                </div>
              </label>

              <button
                type="button"
                title="Delete rule"
                onClick={() => handleDeleteRule(rule.id)}
                className="shrink-0 rounded-full p-1 text-ink-muted transition-colors hover:bg-white/18 hover:text-[#881B25]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Persistent default instructions */}
      {!compact && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-ink-secondary">
              Persistent Default Instructions (auto-included in every prompt)
            </label>
            <VoiceInputButton
              voiceLanguage={settings.voiceLanguage}
              engine={settings.voiceEngine}
              showLangSelector={false}
              compact
              onTranscript={(spoken) =>
                onChangeDefaultInstructions(
                  defaultInstructions.trim()
                    ? `${defaultInstructions.trim()}\n${spoken}`
                    : spoken
                )
              }
            />
          </div>
          <textarea
            rows={3}
            value={defaultInstructions}
            onChange={(e) => onChangeDefaultInstructions(e.target.value)}
            placeholder="Write standing instructions for this project (e.g. coding style, folder conventions, Bengali UI labels, security rules)..."
            className="input-studio w-full p-3 text-xs leading-relaxed"
          />
        </div>
      )}
    </div>
  );
}
