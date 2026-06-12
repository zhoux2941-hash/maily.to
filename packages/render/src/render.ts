import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';
import type { DependencyReport } from './dependencies';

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
 * `getDependencies` returns every external dependency a template pulls in
 * (image/link/button URLs, variable links, web font, preview text, tracking
 * pixel) together with consistent warnings — combining the JSON walk with the
 * actual render result. Mirrors {@link render}.
 */
export async function getDependencies(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<DependencyReport> {
  const { theme, preview } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  return maily.getDependencies();
}
