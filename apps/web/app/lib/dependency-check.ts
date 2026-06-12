import type { Editor } from '@tiptap/core';
import type { DependencyReport, DependencyWarning } from '@maily-to/render';
import type { EditorThemeOptions } from '@maily-to/shared';
import { toast } from 'sonner';
import { httpPost } from './http';

/**
 * Single place that formats dependency warnings into toast text. Preview, Copy
 * HTML and Test Send all use this, so the wording ("口径") is identical.
 */
export function formatWarningToast(warnings: DependencyWarning[]): string {
  const count = warnings.length;
  const lines = warnings.map((warning) => `• ${warning.message}`);
  return `${count} dependency issue${count === 1 ? '' : 's'}:\n${lines.join('\n')}`;
}

export function notifyDependencyWarnings(warnings?: DependencyWarning[]): void {
  if (!warnings || warnings.length === 0) {
    return;
  }
  toast.warning(formatWarningToast(warnings));
}

export async function fetchDependencies(
  editor: Editor | null,
  options?: { previewText?: string; theme?: EditorThemeOptions }
): Promise<DependencyReport> {
  const json = editor?.getJSON();
  return httpPost<DependencyReport>('/api/v1/emails/dependencies', {
    content: JSON.stringify(json),
    previewText: options?.previewText,
    theme: options?.theme,
  });
}
