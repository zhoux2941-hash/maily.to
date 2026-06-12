import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions & {
    payloadValues?: Record<string, any>;
  }
): Promise<string> {
  const { theme, preview, payloadValues, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (payloadValues && Object.keys(payloadValues).length > 0) {
    maily.setPayloadValues(payloadValues);
  }

  return maily.render(rest);
}
