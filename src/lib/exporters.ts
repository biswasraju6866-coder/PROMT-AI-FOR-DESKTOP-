import type { ProjectRecord, WorkspaceStore } from '../types/models';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'project';
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  }
}

export function buildProjectContextMarkdown(project: ProjectRecord): string {
  const completedPhases = project.phases.filter((p) => p.status === 'completed');
  const pendingPhases = project.phases.filter((p) => p.status !== 'completed');

  const lines: string[] = [
    `# Project Context Document: ${project.name}`,
    '',
    `- **Category:** ${project.category}`,
    `- **Target Environment:** ${project.targetEnvironment}`,
    `- **Status:** ${project.status}`,
    `- **Progress:** ${completedPhases.length} / ${project.phases.length} phases completed`,
    `- **Last Updated:** ${new Date(project.updatedAt).toLocaleString()}`,
    '',
    '## Original Project Idea',
    project.originalIdea,
    '',
    '## Executive Summary',
    project.summary,
    '',
    '## Technical Architecture',
    project.architectureOverview || 'Not yet generated.',
    '',
    '## Selected Technology Stack',
    project.selectedTechStack.length ? project.selectedTechStack.map((s) => `- ${s}`).join('\n') : '- Not specified',
    '',
    '## Project Folder Structure',
    '```text',
    project.folderStructure || 'Not specified',
    '```',
    '',
    '## Database Schema Notes',
    project.databaseSchemaNotes || 'Not specified',
    '',
    '## Key Architectural Decisions',
    project.decisions.length ? project.decisions.map((d) => `- ${d}`).join('\n') : '- None recorded',
    '',
    '## Requirements Breakdown',
    `- **Objective:** ${project.requirements.objective}`,
    `- **Business Purpose:** ${project.requirements.businessPurpose}`,
    `- **Target Users:** ${project.requirements.targetUsers}`,
    `- **Frontend:** ${project.requirements.frontendRequirements}`,
    `- **Backend:** ${project.requirements.backendRequirements}`,
    `- **Database:** ${project.requirements.databaseRequirements}`,
    `- **APIs:** ${project.requirements.apiRequirements}`,
    `- **Auth:** ${project.requirements.authRequirements}`,
    `- **Security:** ${project.requirements.securityRequirements}`,
    `- **Hosting & Deployment:** ${project.requirements.hostingRequirements} / ${project.requirements.deploymentRequirements}`,
    `- **Expected Final Output:** ${project.requirements.expectedOutput}`,
    '',
    '## Completed Phases',
    completedPhases.length
      ? completedPhases.map((p) => `- Phase ${p.phaseNumber}: ${p.name} — ${p.expectedOutput}`).join('\n')
      : '- None completed yet',
    '',
    '## Pending / Active Phases',
    pendingPhases.length
      ? pendingPhases.map((p) => `- Phase ${p.phaseNumber} (${p.status}): ${p.name} — ${p.objective}`).join('\n')
      : '- All phases complete',
    '',
    '## Logged Issues & Fixes',
    project.issues.length
      ? project.issues
          .map(
            (i) =>
              `### [${i.status.toUpperCase()}] ${i.summary}\n- **Root Cause:** ${i.rootCauseAnalysis}\n- **Solution:** ${i.recommendedSolution}`
          )
          .join('\n\n')
      : '- No issues logged.',
    '',
    '## Custom Project Notes',
    project.customNotes || 'None',
    '',
    '## Project Rules & Reusable Instructions',
    project.rules && project.rules.filter((r) => r.enabled).length
      ? project.rules
          .filter((r) => r.enabled)
          .map((r) => `- [${r.category.toUpperCase()}] ${r.text}`)
          .join('\n')
      : '- No active rules configured.',
    ...(project.defaultInstructions?.trim()
      ? ['', '### Persistent Default Instructions', project.defaultInstructions.trim()]
      : []),
    '',
  ];

  return lines.join('\n');
}

export function exportProjectPromptHistoryMarkdown(project: ProjectRecord): string {
  const lines = [
    `# Prompt History: ${project.name}`,
    '',
    ...project.prompts.map((pr, idx) => [
      `## ${idx + 1}. ${pr.title}`,
      `Type: ${pr.kind} · Environment: ${pr.targetEnvironment} · Created: ${new Date(pr.createdAt).toLocaleString()}`,
      '',
      pr.text,
      '',
      '---',
      '',
    ].join('\n')),
  ];
  return lines.join('\n');
}

export function exportWorkspaceBackupJson(store: WorkspaceStore): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      formatVersion: 1,
      app: 'Prompt Master AI',
      store,
    },
    null,
    2
  );
}
