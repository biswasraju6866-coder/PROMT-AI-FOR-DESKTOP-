import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { copyToClipboard, downloadTextFile } from '../lib/exporters';
import {
  WINDOWS_EXE_ARCHITECTURE_SECTIONS,
  WINDOWS_MASTER_BUILDER_PROMPT,
} from '../lib/windowsBlueprint';

export default function WindowsBlueprintView() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyToClipboard(WINDOWS_MASTER_BUILDER_PROMPT);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-deep-teal">Windows 10/11 Portable Packaging Plan</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">
            Windows .EXE Architecture & Master Prompt
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
            Copy this verified Python / PySide6 / SQLite / PyInstaller master prompt to build a standalone portable Windows corner-widget <code className="font-mono text-xs font-semibold text-deep-teal">.exe</code> and <code className="font-mono text-xs font-semibold text-deep-teal">.bat</code> launcher outside the browser.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'prompt-master-ai-windows-master-prompt.md',
                WINDOWS_MASTER_BUILDER_PROMPT,
                'text/markdown;charset=utf-8'
              )
            }
            className="btn-secondary-studio inline-flex h-10 items-center gap-1.5 px-4 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5 text-deep-teal" />
            <span>Download (.md)</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-canva-gradient inline-flex h-10 items-center gap-2 rounded-full px-5 text-xs font-semibold"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Master Prompt'}</span>
          </button>
        </div>
      </div>

      {/* Copy-ready Master Builder Prompt */}
      <div className="card-studio p-6 sm:p-7">
        <h2 className="text-sm font-bold text-ink">
          Copy-Ready Phase 01 Builder Prompt (for Google Antigravity / Cursor / AI Studio)
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Paste this prompt first to establish architecture, SQLite isolation, Windows Credential Manager, and Phase 01 tests before adding the floating UI.
        </p>
        <pre className="code-surface mt-4 max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-5 font-mono text-[12.5px] leading-relaxed">
          {WINDOWS_MASTER_BUILDER_PROMPT}
        </pre>
      </div>

      {/* Complete Specification Sections (Steps 1-5) */}
      <div className="space-y-4">
        {WINDOWS_EXE_ARCHITECTURE_SECTIONS.map((sec) => (
          <section key={sec.id} className="card-studio space-y-3 p-6 sm:p-7">
            <h3 className="text-base font-bold text-ink">{sec.title}</h3>
            {sec.body && <p className="text-sm leading-relaxed text-ink-secondary">{sec.body}</p>}
            {sec.items && (
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-secondary">
                {sec.items.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
            {sec.code && (
              <pre className="code-surface max-h-96 overflow-auto p-5 font-mono text-xs leading-relaxed">
                {sec.code}
              </pre>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
