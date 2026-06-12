import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<string> {
  const { theme, preview, compat, ...rest } = config || {};

  const maily = new Maily(content, { theme, preview, compat });
  return maily.render(rest);
}
