import { requireFooter } from './require-footer';

describe('requireFooter', () => {
  const ctx = (content: any) => ({ content });

  it('should pass when footer exists', () => {
    const result = requireFooter.checkAST!(
      ctx({
        type: 'doc',
        content: [
          { type: 'paragraph', content: [] },
          { type: 'footer', content: [{ type: 'text', text: '© 2024' }] },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should pass when footer is nested inside a section', () => {
    const result = requireFooter.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'section',
            content: [
              {
                type: 'footer',
                content: [{ type: 'text', text: '© 2024' }],
              },
            ],
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should fail when no footer exists', () => {
    const result = requireFooter.checkAST!(
      ctx({
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
        ],
      })
    );
    expect(result).toHaveLength(1);
    expect(result[0].ruleId).toBe('require-footer');
    expect(result[0].severity).toBe('error');
  });

  it('should fail on empty document', () => {
    const result = requireFooter.checkAST!(
      ctx({ type: 'doc', content: [] })
    );
    expect(result).toHaveLength(1);
  });
});
