import type { JSONContent } from '@tiptap/core';
import {
  DEFAULT_RENDERER_THEME,
  type RendererThemeOptions,
} from '@maily-to/shared';

/**
 * Multi-locale template model.
 *
 * A template holds many locale variants in a single envelope. The envelope makes
 * the shared-vs-locale boundary explicit:
 *
 *   SHARED across locales : payload schema, base theme, base plain-text policy.
 *   PER-LOCALE (private)  : content, subject, preview text, theme override,
 *                           plain-text override, scenario dataset, publish snapshot.
 *
 * `resolveLocale()` is the single place that merges shared config with a locale's
 * overrides into the effective render inputs. Preview / Copy HTML / Test Send must
 * all go through it so a locale never leaks the default variant's content or policy.
 *
 * The whole envelope is stored as JSON in the existing `mails.content` column, so
 * no SQL migration is required. `migrateLegacyContent()` upgrades old rows (a raw
 * TipTap doc) into a v2 envelope on read.
 */

export const DEFAULT_LOCALE = 'en';
export const LOCALIZED_TEMPLATE_SCHEMA_VERSION = 2 as const;

export const EMPTY_DOC: JSONContent = { type: 'doc', content: [] };

// --------------------------------------------------------------------------
// Boundary axis types
// --------------------------------------------------------------------------

/** SHARED + per-locale override. `auto` derives a text/plain part from the HTML. */
export type PlainTextMode = 'off' | 'auto'; // extension point: 'custom'
export interface PlainTextPolicy {
  mode: PlainTextMode;
  // extension point: customText?: string; // used when mode === 'custom'
}

/** SHARED variable contract that every locale's dataset must satisfy. */
export type VariableType = 'string' | 'number' | 'boolean' | 'array';
export interface VariableDef {
  name: string;
  type: VariableType;
  required?: boolean;
  defaultValue?: string;
}
export interface PayloadSchema {
  variables: VariableDef[];
}

/** PER-LOCALE sample values used to fill the payload schema when previewing/testing. */
export interface ScenarioDataset {
  variables: Record<string, string>;
  // extension point: arrays/objects to drive `repeat` / `show-if` blocks.
  payload?: Record<string, unknown>;
}

/** PER-LOCALE published snapshot. Captures the fully-resolved locale plus the
 * shared config it depended on at publish time, so rollback is self-contained. */
export interface PublishSnapshot {
  content: JSONContent;
  subject: string;
  previewText: string;
  theme: RendererThemeOptions; // resolved (shared + override) at publish time
  plainText: PlainTextPolicy; // resolved at publish time
  payloadSchema: PayloadSchema; // shared schema captured at publish time
  publishedAt: string; // ISO timestamp
}

// --------------------------------------------------------------------------
// Envelope
// --------------------------------------------------------------------------

export interface SharedConfig {
  payloadSchema: PayloadSchema; // SHARED
  theme: RendererThemeOptions | null; // SHARED base theme (null => renderer default)
  plainText: PlainTextPolicy; // SHARED base policy
}

export interface LocaleVariant {
  content: JSONContent; // PER-LOCALE
  subject: string; // PER-LOCALE
  previewText: string; // PER-LOCALE
  themeOverride?: Partial<RendererThemeOptions> | null; // PER-LOCALE
  plainTextOverride?: Partial<PlainTextPolicy> | null; // PER-LOCALE
  dataset: ScenarioDataset; // PER-LOCALE
  snapshot?: PublishSnapshot | null; // PER-LOCALE
}

export interface LocalizedTemplate {
  schemaVersion: typeof LOCALIZED_TEMPLATE_SCHEMA_VERSION;
  defaultLocale: string;
  locales: string[]; // ordered; always includes defaultLocale
  shared: SharedConfig;
  variants: Record<string, LocaleVariant>;
}

