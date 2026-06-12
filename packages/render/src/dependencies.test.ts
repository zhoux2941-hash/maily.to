import { Maily } from './maily';
import type {
  DependencyReport,
  DependencyType,
  TemplateDependency,
} from './dependencies';

function byType(
  report: DependencyReport,
  type: DependencyType
): TemplateDependency[] {
  return report.dependencies.filter((dep) => dep.type === type);
}

function find(
  report: DependencyReport,
  predicate: (dep: TemplateDependency) => boolean
): TemplateDependency | undefined {
  return report.dependencies.find(predicate);
}

function hasWarning(report: DependencyReport, code: string): boolean {
  return report.warnings.some((warning) => warning.code === code);
}

describe('getDependencies', () => {
  it('collects image / logo / inline-image srcs', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'logo',
          attrs: { src: 'https://maily.to/brand/logo.png', size: 'md' },
        },
        { type: 'image', attrs: { src: 'https://example.com/a.png' } },
        {
          type: 'paragraph',
          content: [
            {
              type: 'inlineImage',
              attrs: { src: 'https://example.com/b.png' },
            },
          ],
        },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const images = byType(report, 'image').map((dep) => dep.value);

    expect(images).toContain('https://maily.to/brand/logo.png');
    expect(images).toContain('https://example.com/a.png');
    expect(images).toContain('https://example.com/b.png');
    images.forEach((value) => {
      const dep = find(report, (d) => d.type === 'image' && d.value === value);
      expect(dep?.isVariable).toBe(false);
      expect(dep?.resolvedValues).toContain(value);
    });
  });

  it('collects a non-variable button link', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { text: 'Visit', url: 'https://example.com/cta' },
        },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const button = find(report, (dep) => dep.type === 'button-link');

    expect(button?.value).toBe('https://example.com/cta');
    expect(button?.resolvedValues).toEqual(['https://example.com/cta']);
    expect(hasWarning(report, 'empty-href')).toBe(false);
  });

  it('flags an empty button link as empty-href', async () => {
    const content = {
      type: 'doc',
      content: [{ type: 'button', attrs: { text: 'Click', url: '' } }],
    };

    const report = await new Maily(content).getDependencies();
    const button = find(report, (dep) => dep.type === 'button-link');

    expect(button?.value).toBe('');
    const warning = report.warnings.find((w) => w.code === 'empty-href');
    expect(warning?.level).toBe('error');
  });

  it('collects a normal link-mark href', async () => {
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
                  attrs: { href: 'https://github.com/arikchakma/maily.to' },
                },
              ],
              text: 'maily.to',
            },
          ],
        },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const link = find(
      report,
      (dep) =>
        dep.type === 'link' &&
        dep.value === 'https://github.com/arikchakma/maily.to'
    );

    expect(link).toBeDefined();
    expect(link?.isVariable).toBe(false);
    expect(link?.resolvedValues).toEqual([
      'https://github.com/arikchakma/maily.to',
    ]);
  });

  it('marks an unresolved variable link as unresolved-variable', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'Unsubscribe',
            url: 'unsubscribe_url',
            isUrlVariable: true,
          },
        },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const variableLink = find(
      report,
      (dep) => dep.type === 'variable-link' && dep.value === 'unsubscribe_url'
    );

    expect(variableLink?.isVariable).toBe(true);
    expect(variableLink?.resolvedValues).toEqual(['{{unsubscribe_url}}']);
    expect(hasWarning(report, 'unresolved-variable')).toBe(true);
  });

  it('resolves a variable link when a value is supplied', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'Unsubscribe',
            url: 'unsubscribe_url',
            isUrlVariable: true,
          },
        },
      ],
    };

    const maily = new Maily(content);
    maily.setVariableValue('unsubscribe_url', 'https://maily.to/unsubscribe');
    const report = await maily.getDependencies();
    const variableLink = find(
      report,
      (dep) => dep.type === 'variable-link' && dep.value === 'unsubscribe_url'
    );

    expect(variableLink?.resolvedValues).toEqual([
      'https://maily.to/unsubscribe',
    ]);
    expect(hasWarning(report, 'unresolved-variable')).toBe(false);
  });

  it('expands repeat link variables into one resolved value per item', async () => {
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
    const report = await maily.getDependencies();
    const variableLink = find(
      report,
      (dep) => dep.type === 'variable-link' && dep.value === 'url'
    );

    expect(variableLink).toBeDefined();
    expect(variableLink?.resolvedValues).toEqual(
      expect.arrayContaining([
        'https://example.com/first',
        'https://example.com/second',
      ])
    );
  });

  it('still lists a repeat link when no payload is supplied', async () => {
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

    const report = await new Maily(content).getDependencies();
    const variableLink = find(
      report,
      (dep) => dep.type === 'variable-link' && dep.value === 'url'
    );

    expect(variableLink).toBeDefined();
    expect(variableLink?.resolvedValues).toEqual(['{{url}}']);
  });

  it('includes the default theme web font', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const font = find(report, (dep) => dep.type === 'web-font');

    expect(font?.value).toContain('rsms.me');
    expect(hasWarning(report, 'missing-web-font-url')).toBe(false);
  });

  it('reports a custom theme web font url', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
      ],
    };

    const maily = new Maily(content);
    maily.setTheme({
      font: {
        fontFamily: 'CustomFont',
        fallbackFontFamily: 'sans-serif',
        webFont: {
          url: 'https://fonts.example.com/custom.woff2',
          format: 'woff2',
        },
      },
    });
    const report = await maily.getDependencies();
    const font = find(report, (dep) => dep.type === 'web-font');

    expect(font?.value).toBe('https://fonts.example.com/custom.woff2');
  });

  it('warns when a font has no web font url (missing-web-font-url)', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
      ],
    };

    const maily = new Maily(content);
    maily.setTheme({
      font: {
        fontFamily: 'CustomFont',
        fallbackFontFamily: 'sans-serif',
        webFont: { url: '', format: 'woff2' },
      },
    });
    const report = await maily.getDependencies();
    const font = find(report, (dep) => dep.type === 'web-font');

    expect(font?.value).toBe('');
    expect(hasWarning(report, 'missing-web-font-url')).toBe(true);
  });

  it('collects the preview text (string)', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Body' }] },
      ],
    };

    const maily = new Maily(content);
    maily.setPreviewText('This is the preview');
    const report = await maily.getDependencies();
    const preview = find(report, (dep) => dep.type === 'preview-text');

    expect(preview?.value).toBe('This is the preview');
    expect(preview?.resolvedValues).toEqual(['This is the preview']);
  });

  it('resolves preview text variables', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Body' }] },
      ],
    };

    const maily = new Maily(content);
    maily.setPreviewText({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Order ' },
            { type: 'variable', attrs: { id: 'order_id', fallback: 'X' } },
          ],
        },
      ],
    });
    maily.setVariableValue('order_id', 'ORD-123');
    const report = await maily.getDependencies();
    const preview = find(report, (dep) => dep.type === 'preview-text');

    expect(preview?.value).toBe('Order ORD-123');
  });

  it('collects the open tracking pixel', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Body' }] },
      ],
    };

    const maily = new Maily(content);
    maily.setOpenTrackingPixel('https://track.example.com/pixel.gif');
    const report = await maily.getDependencies();
    const pixel = find(report, (dep) => dep.type === 'tracking-pixel');

    expect(pixel?.value).toBe('https://track.example.com/pixel.gif');
    expect(pixel?.resolvedValues).toEqual([
      'https://track.example.com/pixel.gif',
    ]);
  });

  it('warns on an insecure (http) image url', async () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'image', attrs: { src: 'http://insecure.example.com/a.png' } },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const warning = report.warnings.find((w) => w.code === 'insecure-url');

    expect(warning?.level).toBe('warning');
    expect(warning?.value).toBe('http://insecure.example.com/a.png');
  });

  it('flags an invalid (non-URL) link as invalid-url', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { text: 'Broken', url: 'not a url' },
        },
      ],
    };

    const report = await new Maily(content).getDependencies();
    const warning = report.warnings.find((w) => w.code === 'invalid-url');

    expect(warning?.level).toBe('error');
    expect(warning?.value).toBe('not a url');
  });

  it('does not flag mailto / tel / # links', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              marks: [{ type: 'link', attrs: { href: 'mailto:hi@maily.to' } }],
              text: 'Email us',
            },
          ],
        },
      ],
    };

    const report = await new Maily(content).getDependencies();

    expect(hasWarning(report, 'invalid-url')).toBe(false);
  });
});
