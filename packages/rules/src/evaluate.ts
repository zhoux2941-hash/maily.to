import type { JSONContent } from '@tiptap/core';
import type {
  EvaluateOptions,
  QaIssue,
  QaReport,
  QaSummary,
  RulePhase,
} from './types';
import { DEFAULT_RULESET, getActiveRules } from './registry';

/**
 * The single entry point used by every surface (editor live state, list scan,
 * preview endpoint, pre-send validation). Runs the active rules across the
 * requested phases and returns one unified report.
 *
 * - `document` rules run against the JSON tree.
 * - `rendered` rules run only when `html` is supplied; otherwise they are
 *   deferred (reported, not failed) so callers without HTML (e.g. the live
 *   editor) can show "checked on preview/send".
 */
export function evaluate(
  content: JSONContent,
  options: EvaluateOptions = {}
): QaReport {
  const {
    ruleset = DEFAULT_RULESET,
    declaredVariables,
    html,
    phases = ['document', 'rendered'],
  } = options;

  const wantDocument = phases.includes('document');
  const wantRendered = phases.includes('rendered');
  const hasHtml = typeof html === 'string';

  const issues: QaIssue[] = [];
  const deferredRuleIds: string[] = [];

  for (const { rule, severity, options: ruleOptions } of getActiveRules(
    ruleset
  )) {
    if (rule.phase === 'document') {
      if (!wantDocument) {
        continue;
      }
      if (rule.requiresDeclaredVariables && !declaredVariables) {
        deferredRuleIds.push(rule.id);
        continue;
      }
      const findings = rule.check({ content, declaredVariables, options: ruleOptions });
      for (const finding of findings) {
        issues.push({ ...finding, ruleId: rule.id, phase: 'document', severity });
      }
    } else {
      // rendered phase: only runs with HTML, otherwise deferred
      if (!wantRendered || !hasHtml) {
        deferredRuleIds.push(rule.id);
        continue;
      }
      const findings = rule.check({ content, html, options: ruleOptions });
      for (const finding of findings) {
        issues.push({ ...finding, ruleId: rule.id, phase: 'rendered', severity });
      }
    }
  }

  const summary: QaSummary = { error: 0, warning: 0, info: 0 };
  for (const issue of issues) {
    summary[issue.severity] += 1;
  }

  const evaluatedPhases: RulePhase[] = [];
  if (wantDocument) {
    evaluatedPhases.push('document');
  }
  if (wantRendered && hasHtml) {
    evaluatedPhases.push('rendered');
  }

  return {
    ok: summary.error === 0,
    issues,
    summary,
    evaluatedPhases,
    deferredRuleIds,
  };
}
