import type { EditorThemeOptions } from '@maily-to/shared';

/**
 * Client-side template version history.
 *
 * The `mails` table only stores title/preview_text/content and has no theme or
 * version columns, so snapshots (and the template's current theme) are kept in
 * the browser's localStorage, keyed by template id. Every function is a no-op
 * (returns null/[]) during SSR.
 */

export interface TemplateSnapshot {
  subject: string;
  previewText: string;
  /** Stable, pretty-printed ProseMirror JSON (see {@link stableStringify}). */
  content: string;
  theme: EditorThemeOptions;
}

export interface TemplateVersion extends TemplateSnapshot {
  id: string;
  /** ISO timestamp of when the snapshot was recorded. */
  createdAt: string;
}

const VERSIONS_PREFIX = 'maily:template-versions:';
const THEME_PREFIX = 'maily:template-theme:';
const MAX_VERSIONS = 50;

function isBrowser(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

function readJson<T>(key: string): T | null {
  if (!isBrowser()) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!isBrowser()) {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / serialization errors – history is best-effort
  }
}

/**
 * JSON.stringify with recursively sorted object keys. Two structurally equal
 * values always produce the same string, which keeps stored snapshots
 * diff-friendly and makes dedupe comparisons reliable.
 */
export function stableStringify(value: unknown, space = 2): string {
  const normalize = (val: unknown): unknown => {
    if (val === null || typeof val !== 'object') {
      return val;
    }
    if (Array.isArray(val)) {
      return val.map(normalize);
    }
    return Object.keys(val as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = normalize((val as Record<string, unknown>)[key]);
        return acc;
      }, {});
  };

  return JSON.stringify(normalize(value), null, space);
}

/**
 * Build a snapshot from the live editor state. `content` is the raw editor JSON
 * object; it is stably serialized so diffs between versions stay minimal.
 */
export function buildSnapshot(args: {
  subject: string;
  previewText: string;
  content: unknown;
  theme: EditorThemeOptions;
}): TemplateSnapshot {
  return {
    subject: args.subject,
    previewText: args.previewText,
    content: stableStringify(args.content),
    theme: args.theme,
  };
}

export function getTemplateTheme(
  templateId: string | null | undefined
): EditorThemeOptions | null {
  if (!templateId) {
    return null;
  }
  return readJson<EditorThemeOptions>(THEME_PREFIX + templateId);
}

export function setTemplateTheme(
  templateId: string | null | undefined,
  theme: EditorThemeOptions
): void {
  if (!templateId) {
    return;
  }
  writeJson(THEME_PREFIX + templateId, theme);
}

export function listVersions(
  templateId: string | null | undefined
): TemplateVersion[] {
  if (!templateId) {
    return [];
  }
  return readJson<TemplateVersion[]>(VERSIONS_PREFIX + templateId) ?? [];
}

export function getVersion(
  templateId: string | null | undefined,
  versionId: string
): TemplateVersion | undefined {
  return listVersions(templateId).find((version) => version.id === versionId);
}

function snapshotsEqual(a: TemplateSnapshot, b: TemplateSnapshot): boolean {
  return (
    a.subject === b.subject &&
    a.previewText === b.previewText &&
    a.content === b.content &&
    stableStringify(a.theme) === stableStringify(b.theme)
  );
}

function createVersionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Record a snapshot as the newest version (index 0). Returns the existing
 * latest version unchanged when nothing differs from it (dedupe), or null
 * during SSR / when no template id is available. History is capped at
 * {@link MAX_VERSIONS} entries.
 */
export function addVersion(
  templateId: string | null | undefined,
  snapshot: TemplateSnapshot
): TemplateVersion | null {
  if (!templateId || !isBrowser()) {
    return null;
  }

  const versions = listVersions(templateId);
  const latest = versions[0];
  if (latest && snapshotsEqual(latest, snapshot)) {
    return latest;
  }

  const version: TemplateVersion = {
    ...snapshot,
    id: createVersionId(),
    createdAt: new Date().toISOString(),
  };

  const next = [version, ...versions].slice(0, MAX_VERSIONS);
  writeJson(VERSIONS_PREFIX + templateId, next);
  return version;
}

/**
 * Carry client-side template data (currently the theme) from one template id to
 * another. Used by duplicate so the copy keeps the source's theme even though
 * the duplicate API can't persist it.
 */
export function copyTemplateData(fromId: string, toId: string): void {
  const theme = getTemplateTheme(fromId);
  if (theme) {
    setTemplateTheme(toId, theme);
  }
}
