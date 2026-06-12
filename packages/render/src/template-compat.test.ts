import { Maily } from './index';
import {
  migrateTemplate,
  getTemplateMode,
  isMigrated,
  CURRENT_TEMPLATE_VERSION,
} from '@maily-to/shared';

/**
 * Round-trip validation for the template compatibility mode.
 *
 * These tests prove the two invariants that make "compatibility mode" safe:
 *   1. semantics preserved: render(legacy) === render(migrated)
 *   2. idempotent + versioned: migrate(migrate(x)) === migrate(x)
 * i.e. old templates are not silently changed when opened/saved in the new editor.
 */

// Fresh fixtures (factories so no test can leak mutations into another).
const legacyForDoc = () => ({
  type: 'doc',
  content: [
    {
      type: 'for', // deprecated node type
      attrs: { each: 'items' },
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'left' },
          content: [{ type: 'text', text: 'Row' }],
        },
      ],
    },
  ],
});

const canonicalRepeatDoc = () => ({
  type: 'doc',
  attrs: { version: CURRENT_TEMPLATE_VERSION },
  content: [
    {
      type: 'repeat',
      attrs: { each: 'items' },
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'left' },
          content: [{ type: 'text', text: 'Row' }],
        },
      ],
    },
  ],
});

const legacySpacerDoc = () => ({
  type: 'doc',
  content: [{ type: 'spacer', attrs: { height: 'md' } }], // legacy t-shirt size
});

const canonicalSpacerDoc = () => ({
  type: 'doc',
  attrs: { version: CURRENT_TEMPLATE_VERSION },
  content: [{ type: 'spacer', attrs: { height: 16 } }], // md -> 16px
});

const kitchenSinkLegacyDoc = () => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Hello' }],
    },
    {
      type: 'for',
      attrs: { each: 'items' },
      content: [{ type: 'spacer', attrs: { height: 'lg' } }],
    },
  ],
});

const kitchenSinkCanonicalDoc = () => ({
  type: 'doc',
  attrs: { version: CURRENT_TEMPLATE_VERSION },
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'Hello' }],
    },
    {
      type: 'repeat',
      attrs: { each: 'items' },
      content: [{ type: 'spacer', attrs: { height: 32 } }], // lg -> 32px
    },
  ],
});

async function renderHtml(
  doc: object,
  setup?: (maily: Maily) => void
): Promise<string> {
  const maily = new Maily(doc as any);
  setup?.(maily);
  return maily.render();
}

const withItems = (maily: Maily) =>
  maily.setPayloadValue('items', [{ id: 1 }, { id: 2 }]);

describe('template compatibility (round-trip)', () => {
  describe('migrateTemplate produces the expected canonical shape', () => {
    it('renames the deprecated `for` node to `repeat` and stamps the version', () => {
      expect(migrateTemplate(legacyForDoc())).toEqual(canonicalRepeatDoc());
    });

    it('normalizes legacy spacer t-shirt heights to pixel numbers', () => {
      expect(migrateTemplate(legacySpacerDoc())).toEqual(canonicalSpacerDoc());
    });

    it('migrates nested deprecated nodes (kitchen sink)', () => {
      expect(migrateTemplate(kitchenSinkLegacyDoc())).toEqual(
        kitchenSinkCanonicalDoc()
      );
    });
  });

  describe('rendering is semantics-preserving (legacy === canonical HTML)', () => {
    it('renders a legacy `for` template identically to a canonical `repeat`', async () => {
      const legacyHtml = await renderHtml(legacyForDoc(), withItems);
      const canonicalHtml = await renderHtml(canonicalRepeatDoc(), withItems);
      expect(legacyHtml).toBe(canonicalHtml);
    });

    it('does not throw on a legacy `for` node (the renderer used to reject unknown types)', async () => {
      await expect(
        renderHtml(legacyForDoc(), withItems)
      ).resolves.toContain('Row');
    });

    it('renders a legacy spacer height identically to its pixel equivalent', async () => {
      const legacyHtml = await renderHtml(legacySpacerDoc());
      const canonicalHtml = await renderHtml(canonicalSpacerDoc());
      expect(legacyHtml).toBe(canonicalHtml);
      expect(legacyHtml).toContain('height:16px');
    });

    it('renders the kitchen-sink legacy doc identically to the canonical one', async () => {
      const legacyHtml = await renderHtml(kitchenSinkLegacyDoc(), withItems);
      const canonicalHtml = await renderHtml(
        kitchenSinkCanonicalDoc(),
        withItems
      );
      expect(legacyHtml).toBe(canonicalHtml);
    });
  });

  describe('migrateTemplate is idempotent', () => {
    it.each([
      ['for', legacyForDoc],
      ['spacer', legacySpacerDoc],
      ['kitchen-sink', kitchenSinkLegacyDoc],
    ])('migrating twice equals migrating once (%s)', (_name, factory) => {
      const once = migrateTemplate(factory());
      const twice = migrateTemplate(migrateTemplate(factory()));
      expect(twice).toEqual(once);
    });

    it('is a no-op for an already-migrated template', () => {
      const canonical = canonicalRepeatDoc();
      expect(migrateTemplate(canonical)).toEqual(canonical);
    });
  });

  describe('mode detection', () => {
    it('reports legacy templates as "legacy" and migrated ones as "migrated"', () => {
      const legacy = legacyForDoc();
      expect(getTemplateMode(legacy)).toBe('legacy');
      expect(isMigrated(legacy)).toBe(false);

      const migrated = migrateTemplate(legacy);
      expect(getTemplateMode(migrated)).toBe('migrated');
      expect(isMigrated(migrated)).toBe(true);
      expect(migrated.attrs?.version).toBe(CURRENT_TEMPLATE_VERSION);
    });
  });

  describe('purity', () => {
    it('does not mutate the input document', () => {
      const input = legacyForDoc();
      const snapshot = legacyForDoc();
      migrateTemplate(input);
      expect(input).toEqual(snapshot); // still a `for` node, no version stamp
    });
  });
});
