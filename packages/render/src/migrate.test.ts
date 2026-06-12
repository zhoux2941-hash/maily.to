import type { JSONContent } from '@tiptap/core';
import {
  isLegacyTemplate,
  migrateTemplate,
  resolveCompatContent,
  COMPAT_VERSION,
} from './migrate';
import { Maily, render } from './index';

// ─── Fixtures ────────────────────────────────────────────────────────────────

/**
 * A realistic legacy template exercising every deprecated construct:
 * - `for` node type (renamed to `repeat`)
 * - spacer with string height `"xl"` (→ 64)
 * - spacer with string height `"sm"` (→ 8)
 * - spacer with unrecognised string height `"xxl"` (→ default 8)
 */
const LEGACY_TEMPLATE: JSONContent = {
  type: 'doc',
  content: [
    { type: 'spacer', attrs: { height: 'xl' } },
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Newsletter' }],
    },
    { type: 'spacer', attrs: { height: 'sm' } },
    {
      type: 'for',
      attrs: { each: 'items' },
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Item' }],
        },
      ],
    },
    { type: 'spacer', attrs: { height: 'xxl' } },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Footer' }],
    },
  ],
};

/** Hand-migrated version of LEGACY_TEMPLATE — the expected result. */
const MODERN_TEMPLATE: JSONContent = {
  type: 'doc',
  content: [
    { type: 'spacer', attrs: { height: 64 } },
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Newsletter' }],
    },
    { type: 'spacer', attrs: { height: 8 } },
    {
      type: 'repeat',
      attrs: { each: 'items' },
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Item' }],
        },
      ],
    },
    { type: 'spacer', attrs: { height: 8 } },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Footer' }],
    },
  ],
};

/** A template that has never contained any legacy constructs. */
const ALREADY_MODERN: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Hello World' }],
    },
    { type: 'spacer', attrs: { height: 32 } },
  ],
};

// ─── Detection ───────────────────────────────────────────────────────────────

describe('isLegacyTemplate', () => {
  it('detects "for" nodes as legacy', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'for',
          attrs: { each: 'items' },
          content: [],
        },
      ],
    };
    expect(isLegacyTemplate(json)).toBe(true);
  });

  it('detects string spacer heights as legacy', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [{ type: 'spacer', attrs: { height: 'xl' } }],
    };
    expect(isLegacyTemplate(json)).toBe(true);
  });

  it('returns false for modern templates', () => {
    expect(isLegacyTemplate(ALREADY_MODERN)).toBe(false);
  });

  it('returns false for empty templates', () => {
    expect(isLegacyTemplate({ type: 'doc', content: [] })).toBe(false);
    expect(isLegacyTemplate({ type: 'doc' })).toBe(false);
  });

  it('detects legacy constructs nested deep in sections/columns', () => {
    const nested: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'section',
          attrs: { backgroundColor: '#f0f0f0' },
          content: [
            {
              type: 'columns',
              attrs: { gap: 8 },
              content: [
                {
                  type: 'column',
                  attrs: { width: 50 },
                  content: [{ type: 'spacer', attrs: { height: 'lg' } }],
                },
              ],
            },
          ],
        },
      ],
    };
    expect(isLegacyTemplate(nested)).toBe(true);
  });

  it('detects unrecognised string heights as legacy (falls back to default)', () => {
    // "xxl" is not in LEGACY_SPACER_HEIGHTS but is still a string → legacy
    const json: JSONContent = {
      type: 'doc',
      content: [{ type: 'spacer', attrs: { height: 'xxl' } }],
    };
    expect(isLegacyTemplate(json)).toBe(true);
  });
});

// ─── Migration ───────────────────────────────────────────────────────────────

