import type { JSONContent } from '@tiptap/core';
import {
  DEPRECATED_NODE_TYPE_MAP,
  formatMigrationReport,
  getMigrationSchema,
  migrateMailyContent,
  type MigrationReport,
} from './migrate';

const content = (doc: JSONContent): JSONContent[] =>
  (doc.content ?? []) as JSONContent[];

describe('migrateMailyContent', () => {
  describe('deprecated `for` -> `repeat`', () => {
    it('renames the node type and preserves attrs/children', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          {
            type: 'for',
            attrs: { each: 'users' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'hi' }] },
            ],
          },
        ],
      };

      const { doc, report } = migrateMailyContent(old);
      const node = content(doc)[0];

      expect(node.type).toBe('repeat');
      expect(node.attrs?.each).toBe('users');
      expect(content(node)[0]).toMatchObject({ type: 'paragraph' });
      expect(report.migratedNodes).toContainEqual(
        expect.objectContaining({ kind: 'node-type', from: 'for', to: 'repeat' })
      );
      expect(report.hasChanges).toBe(true);
    });
  });

  describe('deprecated spacer height', () => {
    it('converts keyword/string heights to numbers (invalid -> default)', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          { type: 'spacer', attrs: { height: 'sm' } },
          { type: 'spacer', attrs: { height: 'md' } },
          { type: 'spacer', attrs: { height: 'lg' } },
          { type: 'spacer', attrs: { height: 'xl' } },
          { type: 'spacer', attrs: { height: 'huge' } },
          { type: 'spacer', attrs: { height: '24' } },
        ],
      };

      const { doc, report } = migrateMailyContent(old);
      const heights = content(doc).map((n) => n.attrs?.height);

      expect(heights).toEqual([8, 16, 32, 64, 8, 24]);
      const heightMigrations = report.migratedNodes.filter(
        (m) => m.kind === 'attr' && m.attr === 'height'
      );
      expect(heightMigrations).toHaveLength(6);
    });
  });

  describe('missing attributes', () => {
    it('fills schema defaults and records them', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          { type: 'spacer' },
          { type: 'repeat', content: [{ type: 'paragraph' }] },
          { type: 'section', content: [{ type: 'paragraph' }] },
        ],
      };

      const { doc, report } = migrateMailyContent(old);
      const [spacer, repeat, section] = content(doc);

      expect(spacer.attrs?.height).toBe(8);
      expect(spacer.attrs?.showIfKey).toBe(null);
      expect(repeat.attrs?.each).toBe('items');
      expect(repeat.attrs?.isUpdatingKey).toBe(false);
      expect(repeat.attrs?.showIfKey).toBe(null);
      expect(section.attrs?.showIfKey).toBe(null);

      expect(report.appliedDefaults).toContainEqual(
        expect.objectContaining({ type: 'spacer', attr: 'height', value: 8 })
      );
      expect(report.appliedDefaults).toContainEqual(
        expect.objectContaining({ type: 'repeat', attr: 'each', value: 'items' })
      );
    });
  });

  describe('illegal nodes and marks', () => {
    it('drops unknown nodes but keeps valid siblings', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
          { type: 'marquee', attrs: { speed: 5 } },
          { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
        ],
      };

      const { doc, report } = migrateMailyContent(old);

      expect(content(doc).map((n) => n.type)).toEqual([
        'paragraph',
        'paragraph',
      ]);
      expect(report.droppedNodes).toContainEqual(
        expect.objectContaining({ type: 'marquee', reason: 'unknown-node' })
      );
    });

    it('drops unknown marks from text nodes', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'b',
                marks: [{ type: 'bold' }, { type: 'blink' }],
              },
            ],
          },
        ],
      };

      const { doc, report } = migrateMailyContent(old);
      const textNode = content(content(doc)[0])[0];

      expect((textNode.marks ?? []).map((m) => m.type)).toEqual(['bold']);
      expect(report.droppedNodes).toContainEqual(
        expect.objectContaining({ type: 'blink', reason: 'unknown-mark' })
      );
    });

    it('keeps unknown nodes when dropUnknownNodes is false', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [{ type: 'marquee' }],
      };

      const { doc, report } = migrateMailyContent(old, {
        dropUnknownNodes: false,
      });

      expect(content(doc).map((n) => n.type)).toEqual(['marquee']);
      expect(report.droppedNodes).toHaveLength(0);
    });
  });

  describe('input handling', () => {
    it('wraps a bare content array in a doc', () => {
      const { doc } = migrateMailyContent([
        { type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
      ]);
      expect(doc.type).toBe('doc');
      expect(content(doc)).toHaveLength(1);
    });

    it('does not mutate the input (purity)', () => {
      const old: JSONContent = {
        type: 'doc',
        content: [
          {
            type: 'for',
            attrs: { each: 'x' },
            content: [{ type: 'paragraph' }],
          },
          { type: 'spacer', attrs: { height: 'sm' } },
        ],
      };
      const snapshot = JSON.stringify(old);

      migrateMailyContent(old);

      expect(JSON.stringify(old)).toBe(snapshot);
    });
  });

  describe('idempotency / no half-migration', () => {
    const legacy: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'for',
          attrs: { each: 'users' },
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'hi' }] },
          ],
        },
        { type: 'spacer', attrs: { height: 'lg' } },
        { type: 'marquee' },
        { type: 'paragraph' },
      ],
    };

    it('is a fixed point: re-migrating reports no changes', () => {
      const first = migrateMailyContent(legacy);
      const second = migrateMailyContent(first.doc);

      expect(second.report.hasChanges).toBe(false);
      expect(second.doc).toEqual(first.doc);
    });

    it('editor parse == saved JSON == re-export (schema round-trip)', () => {
      const schema = getMigrationSchema();
      const valid: JSONContent = {
        type: 'doc',
        content: [
          {
            type: 'for',
            attrs: { each: 'users' },
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'hello' }] },
            ],
          },
          { type: 'spacer', attrs: { height: 'md' } },
        ],
      };

      const { doc } = migrateMailyContent(valid, { schema });

      // Loading the migrated doc into the schema and re-serializing is exactly
      // what the editor stores / re-exports. It must equal the canonical doc.
      const roundTripped = schema.nodeFromJSON(doc).toJSON();
      expect(roundTripped).toEqual(doc);

      // Re-importing the persisted form changes nothing.
      expect(
        migrateMailyContent(roundTripped, { schema }).report.hasChanges
      ).toBe(false);

      // No legacy/illegal remnants survive.
      const serialized = JSON.stringify(roundTripped);
      expect(serialized).not.toContain('"for"');
      expect(serialized).not.toContain('"height":"md"');
    });
  });
});

describe('formatMigrationReport', () => {
  it('summarizes migrations, defaults, and drops', () => {
    const { report } = migrateMailyContent({
      type: 'doc',
      content: [
        { type: 'for', content: [{ type: 'paragraph' }] },
        { type: 'bogus' },
      ],
    });

    const text = formatMigrationReport(report);
    expect(text).toContain('migrated');
    expect(text).toContain('dropped');
  });

  it('reports when nothing changed', () => {
    const empty: MigrationReport = {
      migratedNodes: [],
      appliedDefaults: [],
      droppedNodes: [],
      hasChanges: false,
    };
    expect(formatMigrationReport(empty)).toBe('No migrations were applied.');
  });
});

describe('DEPRECATED_NODE_TYPE_MAP', () => {
  it('maps `for` to `repeat`', () => {
    expect(DEPRECATED_NODE_TYPE_MAP.for).toBe('repeat');
  });
});
