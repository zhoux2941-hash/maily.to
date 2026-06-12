import { renderBatch } from './batch';
import type { JSONContent } from '@tiptap/core';

// Reusable template fixtures
const simpleTemplate: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Hello ' },
        { type: 'variable', attrs: { id: 'name', fallback: 'there' } },
      ],
    },
  ],
};

const showIfTemplate: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      attrs: { showIfKey: 'isVip' },
      content: [{ type: 'text', text: 'VIP section' }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Common section' }],
    },
  ],
};

const repeatTemplate: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'repeat',
      attrs: { each: 'items' },
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'title', fallback: '' } },
          ],
        },
      ],
    },
  ],
};

describe('renderBatch', () => {
  it('should render all scenarios successfully', async () => {
    const result = await renderBatch(simpleTemplate, [
      {
        label: 'with name',
        variableValues: { name: 'Alice' },
      },
      {
        label: 'with different name',
        variableValues: { name: 'Bob' },
      },
    ]);

    expect(result.hasErrors).toBe(false);
    expect(result.errors).toHaveLength(0);
    expect(result.results).toHaveLength(2);

    expect(result.results[0].status).toBe('success');
    expect(result.results[1].status).toBe('success');

    if (result.results[0].status === 'success') {
      expect(result.results[0].html).toContain('Alice');
      expect(result.results[0].label).toBe('with name');
      expect(result.results[0].index).toBe(0);
    }
    if (result.results[1].status === 'success') {
      expect(result.results[1].html).toContain('Bob');
      expect(result.results[1].label).toBe('with different name');
      expect(result.results[1].index).toBe(1);
    }
  });

  it('should return empty results for empty scenarios', async () => {
    const result = await renderBatch(simpleTemplate, []);

    expect(result.hasErrors).toBe(false);
    expect(result.errors).toHaveLength(0);
    expect(result.results).toHaveLength(0);
  });

  it('should isolate failures — one bad scenario does not block others', async () => {
    const result = await renderBatch(repeatTemplate, [
      {
        label: 'valid repeat',
        payloads: { items: [{ title: 'Item A' }, { title: 'Item B' }] },
      },
      {
        label: 'invalid repeat — not an array',
        payloads: { items: 'this-is-not-an-array' as any },
      },
      {
        label: 'valid repeat again',
        payloads: { items: [{ title: 'Item C' }] },
      },
    ]);

    expect(result.hasErrors).toBe(true);
    expect(result.errors).toHaveLength(1);
    expect(result.results).toHaveLength(3);

    // First scenario: success
    expect(result.results[0].status).toBe('success');
    if (result.results[0].status === 'success') {
      expect(result.results[0].html).toContain('Item A');
      expect(result.results[0].html).toContain('Item B');
    }

    // Second scenario: error
    expect(result.results[1].status).toBe('error');
    if (result.results[1].status === 'error') {
      expect(result.results[1].error.message).toContain('not an array');
      expect(result.results[1].error.nodeType).toBe('repeat');
      expect(result.results[1].error.index).toBe(1);
      expect(result.results[1].error.label).toBe('invalid repeat — not an array');
    }

    // Third scenario: success (not affected by second's failure)
    expect(result.results[2].status).toBe('success');
    if (result.results[2].status === 'success') {
      expect(result.results[2].html).toContain('Item C');
    }
  });

  it('should report all failures when every scenario fails', async () => {
    const result = await renderBatch(repeatTemplate, [
      {
        label: 'bad 1',
        payloads: { items: 'nope' as any },
      },
      {
        label: 'bad 2',
        payloads: { items: 42 as any },
      },
    ]);

    expect(result.hasErrors).toBe(true);
    expect(result.errors).toHaveLength(2);
    expect(result.results).toHaveLength(2);
    expect(result.results[0].status).toBe('error');
    expect(result.results[1].status).toBe('error');
  });

  it('should apply shared theme consistently across all scenarios', async () => {
    const theme = {
      colors: {
        heading: 'rgb(255, 0, 0)',
        paragraph: 'rgb(0, 255, 0)',
      },
    };

    const result = await renderBatch(
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'themed' }],
          },
        ],
      },
      [
        { label: 'scenario A', variableValues: {} },
        { label: 'scenario B', variableValues: {} },
      ],
      { theme }
    );

    expect(result.hasErrors).toBe(false);
    expect(result.results).toHaveLength(2);

    for (const r of result.results) {
      if (r.status === 'success') {
        expect(r.html).toContain('color:rgb(0, 255, 0)');
      }
    }
  });

  it('should apply shared previewText to all scenarios', async () => {
    const result = await renderBatch(simpleTemplate, [
      { label: 's1', variableValues: { name: 'X' } },
      { label: 's2', variableValues: { name: 'Y' } },
    ], {
      previewText: 'shared preview snippet',
    });

    expect(result.hasErrors).toBe(false);

    for (const r of result.results) {
      if (r.status === 'success') {
        expect(r.html).toContain('shared preview snippet');
      }
    }
  });

  it('should respect shared plainText setting', async () => {
    const result = await renderBatch(simpleTemplate, [
      { label: 'plain', variableValues: { name: 'Alice' } },
    ], {
      plainText: true,
    });

    expect(result.hasErrors).toBe(false);
    expect(result.results).toHaveLength(1);

    if (result.results[0].status === 'success') {
      // Plain text output should not contain HTML tags
      expect(result.results[0].html).not.toContain('<html');
      expect(result.results[0].html).toContain('Alice');
    }
  });

  it('should handle showIf differently per scenario', async () => {
    const result = await renderBatch(showIfTemplate, [
      {
        label: 'VIP user',
        payloads: { isVip: true },
      },
      {
        label: 'regular user',
        payloads: { isVip: false },
      },
    ]);

    expect(result.hasErrors).toBe(false);
    expect(result.results).toHaveLength(2);

    if (result.results[0].status === 'success') {
      expect(result.results[0].html).toContain('VIP section');
      expect(result.results[0].html).toContain('Common section');
    }

    if (result.results[1].status === 'success') {
      // showIf=false should hide the VIP paragraph
      expect(result.results[1].html).not.toContain('VIP section');
      expect(result.results[1].html).toContain('Common section');
    }
  });

  it('should apply per-scenario variableValues independently', async () => {
    const result = await renderBatch(simpleTemplate, [
      { label: 'english', variableValues: { name: 'World' } },
      { label: 'chinese', variableValues: { name: '世界' } },
    ]);

    expect(result.hasErrors).toBe(false);

    if (result.results[0].status === 'success') {
      expect(result.results[0].html).toContain('World');
      expect(result.results[0].html).not.toContain('世界');
    }
    if (result.results[1].status === 'success') {
      expect(result.results[1].html).toContain('世界');
      expect(result.results[1].html).not.toContain('World');
    }
  });

  it('should extract nodeType from unsupported node errors', async () => {
    const badTemplate: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'unknownNodeType',
          content: [{ type: 'text', text: 'boom' }],
        },
      ],
    };

    const result = await renderBatch(badTemplate, [
      { label: 'bad node' },
    ]);

    expect(result.hasErrors).toBe(true);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].nodeType).toBe('unknownNodeType');
    expect(result.errors[0].message).toContain('not supported');
  });

  it('should apply per-scenario linkValues independently', async () => {
    const templateWithLink: JSONContent = {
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
                  },
                },
              ],
              text: 'click me',
            },
          ],
        },
      ],
    };

    const result = await renderBatch(templateWithLink, [
      {
        label: 'original link',
      },
      {
        label: 'overridden link',
        linkValues: { 'https://example.com': 'https://override.com' },
      },
    ]);

    expect(result.hasErrors).toBe(false);

    if (result.results[0].status === 'success') {
      expect(result.results[0].html).toContain('https://example.com');
    }
    if (result.results[1].status === 'success') {
      expect(result.results[1].html).toContain('https://override.com');
    }
  });

  it('should preserve result order matching input scenario order', async () => {
    const scenarios = Array.from({ length: 10 }, (_, i) => ({
      label: `scenario-${i}`,
      variableValues: { name: `user-${i}` },
    }));

    const result = await renderBatch(simpleTemplate, scenarios);

    expect(result.results).toHaveLength(10);
    result.results.forEach((r, i) => {
      expect(r.index).toBe(i);
      expect(r.label).toBe(`scenario-${i}`);
    });
  });
});
