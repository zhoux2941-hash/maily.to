import { requireUnsubscribe } from './require-unsubscribe';

describe('requireUnsubscribe', () => {
  const astCtx = (content: any) => ({ content });
  const renderCtx = (html: string, content: any) => ({ html, content });

  describe('checkAST', () => {
    it('should pass when link mark contains unsubscribe href', () => {
      const result = requireUnsubscribe.checkAST!(
        astCtx({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Unsubscribe here',
                  marks: [
                    {
                      type: 'link',
                      attrs: { href: 'https://example.com/unsubscribe' },
                    },
                  ],
                },
              ],
            },
          ],
        })
      );
      expect(result).toHaveLength(0);
    });

    it('should pass when text content mentions unsubscribe', () => {
      const result = requireUnsubscribe.checkAST!(
        astCtx({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Click to unsubscribe from our emails' },
              ],
            },
          ],
        })
      );
      expect(result).toHaveLength(0);
    });

    it('should pass when button URL contains unsubscribe', () => {
      const result = requireUnsubscribe.checkAST!(
        astCtx({
          type: 'doc',
          content: [
            {
              type: 'button',
              attrs: { url: 'https://example.com/unsubscribe', text: 'Opt out' },
            },
          ],
        })
      );
      expect(result).toHaveLength(0);
    });

    it('should fail when no unsubscribe reference exists', () => {
      const result = requireUnsubscribe.checkAST!(
        astCtx({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello world' }],
            },
          ],
        })
      );
      expect(result).toHaveLength(1);
      expect(result[0].ruleId).toBe('require-unsubscribe');
      expect(result[0].severity).toBe('warning');
    });
  });

  describe('checkRender', () => {
    it('should pass when rendered HTML contains unsubscribe', () => {
      const result = requireUnsubscribe.checkRender!(
        renderCtx(
          '<p><a href="https://example.com/unsubscribe">Unsubscribe</a></p>',
          { type: 'doc', content: [] }
        )
      );
      expect(result).toHaveLength(0);
    });

    it('should fail when rendered HTML has no unsubscribe', () => {
      const result = requireUnsubscribe.checkRender!(
        renderCtx('<p>Hello world</p>', { type: 'doc', content: [] })
      );
      expect(result).toHaveLength(1);
    });
  });
});
