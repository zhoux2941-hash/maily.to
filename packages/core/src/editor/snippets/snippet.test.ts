import {
  createSnippetFromNode,
  insertSnippet,
} from './snippet';
import { SNIPPET_FILE_VERSION } from './types';

/** A section with a free variable and a repeat whose child is item-relative. */
function makeSnippetContent() {
  return {
    type: 'section',
    attrs: {},
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'variable', attrs: { id: 'discount' } }],
      },
      {
        type: 'repeat',
        attrs: { each: 'items' },
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'variable', attrs: { id: 'name' } }],
          },
        ],
      },
    ],
  };
}

/** Minimal editor stub exposing only what the snippet ops touch. */
function makeFakeEditor(doc: any) {
  const captured: { content?: any } = {};
  const chain: any = {
    focus: () => chain,
    insertContent: (content: any) => {
      captured.content = content;
      return chain;
    },
    run: () => true,
  };
  return {
    editor: { getJSON: () => doc, chain: () => chain } as any,
    captured,
  };
}

const emptyDoc = { type: 'doc', content: [] };

describe('createSnippetFromNode', () => {
  it('builds a snippet from JSON content', () => {
    const content = makeSnippetContent();
    const snippet = createSnippetFromNode(content, { name: 'Coupon' });

    expect(snippet.version).toBe(SNIPPET_FILE_VERSION);
    expect(snippet.name).toBe('Coupon');
    expect(typeof snippet.id).toBe('string');
    expect(snippet.id.length).toBeGreaterThan(0);
    expect(snippet.content).toEqual(content);
    // free vars only (item-relative `name` excluded)
    expect(snippet.variables).toEqual(['discount', 'items']);
    expect(() => new Date(snippet.createdAt).toISOString()).not.toThrow();
    expect(snippet.createdAt).toBe(snippet.updatedAt);
  });

  it('accepts a ProseMirror-like node via toJSON()', () => {
    const json = makeSnippetContent();
    const node = { toJSON: () => json };
    const snippet = createSnippetFromNode(node as any, { name: 'X' });
    expect(snippet.content).toEqual(json);
  });

  it('reuses a provided id and generates unique ids otherwise', () => {
    const a = createSnippetFromNode(makeSnippetContent(), {
      name: 'A',
      id: 'fixed-id',
    });
    expect(a.id).toBe('fixed-id');

    const b = createSnippetFromNode(makeSnippetContent(), { name: 'B' });
    const c = createSnippetFromNode(makeSnippetContent(), { name: 'C' });
    expect(b.id).not.toBe(c.id);
  });
});

describe('insertSnippet', () => {
  it('namespaces free references and leaves item-relative ones alone', () => {
    const snippet = createSnippetFromNode(makeSnippetContent(), {
      name: 'Coupon',
    });
    const { editor, captured } = makeFakeEditor(emptyDoc);

    const namespace = insertSnippet(editor, snippet);
    expect(namespace).toBe('coupon');

    const inserted = captured.content;
    expect(inserted.content[0].content[0].attrs.id).toBe('coupon__discount');
    expect(inserted.content[1].attrs.each).toBe('coupon__items');
    // inside the repeat: untouched
    expect(inserted.content[1].content[0].content[0].attrs.id).toBe('name');
  });

  it('derives a non-colliding namespace from the current document', () => {
    const snippet = createSnippetFromNode(makeSnippetContent(), {
      name: 'Coupon',
    });
    const docWithCoupon = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'coupon' } }],
        },
      ],
    };
    const { editor } = makeFakeEditor(docWithCoupon);
    expect(insertSnippet(editor, snippet)).toBe('coupon1');
  });

  it('honors an explicit namespace', () => {
    const snippet = createSnippetFromNode(makeSnippetContent(), {
      name: 'Coupon',
    });
    const { editor, captured } = makeFakeEditor(emptyDoc);

    const namespace = insertSnippet(editor, snippet, { namespace: 'promo' });
    expect(namespace).toBe('promo');
    expect(captured.content.content[0].content[0].attrs.id).toBe(
      'promo__discount'
    );
  });

  it('splices a doc-shaped snippet into the document', () => {
    const snippet = createSnippetFromNode(
      { type: 'doc', content: [makeSnippetContent()] },
      { name: 'Coupon' }
    );
    const { editor, captured } = makeFakeEditor(emptyDoc);

    insertSnippet(editor, snippet);
    // inserted as an array of children, not a nested doc node
    expect(Array.isArray(captured.content)).toBe(true);
    expect(captured.content[0].type).toBe('section');
  });
});
