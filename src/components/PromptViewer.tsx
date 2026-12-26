import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  Minimize2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { GeneratedPrompt } from '../types/models';
import { copyToClipboard, downloadTextFile, slugifyFilename } from '../lib/exporters';

interface PromptViewerProps {
  prompt: GeneratedPrompt;
  onRefine?: (action: 'improve' | 'shorten' | 'explain' | 'regenerate') => Promise<void>;
  refiningAction?: string | null;
  explanation?: string | null;
  onMarkPhaseCompleted?: () => void;
  phaseAlreadyCompleted?: boolean;
}

export default function PromptViewer({
  prompt,
  onRefine,
  refiningAction,
  explanation,
  onMarkPhaseCompleted,
  phaseAlreadyCompleted,
}: PromptViewerProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyToClipboard(prompt.text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function handleExportTxt() {
    const filename = `${slugifyFilename(prompt.title)}.txt`;
    downloadTextFile(filename, prompt.text);
  }

  const passedCount = prompt.qualityCheck.filter((q) => q.passed).length;

  return (
    <div className="card-studio overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-deep-teal">
              {prompt.kind === 'fix' ? 'Targeted Fix Prompt' : 'Implementation Prompt'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{prompt.targetEnvironment}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{new Date(prompt.createdAt).toLocaleString()}</span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-ink">{prompt.title}</h3>
          {prompt.summaryForUser && (
            <p className="mt-1 text-sm text-ink-secondary">{prompt.summaryForUser}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="btn-canva-gradient inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald focus-visible:ring-offset-2"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span>{copied ? 'Copied' : 'Copy Prompt'}</span>
        </button>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/40 bg-white/10 px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {onRefine && (
            <>
              <button
                type="button"
                disabled={Boolean(refiningAction)}
                onClick={() => onRefine('regenerate')}
                className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                {refiningAction === 'regenerate' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 text-deep-teal" />
                )}
                <span>Regenerate</span>
              </button>

              <button
                type="button"
                disabled={Boolean(refiningAction)}
                onClick={() => onRefine('improve')}
                className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                {refiningAction === 'improve' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-deep-teal" />
                )}
                <span>Improve</span>
              </button>

              <button
                type="button"
                disabled={Boolean(refiningAction)}
                onClick={() => onRefine('shorten')}
                className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                {refiningAction === 'shorten' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                ) : (
                  <Minimize2 className="h-3.5 w-3.5 text-deep-teal" />
                )}
                <span>Shorten</span>
              </button>

              <button
                type="button"
                disabled={Boolean(refiningAction)}
                onClick={() => onRefine('explain')}
                className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                {refiningAction === 'explain' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                ) : (
                  <HelpCircle className="h-3.5 w-3.5 text-deep-teal" />
                )}
                <span>Explain</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportTxt}
            className="btn-secondary-studio inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Export TXT</span>
          </button>

          {onMarkPhaseCompleted && !phaseAlreadyCompleted && (
            <button
              type="button"
              onClick={onMarkPhaseCompleted}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald/35 bg-emerald/10 px-3.5 text-xs font-semibold text-deep-teal whitespace-nowrap shrink-0 transition-colors hover:bg-emerald/18"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
              <span>Mark Completed</span>
            </button>
          )}
        </div>
      </div>

      {/* Plain-language Explanation Drawer */}
      {explanation && (
        <div className="border-b border-white/40 bg-white/10 px-6 py-4 backdrop-blur-md">
          <h4 className="text-xs font-bold text-deep-teal">Prompt Explanation</h4>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
            {explanation}
          </p>
        </div>
      )}

      {/* Copy-ready Prompt Text */}
      <div className="px-6 py-5">
        <pre className="code-surface max-h-[520px] overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[13px] leading-relaxed">
          {prompt.text}
        </pre>
      </div>

      {/* Quality Control Checklist & Focus Files */}
      {(prompt.qualityCheck.length > 0 || prompt.estimatedFocusFiles.length > 0) && (
        <div className="grid gap-6 border-t border-white/40 bg-white/10 px-6 py-5 lg:grid-cols-3">
          {prompt.qualityCheck.length > 0 && (
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-ink">Quality Control Verification</h4>
                <span className="text-xs font-medium text-deep-teal tabular-nums">
                  {passedCount} / {prompt.qualityCheck.length} checks passed
                </span>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {prompt.qualityCheck.map((qc, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 border-b border-line/70 pb-2 text-xs"
                  >
                    {qc.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-deep-teal" />
                    )}
                    <div>
                      <span className="font-semibold text-ink">{qc.criterion}</span>
                      {qc.note && <p className="mt-0.5 text-ink-muted">{qc.note}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {prompt.estimatedFocusFiles.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-ink">Target Files & Modules</h4>
              <ul className="mt-3 space-y-1.5 font-mono text-xs text-ink-secondary">
                {prompt.estimatedFocusFiles.map((file, idx) => (
                  <li key={idx} className="truncate" title={file}>
                    {file}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