/** Effective, fully-resolved render inputs for a single locale. */
export interface ResolvedLocale {
  locale: string;
  content: JSONContent;
  subject: string;
  previewText: string;
  theme: RendererThemeOptions;
  plainText: PlainTextPolicy;
  dataset: ScenarioDataset;
  payloadSchema: PayloadSchema;
}

// --------------------------------------------------------------------------
// Small internal helpers (dependency-free; envelope data is always JSON-safe)
// --------------------------------------------------------------------------

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep clone for JSON-serializable envelope data. */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** Recursive merge of plain objects (used to layer a locale theme override on the
 * shared base theme). Arrays and primitives from `override` replace the base;
 * `null` in the override is honored (e.g. clearing `theme.font`). */
function deepMerge<T>(base: T, override?: Partial<T> | null): T {
  if (override == null) {
    return clone(base);
  }
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return clone(override) as unknown as T;
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const key of Object.keys(override)) {
    const o = (override as Record<string, unknown>)[key];
    if (o === undefined) {
      continue;
    }
    const b = (base as Record<string, unknown>)[key];
    out[key] =
      isPlainObject(b) && isPlainObject(o)
        ? deepMerge(b, o as Partial<typeof b>)
        : isPlainObject(o)
          ? clone(o)
          : o;
  }
  return out as T;
}

// --------------------------------------------------------------------------
// Factories
// --------------------------------------------------------------------------

export function createEmptyDataset(): ScenarioDataset {
  return { variables: {} };
}

export function createEmptyPayloadSchema(): PayloadSchema {
  return { variables: [] };
}

export function createDefaultPlainTextPolicy(): PlainTextPolicy {
  return { mode: 'auto' };
}

function createVariant(seed?: Partial<LocaleVariant>): LocaleVariant {
  return {
    content: seed?.content ? clone(seed.content) : clone(EMPTY_DOC),
    subject: seed?.subject ?? '',
    previewText: seed?.previewText ?? '',
    themeOverride: seed?.themeOverride ? clone(seed.themeOverride) : null,
    plainTextOverride: seed?.plainTextOverride
      ? clone(seed.plainTextOverride)
      : null,
    dataset: seed?.dataset ? clone(seed.dataset) : createEmptyDataset(),
    // a freshly created/copied locale always starts unpublished
    snapshot: null,
  };
}

function createSharedConfig(): SharedConfig {
  return {
    payloadSchema: createEmptyPayloadSchema(),
    theme: null,
    plainText: createDefaultPlainTextPolicy(),
  };
}

// --------------------------------------------------------------------------
// Read / migrate
// --------------------------------------------------------------------------

export function isLocalizedTemplate(v: unknown): v is LocalizedTemplate {
  return (
    isPlainObject(v) &&
    v.schemaVersion === LOCALIZED_TEMPLATE_SCHEMA_VERSION &&
    isPlainObject(v.variants) &&
    typeof v.defaultLocale === 'string'
  );
}

/** Defensive normalization: guarantee `defaultLocale` exists, `locales` is in sync
 * with `variants`, and every variant/shared field has a sane default. */
function normalizeEnvelope(input: LocalizedTemplate): LocalizedTemplate {
  const tpl = clone(input);

  tpl.shared = { ...createSharedConfig(), ...(tpl.shared ?? {}) };
  tpl.shared.payloadSchema ??= createEmptyPayloadSchema();
  tpl.shared.plainText ??= createDefaultPlainTextPolicy();
  if (tpl.shared.theme === undefined) {
    tpl.shared.theme = null;
  }

  tpl.variants = tpl.variants ?? {};
  // ensure each declared locale has a variant
  const declared = Array.isArray(tpl.locales) ? tpl.locales : [];
  for (const locale of declared) {
    tpl.variants[locale] = {
      ...createVariant(),
      ...(tpl.variants[locale] ?? {}),
    };
  }
  // include any variants present but missing from the locales list
  const localeSet = new Set(declared);
  for (const locale of Object.keys(tpl.variants)) {
    localeSet.add(locale);
    tpl.variants[locale] = { ...createVariant(), ...tpl.variants[locale] };
  }

  let locales = [...localeSet];
  if (locales.length === 0) {
    tpl.variants[DEFAULT_LOCALE] = createVariant();
    locales = [DEFAULT_LOCALE];
  }
  if (!tpl.defaultLocale || !tpl.variants[tpl.defaultLocale]) {
    tpl.defaultLocale = locales[0];
  }
  // keep defaultLocale first for stable UI ordering
  tpl.locales = [
    tpl.defaultLocale,
    ...locales.filter((l) => l !== tpl.defaultLocale),
  ];
  tpl.schemaVersion = LOCALIZED_TEMPLATE_SCHEMA_VERSION;
  return tpl;
}

