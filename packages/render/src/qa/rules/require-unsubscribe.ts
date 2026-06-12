import type { QARule } from '../types';
import { walkJSONContent } from '../walker';

const UNSUBSCRIBE_PATTERN = /unsubscribe/i;

/**
 * Requires the template to contain an unsubscribe link or text.
 * Runs in both AST and render phases to catch it at the earliest opportunity
 * and also verify the final rendered output.
 */
export const requireUnsubscribe: QARule = {
  id: 'require-unsubscribe',
  name: 'Require Unsubscribe',
  description:
    'Template must contain an unsubscribe link or text mentioning "unsubscribe".',
  severity: 'warning',
  phase: ['ast', 'render'],

  checkAST({ content }) {
    let found = false;

    walkJSONContent(content, (node) => {
      if (found) return;

      // Check link marks for unsubscribe href
      if (node.marks) {
        for (const mark of node.marks) {
          if (
            mark.type === 'link' &&
            mark.attrs?.href &&
            UNSUBSCRIBE_PATTERN.test(mark.attrs.href)
          ) {
            found = true;
            return;
          }
        }
      }

      // Check text content for "unsubscribe"
      if (node.text && UNSUBSCRIBE_PATTERN.test(node.text)) {
        found = true;
      }

      // Check button node URL
      if (
        node.type === 'button' &&
        node.attrs?.url &&
        UNSUBSCRIBE_PATTERN.test(node.attrs.url)
      ) {
        found = true;
      }
    });

    if (found) return [];

    return [
      {
        ruleId: this.id,
        severity: this.severity,
        message:
          'Template does not contain an unsubscribe link or reference.',
      },
    ];
  },

  checkRender({ html }) {
    if (UNSUBSCRIBE_PATTERN.test(html)) return [];

    return [
      {
        ruleId: this.id,
        severity: this.severity,
        message:
          'Rendered HTML does not contain an unsubscribe link or reference.',
      },
    ];
  },
};
