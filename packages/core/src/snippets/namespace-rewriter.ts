import type { JSONContent } from '@tiptap/core';
import type { ConflictReport } from './types';

/** Separator between namespace and variable name */
const NAMESPACE_SEP = '.';

/** Node types that support `showIfKey` */
const SHOW_IF_KEY_NODES = new Set([
  'section',
  'repeat',
  'columns',
  'button',
  'image',
  'logo',
  'spacer',
  'heading',
  'paragraph',
  'htmlCodeBlock',
]);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Rewrite all variable names in `content` by prepending `namespace.`
 * Returns a deep clone — the original is never mutated.
 */
export function rewriteNamespace(
  content: JSONContent,
  namespace: string
): JSONContent {
  if (!namespace) return structuredClone(content);
  // Build a mapping from every existing name to its namespaced version
  // We collect names first to build a single mapping
  const names = collectVariableNames(content);
  const mapping: Record<string, string> = {};
  for (const name of names) {
    mapping[name] = `${namespace}${NAMESPACE_SEP}${name}`;
  }
  return rewriteWithMapping(content, mapping);
}

/**
 * Rewrite variable names using an explicit mapping (original → new).
 * Returns a deep clone — the original is never mutated.
 */
export function rewriteWithMapping(
  content: JSONContent,
  mapping: Record<string, string>
): JSONContent {
  const clone = structuredClone(content);
  rewriteNode(clone, mapping);
  return clone;
}

/**
 * Detect overlapping variable names between a snippet and the target template.
 */
export function detectConflicts(
  snippetVariables: string[],
  templateVariables: string[]
): ConflictReport {
  const snippetSet = new Set(snippetVariables);
  const templateSet = new Set(templateVariables);

  const conflicts: string[] = [];
  const snippetOnly: string[] = [];
  const templateOnly: string[] = [];

  for (const name of snippetSet) {
    if (templateSet.has(name)) {
      conflicts.push(name);
    } else {
      snippetOnly.push(name);
    }
  }

  for (const name of templateSet) {
    if (!snippetSet.has(name)) {
      templateOnly.push(name);
    }
  }

  return {
    conflicts,
    snippetOnly,
    templateOnly,
    hasConflicts: conflicts.length > 0,
  };
}

/**
 * Generate a URL-safe namespace slug from a snippet name.
 * Appends a counter when `existingNamespaces` already contains the slug.
 */
export function generateNamespace(
  snippetName: string,
  existingNamespaces: string[] = []
): string {
  let slug = snippetName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);

  if (!slug) slug = 'snip';

  const existing = new Set(existingNamespaces);
  if (!existing.has(slug)) return slug;

  let counter = 2;
  while (existing.has(`${slug}_${counter}`)) {
    counter++;
  }
  return `${slug}_${counter}`;
}

/**
 * Build a mapping `{ originalName: "namespace.originalName" }` for a list of variable names.
 */
export function buildNamespaceMapping(
  variableNames: string[],
  namespace: string
): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const name of variableNames) {
    mapping[name] = `${namespace}${NAMESPACE_SEP}${name}`;
  }
  return mapping;
}

// ---------------------------------------------------------------------------
// Internal: collect all variable names (for building namespace mapping)
// ---------------------------------------------------------------------------

function collectVariableNames(node: JSONContent): Set<string> {
  const names = new Set<string>();
  collectWalk(node, names);
  return names;
}

function collectWalk(node: JSONContent, names: Set<string>): void {
  const { type, attrs, content, marks } = node;

  if (type === 'variable' && attrs?.id) names.add(attrs.id);
  if (type === 'repeat' && attrs?.each) names.add(attrs.each);
  if (type && SHOW_IF_KEY_NODES.has(type) && attrs?.showIfKey) {
    names.add(attrs.showIfKey);
  }
  if (type === 'button') {
    if (attrs?.isTextVariable && attrs?.text) names.add(attrs.text);
    if (attrs?.isUrlVariable && attrs?.url) names.add(attrs.url);
  }
  if (type === 'image' || type === 'logo' || type === 'inlineImage') {
    if (attrs?.isSrcVariable && attrs?.src) names.add(attrs.src);
    if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
      names.add(attrs.externalLink);
    }
  }
  if (marks) {
    for (const mark of marks) {
      if (
        mark.type === 'link' &&
        mark.attrs?.isUrlVariable &&
        mark.attrs?.href
      ) {
        names.add(mark.attrs.href);
      }
    }
  }
  if (content) {
    for (const child of content) {
      collectWalk(child, names);
    }
  }
}

// ---------------------------------------------------------------------------
// Internal: rewrite a single node tree in-place (operates on the clone)
// ---------------------------------------------------------------------------

function rewriteNode(
  node: JSONContent,
  mapping: Record<string, string>
): void {
  const { type, attrs, content, marks } = node;

  // Helper: remap a name if it exists in the mapping
  const remap = (name: string): string => mapping[name] ?? name;

  // 1. Variable node — attrs.id
  if (type === 'variable' && attrs?.id) {
    attrs.id = remap(attrs.id);
  }

  // 2. Repeat — attrs.each
  if (type === 'repeat' && attrs?.each) {
    attrs.each = remap(attrs.each);
  }

  // 3. showIfKey on any supporting node type
  if (type && SHOW_IF_KEY_NODES.has(type) && attrs?.showIfKey) {
    attrs.showIfKey = remap(attrs.showIfKey);
  }

  // 4. Button text / url variables
  if (type === 'button') {
    if (attrs?.isTextVariable && attrs?.text) {
      attrs.text = remap(attrs.text);
    }
    if (attrs?.isUrlVariable && attrs?.url) {
      attrs.url = remap(attrs.url);
    }
  }

  // 5. Image / logo / inlineImage src and externalLink variables
  if (type === 'image' || type === 'logo' || type === 'inlineImage') {
    if (attrs?.isSrcVariable && attrs?.src) {
      attrs.src = remap(attrs.src);
    }
    if (attrs?.isExternalLinkVariable && attrs?.externalLink) {
      attrs.externalLink = remap(attrs.externalLink);
    }
  }

  // 6. Link marks with variable URLs
  if (marks) {
    for (const mark of marks) {
      if (
        mark.type === 'link' &&
        mark.attrs?.isUrlVariable &&
        mark.attrs?.href
      ) {
        mark.attrs.href = remap(mark.attrs.href);
      }
    }
  }

  // 7. Recurse into children
  if (content) {
    for (const child of content) {
      rewriteNode(child, mapping);
    }
  }
}
