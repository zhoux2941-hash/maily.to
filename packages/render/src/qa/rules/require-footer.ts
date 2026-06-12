import type { QARule } from '../types';
import { hasNode } from '../walker';

/**
 * Requires the template to contain at least one `footer` node.
 */
export const requireFooter: QARule = {
  id: 'require-footer',
  name: 'Require Footer',
  description: 'Template must contain a footer section.',
  severity: 'error',
  phase: 'ast',

  checkAST({ content }) {
    const found = hasNode(content, (node) => node.type === 'footer');
    if (found) return [];

    return [
      {
        ruleId: this.id,
        severity: this.severity,
        message: 'Template is missing a footer section.',
      },
    ];
  },
};
