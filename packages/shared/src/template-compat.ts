/**
 * Template compatibility mode.
 *
 * Old (legacy) template JSON can drift in meaning when it is opened in the
 * current editor, because the editor materializes schema defaults and rewrites
 * deprecated nodes on load, while the renderer historically did not. To make the
 * behavior predictable we define a single, canonical migration that BOTH the
 * editor-load path and the renderer run, and we stamp a version onto the
 * document so we can tell the two states apart:
 *
 * - **migrated**  – the template is already in the canonical (current) shape;
 *                   `doc.attrs.version === CURRENT_TEMPLATE_VERSION`. What you
 *                   see, save and render is the canonical form.
 * - **legacy**    – the template predates the current shape and is rendered via
 *                   the runtime-compatibility path: `migrateTemplate` is applied
 *                   on the fly (on editor load and on render) so it behaves
 *                   exactly like a migrated template, and the first explicit save
 *                   persists the migrated + versioned form.
 *
 * The whole point of routing every path (preview / send / re-save / export)
 * through `migrateTemplate` is to guarantee these two invariants, which together
 * remove the "renders fine on first open, but changes meaning after one save"
 * class of bug:
 *
 *   render(legacy)            === render(migrateTemplate(legacy))   // semantics preserved
 *   migrateTemplate(migrateTemplate(x)) deep-equals migrateTemplate(x)   // idempotent
 */

/**
 * Bump this whenever a new, non-trivial legacy→canonical transform is added to
 * `migrateTemplate`. Legacy templates have no `version` (treated as `0`).
 */
export const CURRENT_TEMPLATE_VERSION = 1;

/** Minimal structural shape of a Tiptap-style content node. */
interface CompatNode {
  type?: string;
  attrs?: Record<string, any> | null;
  content?: CompatNode[];
  [key: string]: any;
}

export type TemplateMode = 'migrated' | 'legacy';

/**
 * Legacy spacer heights used a t-shirt size string. They are normalized to the
 * pixel values defined by the editor's spacing scale. Kept inline so this module
 * stays dependency-free (mirror of `@maily-to/core`'s `spacing` map).
 */
const LEGACY_SPACER_HEIGHTS: Record<string, number> = {
  sm: 8,
  md: 16,
  lg: 32,
  xl: 64,
};

/** Mirror of `@maily-to/core`'s `DEFAULT_SPACER_HEIGHT`. */
const DEFAULT_SPACER_HEIGHT = 8;

/**
 * Returns whether a template is already in the canonical (migrated) shape or is
 * an older template that needs runtime-compatibility handling.
 */
export function getTemplateMode(
  json: { attrs?: Record<string, any> | null } | null | undefined
): TemplateMode {
  return json?.attrs?.version === CURRENT_TEMPLATE_VERSION
    ? 'migrated'
    : 'legacy';
}

/** Convenience wrapper around {@link getTemplateMode}. */
export function isMigrated(
  json: { attrs?: Record<string, any> | null } | null | undefined
): boolean {
  return getTemplateMode(json) === 'migrated';
}

/**
 * Upgrades a (possibly legacy) template to the canonical, current shape.
 *
 * It is **pure** (the input is never mutated), **idempotent** (running it on an
 * already-migrated template is a no-op), and **semantics-preserving** (it only
 * rewrites deprecated nodes/attributes to their current equivalents, then stamps
 * the document version). This is the single source of truth shared by the editor
 * and the renderer.
 *
 * The return type matches the input type so callers keep their `JSONContent`
 * typing without `@maily-to/shared` depending on `@tiptap/core`.
 */
export function migrateTemplate<T extends Record<string, any>>(json: T): T {
  if (!json || typeof json !== 'object') {
    return json;
  }

  // Pure: operate on a deep clone. Template content is plain JSON-serializable.
  const root: CompatNode = JSON.parse(JSON.stringify(json));

  const stack: CompatNode[] = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) {
      continue;
    }

    // `for` was renamed to `repeat`.
    if (node.type === 'for') {
      node.type = 'repeat';
    }

    // Spacer heights were unified from t-shirt sizes to pixel numbers.
    if (node.type === 'spacer') {
      let height = node.attrs?.height;
      if (typeof height === 'string' && height in LEGACY_SPACER_HEIGHTS) {
        height = LEGACY_SPACER_HEIGHTS[height] ?? DEFAULT_SPACER_HEIGHT;
      }
      node.attrs = { ...(node.attrs || {}), height };
    }

    if (node.content) {
      stack.push(...node.content);
    }
  }

  // Stamp the canonical version on the document so the template is recognized as
  // migrated on the next load/render (and persisted as such on the next save).
  root.attrs = { ...(root.attrs || {}), version: CURRENT_TEMPLATE_VERSION };

  return root as unknown as T;
}
