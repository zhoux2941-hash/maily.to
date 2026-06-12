import { describe, expect, it } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import {
  rewriteNamespace,
  rewriteWithMapping,
  detectConflicts,
  generateNamespace,
  buildNamespaceMapping,
} from '../namespace-rewriter';

describe('rewriteNamespace', () => {
  it('should prepend namespace to variable ids', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'user_name', fallback: 'Friend' } },
          ],
        },
      ],
    };

    const result = rewriteNamespace(content, 'order');
    expect(result.content![0].content![0].attrs!.id).toBe('order.user_name');
  });

  it('should rewrite repeat each attribute', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'variable', attrs: { id: 'item_name' } },
              ],
            },
          ],
        },
      ],
    };

    const result = rewriteNamespace(content, 'shop');
    expect(result.content![0].attrs!.each).toBe('shop.items');
    expect(result.content![0].content![0].content![0].attrs!.id).toBe('shop.item_name');
  });

  it('should rewrite showIfKey', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { showIfKey: 'has_premium' },
          content: [{ type: 'paragraph' }],
        },
      ],
    };

    const result = rewriteNamespace(content, 'billing');
    expect(result.content![0].attrs!.showIfKey).toBe('billing.has_premium');
  });

  it('should rewrite button text and url variables', () => {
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

    const result = rewriteNamespace(content, 'promo');
    expect(result.content![0].attrs!.text).toBe('promo.btn_label');
    expect(result.content![0].attrs!.url).toBe('promo.cta_url');
  });

  it('should rewrite image src variable', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: { src: 'banner_url', isSrcVariable: true },
        },
      ],
    };

    const result = rewriteNamespace(content, 'ns');
    expect(result.content![0].attrs!.src).toBe('ns.banner_url');
  });

  it('should rewrite link mark variable hrefs', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'click',
              marks: [
                { type: 'link', attrs: { href: 'link_url', isUrlVariable: true } },
              ],
            },
          ],
        },
      ],
    };

    const result = rewriteNamespace(content, 'ns');
    const marks = result.content![0].content![0].marks!;
    expect(marks[0].attrs!.href).toBe('ns.link_url');
  });

  it('should not modify non-variable attributes', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: {
            showIfKey: null,
            backgroundColor: '#ff0000',
            borderRadius: 8,
          },
          content: [{ type: 'paragraph' }],
        },
      ],
    };

    const result = rewriteNamespace(content, 'ns');
    expect(result.content![0].attrs!.backgroundColor).toBe('#ff0000');
    expect(result.content![0].attrs!.borderRadius).toBe(8);
  });

  it('should not mutate the original content', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name' } },
          ],
        },
      ],
    };

    const original = JSON.parse(JSON.stringify(content));
    rewriteNamespace(content, 'ns');
    expect(content).toEqual(original);
  });

  it('should return a clone when namespace is empty', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name' } },
          ],
        },
      ],
    };

    const result = rewriteNamespace(content, '');
    expect(result.content![0].content![0].attrs!.id).toBe('name');
    // Should still be a different object
    expect(result).not.toBe(content);
  });
});

describe('rewriteWithMapping', () => {
  it('should apply custom per-variable mapping', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name' } },
            { type: 'variable', attrs: { id: 'email' } },
          ],
        },
      ],
    };

    const result = rewriteWithMapping(content, {
      name: 'custom_name',
      email: 'user_email',
    });
    const vars = result.content![0].content!;
    expect(vars[0].attrs!.id).toBe('custom_name');
    expect(vars[1].attrs!.id).toBe('user_email');
  });

  it('should leave unmapped variables unchanged', () => {
    const content: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'variable', attrs: { id: 'name' } },
            { type: 'variable', attrs: { id: 'other' } },
          ],
        },
      ],
    };

    const result = rewriteWithMapping(content, { name: 'renamed' });
    const vars = result.content![0].content!;
    expect(vars[0].attrs!.id).toBe('renamed');
    expect(vars[1].attrs!.id).toBe('other');
  });
});

describe('detectConflicts', () => {
  it('should detect overlapping variables', () => {
    const report = detectConflicts(
      ['name', 'email', 'phone'],
      ['email', 'address', 'name']
    );
    expect(report.hasConflicts).toBe(true);
    expect(report.conflicts).toEqual(['name', 'email']);
    expect(report.snippetOnly).toEqual(['phone']);
    expect(report.templateOnly).toEqual(['address']);
  });

  it('should report no conflicts for disjoint sets', () => {
    const report = detectConflicts(['a', 'b'], ['c', 'd']);
    expect(report.hasConflicts).toBe(false);
    expect(report.conflicts).toHaveLength(0);
    expect(report.snippetOnly).toEqual(['a', 'b']);
    expect(report.templateOnly).toEqual(['c', 'd']);
  });

  it('should handle empty sets', () => {
    const report = detectConflicts([], []);
    expect(report.hasConflicts).toBe(false);
    expect(report.conflicts).toHaveLength(0);
  });
});

describe('generateNamespace', () => {
  it('should slugify the snippet name', () => {
    expect(generateNamespace('My Cool Snippet!')).toBe('my_cool_snippet');
  });

  it('should handle names with special characters', () => {
    expect(generateNamespace('Order #123 - Summary')).toBe('order_123_summary');
  });

  it('should append counter when namespace exists', () => {
    expect(generateNamespace('header', ['header'])).toBe('header_2');
    expect(generateNamespace('header', ['header', 'header_2'])).toBe('header_3');
  });

  it('should fallback to "snip" for empty names', () => {
    expect(generateNamespace('')).toBe('snip');
    expect(generateNamespace('!!!')).toBe('snip');
  });

  it('should truncate long names', () => {
    const longName = 'a'.repeat(100);
    expect(generateNamespace(longName).length).toBeLessThanOrEqual(32);
  });
});

describe('buildNamespaceMapping', () => {
  it('should build a correct mapping', () => {
    const mapping = buildNamespaceMapping(['name', 'email'], 'order');
    expect(mapping).toEqual({
      name: 'order.name',
      email: 'order.email',
    });
  });

  it('should handle empty variable list', () => {
    expect(buildNamespaceMapping([], 'ns')).toEqual({});
  });
});