describe('migrateTemplate', () => {
  it('converts "for" to "repeat"', () => {
    const result = migrateTemplate(LEGACY_TEMPLATE);
    const forNodes = findNodes(result, 'for');
    const repeatNodes = findNodes(result, 'repeat');

    expect(forNodes).toHaveLength(0);
    expect(repeatNodes).toHaveLength(1);
    expect(repeatNodes[0].attrs?.each).toBe('items');
  });

  it('converts string spacer heights to pixel numbers', () => {
    const result = migrateTemplate(LEGACY_TEMPLATE);
    const spacers = findNodes(result, 'spacer');

    expect(spacers).toHaveLength(3);
    expect(spacers[0].attrs?.height).toBe(64); // xl → 64
    expect(spacers[1].attrs?.height).toBe(8); // sm → 8
    expect(spacers[2].attrs?.height).toBe(8); // xxl → default 8
  });

  it('does NOT mutate the original JSON', () => {
    const original = JSON.parse(JSON.stringify(LEGACY_TEMPLATE));
    migrateTemplate(LEGACY_TEMPLATE);

    // Original should be completely unchanged
    expect(LEGACY_TEMPLATE).toEqual(original);

    const forNodes = findNodes(LEGACY_TEMPLATE, 'for');
    expect(forNodes).toHaveLength(1);

    const spacers = findNodes(LEGACY_TEMPLATE, 'spacer');
    expect(spacers[0].attrs?.height).toBe('xl');
  });

  it('is idempotent — migrating twice equals migrating once', () => {
    const once = migrateTemplate(LEGACY_TEMPLATE);
    const twice = migrateTemplate(once);

    expect(twice).toEqual(once);
  });

  it('produces the expected hand-migrated result', () => {
    const result = migrateTemplate(LEGACY_TEMPLATE);
    expect(result).toEqual(MODERN_TEMPLATE);
  });

  it('is a no-op on already-modern templates', () => {
    const result = migrateTemplate(ALREADY_MODERN);
    expect(result).toEqual(ALREADY_MODERN);
  });
});

// ─── resolveCompatContent ───────────────────────────────────────────────────

describe('resolveCompatContent', () => {
  it('returns migrated copy when compat=true and content is legacy', () => {
    const { content, wasLegacy } = resolveCompatContent(
      LEGACY_TEMPLATE,
      true
    );
    expect(wasLegacy).toBe(true);
    expect(content).toEqual(MODERN_TEMPLATE);
    // Original untouched
    expect(findNodes(LEGACY_TEMPLATE, 'for')).toHaveLength(1);
  });

  it('auto-detects and migrates legacy content when compat="auto"', () => {
    const { content, wasLegacy } = resolveCompatContent(
      LEGACY_TEMPLATE,
      'auto'
    );
    expect(wasLegacy).toBe(true);
    expect(content).toEqual(MODERN_TEMPLATE);
  });

  it('returns original when compat="auto" and content is modern', () => {
    const { content, wasLegacy } = resolveCompatContent(
      ALREADY_MODERN,
      'auto'
    );
    expect(wasLegacy).toBe(false);
    expect(content).toBe(ALREADY_MODERN); // same reference, no clone
  });

  it('returns original when compat=false regardless of content', () => {
    const { content, wasLegacy } = resolveCompatContent(
      LEGACY_TEMPLATE,
      false
    );
    expect(wasLegacy).toBe(false);
    expect(content).toBe(LEGACY_TEMPLATE); // same reference
  });
});

// ─── Compat rendering (Maily class) ─────────────────────────────────────────

describe('Maily compat mode', () => {
  it('renders legacy template correctly with compat=true', async () => {
    const maily = new Maily(LEGACY_TEMPLATE, { compat: true });
    expect(maily.wasLegacy).toBe(true);

    const html = await maily.render();
    // Spacer xl (64px) should appear in output
    expect(html).toContain('height:64px');
    // Spacer sm (8px) should appear
    expect(html).toContain('height:8px');
    // No crash from "for" node (it was migrated to "repeat")
  });

  it('renders legacy template correctly with compat="auto"', async () => {
    const maily = new Maily(LEGACY_TEMPLATE, { compat: 'auto' });
    expect(maily.wasLegacy).toBe(true);

    const html = await maily.render();
    expect(html).toContain('height:64px');
    expect(html).toContain('height:8px');
  });

  it('reports wasLegacy=false for modern templates', () => {
    const maily = new Maily(ALREADY_MODERN, { compat: true });
    expect(maily.wasLegacy).toBe(false);
  });

  it('renders identically with compat vs manual migration', async () => {
    const compatMaily = new Maily(LEGACY_TEMPLATE, { compat: true });
    const compatHtml = await compatMaily.render();

    const manualMaily = new Maily(MODERN_TEMPLATE);
    const manualHtml = await manualMaily.render();

    expect(compatHtml).toBe(manualHtml);
  });

  it('render() convenience function passes compat through', async () => {
    const compatHtml = await render(LEGACY_TEMPLATE, { compat: true });
    const manualHtml = await render(MODERN_TEMPLATE);

    expect(compatHtml).toBe(manualHtml);
  });

  it('render() with compat="auto" detects and migrates legacy', async () => {
    const html = await render(LEGACY_TEMPLATE, { compat: 'auto' });
    expect(html).toContain('height:64px');
  });

  it('render() default (no compat specified) auto-detects legacy', async () => {
    // Default compat is 'auto', so legacy templates should still render
    const html = await render(LEGACY_TEMPLATE);
    expect(html).toContain('height:64px');
  });
});

