import type { JSONContent } from '@tiptap/core';
import { evaluate } from './index';
import type { RuleSetConfig } from './index';

// Run a single rule by enabling only it.
function only(ruleId: string, options?: Record<string, unknown>): RuleSetConfig {
  return { [ruleId]: { enabled: true, ...(options ? { options } : {}) } };
}

const text = (value: string, marks?: JSONContent['marks']): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks ? { marks } : {}),
});

const paragraph = (...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  content,
});

const doc = (...content: JSONContent[]): JSONContent => ({
  type: 'doc',
  content,
});

describe('require-footer', () => {
  it('fails when there is no footer', () => {
    const report = evaluate(doc(paragraph(text('hi'))), {
      ruleset: only('require-footer'),
    });
    expect(report.ok).toBe(false);
    expect(report.summary.error).toBe(1);
    expect(report.issues[0].ruleId).toBe('require-footer');
  });

  it('passes when a footer node exists', () => {
    const report = evaluate(
      doc({ type: 'footer', content: [text('© Acme')] }),
      { ruleset: only('require-footer') }
    );
    expect(report.ok).toBe(true);
    expect(report.issues).toHaveLength(0);
  });
});

describe('require-unsubscribe', () => {
  it('fails when nothing references unsubscribe', () => {
    const report = evaluate(doc(paragraph(text('hello'))), {
      ruleset: only('require-unsubscribe'),
    });
    expect(report.ok).toBe(false);
  });

  it('passes with an unsubscribe link mark', () => {
    const link = text('Unsubscribe', [
      { type: 'link', attrs: { href: 'https://acme.com/unsubscribe' } },
    ]);
    const report = evaluate(doc({ type: 'footer', content: [link] }), {
      ruleset: only('require-unsubscribe'),
    });
    expect(report.ok).toBe(true);
  });

  it('passes when an unsubscribe variable is referenced', () => {
    const report = evaluate(
      doc(
        paragraph({
          type: 'variable',
          attrs: { id: 'unsubscribe_url' },
        })
      ),
      { ruleset: only('require-unsubscribe') }
    );
    expect(report.ok).toBe(true);
  });

  it('supports a custom pattern via options', () => {
    const report = evaluate(
      doc(paragraph(text('Manage preferences'))),
      { ruleset: only('require-unsubscribe', { pattern: 'manage preferences' }) }
    );
    expect(report.ok).toBe(true);
  });
});

describe('image-alt', () => {
  it('warns on images without alt and ignores ones with alt', () => {
    const report = evaluate(
      doc(
        { type: 'image', attrs: { src: 'a.png' } },
        { type: 'image', attrs: { src: 'b.png', alt: 'A cat' } },
        { type: 'logo', attrs: { src: 'logo.png', alt: '  ' } }
      ),
      { ruleset: only('image-alt') }
    );
    expect(report.summary.warning).toBe(2); // empty image + whitespace-only logo
    expect(report.ok).toBe(true); // warnings do not block
    expect(report.issues.map((i) => i.nodeType).sort()).toEqual([
      'image',
      'logo',
    ]);
  });
});

describe('no-empty-link', () => {
  it('flags empty button, placeholder text link and empty link card', () => {
    const report = evaluate(
      doc(
        { type: 'button', attrs: { url: '' } },
        { type: 'button', attrs: { url: 'https://ok.com' } },
        paragraph(
          text('broken', [{ type: 'link', attrs: { href: '#' } }]),
          text('fine', [{ type: 'link', attrs: { href: 'https://ok.com' } }])
        ),
        { type: 'linkCard', attrs: { link: '' } }
      ),
      { ruleset: only('no-empty-link') }
    );
    expect(report.summary.error).toBe(3);
  });

  it('skips variable-driven links', () => {
    const report = evaluate(
      doc(
        { type: 'button', attrs: { url: 'cta_url', isUrlVariable: true } },
        paragraph(
          text('go', [
            { type: 'link', attrs: { href: 'link_url', isUrlVariable: true } },
          ])
        )
      ),
      { ruleset: only('no-empty-link') }
    );
    expect(report.ok).toBe(true);
  });
});

