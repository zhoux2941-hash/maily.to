import type { QARule, QAViolation } from '../types';
import { walkJSONContent } from '../walker';

/**
 * Disallows empty link URLs on button nodes and link marks.
 */
export const noEmptyLinks: QARule = {
  id: 'no-empty-links',
  name: 'No Empty Links',
  description: 'All links and buttons must have a non-empty URL.',
  severity: 'error',
  phase: 'ast',

  checkAST({ content }) {
    const violations: QAViolation[] = [];

    walkJSONContent(content, (node, _parent, path) => {
      // Check button nodes
      if (node.type === 'button') {
        const url = node.attrs?.url;
        if (!url || (typeof url === 'string' && url.trim() === '')) {
          violations.push({
            ruleId: this.id,
            severity: this.severity,
            message: 'Button has an empty URL.',
            nodeType: 'button',
            path,
          });
        }
        return;
      }

      // Check link marks on text nodes
      if (node.marks) {
        for (const mark of node.marks) {
          if (mark.type !== 'link') continue;

          const href = mark.attrs?.href;
          if (!href || (typeof href === 'string' && href.trim() === '')) {
            violations.push({
              ruleId: this.id,
              severity: this.severity,
              message: `Link on text "${node.text || '...'}" has an empty URL.`,
              nodeType: 'link',
              path,
            });
          }
        }
      }
    });

    return violations;
  },
};
