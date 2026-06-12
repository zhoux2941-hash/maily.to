import { Maily, render } from './index';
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

  describe('link rewrite', () => {
    const linkContent = {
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
                    href: 'https://example.com',
                    target: '_blank',
                    rel: 'noopener noreferrer nofollow',
                    isUrlVariable: false,
                  },
                },
              ],
              text: 'Click',
            },
          ],
        },
      ],
    };

    const buttonContent = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            mailyComponent: 'button',
            text: 'Go',
            url: 'https://example.com/btn',
            isUrlVariable: false,
            alignment: 'left',
            variant: 'filled',
            borderRadius: 'smooth',
            buttonColor: 'rgb(0, 0, 0)',
            textColor: 'rgb(255, 255, 255)',
          },
        },
      ],
    };

    it('should apply rewrite rules to inline links', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'utm-params',
        rewrite: (url) => {
          const u = new URL(url);
          u.searchParams.set('utm_source', 'email');
          return u.toString();
        },
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('utm_source=email');
      expect(result).toContain('https://example.com/?utm_source=email');
    });

    it('should apply rewrite rules to button URLs', async () => {
      const maily = new Maily(buttonContent);
      maily.addLinkRewriteRule({
        name: 'utm-params',
        rewrite: (url) => {
          const u = new URL(url);
          u.searchParams.set('utm_source', 'email');
          return u.toString();
        },
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com/btn?utm_source=email');
    });

    it('should only apply rules when match returns true', async () => {
      const content = {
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
                      href: 'https://example.com',
                      target: '_blank',
                      rel: '',
                      isUrlVariable: false,
                    },
                  },
                ],
                text: 'Ex',
              },
              {
                type: 'text',
                marks: [
                  {
                    type: 'link',
                    attrs: {
                      href: 'https://other.com',
                      target: '_blank',
                      rel: '',
                      isUrlVariable: false,
                    },
                  },
                ],
                text: 'Ot',
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.addLinkRewriteRule({
        name: 'domain-specific',
        match: (url) => url.includes('example.com'),
        rewrite: (url) => {
          const u = new URL(url);
          u.searchParams.set('tracked', '1');
          return u.toString();
        },
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('example.com/?tracked=1');
      expect(result).not.toContain('other.com/?tracked=1');
    });

    it('should apply multiple rules in insertion order', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'replace-domain',
        rewrite: (url) => url.replace('example.com', 'prod.example.com'),
      });
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => {
          const u = new URL(url);
          u.searchParams.set('ref', 'newsletter');
          return u.toString();
        },
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://prod.example.com/?ref=newsletter');
    });

    it('should rewrite variable links after resolution', async () => {
      const content = {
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
                      href: 'https://my_link',
                      target: '_blank',
                      rel: '',
                      isUrlVariable: true,
                    },
                  },
                ],
                text: 'Click',
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setVariableValue('my_link', 'https://example.com/resolved');
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => `${url}?tracked=true`,
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com/resolved?tracked=true');
    });

    it('should rewrite links inside repeat blocks', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items' },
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
                          href: 'https://url',
                          target: '_blank',
                          rel: '',
                          isUrlVariable: true,
                        },
                      },
                    ],
                    text: 'Link',
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('items', [
        { url: 'https://example.com/first' },
        { url: 'https://example.com/second' },
      ]);
      maily.addLinkRewriteRule({
        name: 'tracking',
        rewrite: (url) => `${url}?ref=newsletter`,
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com/first?ref=newsletter');
      expect(result).toContain('https://example.com/second?ref=newsletter');
    });

    it('should collect errors when rewrite produces invalid URL', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'bad-rule',
        rewrite: () => 'not-a-valid-url',
      });

      const html = await maily.render();
      const errors = maily.getRewriteErrors();

      expect(errors).toHaveLength(1);
      expect(errors[0].ruleName).toBe('bad-rule');
      expect(errors[0].message).toContain('invalid URL');
      expect(errors[0].linkContext).toBe('link');
      // Original URL preserved
      expect(html).toContain('https://example.com');
    });

    it('should collect errors when rewrite rule throws', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'throwing-rule',
        rewrite: () => {
          throw new Error('intentional failure');
        },
      });

      await maily.render();
      const errors = maily.getRewriteErrors();

      expect(errors).toHaveLength(1);
      expect(errors[0].message).toBe('intentional failure');
      expect(errors[0].cause).toBeInstanceOf(Error);
    });

    it('should apply rewrite after setLinkValue resolution', async () => {
      const maily = new Maily(linkContent);
      maily.setLinkValue('https://example.com', 'https://new.com/page');
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => `${url}?source=email`,
      });

      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://new.com/page?source=email');
    });

    it('should rewrite linkCard URLs', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'linkCard',
            attrs: {
              title: 'Article',
              description: 'A great article',
              link: 'https://example.com/article',
              linkTitle: 'Read more',
            },
          },
        ],
      };

      const maily = new Maily(content);
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => `${url}?via=linkcard`,
      });

      const result = await maily.render();
      expect(result).toContain('https://example.com/article?via=linkcard');
    });

    it('should rewrite image externalLink but not src', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: {
              src: 'https://cdn.example.com/image.png',
              isSrcVariable: false,
              alt: 'test',
              externalLink: 'https://example.com',
              isExternalLinkVariable: false,
              alignment: 'center',
            },
          },
        ],
      };

      const maily = new Maily(content);
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => {
          const u = new URL(url);
          u.searchParams.set('tracked', '1');
          return u.toString();
        },
      });

      const result = await maily.render();
      // externalLink should be rewritten
      expect(result).toContain('https://example.com/?tracked=1');
      // src should NOT be rewritten
      expect(result).toContain('https://cdn.example.com/image.png');
      expect(result).not.toContain('image.png?tracked=1');
    });

    it('should produce identical URLs in HTML and plain text', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'add-param',
        rewrite: (url) => `${url}?tracked=1`,
      });

      const html = await maily.render();
      const text = await maily.render({ plainText: true });

      expect(html).toContain('https://example.com?tracked=1');
      expect(text).toContain('https://example.com?tracked=1');
    });

    it('should not modify URLs when no rewrite rules are set', async () => {
      const maily = new Maily(linkContent);
      const result = await maily.render({ plainText: true });
      expect(result).toContain('https://example.com');
      expect(maily.getRewriteErrors()).toHaveLength(0);
    });

    it('should clear rewrite errors on each render call', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'bad',
        rewrite: () => 'invalid',
      });

      await maily.render();
      expect(maily.getRewriteErrors()).toHaveLength(1);

      // Render again — errors should be fresh
      await maily.render();
      expect(maily.getRewriteErrors()).toHaveLength(1);

      // Clear the bad rule and re-render
      maily.addLinkRewriteRule({
        name: 'good',
        rewrite: (url) => url,
      });
    });

    it('should accept linkRewriteRules in render() convenience function', async () => {
      const result = await render(linkContent, {
        plainText: true,
        linkRewriteRules: [
          {
            name: 'add-param',
            rewrite: (url) => `${url}?via=render`,
          },
        ],
      });

      expect(result).toContain('https://example.com?via=render');
    });

    it('should collect errors when match() throws', async () => {
      const maily = new Maily(linkContent);
      maily.addLinkRewriteRule({
        name: 'bad-match',
        match: () => {
          throw new Error('match exploded');
        },
        rewrite: (url) => url,
      });

      await maily.render();
      const errors = maily.getRewriteErrors();

      expect(errors).toHaveLength(1);
      expect(errors[0].ruleName).toBe('bad-match');
      expect(errors[0].message).toContain('match() threw');
    });
  });
});
