import type { JSONContent } from '@tiptap/core';
import type {
  CheckPhase,
  QAResult,
  QARule,
  QAViolation,
  ASTCheckContext,
  RenderCheckContext,
} from './types';
import { getDefaultRules } from './rules';
import { render as mailyRender } from '../render';
import type { MailyConfig, RenderOptions } from '../maily';

/**
 * The QA Rule Engine runs a set of rules against template content
 * and/or rendered HTML, producing a unified violation result.
 *
 * Rules can operate in two phases:
 * - **AST phase**: runs on the TipTap JSONContent tree (client + server)
 * - **Render phase**: runs on the final HTML string (server only)
 *
 * @example
 * ```ts
 * const engine = new QARuleEngine();
 *
 * // Client-side: AST-only checks for real-time feedback
 * const astResult = engine.checkAST(editor.getJSON());
 *
 * // Server-side: full checks (AST + render)
 * const fullResult = await engine.checkFull(content);
 * ```
 */
export class QARuleEngine {
  private rules: QARule[];
  private disabledRuleIds: Set<string> = new Set();

  constructor(rules?: QARule[]) {
    this.rules = rules ?? getDefaultRules();
  }

  /** Add a custom rule to the engine. */
  addRule(rule: QARule): void {
    // Replace if already exists (same id)
    this.rules = this.rules.filter((r) => r.id !== rule.id);
    this.rules.push(rule);
  }

  /** Remove a rule by its ID. */
  removeRule(ruleId: string): void {
    this.rules = this.rules.filter((r) => r.id !== ruleId);
  }

  /** Disable a rule (it stays registered but won't run). */
  disableRule(ruleId: string): void {
    this.disabledRuleIds.add(ruleId);
  }

  /** Re-enable a previously disabled rule. */
  enableRule(ruleId: string): void {
    this.disabledRuleIds.delete(ruleId);
  }

  /** Get all registered rules, optionally filtered by phase. */
  getRules(phase?: CheckPhase): QARule[] {
    let rules = this.rules.filter((r) => !this.disabledRuleIds.has(r.id));

    if (phase) {
      rules = rules.filter((r) => {
        const phases = Array.isArray(r.phase) ? r.phase : [r.phase];
        return phases.includes(phase);
      });
    }

    return rules;
  }

  /**
   * Run AST-phase checks only. Suitable for client-side real-time validation.
   */
  checkAST(
    content: JSONContent,
    options?: { declaredVariables?: string[] }
  ): QAResult {
    const ctx: ASTCheckContext = {
      content,
      declaredVariables: options?.declaredVariables,
    };

    const violations: QAViolation[] = [];
    const astRules = this.getRules('ast');

    for (const rule of astRules) {
      if (!rule.checkAST) continue;

      try {
        const ruleViolations = rule.checkAST(ctx);
        violations.push(...ruleViolations);
      } catch {
        // Rule execution errors are silently skipped —
        // a broken rule should never block the user.
      }
    }

    return buildResult(violations);
  }

  /**
   * Run render-phase checks only. Requires pre-rendered HTML.
   */
  checkRender(html: string, content: JSONContent): QAResult {
    const ctx: RenderCheckContext = { html, content };

    const violations: QAViolation[] = [];
    const renderRules = this.getRules('render');

    for (const rule of renderRules) {
      if (!rule.checkRender) continue;

      try {
        const ruleViolations = rule.checkRender(ctx);
        violations.push(...ruleViolations);
      } catch {
        // Rule execution errors are silently skipped.
      }
    }

    return buildResult(violations);
  }

  /**
   * Run both AST and render phases, merging all violations into a single result.
   * If `html` is not provided, the content will be rendered internally.
   */
  async checkFull(
    content: JSONContent,
    options?: {
      html?: string;
      declaredVariables?: string[];
      renderConfig?: MailyConfig & RenderOptions;
    }
  ): Promise<QAResult> {
    // 1. AST phase
    const astResult = this.checkAST(content, {
      declaredVariables: options?.declaredVariables,
    });

    // 2. Render phase — render HTML if not provided
    let html = options?.html;
    const renderRules = this.getRules('render');

    if (renderRules.length > 0 && !html) {
      html = await mailyRender(content, options?.renderConfig);
    }

    const renderViolations: QAViolation[] = [];
    if (html) {
      const renderResult = this.checkRender(html, content);
      renderViolations.push(...renderResult.violations);
    }

    // 3. Merge
    const allViolations = [...astResult.violations, ...renderViolations];
    return buildResult(allViolations);
  }
}

/**
 * Build a QAResult from a flat list of violations.
 */
function buildResult(violations: QAViolation[]): QAResult {
  const errors = violations.filter((v) => v.severity === 'error').length;
  const warnings = violations.filter((v) => v.severity === 'warning').length;

  return {
    violations,
    hasErrors: errors > 0,
    hasWarnings: warnings > 0,
    stats: {
      total: violations.length,
      errors,
      warnings,
    },
  };
}
