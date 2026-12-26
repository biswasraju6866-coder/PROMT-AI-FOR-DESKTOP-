import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bug,
  Database,
  History,
  Layers,
  Minimize2,
  Plus,
  Settings,
  Terminal,
} from 'lucide-react';
import type { ActiveRoute, AppSettings, ProjectRecord, WidgetCorner } from '../types/models';
import VoiceInputButton from './VoiceInputButton';

interface FloatingWidgetProps {
  settings: AppSettings;
  activeProject: ProjectRecord | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNavigate: (route: ActiveRoute) => void;
  onQuickIdeaSubmit: (ideaText: string) => void;
  onQuickProblemSubmit: (problemText: string) => void;
}

const CORNER_CLASSES: Record<WidgetCorner, string> = {
  'bottom-right': 'bottom-5 right-5',
  'bottom-left': 'bottom-5 left-5',
  'top-right': 'top-20 right-5',
  'top-left': 'top-20 left-5',
};

const POS_STORAGE_KEY = 'prompt_master_widget_pos_v1';

export default function FloatingWidget({
  settings,
  activeProject,
  onUpdateSettings,
  onNavigate,
  onQuickIdeaSubmit,
  onQuickProblemSubmit,
}: FloatingWidgetProps) {
  const [expanded, setExpanded] = useState(false);
  const [quickMode, setQuickMode] = useState<'menu' | 'idea' | 'fix'>('menu');
  const [quickText, setQuickText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [customPos, setCustomPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { x: number; y: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          x: Math.max(12, Math.min(window.innerWidth - 72, parsed.x)),
          y: Math.max(12, Math.min(window.innerHeight - 72, parsed.y)),
        };
      }
      return null;
    } catch {
      return null;
    }
  });

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const widgetRef = useRef<HTMLDivElement | null>(null);

  // Global hotkey Ctrl+Shift+M (or Cmd+Shift+M)
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setExpanded((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  if (!settings.widgetVisible) {
    return null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    const rect = widgetRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
      const nextX = Math.max(12, Math.min(window.innerWidth - 68, dragRef.current.origX + dx));
      const nextY = Math.max(12, Math.min(window.innerHeight - 68, dragRef.current.origY + dy));
      setCustomPos({ x: nextX, y: nextY });
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    if (!dragRef.current) return;
    const wasDrag = dragRef.current.moved;
    dragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);

    if (wasDrag && customPos) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(customPos));
      } catch {
        // ignore storage quota
      }
    } else {
      setExpanded(true);
    }
  }

  function snapToCorner(corner: WidgetCorner) {
    setCustomPos(null);
    try {
      localStorage.removeItem(POS_STORAGE_KEY);
    } catch {
      // ignore
    }
    onUpdateSettings({ widgetCorner: corner });
  }

  const nextPhase = activeProject?.phases.find((p) => p.status !== 'completed');

  const positionStyle: React.CSSProperties | undefined = customPos
    ? { left: `${customPos.x}px`, top: `${customPos.y}px` }
    : undefined;

  const anchorClass = customPos ? '' : CORNER_CLASSES[settings.widgetCorner];

  if (!expanded) {
    return (
      <div
        ref={widgetRef}
        style={positionStyle}
        className={`fixed z-50 ${anchorClass}`}
      >
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          title="Prompt Master AI — Click to expand, drag to move (Ctrl+Shift+M)"
          aria-label="Open Prompt Master AI floating widget"
          className="btn-canva-gradient flex h-14 w-14 cursor-grab items-center justify-center rounded-full active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <Terminal className="h-6 w-6" />
        </button>
      </div>
    );
  }

  const expandedPosClass = customPos
    ? customPos.y > window.innerHeight / 2
      ? 'bottom-5 right-5'
      : 'top-20 right-5'
    : CORNER_CLASSES[settings.widgetCorner];

  return (
    <div
      className={`glass-panel fixed z-50 w-[352px] max-w-[calc(100vw-2rem)] rounded-2xl ${expandedPosClass}`}
      role="dialog"
      aria-label="Prompt Master AI Quick Assistant"
    >
      <div className="flex items-center justify-between border-b border-white/55 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="brand-canva-mark flex h-8 w-8 items-center justify-center rounded-xl text-white">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">Prompt Master AI</p>
            <p className="text-[11px] text-ink-muted">Ctrl+Shift+M to toggle</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setQuickMode('menu');
            setExpanded(false);
          }}
          title="Minimize to floating corner icon"
          aria-label="Minimize to floating corner icon"
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/18 hover:text-ink"
        >
          <Minimize2 className="h-4 w-4" />
        </button>
      </div>

      {quickMode === 'menu' ? (
        <div className="p-3.5">
          {activeProject && (
            <div className="glass-subsurface mb-3 rounded-xl px-3.5 py-2.5">
              <p className="truncate text-xs font-semibold text-ink">{activeProject.name}</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {nextPhase
                  ? `Next: Phase ${String(nextPhase.phaseNumber).padStart(2, '0')} · ${nextPhase.name}`
                  : 'All phases completed'}
              </p>
            </div>
          )}

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setQuickText('');
                setQuickMode('idea');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <Plus className="h-4 w-4 text-emerald" />
                <span>New Project (Voice or Text)</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('workspace');
                setExpanded(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-deep-teal" />
                <span>Continue Project / Generate Prompt</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickText('');
                setQuickMode('fix');
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <Bug className="h-4 w-4 text-deep-teal" />
                <span>Fix Existing Problem</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('memory');
                setExpanded(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-ink-muted" />
                <span>Project Memory</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('history');
                setExpanded(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-ink-muted" />
                <span>Prompt History</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate('settings');
                setExpanded(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:bg-white/18"
            >
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4 text-ink-muted" />
                <span>Settings</span>
              </span>
            </button>
          </div>

          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-2 text-[11px] font-medium text-ink-muted">Snap Corner</p>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'top-left', label: 'TL' },
                  { id: 'top-right', label: 'TR' },
                  { id: 'bottom-left', label: 'BL' },
                  { id: 'bottom-right', label: 'BR' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => snapToCorner(c.id)}
                  className={`h-8 rounded-full text-[11px] font-semibold transition-all ${
                    !customPos && settings.widgetCorner === c.id
                      ? 'btn-canva-gradient'
                      : 'glass-capsule text-ink-muted hover:bg-white/22 hover:text-ink'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-xs font-bold text-ink">
              {quickMode === 'idea' ? 'Quick Project Idea' : 'Quick Problem Report'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuickMode('menu');
                setInterimText('');
              }}
              className="text-xs font-medium text-deep-teal hover:underline"
            >
              Back
            </button>
          </div>

          <textarea
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            rows={4}
            placeholder={
              quickMode === 'idea'
                ? 'Speak or type your software/automation idea in বাংলা or English...'
                : 'Describe the error or broken behavior in বাংলা or English...'
            }
            className="input-studio w-full resize-none p-3 text-xs leading-relaxed"
          />
          {interimText && (
            <p className="mt-1.5 text-[11px] text-deep-teal italic">{interimText}</p>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <VoiceInputButton
              voiceLanguage={settings.voiceLanguage}
              onVoiceLanguageChange={(lang) => onUpdateSettings({ voiceLanguage: lang })}
              engine={settings.voiceEngine}
              onInterim={setInterimText}
              compact
              onTranscript={(spoken) =>
                setQuickText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />

            <button
              type="button"
              disabled={!quickText.trim()}
              onClick={() => {
                const payload = quickText.trim();
                setQuickText('');
                setQuickMode('menu');
                setExpanded(false);
                if (quickMode === 'idea') {
                  onQuickIdeaSubmit(payload);
                } else {
                  onQuickProblemSubmit(payload);
                }
              }}
              className="btn-canva-gradient inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
