import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  LOCALIZED_TEMPLATE_SCHEMA_VERSION,
  addLocale,
  getVariant,
  isLocalizedTemplate,
  migrateLegacyContent,
  publishLocale,
  removeLocale,
  resolveLocale,
  rollbackLocale,
  serializeTemplate,
  setDefaultLocale,
  upsertVariant,
  validateDataset,
  type PayloadSchema,
  type ScenarioDataset,
} from './localized-template';
import { DEFAULT_RENDERER_THEME } from '@maily-to/shared';

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

describe('migrateLegacyContent', () => {
  it('wraps a legacy TipTap doc object into a v2 envelope', () => {
    const legacy = doc('Hello');
    const tpl = migrateLegacyContent(legacy, {
      title: 'My Title',
      previewText: 'Preview',
    });

    expect(tpl.schemaVersion).toBe(LOCALIZED_TEMPLATE_SCHEMA_VERSION);
    expect(tpl.defaultLocale).toBe(DEFAULT_LOCALE);
    expect(tpl.locales).toEqual([DEFAULT_LOCALE]);

    const variant = getVariant(tpl, DEFAULT_LOCALE);
    expect(variant.content).toEqual(legacy);
    expect(variant.subject).toBe('My Title');
    expect(variant.previewText).toBe('Preview');
    expect(variant.snapshot).toBeNull();
  });

  it('parses a legacy doc provided as a JSON string', () => {
    const legacy = doc('From string');
    const tpl = migrateLegacyContent(JSON.stringify(legacy));
    expect(getVariant(tpl, DEFAULT_LOCALE).content).toEqual(legacy);
  });

  it('falls back to an empty doc for unparseable input', () => {
    const tpl = migrateLegacyContent('not json');
    expect(getVariant(tpl, DEFAULT_LOCALE).content).toEqual({
      type: 'doc',
      content: [],
    });
  });

  it('is idempotent for a v2 envelope (object and serialized)', () => {
    const v2 = migrateLegacyContent(doc('Body'), { title: 'T' });
    expect(isLocalizedTemplate(v2)).toBe(true);

    const fromObject = migrateLegacyContent(v2);
    expect(fromObject).toEqual(v2);

    const fromString = migrateLegacyContent(serializeTemplate(v2));
    expect(fromString).toEqual(v2);
  });
});

describe('resolveLocale', () => {
  function twoLocaleEnvelope() {
    let tpl = migrateLegacyContent(doc('English'), {
      title: 'Default subject',
      previewText: 'EN preview',
    });
    tpl = addLocale(tpl, 'fr');
    tpl = upsertVariant(tpl, 'fr', {
      content: doc('Bonjour'),
      subject: 'Sujet FR',
      previewText: 'FR preview',
      // override only a few theme axes; the rest must fall back to the base
      themeOverride: {
        colors: { heading: 'rgb(1, 2, 3)' },
        button: { backgroundColor: '#ff0000' },
      },
      plainTextOverride: { mode: 'off' },
    });
    return tpl;
  }

  it('deep-merges a locale theme override on the base renderer theme', () => {
    const fr = resolveLocale(twoLocaleEnvelope(), 'fr');

    // overridden values win
    expect(fr.theme.colors?.heading).toBe('rgb(1, 2, 3)');
    expect(fr.theme.button?.backgroundColor).toBe('#ff0000');
    // untouched values are preserved from DEFAULT_RENDERER_THEME (deep merge)
    expect(fr.theme.colors?.paragraph).toBe(
      DEFAULT_RENDERER_THEME.colors?.paragraph
    );
    expect(fr.theme.button?.color).toBe(DEFAULT_RENDERER_THEME.button?.color);
  });

  it('layers the plain-text override on the shared policy', () => {
    const tpl = twoLocaleEnvelope();
    // shared default policy is `auto`; the default locale has no override
    expect(resolveLocale(tpl, 'en').plainText).toEqual({ mode: 'auto' });
    // the fr locale overrides it to `off`
    expect(resolveLocale(tpl, 'fr').plainText).toEqual({ mode: 'off' });
  });

  it('never leaks the default variant into another locale', () => {
    const tpl = twoLocaleEnvelope();
    const en = resolveLocale(tpl, 'en');
    const fr = resolveLocale(tpl, 'fr');

    expect(en.subject).toBe('Default subject');
    expect(fr.subject).toBe('Sujet FR');
    expect(en.content).toEqual(doc('English'));
    expect(fr.content).toEqual(doc('Bonjour'));
    expect(en.content).not.toEqual(fr.content);
    expect(en.previewText).not.toBe(fr.previewText);
  });
});