/**
 * Upgrade whatever is stored in `mails.content` into a v2 envelope.
 * - v2 envelope -> normalized as-is.
 * - legacy raw TipTap doc (string or object) -> wrapped into a single
 *   `DEFAULT_LOCALE` variant, seeding subject/previewText from the row columns.
 */
export function migrateLegacyContent(
  raw: unknown,
  meta?: { title?: string | null; previewText?: string | null }
): LocalizedTemplate {
  const parsed = typeof raw === 'string' ? safeJsonParse(raw) : raw;

  if (isLocalizedTemplate(parsed)) {
    return normalizeEnvelope(parsed);
  }

  const doc: JSONContent =
    isPlainObject(parsed) && typeof parsed.type === 'string'
      ? (parsed as JSONContent)
      : clone(EMPTY_DOC);

  return {
    schemaVersion: LOCALIZED_TEMPLATE_SCHEMA_VERSION,
    defaultLocale: DEFAULT_LOCALE,
    locales: [DEFAULT_LOCALE],
    shared: createSharedConfig(),
    variants: {
      [DEFAULT_LOCALE]: createVariant({
        content: doc,
        subject: meta?.title ?? '',
        previewText: meta?.previewText ?? '',
      }),
    },
  };
}

// --------------------------------------------------------------------------
// Resolution (the boundary)
// --------------------------------------------------------------------------

export function getVariant(
  tpl: LocalizedTemplate,
  locale: string
): LocaleVariant {
  return tpl.variants[locale] ?? tpl.variants[tpl.defaultLocale];
}

export function defaultVariant(tpl: LocalizedTemplate): LocaleVariant {
  return getVariant(tpl, tpl.defaultLocale);
}

/** Merge shared config with a locale's overrides into the effective render inputs. */
export function resolveLocale(
  tpl: LocalizedTemplate,
  locale: string
): ResolvedLocale {
  const variant = getVariant(tpl, locale);
  const baseTheme = tpl.shared.theme ?? DEFAULT_RENDERER_THEME;

  return {
    locale,
    content: variant.content,
    subject: variant.subject,
    previewText: variant.previewText,
    theme: deepMerge(baseTheme, variant.themeOverride),
    plainText: {
      ...tpl.shared.plainText,
      ...(variant.plainTextOverride ?? {}),
    },
    dataset: variant.dataset,
    payloadSchema: tpl.shared.payloadSchema,
  };
}

// --------------------------------------------------------------------------
// Locale operations (immutable: each returns a new envelope)
// --------------------------------------------------------------------------

export function addLocale(
  tpl: LocalizedTemplate,
  locale: string,
  seed?: { copyFromLocale?: string; content?: JSONContent }
): LocalizedTemplate {
  if (!locale || tpl.variants[locale]) {
    return tpl;
  }
  const next = clone(tpl);
  const source = seed?.copyFromLocale
    ? next.variants[seed.copyFromLocale]
    : undefined;

  next.variants[locale] = createVariant(
    source
      ? {
          // copy editable content + per-locale config, but NOT the snapshot
          content: source.content,
          subject: source.subject,
          previewText: source.previewText,
          themeOverride: source.themeOverride,
          plainTextOverride: source.plainTextOverride,
          dataset: source.dataset,
        }
      : { content: seed?.content }
  );
  next.locales = [...next.locales, locale];
  return next;
}

