import type { JSONContent } from '@tiptap/core';
import { resolveTheme } from '@maily-to/shared';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions
): Promise<string> {
  const { theme, preview, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  // Resolve the (possibly inheritable) theme into a single flat theme so that
  // render, preview, and send all consume the same merged result.
  maily.setTheme(theme ? resolveTheme(theme) : {});

  return maily.render(rest);
}
