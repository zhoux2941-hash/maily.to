import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, PayloadValue, RenderOptions } from './maily';

export async function render(
  content: JSONContent,
  config?: MailyConfig &
    RenderOptions & {
      /**
       * Variable values to inject into the content. Setting this replaces the
       * matching `{{variable}}` placeholders with their values.
       */
      variableValues?: Record<string, string>;
      /**
       * Payload values for dynamic blocks (e.g. `Repeat`, `Show If`). Setting
       * this also enables variable replacement.
       */
      payloadValues?: Record<string, PayloadValue>;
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
