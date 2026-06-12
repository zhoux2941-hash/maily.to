import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions, LinkRewriteRule } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions & { linkRewriteRules?: LinkRewriteRule[] }
): Promise<string> {
  const { theme, preview, linkRewriteRules, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (linkRewriteRules) {
    maily.addLinkRewriteRules(linkRewriteRules);
  }

  return maily.render(rest);
}
