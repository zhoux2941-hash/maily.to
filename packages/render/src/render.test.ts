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

  describe('repeat data mapping', () => {
    describe('itemAlias', () => {
      it('should resolve alias-qualified variables', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'products', itemAlias: 'product' },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'product.name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('products', [
          { name: 'Widget' },
          { name: 'Gadget' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('Widget');
        expect(result).toContain('Gadget');
      });

      it('should resolve nested paths via alias', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'orders', itemAlias: 'order' },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'order.address.city', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('orders', [
          { address: { city: 'New York' } },
          { address: { city: 'London' } },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('New York');
        expect(result).toContain('London');
      });

      it('should resolve alias for scalar array items', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'tags', itemAlias: 'tag' },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'tag', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('tags', ['alpha', 'beta']);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('alpha');
        expect(result).toContain('beta');
      });

      it('should work without itemAlias (backward compat)', async () => {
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
                      type: 'variable',
                      attrs: { id: 'name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', [
          { name: 'First' },
          { name: 'Second' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('First');
        expect(result).toContain('Second');
      });
    });

    describe('maxCount', () => {
      it('should limit iterations to maxCount', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', maxCount: 2 },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', [
          { name: 'A' },
          { name: 'B' },
          { name: 'C' },
          { name: 'D' },
          { name: 'E' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('A');
        expect(result).toContain('B');
        expect(result).not.toContain('C');
        expect(result).not.toContain('D');
        expect(result).not.toContain('E');
      });

      it('should render all items when maxCount exceeds array length', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', maxCount: 10 },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', [
          { name: 'A' },
          { name: 'B' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('A');
        expect(result).toContain('B');
      });

      it('should render all items when maxCount is null', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', maxCount: null },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', [
          { name: 'A' },
          { name: 'B' },
          { name: 'C' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('A');
        expect(result).toContain('B');
        expect(result).toContain('C');
      });
    });

    describe('fallbackMode', () => {
      it('should render nothing when array is empty and fallbackMode is "nothing"', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', fallbackMode: 'nothing' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item' }],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', []);
        const result = await maily.render({ plainText: true });

        expect(result.trim()).toBe('');
      });

      it('should render emptyFallback when array is empty and fallbackMode is "placeholder"', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', fallbackMode: 'placeholder' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item row' }],
                },
                {
                  type: 'emptyFallback',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'No items available.' }],
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', []);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('No items available.');
        expect(result).not.toContain('Item row');
      });

      it('should render normally when array is non-empty even with fallbackMode "placeholder"', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', fallbackMode: 'placeholder' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item row' }],
                },
                {
                  type: 'emptyFallback',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'No items.' }],
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', [{ id: 1 }]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('Item row');
        expect(result).not.toContain('No items.');
      });

      it('should render nothing when fallbackMode is "placeholder" but no emptyFallback child exists', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items', fallbackMode: 'placeholder' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item row' }],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', []);
        const result = await maily.render({ plainText: true });

        expect(result.trim()).toBe('');
      });

      it('should render emptyFallback when payload key is missing', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'nonexistent', fallbackMode: 'placeholder' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item' }],
                },
                {
                  type: 'emptyFallback',
                  content: [
                    {
                      type: 'paragraph',
                      content: [
                        { type: 'text', text: 'Nothing found.' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('Nothing found.');
      });
    });

    describe('graceful degradation', () => {
      const makeRepeatContent = (
        fallbackMode: string = 'nothing'
      ) => ({
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'data', fallbackMode },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Item' }],
              },
              ...(fallbackMode === 'placeholder'
                ? [
                    {
                      type: 'emptyFallback',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            { type: 'text', text: 'Fallback shown.' },
                          ],
                        },
                      ],
                    },
                  ]
                : []),
            ],
          },
        ],
      });

      it('should handle null value gracefully (not throw)', async () => {
        const maily = new Maily(makeRepeatContent('placeholder'));
        maily.setPayloadValue('data', null as any);
        const result = await maily.render({ plainText: true });
        expect(result).toContain('Fallback shown.');
      });

      it('should handle boolean value gracefully (not throw)', async () => {
        const maily = new Maily(makeRepeatContent('placeholder'));
        maily.setPayloadValue('data', true);
        const result = await maily.render({ plainText: true });
        expect(result).toContain('Fallback shown.');
      });

      it('should handle string value gracefully (not throw)', async () => {
        const maily = new Maily(makeRepeatContent('placeholder'));
        maily.setPayloadValue('data', 'not an array' as any);
        const result = await maily.render({ plainText: true });
        expect(result).toContain('Fallback shown.');
      });

      it('should handle number value gracefully (not throw)', async () => {
        const maily = new Maily(makeRepeatContent('placeholder'));
        maily.setPayloadValue('data', 42 as any);
        const result = await maily.render({ plainText: true });
        expect(result).toContain('Fallback shown.');
      });

      it('should handle non-array object gracefully (not throw)', async () => {
        const maily = new Maily(makeRepeatContent('placeholder'));
        maily.setPayloadValue('data', { key: 'value' } as any);
        const result = await maily.render({ plainText: true });
        expect(result).toContain('Fallback shown.');
      });

      it('should handle null with fallbackMode "nothing" silently', async () => {
        const maily = new Maily(makeRepeatContent('nothing'));
        maily.setPayloadValue('data', null as any);
        const result = await maily.render({ plainText: true });
        expect(result.trim()).toBe('');
      });
    });

    describe('nested repeats', () => {
      it('should handle nested repeats with different aliases', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'orders', itemAlias: 'order' },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'variable',
                      attrs: { id: 'order.id', fallback: '' },
                    },
                  ],
                },
                {
                  type: 'repeat',
                  attrs: { each: 'lineItems', itemAlias: 'line' },
                  content: [
                    {
                      type: 'paragraph',
                      content: [
                        {
                          type: 'variable',
                          attrs: { id: 'line.product', fallback: '' },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('orders', [
          {
            id: 'ORD-1',
            lineItems: [
              { product: 'Apple' },
              { product: 'Banana' },
            ],
          },
          {
            id: 'ORD-2',
            lineItems: [{ product: 'Cherry' }],
          },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('ORD-1');
        expect(result).toContain('Apple');
        expect(result).toContain('Banana');
        expect(result).toContain('ORD-2');
        expect(result).toContain('Cherry');
      });
    });

    describe('backward compatibility', () => {
      it('should render old template without new attrs identically', async () => {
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
        maily.setPayloadValue('items', [
          { name: 'Alice' },
          { name: 'Bob' },
        ]);
        const result = await maily.render({ plainText: true });

        expect(result).toContain('Alice');
        expect(result).toContain('Bob');
      });

      it('should render empty when old template has empty array', async () => {
        const content = {
          type: 'doc',
          content: [
            {
              type: 'repeat',
              attrs: { each: 'items' },
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Item' }],
                },
              ],
            },
          ],
        };

        const maily = new Maily(content);
        maily.setPayloadValue('items', []);
        const result = await maily.render({ plainText: true });

        expect(result.trim()).toBe('');
      });
    });

    describe('convenience render with payloadValues', () => {
      it('should accept payloadValues in render config', async () => {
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
                      type: 'variable',
                      attrs: { id: 'name', fallback: '' },
                    },
                  ],
                },
              ],
            },
          ],
        };

        const result = await render(content, {
          plainText: true,
          payloadValues: {
            items: [{ name: 'Hello' }, { name: 'World' }],
          },
        });

        expect(result).toContain('Hello');
        expect(result).toContain('World');
      });
    });
  });
});
