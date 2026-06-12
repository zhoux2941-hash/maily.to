import {
  collectTemplateSchema,
  validateTemplateProfile,
  type TemplateSchema,
} from './schema';

describe('collectTemplateSchema', () => {
  it('collects a plain inline variable with its fallback and default required', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name', fallback: 'Buddy' } },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);

    expect(schema.variables).toEqual([
      {
        name: 'name',
        required: true,
        fallback: 'Buddy',
        source: 'variable',
        locations: [{ type: 'variable', path: [0, 0] }],
      },
    ]);
    expect(schema.conditions).toEqual([]);
    expect(schema.repeats).toEqual([]);
  });

  it('respects an explicit required:false on a variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'nickname', required: false } },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables[0]).toMatchObject({
      name: 'nickname',
      required: false,
      source: 'variable',
    });
  });

  it('collects a button url variable (protocol stripped, required)', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'Unsubscribe',
            url: 'https://unsubscribe_url',
            isUrlVariable: true,
          },
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables).toEqual([
      {
        name: 'unsubscribe_url',
        required: true,
        source: 'url',
        locations: [{ type: 'button', path: [0] }],
      },
    ]);
  });

  it('collects an image src variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'hero_image', isSrcVariable: true },
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables).toEqual([
      {
        name: 'hero_image',
        required: true,
        source: 'src',
        locations: [{ type: 'image', path: [0] }],
      },
    ]);
  });

  it('collects a link-mark url variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Click',
              marks: [
                {
                  type: 'link',
                  attrs: { href: 'cta_link', isUrlVariable: true },
                },
              ],
            },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables).toEqual([
      {
        name: 'cta_link',
        required: true,
        source: 'url',
        locations: [{ type: 'text', path: [0, 0] }],
      },
    ]);
  });

  it('treats a linkCard link as a variable only when it is not a real URL', () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'linkCard', attrs: { link: 'https://example.com' } },
        { type: 'linkCard', attrs: { link: 'promo_link' } },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables).toEqual([
      {
        name: 'promo_link',
        required: false,
        source: 'link',
        locations: [{ type: 'linkCard', path: [1] }],
      },
    ]);
  });

  it('collects a top-level show-if condition', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: 'showBanner' },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'hi' }] },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.conditions).toEqual([
      { name: 'showBanner', locations: [{ type: 'section', path: [0] }] },
    ]);
    expect(schema.variables).toEqual([]);
  });

  it('scopes variables and conditions inside a repeat to that repeat', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            {
              type: 'paragraph',
              attrs: { showIfKey: 'isActive' },
              content: [{ type: 'variable', attrs: { id: 'title' } }],
            },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);

    // Nested fields must not leak into the top level.
    expect(schema.variables).toEqual([]);
    expect(schema.conditions).toEqual([]);
    expect(schema.repeats).toHaveLength(1);

    const repeat = schema.repeats[0];
    expect(repeat.each).toBe('items');
    expect(repeat.locations).toEqual([{ type: 'repeat', path: [0] }]);
    expect(repeat.repeats).toEqual([]);
    expect(repeat.fields).toEqual([
      {
        name: 'title',
        required: true,
        source: 'variable',
        locations: [{ type: 'variable', path: [0, 0, 0] }],
      },
    ]);
    expect(repeat.conditions).toEqual([
      { name: 'isActive', locations: [{ type: 'paragraph', path: [0, 0] }] },
    ]);
  });

  it('attributes a repeat node show-if to the parent scope, not the repeat', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items', showIfKey: 'hasItems' },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'row' }] },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.conditions).toEqual([
      { name: 'hasItems', locations: [{ type: 'repeat', path: [0] }] },
    ]);
    expect(schema.repeats[0].conditions).toEqual([]);
  });

  it('dedupes a variable used twice, merging locations / required / fallback', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'name', required: false } }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: { id: 'name', required: true, fallback: 'Buddy' },
            },
          ],
        },
      ],
    };

    const schema = collectTemplateSchema(content);
    expect(schema.variables).toHaveLength(1);
    expect(schema.variables[0]).toMatchObject({
      name: 'name',
      required: true, // false || true
      fallback: 'Buddy', // first empty, second wins
    });
    expect(schema.variables[0].locations).toHaveLength(2);
  });
});

describe('validateTemplateProfile', () => {
  const schema: TemplateSchema = {
    variables: [{ name: 'name', required: true, source: 'variable', locations: [] }],
    conditions: [{ name: 'showBanner', locations: [] }],
    repeats: [
      { each: 'items', locations: [], fields: [], conditions: [], repeats: [] },
    ],
  };

  it('flags a missing required variable, absent repeat, and unset condition', () => {
    const issues = validateTemplateProfile(schema, {
      variables: {},
      payload: {},
    });

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'variable',
          name: 'name',
          severity: 'error',
        }),
        expect.objectContaining({
          kind: 'repeat',
          name: 'items',
          severity: 'warning',
        }),
        expect.objectContaining({
          kind: 'condition',
          name: 'showBanner',
          severity: 'warning',
        }),
      ])
    );
    expect(issues).toHaveLength(3);
  });

  it('errors when a repeat value is present but not an array', () => {
    const issues = validateTemplateProfile(schema, {
      variables: { name: 'John' },
      payload: { items: 'not-an-array', showBanner: true },
    });

    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'repeat',
        name: 'items',
        severity: 'error',
      }),
    ]);
  });

  it('warns when a repeat array is empty', () => {
    const issues = validateTemplateProfile(schema, {
      variables: { name: 'John' },
      payload: { items: [], showBanner: true },
    });

    expect(issues).toEqual([
      expect.objectContaining({
        kind: 'repeat',
        name: 'items',
        severity: 'warning',
      }),
    ]);
  });

  it('returns no issues when everything is provided (false condition is set)', () => {
    const issues = validateTemplateProfile(schema, {
      variables: { name: 'John' },
      payload: { items: [{ title: 'a' }], showBanner: false },
    });

    expect(issues).toEqual([]);
  });
});