// ─── Round-trip verification ────────────────────────────────────────────────

describe('round-trip verification', () => {
  /**
   * Simulates what the editor does: load legacy JSON → migrate in-place
   * (via replaceDeprecatedNode equivalent) → save → re-render.
   *
   * We simulate the editor's in-place migration by using migrateTemplate()
   * and feeding the result back through the renderer without compat.
   */
  it('editor save then re-render produces same HTML as compat render', async () => {
    // Path A: compat render (non-destructive)
    const compatHtml = await render(LEGACY_TEMPLATE, { compat: true });

    // Path B: simulate editor import → save → render
    const migrated = migrateTemplate(LEGACY_TEMPLATE); // editor load
    const savedJson = migrated; // editor saves getJSON()
    const reRenderHtml = await render(savedJson); // render without compat

    expect(reRenderHtml).toBe(compatHtml);
  });

  /**
   * Double-save: loading an already-migrated template and saving again
   * must not change semantics.
   */
  it('double-save is idempotent', async () => {
    const firstSave = migrateTemplate(LEGACY_TEMPLATE);
    const secondSave = migrateTemplate(firstSave);

    const html1 = await render(firstSave);
    const html2 = await render(secondSave);

    expect(html2).toBe(html1);
    expect(secondSave).toEqual(firstSave);
  });

  /**
   * Already-migrated template: loading and saving a modern template
   * must not introduce any changes.
   */
  it('saving an already-modern template is a no-op', async () => {
    const result = migrateTemplate(ALREADY_MODERN);

    expect(result).toEqual(ALREADY_MODERN);

    const htmlOriginal = await render(ALREADY_MODERN);
    const htmlRoundTripped = await render(result);

    expect(htmlRoundTripped).toBe(htmlOriginal);
  });

  /**
   * Full pipeline: legacy JSON → preview API (compat) → HTML,
   * then legacy JSON → editor migrate → save → send API (compat) → HTML.
   * Both paths must produce identical HTML.
   */
  it('preview and send paths produce identical HTML for legacy templates', async () => {
    // Preview path: render with compat
    const previewHtml = await render(LEGACY_TEMPLATE, {
      pretty: true,
      compat: true,
    });

    // Send path: editor migrates → save → render with compat (safe either way)
    const editorMigrated = migrateTemplate(LEGACY_TEMPLATE);
    const sendHtml = await render(editorMigrated, {
      pretty: true,
      compat: true, // compat on migrated JSON is a no-op
    });

    expect(sendHtml).toBe(previewHtml);
  });

  /**
   * Spacer edge cases: every legacy string key migrates to the correct px value.
   */
  it('all legacy spacer keys map correctly', () => {
    const mappings: Record<string, number> = {
      xs: 4,
      sm: 8,
      md: 16,
      lg: 32,
      xl: 64,
    };

    for (const [key, expectedPx] of Object.entries(mappings)) {
      const legacy: JSONContent = {
        type: 'doc',
        content: [{ type: 'spacer', attrs: { height: key } }],
      };
      const migrated = migrateTemplate(legacy);
      const spacers = findNodes(migrated, 'spacer');

      expect(spacers[0].attrs?.height).toBe(expectedPx);
    }
  });

  /**
   * Rendering with payload values through compat mode (repeat + variables).
   */
  it('compat render with repeat payload values works correctly', async () => {
    const legacyWithRepeat: JSONContent = {
      type: 'doc',
      content: [
        { type: 'spacer', attrs: { height: 'md' } },
        {
          type: 'for',
          attrs: { each: 'items' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Row' }],
            },
          ],
        },
      ],
    };

    const maily = new Maily(legacyWithRepeat, { compat: true });
    maily.setPayloadValue('items', [{ id: 1 }, { id: 2 }, { id: 3 }]);
    const text = await maily.render({ plainText: true });

    // Should see "Row" three times
    const matches = text.match(/Row/g);
    expect(matches).toHaveLength(3);
  });
});

// ─── COMPAT_VERSION ─────────────────────────────────────────────────────────

describe('COMPAT_VERSION', () => {
  it('is a positive integer', () => {
    expect(Number.isInteger(COMPAT_VERSION)).toBe(true);
    expect(COMPAT_VERSION).toBeGreaterThan(0);
  });
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Find all nodes of a given type in a JSONContent tree. */
function findNodes(json: JSONContent, type: string): JSONContent[] {
  const results: JSONContent[] = [];
  const stack: JSONContent[] = [json];

  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if (node.type === type) results.push(node);
    if (node.content) {
      for (let i = node.content.length - 1; i >= 0; i--) {
        stack.push(node.content[i]);
      }
    }
  }

  return results;
}
