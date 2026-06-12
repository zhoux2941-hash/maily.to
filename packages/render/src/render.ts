import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export interface DatasetForRender {
  variableValues?: Record<string, string>;
  payloadValues?: Record<string, any>;
  linkValues?: Record<string, string>;
}

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions & { dataset?: DatasetForRender }
): Promise<string> {
  const { theme, preview, dataset, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (dataset) {
    if (dataset.variableValues) {
      maily.setVariableValues(dataset.variableValues);
    }
    if (dataset.payloadValues) {
      maily.setPayloadValues(dataset.payloadValues);
    }
    if (dataset.linkValues) {
      maily.setLinkValues(dataset.linkValues);
    }
  }

  return maily.render(rest);
}
