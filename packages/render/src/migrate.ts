import type { JSONContent } from '@tiptap/core';

/**
 * Template Compatibility Mode
 *
 * This module provides migration utilities for legacy template JSON.
 * It is the single source of truth for what constitutes a "legacy" template
 * and how to migrate it to the current format.
 *
 * ## Two migration paths
 *
 * 1. **Runtime compat rendering** (non-destructive):
 *    The `Maily` renderer detects legacy JSON and migrates a deep copy
 *    before rendering. The original JSON object is never mutated.
 *    This is the path used by preview, send, and export.
 *
 * 2. **Editor import migration** (destructive):
 *    The editor calls `migrateTemplate()` on load, which replaces
 *    legacy nodes in-place. When the user saves, the migrated form
 *    is persisted. After one save the template is no longer legacy.
 *
 * ## Round-trip guarantees
 *
 * - `migrateTemplate(migrateTemplate(x))` ≡ `migrateTemplate(x)` (idempotent)
 * - Rendering `x` with `compat: true` produces the same HTML as
 *   rendering `migrateTemplate(x)` with `compat: false`.
 * - Saving an already-migrated template is a no-op (no semantic drift).
 */

// ─── Constants ───────────────────────────────────────────────────────────────

/**
 * Bumped whenever a new migration rule is added.
 * Stored on the template (future use) so the editor can show
 * "this template was last migrated at version N".
 */
export const COMPAT_VERSION = 1;

/**
 * Legacy spacer height string → pixel value mapping.
 * Mirrors the old `spacing` lookup from `@maily-to/core`.
 */
const LEGACY_SPACER_HEIGHTS: Record<string, number> = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 32,
  xl: 64,
};

/** Default pixel height when a legacy string is unrecognised. */
const DEFAULT_SPACER_HEIGHT_PX = 8;

// ─── Detection ───────────────────────────────────────────────────────────────

/**
 * Returns `true` if the template contains at least one legacy construct:
 * - A node with `type: "for"` (renamed to `"repeat"`)
 * - A `spacer` node whose `height` attr is a string (e.g. `"xl"`)
 *
 * Detection is a fast tree walk; it does not clone or mutate.
 */
export function isLegacyTemplate(json: JSONContent): boolean {
  const stack: JSONContent[] = [json];

  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;

    if (node.type === 'for') return true;

    if (node.type === 'spacer' && typeof node.attrs?.height === 'string') {
      return true;
    }

    if (node.content) {
      for (let i = node.content.length - 1; i >= 0; i--) {
        stack.push(node.content[i]);
      }
    }
  }

  return false;
}

// ─── Migration ───────────────────────────────────────────────────────────────

/**
 * Returns a deep-cloned, migrated copy of `json`.
 * The original object is never mutated.
 *
 * Migrations applied:
 * 1. `type: "for"` → `type: "repeat"`
 * 2. `spacer.attrs.height` string → pixel number
 *
 * Idempotent: calling it on already-migrated JSON is a no-op.
 */
export function migrateTemplate(json: JSONContent): JSONContent {
  // Deep clone via structured clone fallback to JSON round-trip.
  // JSONContent is a plain JSON tree so JSON.parse/stringify is safe.
  const cloned: JSONContent = JSON.parse(JSON.stringify(json));

  const stack: JSONContent[] = [cloned];

  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;

    // Migration 1: for → repeat
    if (node.type === 'for') {
      node.type = 'repeat';
    }

    // Migration 2: spacer string height → number
    if (node.type === 'spacer') {
      const height = node.attrs?.height;
      if (typeof height === 'string') {
        node.attrs = {
          ...node.attrs,
          height:
            LEGACY_SPACER_HEIGHTS[height] ?? DEFAULT_SPACER_HEIGHT_PX,
        };
      }
    }

    if (node.content) {
      for (let i = node.content.length - 1; i >= 0; i--) {
        stack.push(node.content[i]);
      }
    }
  }

  return cloned;
}

// ─── Compat-aware render helper ──────────────────────────────────────────────

/**
 * If `compat` is true (or auto-detected) and the template is legacy,
 * returns a migrated deep copy. Otherwise returns the original reference.
 *
 * This is the function used internally by `Maily` to implement
 * non-destructive compat rendering.
 */
export function resolveCompatContent(
  json: JSONContent,
  compat: boolean | 'auto' = 'auto'
): { content: JSONContent; wasLegacy: boolean } {
  if (compat === false) {
    return { content: json, wasLegacy: false };
  }

  const legacy = isLegacyTemplate(json);

  if (compat === true || legacy) {
    return {
      content: legacy ? migrateTemplate(json) : json,
      wasLegacy: legacy,
    };
  }

  // compat === 'auto' and not legacy
  return { content: json, wasLegacy: false };
}
