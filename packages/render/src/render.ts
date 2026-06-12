import type { JSONContent } from '@tiptap/core';
import type { TemplateResult } from '@maily-to/shared';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';
import type { ValidateOptions } from './validate';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<string> {
  const { theme, preview, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  return maily.render(rest);
}

/**
 * Validates and renders a template, collecting all errors instead of throwing.
 * Returns a TemplateResult with optional HTML and structured error locations.
 *
 * The existing `render()` function is untouched for backward compatibility.
 */
export async function renderWithErrors(
  content: JSONContent,
  config?: MailyConfig & RenderOptions & ValidateOptions
): Promise<TemplateResult> {
  const { theme, preview, availableVariables, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  return maily.renderWithErrors({ ...rest, availableVariables });
}
