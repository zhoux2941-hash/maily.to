import { evaluate, DEFAULT_RULESET } from '@maily-to/rules';
import type {
  DeclaredVariable,
  EvaluateOptions,
  QaIssue,
  QaReport,
  RuleSetConfig,
  RuleSeverity,
} from '@maily-to/rules';
import type { Database } from '~/types/database';

export { evaluate, DEFAULT_RULESET };
export type {
  DeclaredVariable,
  EvaluateOptions,
  QaIssue,
  QaReport,
  RuleSetConfig,
  RuleSeverity,
};

type TemplateRow = Database['public']['Tables']['mails']['Row'];

/**
 * The single place declared variables are sourced for QA across every surface
 * (editor live state, preview endpoint, pre-send validation).
 *
 * Today the `mails` table stores no variable schema, so this returns
 * `undefined`, which keeps the `no-undeclared-variable` rule deferred (reported,
 * never failed) so it is not noisy without a schema. When a per-template
 * variable schema is added (a DB column or an editor `variables` prop), change
 * ONLY this function and the rule activates everywhere at once.
 */
export function getDeclaredVariables(
  _template?: TemplateRow
): DeclaredVariable[] | undefined {
  return undefined;
}
