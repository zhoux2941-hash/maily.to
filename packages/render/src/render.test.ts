import { Maily, render, LinkRewriteError } from './index';
import { Preheader } from './preheader';

describe('render', () => {
  it('should replace variables with values', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: {
                id: 'name',
                fallback: 'Buddy',
              },
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setVariableValue('name', 'John Doe');
    const result = await maily.render({
      plainText: true,
    });

    expect(result).toMatchInlineSnapshot(`"John Doe"`);
  });

  it('should replace variables with default formatted value', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: {
                id: 'name',
                fallback: 'Buddy',
              },
            },
          ],
        },
      ],
    };
    const result = await render(content, {
      plainText: true,
    });
    expect(result).toMatchInlineSnapshot(`"{{name,fallback=Buddy}}"`);
  });

  it('should replace variables formatter with custom formatter', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: {
                id: 'name',
                fallback: 'Buddy',
              },
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setVariableFormatter((options) => {
      const { fallback, variable } = options;
      return `[${variable},fallback=${fallback}]`;
    });
    const result = await maily.render({
      plainText: true,
    });

    expect(result).toMatchInlineSnapshot(`"[name,fallback=Buddy]"`);
  });

  it('should replace variables with fallback value', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: {
                id: 'name',
                fallback: 'Buddy',
              },
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setShouldReplaceVariableValues(true);
    const result = await maily.render({
      plainText: true,
    });

    expect(result).toMatchInlineSnapshot(`"Buddy"`);
  });

  it('should replace links with setLinkValue value', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: {
            textAlign: 'left',
          },
          content: [
            {
              type: 'text',
              marks: [
                {
                  type: 'link',
                  attrs: {
                    href: 'https://maily.to',
                    target: '_blank',
                    rel: 'noopener noreferrer nofollow',
                    class: null,
                  },
                },
              ],
              text: 'maily.to',
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setLinkValue('https://maily.to', 'https://maily.to/playground');
    const result = await maily.render({
      plainText: true,
    });

    expect(result).toMatchInlineSnapshot(
      `"maily.to https://maily.to/playground"`
    );
  });

  it("should replace unsubscribe_url in button's href", async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            mailyComponent: 'button',
            text: 'Unsubscribe',
            url: 'unsubscribe_url',
            isUrlVariable: true,
            alignment: 'left',
            variant: 'filled',
            borderRadius: 'smooth',
            buttonColor: 'rgb(0, 0, 0)',
            textColor: 'rgb(255, 255, 255)',
          },
        },
      ],
    };

    const maily = new Maily(content);
    maily.setVariableValue(
      'unsubscribe_url',
      'https://maily.to/unsubscribe_url'
    );
    const result = await maily.render({
      plainText: true,
    });

    expect(result).toMatchInlineSnapshot(
      `"Unsubscribe https://maily.to/unsubscribe_url"`
    );
  });

  it('should apply custom theme', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Custom Heading' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Custom Paragraph' }],
        },
      ],
    };

    const customTheme = {
      colors: {
        heading: 'rgb(255, 0, 0)',
        paragraph: 'rgb(0, 255, 0)',
      },
      fontSize: {
        paragraph: { size: '18px' },
      },
    };

    const maily = new Maily(content);
    maily.setTheme(customTheme);
    const result = await maily.render();

    expect(result).toContain('color:rgb(255, 0, 0)');
    expect(result).toContain('color:rgb(0, 255, 0)');
    expect(result).toContain('font-size:18px');
  });

  it('should remove preview header from text', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Empty Content' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'You will see me with the preview text' },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setPreviewText('You will not see me!');

    const html = await maily.render();
    const text = await maily.render({ plainText: true });

    expect(text).toBe('EMPTY CONTENT\n\nYou will see me with the preview text');
    expect(html).toContain('You will not see me!');
    expect(html).toContain('data-skip-in-text="true"');
  });

  describe('paragraph text direction', () => {
    it('should render paragraph with RTL direction', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: {
              textDirection: 'rtl',
            },
            content: [{ type: 'text', text: 'مرحبا بالعالم' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render();

      expect(result).toContain('direction:rtl');
    });

    it('should render paragraph with LTR direction by default', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Hello World' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render();

      expect(result).not.toContain('direction:rtl');
    });

    it('should not add direction style for explicit LTR', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: {
              textDirection: 'ltr',
            },
            content: [{ type: 'text', text: 'Hello World' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render();

      expect(result).not.toContain('direction:rtl');
      expect(result).not.toContain('direction:ltr');
    });
  });

  describe('footer text direction', () => {
    it('should render footer with RTL direction', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'footer',
            attrs: {
              textDirection: 'rtl',
            },
            content: [{ type: 'text', text: 'تذييل الصفحة' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render();

      expect(result).toContain('direction:rtl');
    });

    it('should render footer with LTR direction by default', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'footer',
            content: [{ type: 'text', text: 'Footer text' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render();

      expect(result).not.toContain('direction:rtl');
    });
  });

  it('should resolve link URL variables from repeat item payload', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: {
            each: 'links',
          },
          content: [
            {
              type: 'paragraph',
              attrs: {
                textAlign: 'left',
              },
              content: [
                {
                  type: 'text',
                  marks: [
                    {
                      type: 'link',
                      attrs: {
                        href: 'https://url',
                        target: '_blank',
                        rel: 'noopener noreferrer nofollow',
                        isUrlVariable: true,
                      },
                    },
                  ],
                  text: 'Click here',
                },
              ],
            },
          ],
        },
      ],
    };

    const maily = new Maily(content);
    maily.setPayloadValue('links', [
      { url: 'https://example.com/first' },
      { url: 'https://example.com/second' },
    ]);
    const result = await maily.render({ plainText: true });

    expect(result).toContain('https://example.com/first');
    expect(result).toContain('https://example.com/second');
  });

  describe('link rewrite strategy', () => {
    const linkDoc = (href: string, isUrlVariable = false) => ({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [
                {
                  type: 'link',
                  attrs: {
                    href,
                    target: '_blank',
                    rel: 'noopener noreferrer nofollow',
                    ...(isUrlVariable ? { isUrlVariable: true } : {}),
                  },
                },
              ],
              text: 'Click here',
            },
          ],
        },
      ],
    });

    it('replaces the domain of a link mark', async () => {
      const maily = new Maily(linkDoc('https://example.com/path'));
      maily.setLinkRewrite({
        replaceDomain: { from: 'example.com', to: 'links.example.com' },
      });
      const html = await maily.render();
      expect(html).toContain('https://links.example.com/path');
    });

    it('appends addQuery and trackingParams to a button URL', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: {
              text: 'Go',
              url: 'https://example.com/buy',
              alignment: 'left',
              variant: 'filled',
            },
          },
        ],
      };
      const maily = new Maily(content);
      maily.setLinkRewrite({
        addQuery: { ref: 'email' },
        trackingParams: { utm_source: 'newsletter', utm_medium: 'email' },
      });
      const html = await maily.render();
      expect(html).toContain('ref=email');
      expect(html).toContain('utm_source=newsletter');
      expect(html).toContain('utm_medium=email');
    });

    it('applies the transform escape hatch last', async () => {
      const maily = new Maily(linkDoc('https://example.com/'));
      maily.setLinkRewrite({
        addQuery: { a: '1' },
        transform: (url) => `${url}#section`,
      });
      const html = await maily.render();
      expect(html).toContain('a=1');
      expect(html).toContain('#section');
    });

    it('rewrites a variable link after it is resolved', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: {
              text: 'Unsubscribe',
              url: 'unsubscribe_url',
              isUrlVariable: true,
              alignment: 'left',
              variant: 'filled',
            },
          },
        ],
      };
      const maily = new Maily(content);
      maily.setVariableValue('unsubscribe_url', 'https://example.com/u/123');
      maily.setLinkRewrite({ trackingParams: { utm_source: 'news' } });
      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com/u/123');
      expect(result).toContain('utm_source=news');
    });

    it('rewrites links inside a repeat per item', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'links' },
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [
                      {
                        type: 'link',
                        attrs: { href: 'https://url', isUrlVariable: true },
                      },
                    ],
                    text: 'Click here',
                  },
                ],
              },
            ],
          },
        ],
      };
      const maily = new Maily(content);
      maily.setPayloadValue('links', [
        { url: 'https://example.com/first' },
        { url: 'https://example.com/second' },
      ]);
      maily.setLinkRewrite({ addQuery: { ref: 'r' } });
      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com/first?ref=r');
      expect(result).toContain('https://example.com/second?ref=r');
    });

    it('produces the same rewritten URL in HTML and plain text', async () => {
      const strategy = { trackingParams: { utm_source: 'x' } };
      const htmlMaily = new Maily(linkDoc('https://example.com/p'));
      htmlMaily.setLinkRewrite(strategy);
      const textMaily = new Maily(linkDoc('https://example.com/p'));
      textMaily.setLinkRewrite(strategy);

      const html = await htmlMaily.render();
      const text = await textMaily.render({ plainText: true });

      const rewritten = 'https://example.com/p?utm_source=x';
      expect(html).toContain(rewritten);
      expect(text).toContain(rewritten);
    });

    it('composes with setLinkValue (mapping first, then rewrite)', async () => {
      const maily = new Maily(linkDoc('https://maily.to'));
      maily.setLinkValue('https://maily.to', 'https://track.example.com/abc');
      maily.setLinkRewrite({ addQuery: { ref: 'email' } });
      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://track.example.com/abc?ref=email');
    });

    it('does not rewrite or throw for unresolved variable placeholders', async () => {
      // No variable values set -> link renders as a `{{...}}` placeholder,
      // which is not a parseable URL and must be passed through untouched.
      const maily = new Maily(linkDoc('var_link', true));
      maily.setLinkRewrite({
        addQuery: { ref: 'email' },
        transform: () => {
          throw new Error('transform should not run for placeholders');
        },
      });
      const result = await maily.render({ plainText: true });
      expect(result).toContain('{{var_link}}');
      expect(result).not.toContain('ref=email');
    });

    it('skips mailto: links by default', async () => {
      const maily = new Maily(linkDoc('mailto:hi@example.com'));
      maily.setLinkRewrite({ addQuery: { ref: 'email' } });
      const html = await maily.render();
      expect(html).toContain('mailto:hi@example.com');
      expect(html).not.toContain('ref=email');
    });

    it('throws LinkRewriteError with node info when the result is invalid', async () => {
      const maily = new Maily(linkDoc('https://example.com/'));
      maily.setLinkRewrite({ transform: () => 'not a valid url' });

      let error: unknown;
      try {
        await maily.render();
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(LinkRewriteError);
      const e = error as LinkRewriteError;
      expect(e.source).toBe('link');
      expect(e.rewrittenUrl).toBe('not a valid url');
      expect(e.node.type).toBe('link');
      expect(e.path).toEqual([0, 0]);
    });
  });

  describe('preheader', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Email content' }],
        },
      ],
    };

    it('should render preheader with string content', async () => {
      const preheaderText = 'This is a preview text';

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      const result = preheader.render(preheaderText);

      expect(result).toBe('This is a preview text');
    });

    it('should render preheader with JSONContent', async () => {
      const preheaderContent = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'JSON preview text' }],
          },
        ],
      };

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      const result = preheader.render(preheaderContent);

      expect(result).toBe('JSON preview text');
    });

    it('should render preheader with variables', async () => {
      const preheaderContent = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Hello ' },
              {
                type: 'variable',
                attrs: {
                  id: 'name',
                  fallback: 'there',
                },
              },
              { type: 'text', text: '!' },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      maily.setVariableValue('name', 'John');
      const result = preheader.render(preheaderContent);

      expect(result).toBe('Hello John!');
    });

    it('should render preheader with variable fallback', async () => {
      const preheaderContent = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Welcome ' },
              {
                type: 'variable',
                attrs: {
                  id: 'username',
                  fallback: 'valued customer',
                },
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      maily.setShouldReplaceVariableValues(true);
      const result = preheader.render(preheaderContent);

      expect(result).toBe('Welcome valued customer');
    });

    it('should not render preheader when preview is not set', async () => {
      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      const result = preheader.render('');

      expect(result).toBe('');
    });

    it('should handle empty preheader content', async () => {
      const emptyPreheaderContent = {
        type: 'doc',
        content: [],
      };

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      const result = preheader.render(emptyPreheaderContent);

      expect(result).toBe('');
    });

    it('should handle complex nested preheader content', async () => {
      const complexPreheaderContent = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Order #' },
              {
                type: 'variable',
                attrs: {
                  id: 'order_id',
                  fallback: '12345',
                },
              },
              { type: 'text', text: ' for ' },
              {
                type: 'variable',
                attrs: {
                  id: 'customer_name',
                  fallback: 'customer',
                },
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const preheader = new Preheader(maily);
      maily.setVariableValue('order_id', 'ORD-789');
      maily.setVariableValue('customer_name', 'Alice Smith');
      const result = preheader.render(complexPreheaderContent);

      expect(result).toBe('Order #ORD-789 for Alice Smith');
    });
  });
});
