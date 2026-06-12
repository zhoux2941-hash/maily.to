import {
  PAYLOAD_SCHEMA_ATTR,
  type PayloadSchema,
  type SchemaJsonNode,
  extractTemplateReferences,
  generatePayloadSchema,
  getPayloadSchemaFromContent,
  mergePayloadSchema,
  setPayloadSchemaOnContent,
  stripPayloadSchemaFromContent,
  validateTemplatePayloadSchema,
} from './payload-schema';

function doc(content: SchemaJsonNode[]): SchemaJsonNode {
  return { type: 'doc', content };
}

describe('getPayloadSchemaFromContent (legacy distinction)', () => {
  it('returns undefined when the schema attr is absent (legacy template)', () => {
    expect(getPayloadSchemaFromContent(doc([]))).toBeUndefined();
    expect(getPayloadSchemaFromContent(null)).toBeUndefined();
    expect(getPayloadSchemaFromContent(undefined)).toBeUndefined();
  });

  it('returns an explicit empty object as a real (strict) contract', () => {
    const d: SchemaJsonNode = {
      type: 'doc',
      attrs: { [PAYLOAD_SCHEMA_ATTR]: {} },
      content: [],
    };
    const schema = getPayloadSchemaFromContent(d);
    expect(schema).toEqual({});
    expect(schema).not.toBeUndefined();
  });

  it('returns the embedded schema object when present', () => {
    const schema: PayloadSchema = { name: { type: 'string' } };
    const d: SchemaJsonNode = {
      type: 'doc',
      attrs: { [PAYLOAD_SCHEMA_ATTR]: schema },
      content: [],
    };
    expect(getPayloadSchemaFromContent(d)).toEqual(schema);
  });

  it('treats an array value as absent (malformed)', () => {
    const d: SchemaJsonNode = {
      type: 'doc',
      attrs: { [PAYLOAD_SCHEMA_ATTR]: [] as any },
      content: [],
    };
    expect(getPayloadSchemaFromContent(d)).toBeUndefined();
  });
});

describe('setPayloadSchemaOnContent / stripPayloadSchemaFromContent', () => {
  it('round-trips a schema through set then get', () => {
    const schema: PayloadSchema = { name: { type: 'string' } };
    const stamped = setPayloadSchemaOnContent(doc([]), schema);
    expect(getPayloadSchemaFromContent(stamped)).toEqual(schema);
  });

  it('strip removes the attr and is the inverse of set', () => {
    const stamped = setPayloadSchemaOnContent(doc([]), { name: { type: 'string' } });
    const stripped = stripPayloadSchemaFromContent(stamped);
    expect(getPayloadSchemaFromContent(stripped)).toBeUndefined();
  });

  it('strip drops the attrs object entirely when nothing else remains', () => {
    const stamped = setPayloadSchemaOnContent(doc([]), {});
    const stripped = stripPayloadSchemaFromContent(stamped);
    expect(stripped.attrs).toBeUndefined();
  });

  it('strip preserves other root attrs', () => {
    const d: SchemaJsonNode = {
      type: 'doc',
      attrs: { [PAYLOAD_SCHEMA_ATTR]: {}, somethingElse: 1 },
      content: [],
    };
    const stripped = stripPayloadSchemaFromContent(d);
    expect(stripped.attrs).toEqual({ somethingElse: 1 });
  });

  it('set does not mutate the original document', () => {
    const original = doc([]);
    setPayloadSchemaOnContent(original, { name: { type: 'string' } });
    expect(original.attrs).toBeUndefined();
  });
});

