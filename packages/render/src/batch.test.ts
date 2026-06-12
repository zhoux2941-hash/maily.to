import { renderBatch } from './index';

describe('renderBatch', () => {
  // A template that exercises both `showIf` (the premium paragraph) and
  // `repeat` (the items list) so that different payload datasets take different
  // code paths.
  const content = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { showIfKey: 'isPremium' },
        content: [{ type: 'text', text: 'Premium only' }],
      },
      {
        type: 'repeat',
        attrs: { each: 'items' },
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'variable', attrs: { id: 'label', fallback: 'item' } },
            ],
          },
        ],
      },
    ],
  };

  const headingContent = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Hello' }],
      },
    ],
  };

  it('renders every scenario and aggregates the summary', async () => {
    const { results, errors, summary } = await renderBatch(
      content,
      [
        {
          name: 'premium',
          payloadValues: {
            isPremium: true,
            items: [{ label: 'Apple' }, { label: 'Banana' }],
          },
        },
        {
          name: 'free',
          payloadValues: { isPremium: false, items: [{ label: 'Cherry' }] },
        },
      ],
      { plainText: true, shouldReplaceVariableValues: true }
    );

    expect(summary).toEqual({ total: 2, succeeded: 2, failed: 0 });
    expect(errors).toEqual([]);

    expect(results[0].name).toBe('premium');
    expect(results[0].status).toBe('fulfilled');
    expect(results[0].html).toContain('Premium only');
    expect(results[0].html).toContain('Apple');
    expect(results[0].html).toContain('Banana');

    expect(results[1].name).toBe('free');
    expect(results[1].status).toBe('fulfilled');
    // `showIf` evaluates to false for this dataset, so the block is hidden.
    expect(results[1].html).not.toContain('Premium only');
    expect(results[1].html).toContain('Cherry');
  });

  it('isolates a failing scenario and still renders the others', async () => {
    const { results, errors, summary } = await renderBatch(
      content,
      [
        {
          name: 'ok',
          payloadValues: { isPremium: true, items: [{ label: 'Apple' }] },
        },
        {
          // `repeat` over a non-array payload throws; it must not abort the batch.
          name: 'broken',
          payloadValues: { isPremium: true, items: 'not-an-array' },
        },
        {
          name: 'ok2',
          payloadValues: { isPremium: false, items: [{ label: 'Cherry' }] },
        },
      ],
      { plainText: true, shouldReplaceVariableValues: true }
    );

    expect(summary).toEqual({ total: 3, succeeded: 2, failed: 1 });

    expect(results[0].status).toBe('fulfilled');
    expect(results[0].html).toContain('Apple');

    expect(results[1].status).toBe('rejected');
    expect(results[1].html).toBeNull();
    expect(results[1].error).toContain('items');

    expect(results[2].status).toBe('fulfilled');
    expect(results[2].html).toContain('Cherry');

    expect(errors).toEqual([
      {
        name: 'broken',
        message: 'Payload value for each "items" is not an array',
      },
    ]);
  });

  it('does not leak payload data between scenarios', async () => {
    const { results } = await renderBatch(
      content,
      [
        {
          name: 'with-items',
          payloadValues: { isPremium: true, items: [{ label: 'Apple' }] },
        },
        // No payload at all: the previous scenario's items and showIf must not
        // bleed into this one.
        { name: 'empty', payloadValues: {} },
      ],
      { plainText: true, shouldReplaceVariableValues: true }
    );

    expect(results[0].html).toContain('Apple');

    expect(results[1].status).toBe('fulfilled');
    expect(results[1].html).not.toContain('Apple');
    expect(results[1].html).not.toContain('Premium only');
  });

  it('applies the shared theme to every scenario', async () => {
    const { results } = await renderBatch(
      headingContent,
      [
        { name: 'a', payloadValues: {} },
        { name: 'b', payloadValues: {} },
      ],
      { theme: { colors: { heading: 'rgb(255, 0, 0)' } } }
    );

    expect(results).toHaveLength(2);
    for (const result of results) {
      expect(result.status).toBe('fulfilled');
      expect(result.html).toContain('color:rgb(255, 0, 0)');
    }
  });

  it('applies the shared locale (html props) to every scenario', async () => {
    const { results } = await renderBatch(
      headingContent,
      [{ name: 'a' }, { name: 'b' }],
      { htmlProps: { lang: 'fr', dir: 'rtl' } }
    );

    for (const result of results) {
      expect(result.html).toContain('lang="fr"');
      expect(result.html).toContain('dir="rtl"');
    }
  });

  it('falls back to the scenario index when no name is provided', async () => {
    const { results } = await renderBatch(headingContent, [
      { payloadValues: {} },
      { payloadValues: {} },
    ]);

    expect(results[0].name).toBe('0');
    expect(results[1].name).toBe('1');
  });

  it('handles an empty list of scenarios', async () => {
    const result = await renderBatch(headingContent, []);

    expect(result.results).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.summary).toEqual({ total: 0, succeeded: 0, failed: 0 });
  });
});
