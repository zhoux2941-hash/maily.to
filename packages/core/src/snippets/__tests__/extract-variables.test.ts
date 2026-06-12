import { describe, expect, it } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import { extractVariables, extractVariableNames } from '../extract-variables';

describe('extractVariables', () => {
  it('should extract variable node ids', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'variable',
              attrs: { id: 'user_name', fallback: 'Friend', required: true },
            },
          ],
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toEqual({
      name: 'user_name',
      nodeType: 'variable',
      attributePath: 'attrs.id',
      isInsideRepeat: false,
      repeatEach: undefined,
    });
  });

  it('should extract repeat each attribute', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items', showIfKey: null },
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'variable',
                  attrs: { id: 'item_name', fallback: null, required: true },
                },
              ],
            },
          ],
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(2);

    // repeat each
    expect(refs[0]).toMatchObject({
      name: 'items',
      nodeType: 'repeat',
      attributePath: 'attrs.each',
      isInsideRepeat: false,
    });

    // variable inside repeat
    expect(refs[1]).toMatchObject({
      name: 'item_name',
      nodeType: 'variable',
      attributePath: 'attrs.id',
      isInsideRepeat: true,
      repeatEach: 'items',
    });
  });

  it('should extract showIfKey from sections', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: 'has_premium', backgroundColor: '#f7f7f7' },
          content: [{ type: 'paragraph' }],
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      name: 'has_premium',
      nodeType: 'section',
      attributePath: 'attrs.showIfKey',
    });
  });

  it('should skip showIfKey when null or empty', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: null },
          content: [{ type: 'paragraph' }],
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(0);
  });

  it('should extract button text and url variables', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'btn_label',
            isTextVariable: true,
            url: 'cta_url',
            isUrlVariable: true,
          },
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(2);
    expect(refs[0]).toMatchObject({
      name: 'btn_label',
      nodeType: 'button',
      attributePath: 'attrs.text',
    });
    expect(refs[1]).toMatchObject({
      name: 'cta_url',
      nodeType: 'button',
      attributePath: 'attrs.url',
    });
  });

  it('should not extract button text/url when not marked as variable', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'Click Me',
            isTextVariable: false,
            url: 'https://example.com',
            isUrlVariable: false,
          },
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(0);
  });

  it('should extract image src variables', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'banner_url', isSrcVariable: true },
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      name: 'banner_url',
      nodeType: 'image',
      attributePath: 'attrs.src',
    });
  });

  it('should extract logo src variables', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'logo',
          attrs: { src: 'logo_url', isSrcVariable: true },
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      name: 'logo_url',
      nodeType: 'logo',
      attributePath: 'attrs.src',
    });
  });

  it('should extract link mark variable URLs', () => {
    const content: JSONContent = {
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
                  attrs: { href: 'link_url', isUrlVariable: true },
                },
              ],
            },
          ],
        },
      ],
    };

    const refs = extractVariables(content);
    expect(refs).toHaveLength(1);
    expect(refs[0]).toMatchObject({
      name: 'link_url',
      nodeType: 'link',
      attributePath: 'marks[].attrs.href',
    });
  });

  it('should handle deeply nested structures', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: 'show_section' },
          content: [
            {
              type: 'columns',
              content: [
                {
                  type: 'column',
                  content: [
                    {
                      type: 'repeat',
                      attrs: { each: 'order.items', showIfKey: 'order.has_items' },
                      content: [
                        {
                          type: 'paragraph',
                          attrs: { showIfKey: 'order.show_name' },
                          content: [
                            {
                              type: 'variable',
                              attrs: { id: 'order.item_name' },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    const refs = extractVariables(content);
    // section.showIfKey, repeat.each, repeat.showIfKey, paragraph.showIfKey, variable.id
    expect(refs).toHaveLength(5);

    expect(refs.map((r) => r.name)).toEqual([
      'show_section',
      'order.items',
      'order.has_items',
      'order.show_name',
      'order.item_name',
    ]);

    // Variables inside repeat should be flagged
    // repeat.showIfKey and repeat.each are on the repeat node itself (not inside)
    // paragraph.showIfKey and variable.id are children (inside)
    const insideRepeat = refs.filter((r) => r.isInsideRepeat);
    expect(insideRepeat).toHaveLength(2); // paragraph.showIfKey, variable.id
    for (const ref of insideRepeat) {
      expect(ref.repeatEach).toBe('order.items');
    }
  });

  it('should handle empty content', () => {
    expect(extractVariables({})).toHaveLength(0);
    expect(extractVariables({ type: 'doc' })).toHaveLength(0);
    expect(extractVariables({ type: 'doc', content: [] })).toHaveLength(0);
  });
});

describe('extractVariableNames', () => {
  it('should return de-duplicated variable names', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name' } },
            { type: 'variable', attrs: { id: 'name' } },
            { type: 'variable', attrs: { id: 'email' } },
          ],
        },
      ],
    };

    const names = extractVariableNames(content);
    expect(names).toEqual(['name', 'email']);
  });
});
