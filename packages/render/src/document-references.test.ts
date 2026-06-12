import { describe, it, expect } from 'vitest';
import {
  collectDocumentReferences,
  diffSchemaAndDocument,
} from './document-references';
import type { PayloadSchema } from './payload-schema';

describe('collectDocumentReferences', () => {
  it('collects inline variables', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'name', fallback: 'there' } }],
        },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'variable',
      name: 'name',
      fallback: 'there',
      nodeType: 'variable',
    });
  });

  it('collects repeat each', () => {
    const content = {
      type: 'doc',
      content: [{ type: 'repeat', attrs: { each: 'items' }, content: [] }],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'each',
      name: 'items',
      nodeType: 'repeat',
    });
  });

  it('collects showIfKey from various node types', () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'section', attrs: { showIfKey: 'is_premium' }, content: [] },
        { type: 'button', attrs: { showIfKey: 'has_cta' }, content: [] },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    const showIfRefs = refs.filter((r) => r.kind === 'showIf');
    expect(showIfRefs).toHaveLength(2);
    expect(showIfRefs[0].name).toBe('is_premium');
    expect(showIfRefs[1].name).toBe('has_cta');
  });

  it('collects button URL variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { url: 'cta_url', isUrlVariable: true, text: 'Click' },
        },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'urlVariable',
      name: 'cta_url',
      nodeType: 'button',
    });
  });

  it('collects button text variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: { text: 'btn_label', isTextVariable: true, url: '#' },
        },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'textVariable',
      name: 'btn_label',
      nodeType: 'button',
    });
  });

  it('collects image src variable', () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'hero_img', isSrcVariable: true },
        },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'srcVariable',
      name: 'hero_img',
      nodeType: 'image',
    });
  });

  it('collects link URL variable from marks', () => {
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
                  attrs: {
                    href: 'https://link_url',
                    isUrlVariable: true,
                  },
                },
              ],
            },
          ],
        },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toContainEqual({
      kind: 'urlVariable',
      name: 'link_url',
      nodeType: 'link',
    });
  });

  it('deduplicates references', () => {
    const content = {
      type: 'doc',
      content: [
        { type: 'section', attrs: { showIfKey: 'is_premium' }, content: [] },
        { type: 'button', attrs: { showIfKey: 'is_premium' }, content: [] },
      ],
    };
    const refs = collectDocumentReferences(content as any);
    const showIfRefs = refs.filter(
      (r) => r.kind === 'showIf' && r.name === 'is_premium'
    );
    expect(showIfRefs).toHaveLength(1);
  });

  it('handles empty document', () => {
    const content = { type: 'doc', content: [] };
    const refs = collectDocumentReferences(content as any);
    expect(refs).toHaveLength(0);
  });
});

describe('diffSchemaAndDocument', () => {
  it('finds unreferenced and unused fields', () => {
    const schema: PayloadSchema = {
      version: 1,
      fields: [
        { type: 'string', name: 'name' },
        { type: 'boolean', name: 'unused_flag' },
      ],
    };

    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'name' } }],
        },
        {
          type: 'section',
          attrs: { showIfKey: 'extra_var' },
          content: [],
        },
      ],
    };

    const refs = collectDocumentReferences(content as any);
    const diff = diffSchemaAndDocument(schema, refs);

    expect(diff.unreferenced).toHaveLength(1);
    expect(diff.unreferenced[0].name).toBe('extra_var');

    expect(diff.unused).toHaveLength(1);
    expect(diff.unused[0].name).toBe('unused_flag');
  });

  it('returns empty when schema matches document', () => {
    const schema: PayloadSchema = {
      version: 1,
      fields: [{ type: 'string', name: 'name' }],
    };

    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'name' } }],
        },
      ],
    };

    const refs = collectDocumentReferences(content as any);
    const diff = diffSchemaAndDocument(schema, refs);

    expect(diff.unreferenced).toHaveLength(0);
    expect(diff.unused).toHaveLength(0);
  });
});
