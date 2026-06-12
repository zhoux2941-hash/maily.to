import { describe, it, expect } from 'vitest';
import { JSONContent } from '@tiptap/core';
import {
  migrateContentJson,
  replaceDeprecatedNode,
  formatMigrationReport,
  KNOWN_NODE_TYPES,
  type MigrationReport,
} from './replace-deprecated';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function doc(...content: JSONContent[]): JSONContent {
  return { type: 'doc', content };
}

function node(type: string, attrs?: Record<string, unknown>, content?: JSONContent[]): JSONContent {
  const n: JSONContent = { type };
  if (attrs) n.attrs = attrs;
  if (content) n.content = content;
  return n;
}

// ---------------------------------------------------------------------------
// for → repeat
// ---------------------------------------------------------------------------

describe('for → repeat migration', () => {
  it('renames a top-level "for" node to "repeat"', () => {
    const input = doc(node('for', { each: 'items' }, [node('paragraph')]));
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].type).toBe('repeat');
    expect(report.summary.nodesRenamed).toBe(1);
    expect(report.entries[0].detail).toContain('for');
    expect(report.entries[0].detail).toContain('repeat');
  });

  it('renames deeply nested "for" nodes', () => {
    const input = doc(
      node('section', {}, [
        node('columns', {}, [
          node('column', {}, [node('for', { each: 'nested' }, [node('paragraph')])]),
        ]),
      ]),
    );
    const { migratedJson, report } = migrateContentJson(input);

    const col = migratedJson.content![0].content![0].content![0];
    expect(col.content![0].type).toBe('repeat');
    expect(report.summary.nodesRenamed).toBe(1);
  });

  it('renames multiple "for" nodes in a single document', () => {
    const input = doc(
      node('for', { each: 'a' }, [node('paragraph')]),
      node('for', { each: 'b' }, [node('paragraph')]),
    );
    const { report } = migrateContentJson(input);
    expect(report.summary.nodesRenamed).toBe(2);
  });

  it('preserves the "each" attribute when renaming', () => {
    const input = doc(node('for', { each: 'products' }, [node('paragraph')]));
    const { migratedJson } = migrateContentJson(input);

    expect(migratedJson.content![0].attrs?.each).toBe('products');
  });
});

// ---------------------------------------------------------------------------
// Spacer height string → number
// ---------------------------------------------------------------------------

describe('spacer height migration', () => {
  it.each([
    ['sm', 8],
    ['md', 16],
    ['lg', 32],
    ['xl', 64],
  ] as const)('converts string height "%s" → %d', (str, num) => {
    const input = doc(node('spacer', { height: str }));
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].attrs?.height).toBe(num);
    expect(report.summary.attrsConverted).toBe(1);
  });

  it('leaves numeric heights untouched', () => {
    const input = doc(node('spacer', { height: 24 }));
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].attrs?.height).toBe(24);
    expect(report.summary.attrsConverted).toBe(0);
  });

  it('does not convert the legacy "xs" short name (not in the migration list)', () => {
    // xs is not in the ['sm','md','lg','xl'] list handled by migration
    const input = doc(node('spacer', { height: 'xs' }));
    const { migratedJson, report } = migrateContentJson(input);

    // 'xs' is not one of the migrated strings, so it stays as-is
    expect(migratedJson.content![0].attrs?.height).toBe('xs');
    expect(report.summary.attrsConverted).toBe(0);
  });

  it('handles spacers nested inside sections', () => {
    const input = doc(
      node('section', {}, [node('spacer', { height: 'lg' })]),
    );
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].content![0].attrs?.height).toBe(32);
    expect(report.summary.attrsConverted).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Missing default attributes
// ---------------------------------------------------------------------------

