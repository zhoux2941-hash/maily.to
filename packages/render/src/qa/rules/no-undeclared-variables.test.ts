import { noUndeclaredVariables } from './no-undeclared-variables';

describe('noUndeclaredVariables', () => {
  const ctx = (content: any, declaredVariables?: string[]) => ({
    content,
    declaredVariables,
  });

  it('should skip check when declaredVariables is not provided', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'variable', attrs: { id: 'name' } }],
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should skip check when declaredVariables is empty array', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: 'name' } }],
            },
          ],
        },
        []
      )
    );
    expect(result).toHaveLength(0);
  });

  it('should pass when all variables are declared', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'variable', attrs: { id: 'name' } },
                { type: 'variable', attrs: { id: 'email' } },
              ],
            },
          ],
        },
        ['name', 'email']
      )
    );
    expect(result).toHaveLength(0);
  });

  it('should fail when a variable is not declared', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: 'unknown' } }],
            },
          ],
        },
        ['name', 'email']
      )
    );
    expect(result).toHaveLength(1);
    expect(result[0].ruleId).toBe('no-undeclared-variables');
    expect(result[0].severity).toBe('warning');
    expect(result[0].nodeType).toBe('variable');
    expect(result[0].message).toContain('unknown');
  });

  it('should fail for variable with empty id', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: '' } }],
            },
          ],
        },
        ['name']
      )
    );
    expect(result).toHaveLength(1);
  });

  it('should report multiple undeclared variables', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'variable', attrs: { id: 'name' } },
                { type: 'variable', attrs: { id: 'foo' } },
                { type: 'variable', attrs: { id: 'bar' } },
              ],
            },
          ],
        },
        ['name']
      )
    );
    expect(result).toHaveLength(2);
  });

  it('should pass when no variables exist in the document', () => {
    const result = noUndeclaredVariables.checkAST!(
      ctx(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        ['name']
      )
    );
    expect(result).toHaveLength(0);
  });
});
