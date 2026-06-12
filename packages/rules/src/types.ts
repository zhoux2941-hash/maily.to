import type { JSONContent } from '@tiptap/core';

export type RuleSeverity = 'error' | 'warning' | 'info';
export type RulePhase = 'document' | 'rendered';

/**
 * Minimal, local mirror of the editor's `Variable` shape
 * (`packages/core/src/editor/nodes/variable/variable.ts`). Kept local so the
 * engine never depends on `@maily-to/core` and stays usable in any runtime.
 */
export interface DeclaredVariable {
  name: string;
  required?: boolean;
  label?: string;
}

/** A single problem found by a rule. */
export interface QaIssue {
  ruleId: string;
  severity: RuleSeverity;
  phase: RulePhase;
  message: string;
  /** Index path into the JSON tree (document-phase rules). */
  path?: number[];
  /** The offending node type, when applicable. */
  nodeType?: string;
  meta?: Record<string, unknown>;
}

/** What a rule returns; the engine fills in `ruleId`/`severity`/`phase`. */
export type RuleFinding = Omit<QaIssue, 'ruleId' | 'severity' | 'phase'>;

export interface DocumentRuleInput {
  content: JSONContent;
  declaredVariables?: DeclaredVariable[];
  options?: Record<string, unknown>;
}

export interface RenderedRuleInput {
  /** The final rendered HTML, supplied by the caller (engine never renders). */
  html: string;
  content: JSONContent;
  options?: Record<string, unknown>;
}

interface BaseRule {
  id: string;
  title: string;
  description?: string;
  defaultSeverity: RuleSeverity;
}

export interface DocumentRule extends BaseRule {
  phase: 'document';
  /**
   * When true, the rule is skipped (deferred) unless `declaredVariables` is
   * provided, so it never produces noise without a configured variable schema.
   */
  requiresDeclaredVariables?: boolean;
  check(input: DocumentRuleInput): RuleFinding[];
}

export interface RenderedRule extends BaseRule {
  phase: 'rendered';
  check(input: RenderedRuleInput): RuleFinding[];
}

export type Rule = DocumentRule | RenderedRule;

/** Per-rule binding, keyed by rule id. JSON-serializable for per-template storage. */
export interface RuleConfig {
  enabled?: boolean;
  severity?: RuleSeverity;
  options?: Record<string, unknown>;
}

export type RuleSetConfig = Record<string, RuleConfig>;

export interface EvaluateOptions {
  /** Defaults to `DEFAULT_RULESET`. A rule runs iff present and `enabled !== false`. */
  ruleset?: RuleSetConfig;
  declaredVariables?: DeclaredVariable[];
  /** Provide the rendered HTML to enable `rendered`-phase rules. */
  html?: string;
  /** Restrict to specific phases. Defaults to both. */
  phases?: RulePhase[];
}

export interface QaSummary {
  error: number;
  warning: number;
  info: number;
}

export interface QaReport {
  /** True when there are no `error`-severity issues among evaluated rules. */
  ok: boolean;
  issues: QaIssue[];
  summary: QaSummary;
  evaluatedPhases: RulePhase[];
  /** Rules that did not run this pass (rendered rules without HTML, or
   * variable rules without a declared schema). They are not failures. */
  deferredRuleIds: string[];
}
