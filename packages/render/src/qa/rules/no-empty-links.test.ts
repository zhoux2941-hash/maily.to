import { noEmptyLinks } from './no-empty-links';

describe('noEmptyLinks', () => {
  const ctx = (content: any) => ({ content });

  it('should pass when button has a URL', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: 'https://example.com', text: 'Click me' },
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should fail when button has empty URL', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: '', text: 'Click me' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
    expect(result[0].ruleId).toBe('no-empty-links');
    expect(result[0].severity).toBe('error');
    expect(result[0].nodeType).toBe('button');
  });

  it('should fail when button has whitespace-only URL', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: '   ', text: 'Click me' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
  });

  it('should fail when button has no url attribute', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { text: 'Click me' },
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
  });

  it('should fail when link mark has empty href', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Click here',
                marks: [{ type: 'link', attrs: { href: '' } }],
              },
            ],
          },
        ],
      })
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodeType).toBe('link');
  });

  it('should pass when link mark has valid href', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Click here',
                marks: [
                  { type: 'link', attrs: { href: 'https://example.com' } },
                ],
              },
            ],
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });

  it('should report multiple violations', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: '', text: 'Button 1' },
          },
          {
            type: 'button',
            attrs: { url: 'https://example.com', text: 'Button 2' },
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'link',
                marks: [{ type: 'link', attrs: { href: '' } }],
              },
            ],
          },
        ],
      })
    );
    expect(result).toHaveLength(2);
  });

  it('should pass when no links or buttons exist', () => {
    const result = noEmptyLinks.checkAST!(
      ctx({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Just text' }],
          },
        ],
      })
    );
    expect(result).toHaveLength(0);
  });
});
