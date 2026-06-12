import type { JSONContent } from '@tiptap/core';

/**
 * The phase in which a QA rule is evaluated.
 * - `ast`: runs on the TipTap JSONContent tree (client + server)
 * - `render`: runs on the final rendered HTML string (server only)
 */
export type CheckPhase = 'ast' | 'render';

/**
 * Severity level of a QA violation.
 * - `error`: blocks sending, must be fixed
 * - `warning`: displayed to user but does not block
 */
export type Severity = 'error' | 'warning';

/**
 * A single violation produced by a QA rule.
 */
export interface QAViolation {
  /** The rule that produced this violation */
  ruleId: string;
  /** Severity level */
  severity: Severity;
  /** Human-readable message describing the violation */
  message: string;
  /** The node type that caused the violation (e.g., "image", "button") */
  nodeType?: string;
  /** Dot-separated path to the offending node in the JSON tree (e.g., "content.2.content.0") */
  path?: string;
}

/**
 * Context passed to AST-phase rules.
 */
export interface ASTCheckContext {
  /** The full TipTap JSONContent document */
  content: JSONContent;
  /** Optional list of declared variable names for undeclared-variable checks */
  declaredVariables?: string[];
}

/**
 * Context passed to render-phase rules.
 */
export interface RenderCheckContext {
  /** The final rendered HTML string */
  html: string;
  /** The original TipTap JSONContent document */
  content: JSONContent;
}

/**
 * A QA rule definition. Each rule declares its phase(s) and provides
 * the corresponding check function(s).
 */
export interface QARule {
  /** Unique identifier (e.g., "require-footer") */
  id: string;
  /** Human-readable name */
  name: string;
  /** Description of what this rule checks */
  description: string;
  /** Default severity when this rule is violated */
  severity: Severity;
  /** Which phase(s) this rule runs in */
  phase: CheckPhase | CheckPhase[];
  /** AST-phase check function */
  checkAST?: (ctx: ASTCheckContext) => QAViolation[];
  /** Render-phase check function */
  checkRender?: (ctx: RenderCheckContext) => QAViolation[];
}

/**
 * Aggregated result of running QA rules.
 */
export interface QAResult {
  /** All violations found */
  violations: QAViolation[];
  /** Whether any error-severity violations were found */
  hasErrors: boolean;
  /** Whether any warning-severity violations were found */
  hasWarnings: boolean;
  /** Summary statistics */
  stats: {
    total: number;
    errors: number;
    warnings: number;
  };
}
