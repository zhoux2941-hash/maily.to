import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions, PayloadValue } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig &
    RenderOptions & {
      payloadValues?: Record<string, PayloadValue>;
    }
): Promise<string> {
  const { theme, preview, payloadValues, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (payloadValues) {
    maily.setPayloadValues(payloadValues);
  }

  return maily.render(rest);
}
