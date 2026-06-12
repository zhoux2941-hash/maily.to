import type { QARule, QAViolation } from '../types';
import { walkJSONContent } from '../walker';

/**
 * Checks that every variable node references a declared variable.
 * Only active when `declaredVariables` is provided in the context;
 * otherwise the rule passes (nothing to check against).
 */
export const noUndeclaredVariables: QARule = {
  id: 'no-undeclared-variables',
  name: 'No Undeclared Variables',
  description:
    'All variable references must match declared variables.',
  severity: 'warning',
  phase: 'ast',

  checkAST({ content, declaredVariables }) {
    // If no variables are declared, skip this check entirely
    if (!declaredVariables || declaredVariables.length === 0) {
      return [];
    }

    const declared = new Set(declaredVariables);
    const violations: QAViolation[] = [];

    walkJSONContent(content, (node, _parent, path) => {
      if (node.type !== 'variable') return;

      const variableId = node.attrs?.id;
      if (!variableId || !declared.has(variableId)) {
        violations.push({
          ruleId: this.id,
          severity: this.severity,
          message: `Variable "${variableId || '(empty)'}" is not declared.`,
          nodeType: 'variable',
          path,
        });
      }
    });

    return violations;
  },
};
