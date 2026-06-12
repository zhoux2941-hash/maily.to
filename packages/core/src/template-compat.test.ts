import { getSchema } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';
import { migrateTemplate, CURRENT_TEMPLATE_VERSION } from '@maily-to/shared';
import { extensions as defaultExtensions } from './editor/extensions';

/**
 * Editor-schema half of the template compatibility proof.
 *
 * The render-level round-trip test (`@maily-to/render`) proves the HTML is
 * identical before/after migration. This test proves the *editor* side of the
 * same guarantee: once a (possibly legacy) template is migrated, loading it into
 * the real editor schema and reading it back with `getJSON()` is a no-op. That is
 * exactly the "open it, save it, semantics unchanged" invariant — it is what
 * stops a legacy template from silently drifting the first time a user saves.
 *
 * We build the schema directly from the production extension set (no DOM editor
 * needed): `getSchema` resolves every node/mark spec, and `Node.fromJSON` +
 * `toJSON` model the load -> getJSON() cycle.
 */
const schema = getSchema(defaultExtensions({}));

/** One editor "load -> getJSON()" cycle through the real schema. */
const loadAndSerialize = (doc: object) =>
  Node.fromJSON(schema, doc as any).toJSON();

// Fresh fixtures (factories so no test can leak mutations into another).
const legacyForDoc = () => ({
  type: 'doc',
  content: [
    {
      type: 'for', // deprecated node type, not present in the current schema
      attrs: { each: 'items' },
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Row' }] },
      ],
    },
  ],
});

const legacySpacerDoc = () => ({
  type: 'doc',
  content: [{ type: 'spacer', attrs: { height: 'md' } }], // legacy t-shirt size
});

describe('editor-schema template compatibility (load -> getJSON fixpoint)', () => {
  it('rejects a legacy `for` node, but accepts it once migrated', () => {
    // The deprecated `for` type is not in the schema, so loading it as-is throws.
    expect(() => loadAndSerialize(legacyForDoc())).toThrow();
    // After migration the node is a `repeat`, which the schema understands.
    expect(() =>
      loadAndSerialize(migrateTemplate(legacyForDoc()))
    ).not.toThrow();
  });

  it.each([
    ['for', legacyForDoc],
    ['spacer', legacySpacerDoc],
  ])(
    'a migrated %s doc is a fixpoint of the editor schema (save once = no semantic change)',
    (_name, factory) => {
      // First editor load -> getJSON() materializes all schema defaults.
      const once = loadAndSerialize(migrateTemplate(factory()));
      // Opening that saved doc again and reading it back must be identical.
      const twice = loadAndSerialize(once);
      expect(twice).toEqual(once);
    }
  );

  it('preserves the template version marker through load -> getJSON', () => {
    const once = loadAndSerialize(migrateTemplate(legacyForDoc())) as {
      attrs?: { version?: number };
    };
    // The document node declares the `version` attr, so it survives the schema
    // round-trip; a raw, undeclared attr would be stripped by Tiptap on load.
    expect(once.attrs?.version).toBe(CURRENT_TEMPLATE_VERSION);
  });

  it('canonicalizes legacy node types and attrs into schema-valid forms', () => {
    const forOnce = loadAndSerialize(migrateTemplate(legacyForDoc())) as any;
    expect(forOnce.content[0].type).toBe('repeat');

    const spacerOnce = loadAndSerialize(
      migrateTemplate(legacySpacerDoc())
    ) as any;
    expect(spacerOnce.content[0].type).toBe('spacer');
    expect(spacerOnce.content[0].attrs.height).toBe(16); // md -> 16px
  });
});
