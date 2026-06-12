import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<string> {
  const { theme, preview, plainTextStrategy, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});
  maily.setPlainTextStrategy(plainTextStrategy);

  return maily.render(rest);
}

/**
 * `renderEmail` renders both the HTML and the plain-text version of the email
 * from a single pass, applying the configured plain-text strategy. Use this
 * instead of calling `render` twice so the HTML and text can never diverge.
 */
export async function renderEmail(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<{ html: string; text: string }> {
  const { theme, preview, plainTextStrategy, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});
  maily.setPlainTextStrategy(plainTextStrategy);

  return maily.renderEmail(rest);
}
