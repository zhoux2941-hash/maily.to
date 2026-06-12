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

  describe('plain text strategy - auto mode', () => {
    it('should ignore skipInPlainText in auto mode', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { skipInPlainText: true },
            content: [{ type: 'text', text: 'Should appear in auto mode' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('auto');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Should appear in auto mode');
    });

    it('should ignore plainTextOverride in auto mode', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { plainTextOverride: 'Override text' },
            content: [{ type: 'text', text: 'Original text' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('auto');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Original text');
    });

    it('should render headings as UPPERCASE', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 1 },
            content: [{ type: 'text', text: 'Hello World' }],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('HELLO WORLD');
    });

    it('should render horizontal rule as ---', async () => {
      const content = {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
          { type: 'horizontalRule' },
          { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Before\n\n---\n\nAfter');
    });

    it('should render bullet list with bullet markers', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Item one' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Item two' }],
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('• Item one\n• Item two');
    });

    it('should render ordered list with numbers', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'orderedList',
            content: [
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'First' }],
                  },
                ],
              },
              {
                type: 'listItem',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Second' }],
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('1. First\n2. Second');
    });

    it('should render blockquote with > prefix', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'blockquote',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'A wise quote' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('> A wise quote');
    });

    it('should skip images and logos in plain text', async () => {
      const content = {
        type: 'doc',
        content: [
          { type: 'logo', attrs: { src: 'https://example.com/logo.png' } },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Some text' }],
          },
          {
            type: 'image',
            attrs: {
              src: 'https://example.com/image.png',
              alt: 'My image',
            },
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Some text\n\n[My image]');
    });

    it('should render bold, italic, and strike marks', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'bold',
                marks: [{ type: 'bold' }],
              },
              { type: 'text', text: ' and ' },
              {
                type: 'text',
                text: 'italic',
                marks: [{ type: 'italic' }],
              },
              { type: 'text', text: ' and ' },
              {
                type: 'text',
                text: 'strike',
                marks: [{ type: 'strike' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('*bold* and _italic_ and ~strike~');
    });
  });

  describe('plain text strategy - mixed mode', () => {
    it('should skip nodes with skipInPlainText=true', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Visible paragraph' }],
          },
          {
            type: 'paragraph',
            attrs: { skipInPlainText: true },
            content: [{ type: 'text', text: 'Hidden paragraph' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Visible paragraph');
    });

    it('should skip children of a skipped container', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: { skipInPlainText: true },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Inside skipped section' }],
              },
            ],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Outside section' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Outside section');
    });

    it('should use plainTextOverride when set', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'section',
            attrs: { plainTextOverride: 'Promo section summary' },
            content: [
              {
                type: 'heading',
                attrs: { level: 2 },
                content: [{ type: 'text', text: 'Big Sale' }],
              },
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Lots of details here' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Promo section summary');
    });

    it('should use plainTextOverride on paragraph', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { plainTextOverride: 'Custom text' },
            content: [
              {
                type: 'text',
                text: 'Original',
                marks: [{ type: 'bold' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Custom text');
    });
  });

  describe('plain text strategy - manual mode', () => {
    it('should return manual plain text content', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Ignored content' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('manual');
      maily.setPlainTextContent('This is the custom plain text');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('This is the custom plain text');
    });

    it('should fallback to auto when manual content is null', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Some content' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('manual');
      maily.setPlainTextContent(null);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Some content');
    });
  });

  describe('plain text strategy - interaction matrix', () => {
    it('showIf=false + skipInPlainText: node hidden by showIf', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { showIfKey: 'show_it', skipInPlainText: true },
            content: [{ type: 'text', text: 'Conditional text' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPlainTextStrategy('mixed');
      // showIfKey is 'show_it' but no payload value set → hidden
      const result = await maily.render({ plainText: true });

      expect(result).toBe('');
    });

    it('showIf=true + skipInPlainText=true: skipped in plain text only', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            attrs: { showIfKey: 'show_it', skipInPlainText: true },
            content: [{ type: 'text', text: 'Conditional text' }],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Always visible' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('show_it', true);
      maily.setPlainTextStrategy('mixed');

      const plainText = await maily.render({ plainText: true });
      expect(plainText).toBe('Always visible');

      // HTML should still contain it
      const html = await maily.render();
      expect(html).toContain('Conditional text');
    });

    it('repeat + skipInPlainText on container: all items skipped', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items', skipInPlainText: true },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Item text' }],
              },
            ],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Footer' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('items', [{ name: 'A' }, { name: 'B' }]);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Footer');
    });

    it('repeat + skipInPlainText on child: child skipped per iteration', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Visible' }],
              },
              {
                type: 'paragraph',
                attrs: { skipInPlainText: true },
                content: [{ type: 'text', text: 'Hidden per item' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('items', [{ name: 'A' }, { name: 'B' }]);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Visible\n\nVisible');
    });

    it('repeat + plainTextOverride on child: override per iteration', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items' },
            content: [
              {
                type: 'paragraph',
                attrs: { plainTextOverride: 'Overridden' },
                content: [{ type: 'text', text: 'Original' }],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('items', [{ name: 'A' }, { name: 'B' }]);
      maily.setPlainTextStrategy('mixed');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Overridden\n\nOverridden');
    });

    it('preview text is NOT in plain text output', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Email body content' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPreviewText('This preview should not appear in plain text');
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Email body content');
      expect(result).not.toContain('preview');
    });

    it('columns render sequentially (flattened)', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'columns',
            content: [
              {
                type: 'column',
                attrs: { width: 50 },
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Left column' }],
                  },
                ],
              },
              {
                type: 'column',
                attrs: { width: 50 },
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Right column' }],
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Left column\n\nRight column');
    });

    it('variable inside repeat uses iteration payloadValue', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'users' },
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'variable',
                    attrs: { id: 'name', fallback: 'Unknown' },
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('users', [
        { name: 'Alice' },
        { name: 'Bob' },
      ]);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Alice\n\nBob');
    });

    it('link with isUrlVariable inside repeat resolves correctly', async () => {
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
                        attrs: {
                          href: 'https://url',
                          isUrlVariable: true,
                        },
                      },
                    ],
                    text: 'Click',
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('links', [
        { url: 'https://example.com/1' },
        { url: 'https://example.com/2' },
      ]);
      const result = await maily.render({ plainText: true });

      expect(result).toContain('https://example.com/1');
      expect(result).toContain('https://example.com/2');
    });

    it('nested sections render correctly', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'section',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Outer' }],
              },
              {
                type: 'section',
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Inner' }],
                  },
                ],
              },
            ],
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe('Outer\n\nInner');
    });

    it('linkCard renders title, url and description', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'linkCard',
            attrs: {
              title: 'My Article',
              description: 'A great read',
              link: 'https://example.com/article',
            },
          },
        ],
      };

      const maily = new Maily(content);
      const result = await maily.render({ plainText: true });

      expect(result).toBe(
        'My Article (https://example.com/article)\nA great read'
      );
    });

    it('showIf on repeat combined with mixed mode skip', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items', showIfKey: 'show_items' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Item' }],
              },
            ],
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Footer' }],
          },
        ],
      };

      const maily = new Maily(content);
      maily.setPayloadValue('items', [{}, {}]);
      // show_items is not set → repeat hidden
      maily.setPlainTextStrategy('mixed');

      const result = await maily.render({ plainText: true });
      expect(result).toBe('Footer');

      // Now enable show_items
      maily.setPayloadValue('show_items', true);
      const result2 = await maily.render({ plainText: true });
      expect(result2).toBe('Item\n\nItem\n\nFooter');
    });
  });
});