describe('extractTemplateReferences', () => {
  it('records a normal variable as a string with fallback and required', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: { id: 'name', fallback: 'Buddy', required: false },
            },
          ],
        },
      ])
    );
    expect(refs.name).toEqual({
      kinds: ['string'],
      fallback: 'Buddy',
      required: false,
    });
  });

  it('records button url variables as url and text variables as string', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'button',
          attrs: {
            isUrlVariable: true,
            url: 'cta_link',
            isTextVariable: true,
            text: 'cta_text',
          },
        },
      ])
    );
    expect(refs.cta_link.kinds).toEqual(['url']);
    expect(refs.cta_text.kinds).toEqual(['string']);
  });

  it('records logo/image src and external-link variables as url', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'image',
          attrs: {
            isSrcVariable: true,
            src: 'hero_src',
            isExternalLinkVariable: true,
            externalLink: 'hero_link',
          },
        },
      ])
    );
    expect(refs.hero_src.kinds).toEqual(['url']);
    expect(refs.hero_link.kinds).toEqual(['url']);
  });

  it('records link marks that are url variables as url', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'click',
              marks: [
                {
                  type: 'link',
                  attrs: { isUrlVariable: true, href: 'link_href' },
                },
              ],
            },
          ],
        },
      ])
    );
    expect(refs.link_href.kinds).toEqual(['url']);
  });

  it('strips the protocol from url variable keys to match runtime payload keys', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'button',
          attrs: { isUrlVariable: true, url: 'https://cta_link' },
        },
      ])
    );
    expect(Object.keys(refs)).toEqual(['cta_link']);
    expect(refs.cta_link.kinds).toEqual(['url']);
  });

  it('records a truthy showIfKey as a boolean reference', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'paragraph',
          attrs: { showIfKey: 'isPremium' },
          content: [{ type: 'text', text: 'premium' }],
        },
      ])
    );
    expect(refs.isPremium.kinds).toEqual(['boolean']);
  });

  it('ignores null/empty showIfKey defaults (header/footer blocks)', () => {
    const refs = extractTemplateReferences(
      doc([
        { type: 'paragraph', attrs: { showIfKey: null } },
        { type: 'paragraph', attrs: { showIfKey: '' } },
      ])
    );
    expect(Object.keys(refs)).toHaveLength(0);
  });

  it('opens an item scope for repeat.each and nests its references', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'variable', attrs: { id: 'title' } }],
            },
            {
              type: 'button',
              attrs: { isUrlVariable: true, url: 'href' },
            },
          ],
        },
      ])
    );
    expect(refs.items.kinds).toEqual(['array']);
    expect(refs.items.item?.title.kinds).toEqual(['string']);
    expect(refs.items.item?.href.kinds).toEqual(['url']);
    // The nested refs must NOT leak into the top-level scope.
    expect(refs.title).toBeUndefined();
    expect(refs.href).toBeUndefined();
  });

  it('treats the deprecated `for` alias like `repeat`', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'for',
          attrs: { each: 'rows' },
          content: [
            { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'cell' } }] },
          ],
        },
      ])
    );
    expect(refs.rows.kinds).toEqual(['array']);
    expect(refs.rows.item?.cell.kinds).toEqual(['string']);
  });

  it('records showIfKey inside a repeat against the item scope', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            {
              type: 'paragraph',
              attrs: { showIfKey: 'visible' },
              content: [{ type: 'text', text: 'x' }],
            },
          ],
        },
      ])
    );
    expect(refs.items.item?.visible.kinds).toEqual(['boolean']);
    expect(refs.visible).toBeUndefined();
  });

  it('recurses into htmlCodeBlock content for nested variables', () => {
    const refs = extractTemplateReferences(
      doc([
        {
          type: 'htmlCodeBlock',
          content: [{ type: 'variable', attrs: { id: 'raw_html' } }],
        },
      ])
    );
    expect(refs.raw_html.kinds).toEqual(['string']);
  });

  it('merges multiple uses of the same name into distinct kinds', () => {
    const refs = extractTemplateReferences(
      doc([
        { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'foo' } }] },
        { type: 'paragraph', attrs: { showIfKey: 'foo' }, content: [{ type: 'text', text: 'x' }] },
      ])
    );
    expect(refs.foo.kinds).toEqual(['boolean', 'string']);
  });
});

describe('generatePayloadSchema', () => {
  it('maps each reference kind to its field type', () => {
    const schema = generatePayloadSchema(
      doc([
        { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
        { type: 'button', attrs: { isUrlVariable: true, url: 'cta' } },
        { type: 'paragraph', attrs: { showIfKey: 'flag' }, content: [{ type: 'text', text: 'x' }] },
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [{ type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'label' } }] }],
        },
      ])
    );
    expect(schema.name.type).toBe('string');
    expect(schema.cta.type).toBe('url');
    expect(schema.flag.type).toBe('boolean');
    expect(schema.items.type).toBe('array');
    expect(schema.items.item).toEqual({ label: { type: 'string' } });
  });

  it('copies required and fallback from variable attrs', () => {
    const schema = generatePayloadSchema(
      doc([
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'name', fallback: 'Buddy', required: false } }],
        },
      ])
    );
    expect(schema.name).toEqual({ type: 'string', required: false, fallback: 'Buddy' });
  });

  it('produces an array field with an empty item shape when the loop has no refs', () => {
    const schema = generatePayloadSchema(
      doc([{ type: 'repeat', attrs: { each: 'items' }, content: [] }])
    );
    expect(schema.items).toEqual({ type: 'array', item: {} });
  });
});

