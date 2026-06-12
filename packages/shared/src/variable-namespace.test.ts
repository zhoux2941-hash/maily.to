import {
  applyNamespace,
  buildNamespaceRenameMap,
  namespaceSnippet,
  slugifyNamespace,
  NAMESPACE_SEPARATOR,
} from './variable-namespace';
import {
  extractVariableSchema,
  type MailyJSONNode,
} from './variable-schema';

/** Read `attrs` off a node reached by walking `content[i]` indices. */
function attrsAt(node: MailyJSONNode, ...path: number[]): Record<string, any> {
  let cur: MailyJSONNode | undefined = node;
  for (const i of path) {
    cur = cur?.content?.[i] ?? undefined;
  }
  return cur?.attrs ?? {};
}

describe('slugifyNamespace', () => {
  it('lowercases and collapses non-alphanumerics into dashes', () => {
    expect(slugifyNamespace('Welcome Email!')).toBe('welcome-email');
    expect(slugifyNamespace('ABC_123')).toBe('abc-123');
  });

  it('falls back to "snippet" for empty/symbol-only names', () => {
    expect(slugifyNamespace('')).toBe('snippet');
    expect(slugifyNamespace('   ')).toBe('snippet');
    expect(slugifyNamespace('***')).toBe('snippet');
  });
});

describe('buildNamespaceRenameMap', () => {
  it('renames only colliding names and reuses the rest', () => {
    const schema = {
      variables: [
        { name: 'firstName', kind: 'string' as const, required: true },
        { name: 'items', kind: 'array' as const, required: true },
      ],
    };

    const { renames, reused, namespace } = buildNamespaceRenameMap({
      schema,
      targetNames: new Set(['firstName']),
      snippetName: 'Welcome',
    });

    expect(namespace).toBe('welcome');
    expect(renames.get('firstName')).toBe('welcome__firstName');
    expect(renames.has('items')).toBe(false);
    expect(reused).toEqual(['items']);
  });

  it('reuses every name when nothing collides', () => {
    const schema = {
      variables: [{ name: 'firstName', kind: 'string' as const, required: true }],
    };

    const { renames, reused } = buildNamespaceRenameMap({
      schema,
      targetNames: new Set<string>(),
      snippetName: 'Welcome',
    });

    expect(renames.size).toBe(0);
    expect(reused).toEqual(['firstName']);
  });

  it('bumps the namespace token when the base token is already taken', () => {
    const schema = {
      variables: [{ name: 'firstName', kind: 'string' as const, required: true }],
    };

    const { renames, namespace } = buildNamespaceRenameMap({
      schema,
      // `welcome__foo` means the `welcome` namespace is already in use.
      targetNames: new Set(['firstName', 'welcome__foo']),
      snippetName: 'Welcome',
    });

    expect(namespace).toBe('welcome2');
    expect(renames.get('firstName')).toBe('welcome2__firstName');
  });
});

