import type { JSONContent } from '@tiptap/core';

/**
 * Extracts the data "shape" a template expects from its TipTap document so the
 * dataset editor can render a form that matches what actually renders.
 *
 * The conventions below mirror the renderer in `@maily-to/render`
 * (`packages/render/src/maily.tsx`):
 *   - `variable` nodes resolve `attrs.id` (with optional `attrs.fallback`)
 *   - any node with `attrs.showIfKey` is a `showIf` boolean flag
 *   - `repeat` / `for` nodes loop over `attrs.each` (an array); variables used
 *     *inside* a repeat resolve against the current item, so they belong to the
 *     repeat's per-item schema, not the top level
 *   - link/url variables come from link marks (`isUrlVariable` + `href`) and
 *     from `button` / `image` / `logo` / `inlineImage` nodes
 *     (`isUrlVariable` / `isTextVariable` / `isSrcVariable` /
 *     `isExternalLinkVariable`)
 */

const LINK_PROTOCOL_REGEX = /https?:\/\//;
const removeProtocol = (href: unknown): string =>
  String(href ?? '').replace(LINK_PROTOCOL_REGEX, '');

export interface TemplateVariableKey {
  name: string;
  fallback?: string;
}

export interface TemplateRepeatKey {
  key: string;
  itemKeys: TemplateKeys;
}

export interface TemplateKeys {
  variables: TemplateVariableKey[];
  booleans: string[];
  linkVariables: string[];
  repeats: TemplateRepeatKey[];
}

function emptyKeys(): TemplateKeys {
  return { variables: [], booleans: [], linkVariables: [], repeats: [] };
}

/**
 * Collects the keys for a single scope (the top level, or one repeat's item
 * scope). Each scope gets its own dedupe sets so a key used twice appears once.
 */
function collectScope(nodes: JSONContent[] = []): TemplateKeys {
  const keys = emptyKeys();
  const seenVariables = new Set<string>();
  const seenBooleans = new Set<string>();
  const seenLinks = new Set<string>();
  const seenRepeats = new Set<string>();

  const addVariable = (name: unknown, fallback: unknown) => {
    const id = String(name ?? '').trim();
    if (!id || seenVariables.has(id)) {
      return;
    }
    seenVariables.add(id);
    const fb = fallback != null && fallback !== '' ? String(fallback) : undefined;
    keys.variables.push(fb ? { name: id, fallback: fb } : { name: id });
  };

  const addBoolean = (name: unknown) => {
    const key = String(name ?? '').trim();
    if (!key || seenBooleans.has(key)) {
      return;
    }
    seenBooleans.add(key);
    keys.booleans.push(key);
  };

  const addLink = (name: unknown) => {
    const key = String(name ?? '').trim();
    if (!key || seenLinks.has(key)) {
      return;
    }
    seenLinks.add(key);
    keys.linkVariables.push(key);
  };

  const walk = (node?: JSONContent) => {
    if (!node) {
      return;
    }

    const attrs = node.attrs || {};

    if (attrs.showIfKey) {
      addBoolean(attrs.showIfKey);
    }

    (node.marks || []).forEach((mark) => {
      if (mark?.type === 'link' && mark?.attrs?.isUrlVariable && mark?.attrs?.href) {
        addLink(removeProtocol(mark.attrs.href));
      }
    });

    switch (node.type) {
      case 'variable':
        addVariable(attrs.id, attrs.fallback);
        break;
      case 'button':
        if (attrs.isUrlVariable) addLink(removeProtocol(attrs.url));
        if (attrs.isTextVariable) addLink(removeProtocol(attrs.text));
        break;
      case 'image':
      case 'logo':
      case 'inlineImage':
        if (attrs.isSrcVariable) addLink(removeProtocol(attrs.src));
        if (attrs.isExternalLinkVariable)
          addLink(removeProtocol(attrs.externalLink));
        break;
      case 'repeat':
      case 'for': {
        const each = String(attrs.each ?? '').trim();
        if (each && !seenRepeats.has(each)) {
          seenRepeats.add(each);
          keys.repeats.push({ key: each, itemKeys: collectScope(node.content) });
        }
        // Do not descend further: nested keys belong to the item scope, which
        // collectScope(node.content) has already captured.
        return;
      }
      default:
        break;
    }

    (node.content || []).forEach(walk);
  };

  nodes.forEach(walk);
  return keys;
}

/**
 * Walk a template document and return the keys it references, grouped by kind.
 */
export function collectTemplateKeys(doc?: JSONContent | null): TemplateKeys {
  return collectScope(doc?.content);
}

/**
 * Build an empty payload object with the right shape for a set of keys, used to
 * seed a brand-new dataset so the form starts populated with the expected
 * fields (strings empty, booleans false, repeats as empty arrays).
 */
export function emptyPayloadFromKeys(keys: TemplateKeys): Record<string, any> {
  const payload: Record<string, any> = {};
  keys.variables.forEach((v) => {
    payload[v.name] = v.fallback ?? '';
  });
  keys.linkVariables.forEach((name) => {
    payload[name] = '';
  });
  keys.booleans.forEach((name) => {
    payload[name] = false;
  });
  keys.repeats.forEach((r) => {
    payload[r.key] = [];
  });
  return payload;
}
