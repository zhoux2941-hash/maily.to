import type { QARule, QAViolation } from '../types';
import { walkJSONContent } from '../walker';

/**
 * Requires all image and inlineImage nodes to have non-empty alt text.
 */
export const imageAltText: QARule = {
  id: 'image-alt-text',
  name: 'Image Alt Text',
  description: 'All images must have descriptive alt text.',
  severity: 'error',
  phase: 'ast',

  checkAST({ content }) {
    const violations: QAViolation[] = [];

    walkJSONContent(content, (node, _parent, path) => {
      if (node.type !== 'image' && node.type !== 'inlineImage') return;

      const alt = node.attrs?.alt;
      if (!alt || (typeof alt === 'string' && alt.trim() === '')) {
        violations.push({
          ruleId: this.id,
          severity: this.severity,
          message:
            node.type === 'inlineImage'
              ? 'Inline image is missing alt text.'
              : 'Image is missing alt text.',
          nodeType: node.type,
          path,
        });
      }
    });

    return violations;
  },
};