describe('missing default attributes', () => {
  it('fills missing defaults on a button node', () => {
    const input = doc(node('button', { text: 'Click me' }));
    const { migratedJson, report } = migrateContentJson(input);

    const btn = migratedJson.content![0];
    expect(btn.attrs?.text).toBe('Click me');
    expect(btn.attrs?.alignment).toBe('left');
    expect(btn.attrs?.variant).toBe('filled');
    expect(btn.attrs?.borderRadius).toBe('smooth');
    expect(btn.attrs?.isUrlVariable).toBe(false);
    expect(btn.attrs?.showIfKey).toBeNull();
    expect(report.summary.defaultsFilled).toBeGreaterThan(0);
  });

  it('does not overwrite existing attributes', () => {
    const input = doc(
      node('button', { text: 'Go', alignment: 'center', variant: 'outline' }),
    );
    const { migratedJson } = migrateContentJson(input);

    const btn = migratedJson.content![0];
    expect(btn.attrs?.text).toBe('Go');
    expect(btn.attrs?.alignment).toBe('center');
    expect(btn.attrs?.variant).toBe('outline');
  });

  it('fills missing defaults on a spacer node with numeric height', () => {
    const input = doc(node('spacer', { height: 16 }));
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].attrs?.height).toBe(16);
    expect(migratedJson.content![0].attrs?.showIfKey).toBeNull();
    // showIfKey was filled
    expect(
      report.entries.some(
        (e) => e.type === 'default_filled' && e.detail.includes('showIfKey'),
      ),
    ).toBe(true);
  });

  it('fills missing defaults on a section node', () => {
    const input = doc(node('section', {}, [node('paragraph')]));
    const { migratedJson, report } = migrateContentJson(input);

    const sec = migratedJson.content![0];
    expect(sec.attrs?.backgroundColor).toBe('#f7f7f7');
    expect(sec.attrs?.borderRadius).toBe(0);
    expect(sec.attrs?.paddingTop).toBe(0);
    expect(report.summary.defaultsFilled).toBeGreaterThan(5);
  });

  it('fills missing defaults on a paragraph node', () => {
    const input = doc(node('paragraph', undefined, [node('text')]));
    const { migratedJson, report } = migrateContentJson(input);

    const para = migratedJson.content![0];
    expect(para.attrs?.textDirection).toBe('ltr');
    expect(para.attrs?.showIfKey).toBeNull();
    expect(report.summary.defaultsFilled).toBeGreaterThanOrEqual(2);
  });

  it('fills defaults on nodes that have no attrs at all', () => {
    const input: JSONContent = { type: 'doc', content: [{ type: 'repeat' }] };
    const { migratedJson } = migrateContentJson(input);

    const rep = migratedJson.content![0];
    expect(rep.attrs?.each).toBe('items');
    expect(rep.attrs?.isUpdatingKey).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Unknown / illegal nodes
// ---------------------------------------------------------------------------

describe('unknown node discard', () => {
  it('discards nodes with unrecognised types', () => {
    const input = doc(
      node('paragraph', undefined, [node('text')]),
      node('oldBanner', { title: 'Legacy' }),
      node('spacer', { height: 8 }),
    );
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content!.length).toBe(2);
    expect(migratedJson.content![0].type).toBe('paragraph');
    expect(migratedJson.content![1].type).toBe('spacer');
    expect(report.summary.nodesDiscarded).toBe(1);
    const discardEntry = report.entries.find((e) => e.type === 'node_discarded');
    expect(discardEntry).toBeDefined();
    expect(discardEntry!.detail).toContain('oldBanner');
  });

  it('discards nested unknown nodes', () => {
    const input = doc(
      node('section', {}, [
        node('paragraph'),
        node('legacyWidget', { foo: 'bar' }),
      ]),
    );
    const { migratedJson, report } = migrateContentJson(input);

    expect(migratedJson.content![0].content!.length).toBe(1);
    expect(migratedJson.content![0].content![0].type).toBe('paragraph');
    expect(report.summary.nodesDiscarded).toBe(1);
  });

  it('reports the discarded node type in the report', () => {
    const input = doc(node('unknownThing'));
    const { report } = migrateContentJson(input);

    expect(report.summary.nodesDiscarded).toBe(1);
    expect(report.entries[0].nodeType).toBe('unknownThing');
  });
});

// ---------------------------------------------------------------------------
// KNOWN_NODE_TYPES
// ---------------------------------------------------------------------------

describe('KNOWN_NODE_TYPES', () => {
  it('includes all standard maily node types', () => {
    const expected = [
      'doc', 'paragraph', 'heading', 'text', 'hardBreak',
      'blockquote', 'bulletList', 'orderedList', 'listItem',
      'codeBlock', 'horizontalRule',
      'spacer', 'button', 'section', 'repeat', 'columns', 'column',
      'logo', 'image', 'linkCard', 'footer', 'variable',
    ];
    for (const t of expected) {
      expect(KNOWN_NODE_TYPES.has(t)).toBe(true);
    }
  });

  it('does not include deprecated "for" type', () => {
    expect(KNOWN_NODE_TYPES.has('for')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// migrateContentJson — immutability & doc wrapping
// ---------------------------------------------------------------------------

describe('migrateContentJson', () => {
  it('does not mutate the original JSON', () => {
    const original = doc(node('for', { each: 'x' }, [node('paragraph')]));
    const snapshot = JSON.parse(JSON.stringify(original));

    migrateContentJson(original);

    expect(original).toEqual(snapshot);
  });

  it('wraps content that lacks the doc root', () => {
    const bare: JSONContent = [node('paragraph')] as unknown as JSONContent;
    const { migratedJson } = migrateContentJson(bare);

    expect(migratedJson.type).toBe('doc');
    expect(migratedJson.content).toBeDefined();
  });

  it('returns hasChanges=false for clean documents', () => {
    const input = doc(
      node('paragraph', { textDirection: 'ltr', showIfKey: null }, []),
    );
    const { report } = migrateContentJson(input);
    expect(report.hasChanges).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// replaceDeprecatedNode (legacy API)
// ---------------------------------------------------------------------------

describe('replaceDeprecatedNode (legacy)', () => {
  it('still works as a pure in-place migration', () => {
    const json: JSONContent = doc(
      node('for', { each: 'items' }, [node('paragraph')]),
      node('spacer', { height: 'lg' }),
    );
    const result = replaceDeprecatedNode(json);

    // Mutated in place — same reference
    expect(result).toBe(json);
    expect(result.content![0].type).toBe('repeat');
    expect(result.content![1].attrs?.height).toBe(32);
  });
});

// ---------------------------------------------------------------------------
// formatMigrationReport
// ---------------------------------------------------------------------------

describe('formatMigrationReport', () => {
  it('returns a no-changes message when report is clean', () => {
    const report: MigrationReport = {
      entries: [],
      hasChanges: false,
      summary: { nodesRenamed: 0, attrsConverted: 0, nodesDiscarded: 0, defaultsFilled: 0 },
    };
    expect(formatMigrationReport(report)).toContain('no changes');
  });

  it('produces a readable summary with all entry categories', () => {
    const input = doc(
      node('for', { each: 'x' }, [node('paragraph')]),
      node('spacer', { height: 'xl' }),
      node('legacyBlock'),
      node('button', { text: 'Hi' }),
    );
    const { report } = migrateContentJson(input);
    const text = formatMigrationReport(report);

    expect(text).toContain('Import Migration Report');
    expect(text).toContain('Renamed Nodes');
    expect(text).toContain('Converted Attributes');
    expect(text).toContain('Discarded Nodes');
    expect(text).toContain('Filled Missing Defaults');
    expect(text).toContain('legacyBlock');
  });
});

// ---------------------------------------------------------------------------
// Combined scenarios — editor, saved JSON, and export must match
// ---------------------------------------------------------------------------

describe('end-to-end consistency', () => {
  it('migrated JSON has all defaults filled and no deprecated constructs', () => {
    const legacyDoc = doc(
      node('for', { each: 'products' }, [
        node('paragraph'),
        node('spacer', { height: 'md' }),
        node('button', { text: 'Buy now' }),
      ]),
      node('section', {}, [
        node('paragraph'),
        node('legacyAd', { slot: 'top' }),
      ]),
    );

    const { migratedJson, report } = migrateContentJson(legacyDoc);

    // No "for" nodes remain
    function assertNoFor(n: JSONContent) {
      expect(n.type).not.toBe('for');
      n.content?.forEach(assertNoFor);
    }
    assertNoFor(migratedJson);

    // No string spacer heights remain
    function assertNumericSpacers(n: JSONContent) {
      if (n.type === 'spacer') {
        expect(typeof n.attrs?.height).toBe('number');
      }
      n.content?.forEach(assertNumericSpacers);
    }
    assertNumericSpacers(migratedJson);

    // No unknown nodes remain
    function assertKnownTypes(n: JSONContent) {
      if (n.type) {
        expect(KNOWN_NODE_TYPES.has(n.type)).toBe(true);
      }
      n.content?.forEach(assertKnownTypes);
    }
    assertKnownTypes(migratedJson);

    // Report captured all changes
    expect(report.summary.nodesRenamed).toBe(1); // for → repeat
    expect(report.summary.attrsConverted).toBe(1); // md → 16
    expect(report.summary.nodesDiscarded).toBe(1); // legacyAd
    expect(report.summary.defaultsFilled).toBeGreaterThan(0);

    // Running migration again should produce zero changes (idempotent)
    const { report: secondReport } = migrateContentJson(migratedJson);
    expect(secondReport.hasChanges).toBe(false);
  });
});
