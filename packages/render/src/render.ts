import type { JSONContent } from '@tiptap/core';
import { Maily } from './maily';
import type { MailyConfig, RenderOptions } from './maily';

export interface RenderData {
  /**
   * The scenario payload: a single flat object that drives the whole template.
   *
   * It is applied to both the variable map and the payload map, so the same
   * object resolves `{{variables}}`, link/url variables, `showIf` flags and
   * `repeat` arrays. Providing it switches the renderer from emitting
   * placeholders to replacing values / evaluating conditions / expanding loops.
   *
   * Omit it entirely to render with an empty payload (variables stay as
   * `{{placeholders}}`, `showIf` blocks are hidden, `repeat` blocks are empty).
   */
  payload?: Record<string, any>;
  /**
   * Optional replacement values for non-variable links, keyed by the original
   * href. This is distinct from the scenario payload and rewrites literal URLs.
   */
  linkValues?: Record<string, string>;
}

export async function render(
  content: JSONContent,
  config?: MailyConfig & RenderOptions & RenderData
): Promise<string> {
  const { theme, preview, payload, linkValues, ...rest } = config || {};

  const maily = new Maily(content);
  maily.setPreviewText(preview);
  maily.setTheme(theme || {});

  if (payload) {
    // Variables / link-url variables read from the variable map, while
    // `showIf` and `repeat` read from the payload map, so the dataset has to
    // populate both for a single object to drive everything.
    maily.setVariableValues(payload);
    maily.setPayloadValues(payload);
  }
  if (linkValues) {
    maily.setLinkValues(linkValues);
  }

  return maily.render(rest);
}
