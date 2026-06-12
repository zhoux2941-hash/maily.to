import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<string> {
  const { theme, preview, plainTextStrategy, plainTextContent, ...rest } =
    config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (plainTextStrategy) {
    maily.setPlainTextStrategy(plainTextStrategy);
  }
  if (plainTextContent !== undefined) {
    maily.setPlainTextContent(plainTextContent);
  }

  return maily.render(rest);
}
