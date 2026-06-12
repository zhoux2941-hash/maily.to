import {
  extractVariableSchema,
  getVariableNames,
  type MailyJSONNode,
  type VariableSchemaEntry,
} from './variable-schema';

function find(
  entries: VariableSchemaEntry[],
  name: string
): VariableSchemaEntry | undefined {
  return entries.find((e) => e.name === name);
}

describe('extractVariableSchema', () => {
  it('records a free variable pill as a required string with its fallback', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'firstName', fallback: 'Buddy' } },
          ],
        },
      ],
    };

    const { variables } = extractVariableSchema(doc);
    expect(variables).toHaveLength(1);
    expect(variables[0]).toEqual({
      name: 'firstName',
      kind: 'string',
      required: true,
      fallback: 'Buddy',
    });
  });

  it('honors an explicit required:false and drops an empty fallback', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'variable',
          attrs: { id: 'nickname', required: false, fallback: '' },
        },
      ],
    };

    const entry = find(extractVariableSchema(doc).variables, 'nickname');
    expect(entry).toMatchObject({ kind: 'string', required: false });
    expect(entry?.fallback).toBeUndefined();
  });

  it('records showIfKey on a node as a required boolean', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: 'isVip' },
          content: [{ type: 'paragraph', content: [{ type: 'text' }] }],
        },
      ],
    };

    const entry = find(extractVariableSchema(doc).variables, 'isVip');
    expect(entry).toEqual({ name: 'isVip', kind: 'boolean', required: true });
  });

  it('ignores an empty showIfKey string', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [{ type: 'section', attrs: { showIfKey: '' } }],
    };
    expect(extractVariableSchema(doc).variables).toHaveLength(0);
  });

  it('records a repeat `each` as an array and excludes item-local variables', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items', showIfKey: 'hasItems' },
          content: [
            {
              type: 'paragraph',
              // item-local: must NOT appear in the external schema
              content: [{ type: 'variable', attrs: { id: 'name' } }],
            },
            // item-local showIfKey: also excluded
            { type: 'section', attrs: { showIfKey: 'innerFlag' } },
          ],
        },
      ],
    };

    const names = getVariableNames(doc);
    expect(names.has('items')).toBe(true);
    expect(names.has('hasItems')).toBe(true);
    expect(names.has('name')).toBe(false);
    expect(names.has('innerFlag')).toBe(false);

    expect(find(extractVariableSchema(doc).variables, 'items')?.kind).toBe(
      'array'
    );
  });

  it('treats a `for` node like a `repeat`', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'for',
          attrs: { each: 'rows' },
          content: [{ type: 'variable', attrs: { id: 'cell' } }],
        },
      ],
    };

    const names = getVariableNames(doc);
    expect(find(extractVariableSchema(doc).variables, 'rows')?.kind).toBe(
      'array'
    );
    expect(names.has('cell')).toBe(false);
  });

  it('records button text/url only when flagged as variables', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { text: 'ctaText', isTextVariable: true },
        },
        {
          type: 'button',
          attrs: { url: 'ctaUrl', isUrlVariable: true },
        },
        {
          type: 'button',
          // plain button: neither flag set → not variables
          attrs: { text: 'Click me', url: 'https://example.com' },
        },
      ],
    };

    const names = getVariableNames(doc);
    expect(names.has('ctaText')).toBe(true);
    expect(names.has('ctaUrl')).toBe(true);
    expect(names.has('Click me')).toBe(false);
    expect(names.has('https://example.com')).toBe(false);
  });

  it('upgrades kind: array beats string when a name is reused', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        { type: 'variable', attrs: { id: 'items' } },
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [{ type: 'paragraph' }],
        },
      ],
    };

    expect(find(extractVariableSchema(doc).variables, 'items')?.kind).toBe(
      'array'
    );
  });

  it('upgrades kind to boolean and ORs required across references', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        { type: 'variable', attrs: { id: 'flag', required: false } },
        { type: 'section', attrs: { showIfKey: 'flag' } },
      ],
    };

    const entry = find(extractVariableSchema(doc).variables, 'flag');
    expect(entry?.kind).toBe('boolean');
    expect(entry?.required).toBe(true);
  });

  it('keeps the first declared fallback when a name repeats', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        { type: 'variable', attrs: { id: 'x', fallback: 'A' } },
        { type: 'variable', attrs: { id: 'x', fallback: 'B' } },
      ],
    };

    expect(find(extractVariableSchema(doc).variables, 'x')?.fallback).toBe('A');
  });

  it('returns an empty schema for a document without variables', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text' }] }],
    };
    expect(extractVariableSchema(doc).variables).toEqual([]);
    expect(getVariableNames(doc).size).toBe(0);
  });
});