export function removeLocale(
  tpl: LocalizedTemplate,
  locale: string
): LocalizedTemplate {
  // never remove the default locale or the last remaining locale
  if (locale === tpl.defaultLocale || tpl.locales.length <= 1) {
    return tpl;
  }
  if (!tpl.variants[locale]) {
    return tpl;
  }
  const next = clone(tpl);
  delete next.variants[locale];
  next.locales = next.locales.filter((l) => l !== locale);
  return next;
}

export function setDefaultLocale(
  tpl: LocalizedTemplate,
  locale: string
): LocalizedTemplate {
  if (!tpl.variants[locale] || locale === tpl.defaultLocale) {
    return tpl;
  }
  const next = clone(tpl);
  next.defaultLocale = locale;
  next.locales = [locale, ...next.locales.filter((l) => l !== locale)];
  return next;
}

/** Write back edits for a single locale (used by the editor on change/switch). */
export function upsertVariant(
  tpl: LocalizedTemplate,
  locale: string,
  patch: Partial<LocaleVariant>
): LocalizedTemplate {
  const next = clone(tpl);
  const existing = next.variants[locale] ?? createVariant();
  next.variants[locale] = { ...existing, ...clone(patch) };
  if (!next.locales.includes(locale)) {
    next.locales = [...next.locales, locale];
  }
  return next;
}

// --------------------------------------------------------------------------
// Publish snapshot + rollback (per-locale; extension point for full history)
// --------------------------------------------------------------------------

/** Capture the current resolved state of one locale as its publish snapshot. */
export function publishLocale(
  tpl: LocalizedTemplate,
  locale: string
): LocalizedTemplate {
  if (!tpl.variants[locale]) {
    return tpl;
  }
  const resolved = resolveLocale(tpl, locale);
  const next = clone(tpl);
  next.variants[locale].snapshot = {
    content: clone(resolved.content),
    subject: resolved.subject,
    previewText: resolved.previewText,
    theme: clone(resolved.theme),
    plainText: { ...resolved.plainText },
    payloadSchema: clone(resolved.payloadSchema),
    publishedAt: new Date().toISOString(),
  };
  return next;
}

/**
 * Restore a locale from its publish snapshot. Touches ONLY that locale — other
 * locales and shared config are untouched. The published theme/policy are pinned
 * as per-locale overrides so the locale renders exactly as it did when published,
 * regardless of any later drift in the shared config.
 */
export function rollbackLocale(
  tpl: LocalizedTemplate,
  locale: string
): LocalizedTemplate {
  const snapshot = tpl.variants[locale]?.snapshot;
  if (!snapshot) {
    return tpl;
  }
  const next = clone(tpl);
  const variant = next.variants[locale];
  variant.content = clone(snapshot.content);
  variant.subject = snapshot.subject;
  variant.previewText = snapshot.previewText;
  variant.themeOverride = clone(snapshot.theme);
  variant.plainTextOverride = { ...snapshot.plainText };
  return next;
}

// --------------------------------------------------------------------------
// Payload schema validation (extension point)
// --------------------------------------------------------------------------

/** Minimal check that a locale's dataset provides the schema's required variables. */
export function validateDataset(
  schema: PayloadSchema,
  dataset: ScenarioDataset
): { ok: boolean; missing: string[] } {
  const missing = schema.variables
    .filter((v) => v.required && !(v.name in dataset.variables))
    .map((v) => v.name);
  return { ok: missing.length === 0, missing };
}

// --------------------------------------------------------------------------
// Serialization helpers
// --------------------------------------------------------------------------

export function serializeTemplate(tpl: LocalizedTemplate): string {
  return JSON.stringify(tpl);
}