describe('addLocale', () => {
  it('copies content + config from the source locale but drops the snapshot', () => {
    let tpl = migrateLegacyContent(doc('hi'), { title: 'def' });
    tpl = upsertVariant(tpl, 'en', { subject: 'en', content: doc('hi') });
    tpl = publishLocale(tpl, 'en');
    expect(getVariant(tpl, 'en').snapshot).not.toBeNull();

    const withFr = addLocale(tpl, 'fr', { copyFromLocale: 'en' });
    const fr = getVariant(withFr, 'fr');

    expect(fr.subject).toBe('en');
    expect(fr.content).toEqual(doc('hi'));
    expect(fr.snapshot).toBeNull();
    expect(withFr.locales).toContain('fr');
    // original envelope is untouched (immutability)
    expect(tpl.variants.fr).toBeUndefined();
  });
});

describe('removeLocale / setDefaultLocale', () => {
  it('refuses to remove the default locale and removes others', () => {
    let tpl = migrateLegacyContent(doc('x'), { title: 'def' });
    tpl = addLocale(tpl, 'fr');

    // removing the default locale is a no-op (returns the same envelope)
    expect(removeLocale(tpl, 'en')).toBe(tpl);

    const removed = removeLocale(tpl, 'fr');
    expect(removed.locales).toEqual(['en']);
    expect(removed.variants.fr).toBeUndefined();
  });

  it('promotes a locale to default and orders it first', () => {
    let tpl = migrateLegacyContent(doc('x'), { title: 'def' });
    tpl = addLocale(tpl, 'fr');

    const def = setDefaultLocale(tpl, 'fr');
    expect(def.defaultLocale).toBe('fr');
    expect(def.locales[0]).toBe('fr');
  });
});

describe('rollbackLocale', () => {
  it('reverts only the target locale and pins its published theme/policy', () => {
    let tpl = migrateLegacyContent(doc('x'), { title: 'def' });
    tpl = addLocale(tpl, 'fr');
    tpl = upsertVariant(tpl, 'fr', {
      content: doc('v1'),
      subject: 'fr v1',
      previewText: 'p1',
    });
    tpl = publishLocale(tpl, 'fr');

    // drift the fr locale and also change the default locale
    tpl = upsertVariant(tpl, 'fr', {
      content: doc('v2'),
      subject: 'fr v2',
      previewText: 'p2',
    });
    tpl = upsertVariant(tpl, 'en', { subject: 'en changed' });

    const before = serializeTemplate(tpl);
    const rolled = rollbackLocale(tpl, 'fr');

    const fr = getVariant(rolled, 'fr');
    expect(fr.subject).toBe('fr v1');
    expect(fr.previewText).toBe('p1');
    expect(fr.content).toEqual(doc('v1'));
    // published theme/policy are pinned as per-locale overrides
    expect(fr.themeOverride).toEqual(DEFAULT_RENDERER_THEME);
    expect(fr.plainTextOverride).toEqual({ mode: 'auto' });

    // other locales are untouched
    expect(getVariant(rolled, 'en').subject).toBe('en changed');
    // the input envelope is not mutated
    expect(serializeTemplate(tpl)).toBe(before);
  });

  it('is a no-op when the locale has no snapshot', () => {
    let tpl = migrateLegacyContent(doc('x'), { title: 'def' });
    tpl = addLocale(tpl, 'fr');
    expect(rollbackLocale(tpl, 'fr')).toBe(tpl);
  });
});

describe('duplicate (envelope round-trip)', () => {
  it('preserves every locale and its publish snapshot', () => {
    let tpl = migrateLegacyContent(doc('x'), { title: 'def' });
    tpl = addLocale(tpl, 'fr');
    tpl = upsertVariant(tpl, 'fr', { subject: 'fr', content: doc('x') });
    tpl = publishLocale(tpl, 'fr');
    tpl = publishLocale(tpl, 'en');

    // the duplicate route copies the stored `content` string verbatim; reading
    // it back must reconstruct the identical multi-locale envelope.
    const serialized = serializeTemplate(tpl);
    const duplicated = migrateLegacyContent(serialized);

    expect(duplicated).toEqual(tpl);
    expect(duplicated.locales).toEqual(tpl.locales);
    expect(getVariant(duplicated, 'fr').snapshot).not.toBeNull();
    expect(getVariant(duplicated, 'en').snapshot).not.toBeNull();
  });
});

describe('validateDataset', () => {
  const schema: PayloadSchema = {
    variables: [
      { name: 'name', type: 'string', required: true },
      { name: 'optional', type: 'string' },
    ],
  };

  it('reports missing required variables', () => {
    const dataset: ScenarioDataset = { variables: {} };
    expect(validateDataset(schema, dataset)).toEqual({
      ok: false,
      missing: ['name'],
    });
  });

  it('passes when all required variables are present', () => {
    const dataset: ScenarioDataset = { variables: { name: 'Ada' } };
    expect(validateDataset(schema, dataset)).toEqual({ ok: true, missing: [] });
  });
});