describe('applyNamespace', () => {
  it('rewrites a variable id and syncs the mirrored label', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        { type: 'variable', attrs: { id: 'firstName' } },
        { type: 'variable', attrs: { id: 'firstName', label: 'firstName' } },
        { type: 'variable', attrs: { id: 'firstName', label: 'First Name' } },
      ],
    };

    const { doc: out } = applyNamespace(
      doc,
      new Map([['firstName', 'welcome__firstName']])
    );

    // no label -> label takes the new id
    expect(out.content![0].attrs).toMatchObject({
      id: 'welcome__firstName',
      label: 'welcome__firstName',
    });
    // label mirrored the old id -> kept in sync
    expect(out.content![1].attrs).toMatchObject({
      id: 'welcome__firstName',
      label: 'welcome__firstName',
    });
    // custom label -> id changes, label preserved
    expect(out.content![2].attrs).toMatchObject({
      id: 'welcome__firstName',
      label: 'First Name',
    });
  });

  it('rewrites button text/url only when flagged as variables', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'button',
          attrs: {
            text: 'cta',
            isTextVariable: true,
            url: 'link',
            isUrlVariable: true,
          },
        },
        { type: 'button', attrs: { text: 'cta', url: 'link' } },
      ],
    };

    const { doc: out } = applyNamespace(
      doc,
      new Map([
        ['cta', 'welcome__cta'],
        ['link', 'welcome__link'],
      ])
    );

    expect(out.content![0].attrs).toMatchObject({
      text: 'welcome__cta',
      url: 'welcome__link',
    });
    // unflagged button is plain text, left untouched
    expect(out.content![1].attrs).toMatchObject({ text: 'cta', url: 'link' });
  });

  it('rewrites a depth-0 showIfKey but leaves item-local ones inside a repeat', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        { type: 'section', attrs: { showIfKey: 'isVip' } },
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [{ type: 'section', attrs: { showIfKey: 'isVip' } }],
        },
      ],
    };

    const { doc: out } = applyNamespace(
      doc,
      new Map([
        ['isVip', 'welcome__isVip'],
        ['items', 'welcome__items'],
      ])
    );

    expect(attrsAt(out, 0).showIfKey).toBe('welcome__isVip');
    // repeat's own `each` is depth-0 and gets rewritten
    expect(out.content![1].attrs!.each).toBe('welcome__items');
    // showIfKey on a node *inside* the repeat is item-local -> untouched
    expect(attrsAt(out, 1, 0).showIfKey).toBe('isVip');
  });

  it('leaves variables inside a repeat body untouched', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'repeat',
          attrs: { each: 'items' },
          content: [
            { type: 'paragraph', content: [{ type: 'variable', attrs: { id: 'name' } }] },
          ],
        },
      ],
    };

    const { doc: out } = applyNamespace(
      doc,
      new Map([
        ['items', 'welcome__items'],
        // even if `name` is in the map, it must not be applied item-locally
        ['name', 'welcome__name'],
      ])
    );

    expect(out.content![0].attrs!.each).toBe('welcome__items');
    expect(attrsAt(out, 0, 0, 0).id).toBe('name');
  });

  it('rewrites `each` on a `for` node', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [{ type: 'for', attrs: { each: 'rows' }, content: [] }],
    };

    const { doc: out } = applyNamespace(
      doc,
      new Map([['rows', 'welcome__rows']])
    );
    expect(out.content![0].attrs!.each).toBe('welcome__rows');
  });

  it('reports bare-name URL variables as unrewritable without changing them', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'click',
              marks: [{ type: 'link', attrs: { href: 'firstName' } }],
            },
          ],
        },
        { type: 'image', attrs: { src: 'logoUrl' } },
      ],
    };

    const { doc: out, unrewritable } = applyNamespace(
      doc,
      new Map([
        ['firstName', 'welcome__firstName'],
        ['logoUrl', 'welcome__logoUrl'],
      ])
    );

    expect(unrewritable).toEqual(
      expect.arrayContaining(['firstName', 'logoUrl'])
    );
    // the offending references are left exactly as-is for manual resolution
    expect(out.content![0].content![0].marks![0].attrs!.href).toBe('firstName');
    expect(out.content![1].attrs!.src).toBe('logoUrl');
  });

  it('does not mutate the input document', () => {
    const doc: MailyJSONNode = {
      type: 'doc',
      content: [{ type: 'variable', attrs: { id: 'firstName' } }],
    };
    const before = JSON.stringify(doc);

    applyNamespace(doc, new Map([['firstName', 'welcome__firstName']]));

    expect(JSON.stringify(doc)).toBe(before);
  });
});

describe('namespaceSnippet', () => {
  function buildSnippet(): MailyJSONNode {
    return {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'variable', attrs: { id: 'firstName' } }],
        },
        {
          type: 'repeat',
          attrs: { each: 'items', showIfKey: 'isVip' },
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

  it('renames conflicts, reuses free names, and keeps item-local vars intact', () => {
    const result = namespaceSnippet({
      snippetDoc: buildSnippet(),
      snippetName: 'Welcome',
      targetNames: new Set(['firstName']),
      schema: extractVariableSchema(buildSnippet()),
    });

    expect(result.namespace).toBe('welcome');
    expect(result.renamed).toContainEqual({
      from: 'firstName',
      to: 'welcome__firstName',
    });
    expect(result.reused).toEqual(
      expect.arrayContaining(['items', 'isVip'])
    );
    expect(result.unrewritable).toEqual([]);

    // free var renamed; repeat internals reused/untouched
    expect(attrsAt(result.doc, 0, 0).id).toBe('welcome__firstName');
    expect(result.doc.content![1].attrs!.each).toBe('items');
    expect(result.doc.content![1].attrs!.showIfKey).toBe('isVip');
    expect(attrsAt(result.doc, 1, 0, 0).id).toBe('name');
  });

  it('derives the schema on the fly for a legacy snippet (no schema provided)', () => {
    const result = namespaceSnippet({
      snippetDoc: buildSnippet(),
      snippetName: 'Welcome',
      targetNames: new Set(['firstName']),
    });

    expect(result.renamed).toContainEqual({
      from: 'firstName',
      to: 'welcome__firstName',
    });
    expect(result.reused).toEqual(expect.arrayContaining(['items', 'isVip']));
    expect(attrsAt(result.doc, 0, 0).id).toBe('welcome__firstName');
  });
});

describe('NAMESPACE_SEPARATOR', () => {
  it('is the double underscore token', () => {
    expect(NAMESPACE_SEPARATOR).toBe('__');
  });
});
