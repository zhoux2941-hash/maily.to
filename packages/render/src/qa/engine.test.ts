import type { QARule } from './types';
import { QARuleEngine } from './engine';

const passingRule: QARule = {
  id: 'pass',
  name: 'Pass Rule',
  description: 'Always passes',
  severity: 'error',
  phase: 'ast',
  checkAST: () => [],
};

const failingRule: QARule = {
  id: 'fail',
  name: 'Fail Rule',
  description: 'Always fails',
  severity: 'error',
  phase: 'ast',
  checkAST: () => [
    {
      ruleId: 'fail',
      severity: 'error',
      message: 'Always fails',
    },
  ],
};

const warningRule: QARule = {
  id: 'warn',
  name: 'Warn Rule',
  description: 'Always warns',
  severity: 'warning',
  phase: 'ast',
  checkAST: () => [
    {
      ruleId: 'warn',
      severity: 'warning',
      message: 'Always warns',
    },
  ],
};

const renderRule: QARule = {
  id: 'render-check',
  name: 'Render Check',
  description: 'Checks rendered HTML',
  severity: 'error',
  phase: 'render',
  checkRender: ({ html }) => {
    if (html.includes('forbidden')) {
      return [
        {
          ruleId: 'render-check',
          severity: 'error',
          message: 'Found forbidden text in rendered HTML',
        },
      ];
    }
    return [];
  },
};

describe('QARuleEngine', () => {
  it('should use default rules when none provided', () => {
    const engine = new QARuleEngine();
    expect(engine.getRules().length).toBeGreaterThan(0);
  });

  it('should use custom rules when provided', () => {
    const engine = new QARuleEngine([passingRule]);
    expect(engine.getRules()).toHaveLength(1);
    expect(engine.getRules()[0].id).toBe('pass');
  });

  it('should add rules', () => {
    const engine = new QARuleEngine([]);
    engine.addRule(passingRule);
    expect(engine.getRules()).toHaveLength(1);
  });

  it('should replace existing rule with same id on addRule', () => {
    const engine = new QARuleEngine([passingRule]);
    const replacement = { ...passingRule, name: 'Replacement' };
    engine.addRule(replacement);
    expect(engine.getRules()).toHaveLength(1);
    expect(engine.getRules()[0].name).toBe('Replacement');
  });

  it('should remove rules', () => {
    const engine = new QARuleEngine([passingRule, failingRule]);
    engine.removeRule('fail');
    expect(engine.getRules()).toHaveLength(1);
    expect(engine.getRules()[0].id).toBe('pass');
  });

  it('should disable and enable rules', () => {
    const engine = new QARuleEngine([passingRule, failingRule]);
    engine.disableRule('fail');
    expect(engine.getRules()).toHaveLength(1);

    engine.enableRule('fail');
    expect(engine.getRules()).toHaveLength(2);
  });

  it('should filter rules by phase', () => {
    const engine = new QARuleEngine([passingRule, renderRule]);
    expect(engine.getRules('ast')).toHaveLength(1);
    expect(engine.getRules('render')).toHaveLength(1);
  });

  describe('checkAST', () => {
    it('should return empty result when all rules pass', () => {
      const engine = new QARuleEngine([passingRule]);
      const result = engine.checkAST({ type: 'doc', content: [] });

      expect(result.violations).toHaveLength(0);
      expect(result.hasErrors).toBe(false);
      expect(result.hasWarnings).toBe(false);
      expect(result.stats.total).toBe(0);
    });

    it('should collect violations from failing rules', () => {
      const engine = new QARuleEngine([failingRule, warningRule]);
      const result = engine.checkAST({ type: 'doc', content: [] });

      expect(result.violations).toHaveLength(2);
      expect(result.hasErrors).toBe(true);
      expect(result.hasWarnings).toBe(true);
      expect(result.stats.errors).toBe(1);
      expect(result.stats.warnings).toBe(1);
    });

    it('should skip disabled rules', () => {
      const engine = new QARuleEngine([failingRule]);
      engine.disableRule('fail');
      const result = engine.checkAST({ type: 'doc', content: [] });

      expect(result.violations).toHaveLength(0);
    });

    it('should not throw on rule execution errors', () => {
      const brokenRule: QARule = {
        id: 'broken',
        name: 'Broken',
        description: 'Throws',
        severity: 'error',
        phase: 'ast',
        checkAST: () => {
          throw new Error('boom');
        },
      };

      const engine = new QARuleEngine([brokenRule]);
      expect(() =>
        engine.checkAST({ type: 'doc', content: [] })
      ).not.toThrow();
    });
  });

  describe('checkRender', () => {
    it('should check rendered HTML', () => {
      const engine = new QARuleEngine([renderRule]);

      const passResult = engine.checkRender('<p>hello</p>', {
        type: 'doc',
        content: [],
      });
      expect(passResult.hasErrors).toBe(false);

      const failResult = engine.checkRender('<p>forbidden</p>', {
        type: 'doc',
        content: [],
      });
      expect(failResult.hasErrors).toBe(true);
      expect(failResult.violations[0].ruleId).toBe('render-check');
    });
  });

  describe('checkFull', () => {
    it('should merge AST and render violations', async () => {
      const engine = new QARuleEngine([failingRule, renderRule]);

      const result = await engine.checkFull(
        { type: 'doc', content: [] },
        { html: '<p>forbidden</p>' }
      );

      expect(result.violations).toHaveLength(2);
      expect(result.hasErrors).toBe(true);
      expect(result.stats.total).toBe(2);
    });

    it('should render HTML if not provided and render rules exist', async () => {
      const engine = new QARuleEngine([renderRule]);

      // No html provided — engine will render internally
      const result = await engine.checkFull({
        type: 'doc',
        content: [{ type: 'paragraph', content: [] }],
      });

      // Should not fail because rendered HTML won't contain "forbidden"
      expect(result.hasErrors).toBe(false);
    });

    it('should skip rendering if no render rules exist', async () => {
      const engine = new QARuleEngine([passingRule]);

      const result = await engine.checkFull({
        type: 'doc',
        content: [],
      });

      expect(result.hasErrors).toBe(false);
      expect(result.stats.total).toBe(0);
    });
  });
});
