import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig &
    RenderOptions & {
      /** Top-level variable name -> value. Enables value replacement. */
      variableValues?: Record<string, string>;
      /** Top-level repeat arrays + `show if` booleans (+ nested item objects). */
      payloadValues?: Record<string, any>;
    }
): Promise<string> {
  const { theme, preview, variableValues, payloadValues, ...rest } =
    config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (variableValues) {
    maily.setVariableValues(variableValues);
  }
  if (payloadValues) {
    maily.setPayloadValues(payloadValues);
  }

  return maily.render(rest);
}