describe('no-undeclared-variable', () => {
  const content = doc(
    paragraph({ type: 'variable', attrs: { id: 'first_name' } }),
    paragraph({ type: 'variable', attrs: { id: 'company' } })
  );

  it('is deferred when no schema is provided', () => {
    const report = evaluate(content, {
      ruleset: only('no-undeclared-variable'),
    });
    expect(report.deferredRuleIds).toContain('no-undeclared-variable');
    expect(report.issues).toHaveLength(0);
    expect(report.ok).toBe(true);
  });

  it('flags references missing from the declared schema', () => {
    const report = evaluate(content, {
      ruleset: only('no-undeclared-variable'),
      declaredVariables: [{ name: 'first_name' }],
    });
    expect(report.deferredRuleIds).not.toContain('no-undeclared-variable');
    expect(report.summary.error).toBe(1);
    expect(report.issues[0].meta?.variable).toBe('company');
  });

  it('passes when all references are declared', () => {
    const report = evaluate(content, {
      ruleset: only('no-undeclared-variable'),
      declaredVariables: [{ name: 'first_name' }, { name: 'company' }],
    });
    expect(report.ok).toBe(true);
    expect(report.issues).toHaveLength(0);
  });
});

describe('max-rendered-size (rendered phase)', () => {
  const content = doc(paragraph(text('hello')));

  it('warns when the rendered html exceeds the limit', () => {
    const report = evaluate(content, {
      ruleset: only('max-rendered-size', { maxBytes: 5 }),
      html: '<p>hello world</p>',
    });
    expect(report.summary.warning).toBe(1);
    expect(report.evaluatedPhases).toContain('rendered');
  });

  it('passes when under the limit', () => {
    const report = evaluate(content, {
      ruleset: only('max-rendered-size'),
      html: '<p>hello</p>',
    });
    expect(report.ok).toBe(true);
    expect(report.issues).toHaveLength(0);
  });

  it('is deferred without html', () => {
    const report = evaluate(content, {
      ruleset: only('max-rendered-size'),
    });
    expect(report.deferredRuleIds).toContain('max-rendered-size');
    expect(report.evaluatedPhases).not.toContain('rendered');
  });

  it('is deferred when only the document phase is requested', () => {
    const report = evaluate(content, {
      ruleset: only('max-rendered-size'),
      html: '<p>way too big</p>',
      phases: ['document'],
    });
    expect(report.deferredRuleIds).toContain('max-rendered-size');
    expect(report.issues).toHaveLength(0);
  });
});

describe('orchestrator', () => {
  it('applies severity overrides from the ruleset', () => {
    const report = evaluate(doc(paragraph(text('no footer here'))), {
      ruleset: { 'require-footer': { enabled: true, severity: 'warning' } },
    });
    expect(report.summary.warning).toBe(1);
    expect(report.summary.error).toBe(0);
    expect(report.ok).toBe(true); // downgraded to warning => no longer blocks
  });

  it('skips rules that are disabled', () => {
    const report = evaluate(doc(paragraph(text('x'))), {
      ruleset: { 'require-footer': { enabled: false } },
    });
    expect(report.issues).toHaveLength(0);
  });

  it('the same default ruleset is shared across phases', () => {
    // A clean document with a footer + unsubscribe + alt'd image + real link.
    const clean = doc(
      { type: 'image', attrs: { src: 'a.png', alt: 'Logo' } },
      paragraph(text('Hi there')),
      { type: 'button', attrs: { url: 'https://acme.com', text: 'Open' } },
      {
        type: 'footer',
        content: [
          text('Unsubscribe', [
            { type: 'link', attrs: { href: 'https://acme.com/unsubscribe' } },
          ]),
        ],
      }
    );

    // Document phase only (editor live): rendered rule deferred, no errors.
    const live = evaluate(clean, { phases: ['document'] });
    expect(live.ok).toBe(true);
    expect(live.deferredRuleIds).toContain('max-rendered-size');
    expect(live.deferredRuleIds).toContain('no-undeclared-variable');

    // Full run with html (preview/send): rendered phase evaluated too.
    const full = evaluate(clean, { html: '<p>small</p>' });
    expect(full.ok).toBe(true);
    expect(full.evaluatedPhases).toEqual(['document', 'rendered']);
  });
});
