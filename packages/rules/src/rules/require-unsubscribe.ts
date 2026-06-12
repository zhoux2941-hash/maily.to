import type { DocumentRule } from '../types';
import { collectReferencedVariables } from '../variables';
import { walkNodes } from '../walk';

const DEFAULT_UNSUBSCRIBE_PATTERN = /unsubscribe|opt[-_ ]?out/i;

function resolvePattern(option: unknown): RegExp {
  if (option instanceof RegExp) {
    return option;
  }
  if (typeof option === 'string' && option.length > 0) {
    return new RegExp(option, 'i');
  }
  return DEFAULT_UNSUBSCRIBE_PATTERN;
}

/**
 * There is no dedicated "unsubscribe" node in the editor, so this is a
 * heuristic: an unsubscribe entry exists when a link/button/link-card URL or
 * label, any text, or a referenced variable name matches the pattern.
 * Override the pattern via `options.pattern` (string regex source).
 */
export const requireUnsubscribeRule: DocumentRule = {
  id: 'require-unsubscribe',
  title: 'Unsubscribe entry required',
  description: 'The email must expose an unsubscribe link or entry.',
  phase: 'document',
  defaultSeverity: 'error',
  check({ content, options }) {
    const pattern = resolvePattern(options?.pattern);
    let found = false;

    walkNodes(content, ({ node }) => {
      if (found) {
        return;
      }
      const attrs = node.attrs ?? {};
      const candidates: string[] = [];

      if (node.type === 'button') {
        candidates.push(String(attrs.url ?? ''), String(attrs.text ?? ''));
      }
      if (node.type === 'linkCard') {
        candidates.push(
          String(attrs.link ?? ''),
          String(attrs.title ?? ''),
          String(attrs.linkTitle ?? '')
        );
      }
      if (node.type === 'image' || node.type === 'inlineImage') {
        candidates.push(String(attrs.externalLink ?? ''));
      }
      if (node.text) {
        candidates.push(node.text);
      }
      for (const mark of node.marks ?? []) {
        if (mark.type === 'link') {
          candidates.push(String(mark.attrs?.href ?? ''));
        }
      }

      if (candidates.some((value) => pattern.test(value))) {
        found = true;
      }
    });

    if (!found) {
      const referenced = collectReferencedVariables(content);
      if (referenced.some((ref) => pattern.test(ref.name))) {
        found = true;
      }
    }

    return found ? [] : [{ message: 'Email has no unsubscribe link or entry.' }];
  },
};
