import { describe, it, expect } from 'vitest';
import {
  validatePayload,
  generateDefaultPayload,
  extractPayloadSchema,
  injectPayloadSchema,
  stripPayloadSchema,
} from './payload-schema';
import type { PayloadSchema } from './payload-schema';

describe('validatePayload', () => {
  const schema: PayloadSchema = {
    version: 1,
    fields: [
      { type: 'string', name: 'name', required: true },
      { type: 'boolean', name: 'is_premium' },
      {
        type: 'array',
        name: 'items',
        properties: [
          { type: 'string', name: 'title' },
          { type: 'number', name: 'price' },
        ],
      },
    ],
  };

  it('returns no errors for valid payload', () => {
    const errors = validatePayload(schema, {
      name: 'Alice',
      is_premium: true,
      items: [{ title: 'Widget', price: 9.99 }],
    });
    expect(errors).toHaveLength(0);
  });

  it('reports missing required fields', () => {
    const errors = validatePayload(schema, {});
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.code)).toEqual([
      'missing_required',
      'missing_required',
      'missing_required',
    ]);
  });

  it('reports wrong types', () => {
    const errors = validatePayload(schema, {
      name: 123,
      is_premium: 'yes',
      items: 'not an array',
    });
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.code)).toEqual([
      'wrong_type',
      'wrong_type',
      'not_array',
    ]);
  });

  it('validates nested array items', () => {
    const errors = validatePayload(schema, {
      name: 'Alice',
      is_premium: true,
      items: [{ title: 42, price: 'free' }],
    });
    expect(errors).toHaveLength(2);
    expect(errors[0].path).toBe('items[0].title');
    expect(errors[1].path).toBe('items[0].price');
  });

  it('respects required=false', () => {
    const optSchema: PayloadSchema = {
      version: 1,
      fields: [{ type: 'string', name: 'optional', required: false }],
    };
    const errors = validatePayload(optSchema, {});
    expect(errors).toHaveLength(0);
  });

  it('validates number type', () => {
    const numSchema: PayloadSchema = {
      version: 1,
      fields: [{ type: 'number', name: 'count' }],
    };
    expect(validatePayload(numSchema, { count: 5 })).toHaveLength(0);
    expect(validatePayload(numSchema, { count: 'five' })).toHaveLength(1);
  });
});

describe('generateDefaultPayload', () => {
  it('generates defaults for all field types', () => {
    const schema: PayloadSchema = {
      version: 1,
      fields: [
        { type: 'string', name: 'name' },
        { type: 'number', name: 'count' },
        { type: 'boolean', name: 'active' },
        {
          type: 'array',
          name: 'items',
          properties: [
            { type: 'string', name: 'title' },
            { type: 'number', name: 'price' },
          ],
        },
      ],
    };

    const result = generateDefaultPayload(schema);
    expect(result).toEqual({
      name: '',
      count: 0,
      active: true,
      items: [{ title: '', price: 0 }],
    });
  });

  it('uses defaultValue when provided', () => {
    const schema: PayloadSchema = {
      version: 1,
      fields: [
        { type: 'string', name: 'greeting', defaultValue: 'Hello' },
        { type: 'boolean', name: 'active', defaultValue: false },
      ],
    };

    const result = generateDefaultPayload(schema);
    expect(result).toEqual({ greeting: 'Hello', active: false });
  });
});

describe('extractPayloadSchema', () => {
  it('extracts schema from content', () => {
    const content = {
      type: 'doc',
      content: [],
      payloadSchema: { version: 1, fields: [] },
    };
    expect(extractPayloadSchema(content as any)).toEqual({
      version: 1,
      fields: [],
    });
  });

  it('returns undefined for content without schema', () => {
    const content = { type: 'doc', content: [] };
    expect(extractPayloadSchema(content)).toBeUndefined();
  });

  it('returns undefined for invalid schema', () => {
    const content = {
      type: 'doc',
      content: [],
      payloadSchema: { version: 2, fields: 'invalid' },
    };
    expect(extractPayloadSchema(content as any)).toBeUndefined();
  });
});

describe('injectPayloadSchema', () => {
  it('injects schema into content', () => {
    const content = { type: 'doc', content: [] };
    const schema: PayloadSchema = { version: 1, fields: [] };
    const result = injectPayloadSchema(content, schema);
    expect((result as any).payloadSchema).toEqual(schema);
    // Original should not be mutated
    expect((content as any).payloadSchema).toBeUndefined();
  });

  it('does not inject when schema is undefined', () => {
    const content = { type: 'doc', content: [] };
    const result = injectPayloadSchema(content, undefined);
    expect((result as any).payloadSchema).toBeUndefined();
  });
});

describe('stripPayloadSchema', () => {
  it('removes schema from content', () => {
    const content = {
      type: 'doc',
      content: [],
      payloadSchema: { version: 1, fields: [] },
    };
    const result = stripPayloadSchema(content as any);
    expect((result as any).payloadSchema).toBeUndefined();
    expect(result.type).toBe('doc');
  });

  it('returns content unchanged if no schema', () => {
    const content = { type: 'doc', content: [] };
    const result = stripPayloadSchema(content);
    expect(result).toBe(content);
  });
});
