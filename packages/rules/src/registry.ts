import type { Rule, RuleSetConfig, RuleSeverity } from './types';
import {
  imageAltRule,
  maxRenderedSizeRule,
  noEmptyLinkRule,
  noUndeclaredVariableRule,
  requireFooterRule,
  requireUnsubscribeRule,
} from './rules';

/** All built-in rules. Add new rules here to make them available everywhere. */
export const BUILTIN_RULES: Rule[] = [
  requireFooterRule,
  requireUnsubscribeRule,
  imageAltRule,
  noEmptyLinkRule,
  noUndeclaredVariableRule,
  maxRenderedSizeRule,
];

/** Default binding: every built-in rule enabled at its default severity. */
export const DEFAULT_RULESET: RuleSetConfig = Object.fromEntries(
  BUILTIN_RULES.map((rule) => [rule.id, { enabled: true }])
);

export interface ActiveRule {
  rule: Rule;
  severity: RuleSeverity;
  options?: Record<string, unknown>;
}

/**
 * Resolve which rules are active for a ruleset. A rule runs iff it appears in
 * the ruleset with `enabled !== false`. The ruleset is authoritative (the
 * default value is `DEFAULT_RULESET`).
 */
export function getActiveRules(
  ruleset: RuleSetConfig = DEFAULT_RULESET
): ActiveRule[] {
  const active: ActiveRule[] = [];
  for (const rule of BUILTIN_RULES) {
    const config = ruleset[rule.id];
    if (!config || config.enabled === false) {
      continue;
    }
    active.push({
      rule,
      severity: config.severity ?? rule.defaultSeverity,
      options: config.options,
    });
  }
  return active;
}