describe('mergePayloadSchema (refresh from content)', () => {
  it('preserves user edits while adding newly-seen references', () => {
    const existing: PayloadSchema = {
      name: { type: 'string', required: false, fallback: 'Buddy', label: 'Full name' },
    };
    const merged = mergePayloadSchema(
      existing,
      doc([
        { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
        { type: 'button', attrs: { isUrlVariable: true, url: 'cta' } },
      ])
    );
    // Existing manual edits kept verbatim.
    expect(merged.name).toEqual(existing.name);
    // Newly-seen reference added.
    expect(merged.cta.type).toBe('url');
  });

  it('keeps declarations the user added that no longer appear in the document', () => {
    const existing: PayloadSchema = { stale: { type: 'string' } };
    const merged = mergePayloadSchema(existing, doc([]));
    expect(merged.stale).toEqual({ type: 'string' });
  });

  it('merges nested array item shapes recursively', () => {
    const existing: PayloadSchema = {
      items: { type: 'array', item: { title: { type: 'string', label: 'Heading' } } },
    };
    const merged = mergePayloadSchema(
      existing,
      doc([
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'title' } }] },
            { type: 'button', attrs: { isUrlVariable: true, url: 'link' } },
          ],
        },
      ])
    );
    expect(merged.items.item?.title).toEqual({ type: 'string', label: 'Heading' });
    expect(merged.items.item?.link.type).toBe('url');
  });
});

describe('validateTemplatePayloadSchema', () => {
  it('passes when every reference is declared with a matching type', () => {
    const d = doc([
      { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
      { type: 'button', attrs: { isUrlVariable: true, url: 'cta' } },
      { type: 'paragraph', attrs: { showIfKey: 'flag' }, content: [{ type: 'text', text: 'x' }] },
    ]);
    const schema: PayloadSchema = {
      name: { type: 'string' },
      cta: { type: 'url' },
      flag: { type: 'boolean' },
    };
    const result = validateTemplatePayloadSchema(d, schema);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('treats string and url as compatible scalars', () => {
    const d = doc([
      { type: 'button', attrs: { isUrlVariable: true, url: 'cta' } },
    ]);
    // Declared as string, used as url — both scalar, so no mismatch.
    const result = validateTemplatePayloadSchema(d, { cta: { type: 'string' } });
    expect(result.ok).toBe(true);
  });

  it('errors with MISSING_DECLARATION for an undeclared reference', () => {
    const d = doc([
      { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
    ]);
    const result = validateTemplatePayloadSchema(d, {});
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({ code: 'MISSING_DECLARATION', path: 'name' }),
    ]);
  });

  it('errors with TYPE_MISMATCH when scalar is declared but used as array', () => {
    const d = doc([
      { type: 'repeat', attrs: { each: 'items' }, content: [] },
    ]);
    const result = validateTemplatePayloadSchema(d, { items: { type: 'boolean' } });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatchObject({ code: 'TYPE_MISMATCH', path: 'items' });
  });

  it('errors with CONFLICTING_USAGE when a name is used as two incompatible kinds', () => {
    const d = doc([
      { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'foo' } }] },
      { type: 'paragraph', attrs: { showIfKey: 'foo' }, content: [{ type: 'text', text: 'x' }] },
    ]);
    const result = validateTemplatePayloadSchema(d, { foo: { type: 'string' } });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatchObject({ code: 'CONFLICTING_USAGE', path: 'foo' });
  });

  it('errors with INVALID_SCHEMA when an array field omits its item shape', () => {
    const d = doc([{ type: 'repeat', attrs: { each: 'items' }, content: [] }]);
    const result = validateTemplatePayloadSchema(d, {
      items: { type: 'array' } as any,
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({ code: 'INVALID_SCHEMA', path: 'items' }),
    ]);
  });

  it('errors with INVALID_SCHEMA for an unknown field type', () => {
    const result = validateTemplatePayloadSchema(doc([]), {
      weird: { type: 'number' } as any,
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatchObject({ code: 'INVALID_SCHEMA', path: 'weird' });
  });

  it('validates references nested inside an array item shape', () => {
    const d = doc([
      {
        type: 'repeat',
        attrs: { each: 'items' },
        content: [
          { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'title' } }] },
        ],
      },
    ]);
    // Declared array, but item.title missing → nested MISSING_DECLARATION.
    const result = validateTemplatePayloadSchema(d, {
      items: { type: 'array', item: {} },
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({ code: 'MISSING_DECLARATION', path: 'items.title' }),
    ]);
  });

  it('warns (non-blocking) about declared-but-unused fields', () => {
    const result = validateTemplatePayloadSchema(doc([]), {
      extra: { type: 'string' },
    });
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toEqual([
      expect.objectContaining({ code: 'UNUSED_DECLARATION', path: 'extra' }),
    ]);
  });

  it('treats an explicit empty schema as strict: any reference is a missing declaration', () => {
    const d = doc([
      { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
    ]);
    const result = validateTemplatePayloadSchema(d, {});
    expect(result.ok).toBe(false);
    expect(result.errors[0].code).toBe('MISSING_DECLARATION');
  });
});
