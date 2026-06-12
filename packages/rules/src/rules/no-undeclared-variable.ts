import type { DocumentRule, RuleFinding } from '../types';
import { collectReferencedVariables } from '../variables';

/**
 * Every variable referenced in the document must be present in the template's
 * declared variable schema. The engine defers this rule when no schema is
 * provided (see `evaluate`), so it never produces noise unconfigured.
 */
export const noUndeclaredVariableRule: DocumentRule = {
  id: 'no-undeclared-variable',
  title: 'No undeclared variables',
  description: 'Variables used in the email must be declared on the template.',
  phase: 'document',
  defaultSeverity: 'error',
  requiresDeclaredVariables: true,
  check({ content, declaredVariables }) {
    const declared = new Set((declaredVariables ?? []).map((v) => v.name));
    const findings: RuleFinding[] = [];
    const seen = new Set<string>();

    for (const ref of collectReferencedVariables(content)) {
      if (declared.has(ref.name) || seen.has(ref.name)) {
        continue;
      }
      seen.add(ref.name);
      findings.push({
        message: `Variable "${ref.name}" is used but not declared.`,
        path: ref.path,
        meta: { variable: ref.name, source: ref.source },
      });
    }

    return findings;
  },
};
