import { Maily, render, checkDependencies } from './index';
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

  describe('dependency checker', () => {
    const emptyContent = { type: 'doc', content: [] };

    it('should return clean report for empty content (only info)', () => {
      const report = checkDependencies({ content: emptyContent });
      expect(report.summary.errors).toBe(0);
      expect(report.summary.warnings).toBe(0);
      // info: no preview text + no tracking pixel
      expect(report.summary.infos).toBe(2);
      expect(report.issues.every((i) => i.severity === 'info')).toBe(true);
    });

    it('should detect empty image src as error', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: '', alt: 'test' },
          },
        ],
      };
      const report = checkDependencies({ content });
      const imageErrors = report.issues.filter(
        (i) => i.category === 'image' && i.severity === 'error'
      );
      expect(imageErrors.length).toBe(1);
      expect(imageErrors[0].message).toContain('Empty');
    });

    it('should warn on variable image src with no value', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'hero_image', isSrcVariable: true },
          },
        ],
      };
      const report = checkDependencies({ content });
      const varWarnings = report.issues.filter(
        (i) => i.category === 'variable-link' && i.severity === 'warning'
      );
      expect(varWarnings.length).toBe(1);
      expect(varWarnings[0].value).toBe('hero_image');
    });

    it('should produce no issue for variable image src with value set', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: { src: 'hero_image', isSrcVariable: true },
          },
        ],
      };
      const report = checkDependencies({
        content,
        variableValues: { hero_image: 'https://cdn.example.com/hero.png' },
      });
      const imageIssues = report.issues.filter((i) => i.category === 'image');
      const varIssues = report.issues.filter(
        (i) => i.category === 'variable-link'
      );
      expect(imageIssues.length).toBe(0);
      expect(varIssues.length).toBe(0);
    });

    it('should detect invalid button URL as error', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: 'not-a-valid-url', text: 'Click' },
          },
        ],
      };
      const report = checkDependencies({ content });
      const btnErrors = report.issues.filter(
        (i) => i.category === 'button-link' && i.severity === 'error'
      );
      expect(btnErrors.length).toBe(1);
      expect(btnErrors[0].value).toBe('not-a-valid-url');
    });

    it('should warn on link mark with isUrlVariable and no value', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'click here',
                marks: [
                  {
                    type: 'link',
                    attrs: { href: 'unsubscribe_url', isUrlVariable: true },
                  },
                ],
              },
            ],
          },
        ],
      };
      const report = checkDependencies({ content });
      const varWarnings = report.issues.filter(
        (i) => i.category === 'variable-link'
      );
      expect(varWarnings.length).toBe(1);
    });

    it('should flag missing preview text as info', () => {
      const report = checkDependencies({ content: emptyContent });
      const previewInfos = report.issues.filter(
        (i) => i.category === 'preview-text'
      );
      expect(previewInfos.length).toBe(1);
      expect(previewInfos[0].severity).toBe('info');
    });

    it('should warn on long preview text', () => {
      const longText = 'A'.repeat(160);
      const report = checkDependencies({
        content: emptyContent,
        config: { preview: longText },
      });
      const previewWarnings = report.issues.filter(
        (i) => i.category === 'preview-text' && i.severity === 'warning'
      );
      expect(previewWarnings.length).toBe(1);
      expect(previewWarnings[0].message).toContain('160');
    });

    it('should flag missing tracking pixel as info', () => {
      const report = checkDependencies({ content: emptyContent });
      const trackingInfos = report.issues.filter(
        (i) => i.category === 'tracking-pixel'
      );
      expect(trackingInfos.length).toBe(1);
      expect(trackingInfos[0].severity).toBe('info');
    });

    it('should detect invalid tracking pixel URL as error', () => {
      const report = checkDependencies({
        content: emptyContent,
        openTrackingPixel: 'not-a-url',
      });
      const trackingErrors = report.issues.filter(
        (i) => i.category === 'tracking-pixel' && i.severity === 'error'
      );
      expect(trackingErrors.length).toBe(1);
    });

    it('should flag non-default font without webFont URL as info', () => {
      const report = checkDependencies({
        content: emptyContent,
        config: {
          theme: {
            font: {
              fontFamily: 'Roboto',
              fallbackFontFamily: 'sans-serif',
            },
          },
        },
      });
      const fontInfos = report.issues.filter(
        (i) => i.category === 'web-font' && i.severity === 'info'
      );
      expect(fontInfos.length).toBe(1);
      expect(fontInfos[0].value).toBe('Roboto');
    });

    it('should detect javascript: URL as error', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: 'javascript:alert(1)', text: 'Click' },
          },
        ],
      };
      const report = checkDependencies({ content });
      const jsErrors = report.issues.filter(
        (i) => i.severity === 'error' && i.message.includes('javascript')
      );
      expect(jsErrors.length).toBe(1);
    });

    it('should flag htmlCodeBlock as info', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'htmlCodeBlock',
            content: [{ type: 'text', text: '<div>custom html</div>' }],
          },
        ],
      };
      const report = checkDependencies({ content });
      const htmlInfos = report.issues.filter(
        (i) => i.category === 'html-code-block'
      );
      expect(htmlInfos.length).toBe(1);
      expect(htmlInfos[0].severity).toBe('info');
    });

    it('should walk children inside repeat blocks', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'repeat',
            attrs: { each: 'items' },
            content: [
              {
                type: 'image',
                attrs: { src: '', alt: 'item' },
              },
            ],
          },
        ],
      };
      const report = checkDependencies({ content });
      const imageErrors = report.issues.filter(
        (i) => i.category === 'image' && i.severity === 'error'
      );
      expect(imageErrors.length).toBe(1);
      expect(imageErrors[0].nodePath).toContain('repeat');
    });

    it('should deduplicate same issue found in JSON and HTML', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'click',
                marks: [
                  {
                    type: 'link',
                    attrs: { href: '{{unsubscribe_url}}' },
                  },
                ],
              },
            ],
          },
        ],
      };
      // Same unresolved variable appears in rendered HTML <a href>
      const html =
        '<html><body><a href="{{unsubscribe_url}}">click</a></body></html>';
      const report = checkDependencies({ content, html });
      const varIssues = report.issues.filter(
        (i) =>
          i.category === 'variable-link' &&
          i.value.includes('unsubscribe_url')
      );
      // Should appear once, not twice (JSON preferred over HTML)
      expect(varIssues.length).toBe(1);
      expect(varIssues[0].source).toBe('json');
    });

    it('should compute summary counts correctly', () => {
      const content = {
        type: 'doc',
        content: [
          { type: 'image', attrs: { src: '' } },
          {
            type: 'button',
            attrs: { url: 'not-valid', text: 'Click' },
          },
          {
            type: 'image',
            attrs: { src: 'hero', isSrcVariable: true },
          },
        ],
      };
      const report = checkDependencies({ content });
      // 2 errors (empty image src, invalid button URL)
      expect(report.summary.errors).toBe(2);
      // 1 warning (variable image with no value)
      expect(report.summary.warnings).toBe(1);
      // info: no preview text + no tracking pixel
      expect(report.summary.infos).toBe(2);
      expect(report.summary.total).toBe(5);
    });

    it('should work end-to-end with Maily class', async () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Hello' }],
          },
        ],
      };
      const maily = new Maily(content);
      const html = await maily.render({ pretty: true });
      const report = maily.checkDependencies(html);

      expect(report).toBeDefined();
      expect(report.summary).toBeDefined();
      expect(report.issues).toBeInstanceOf(Array);
      expect(report.checkedAt).toBeTruthy();
    });

    it('should detect unresolved variables in rendered HTML', () => {
      const html =
        '<html><body><a href="{{unsubscribe_url}}">Unsubscribe</a></body></html>';
      const report = checkDependencies({ content: emptyContent, html });
      const varWarnings = report.issues.filter(
        (i) =>
          i.category === 'variable-link' &&
          i.source === 'html'
      );
      expect(varWarnings.length).toBe(1);
      expect(varWarnings[0].value).toContain('unsubscribe_url');
    });

    it('should skip mailto, tel and anchor links', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'email',
                marks: [
                  { type: 'link', attrs: { href: 'mailto:test@test.com' } },
                ],
              },
              {
                type: 'text',
                text: 'call',
                marks: [
                  { type: 'link', attrs: { href: 'tel:+1234567890' } },
                ],
              },
              {
                type: 'text',
                text: 'top',
                marks: [{ type: 'link', attrs: { href: '#top' } }],
              },
            ],
          },
        ],
      };
      const report = checkDependencies({ content });
      const linkIssues = report.issues.filter((i) => i.category === 'link');
      expect(linkIssues.length).toBe(0);
    });

    it('should detect empty button URL as error', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'button',
            attrs: { url: '', text: 'Click' },
          },
        ],
      };
      const report = checkDependencies({ content });
      const btnErrors = report.issues.filter(
        (i) => i.category === 'button-link' && i.severity === 'error'
      );
      expect(btnErrors.length).toBe(1);
    });

    it('should check linkCard link and image', () => {
      const content = {
        type: 'doc',
        content: [
          {
            type: 'linkCard',
            attrs: {
              link: 'not-valid',
              image: 'also-not-valid',
              title: 'Test Card',
            },
          },
        ],
      };
      const report = checkDependencies({ content });
      const linkErrors = report.issues.filter(
        (i) => i.category === 'link' && i.severity === 'error'
      );
      const imageErrors = report.issues.filter(
        (i) => i.category === 'image' && i.severity === 'error'
      );
      expect(linkErrors.length).toBe(1);
      expect(imageErrors.length).toBe(1);
    });
  });
});
