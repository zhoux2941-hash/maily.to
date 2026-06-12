/**
 * Error Location Protocol
 *
 * Shared types + helpers that let the render layer report *where* a template
 * failed (which block / repeat / condition / link) and let the editor locate
 * that node again. Kept dependency-free (no tiptap) so `core`, `render`, and
 * the web app can all import it without a circular dependency.
 */

/**
 * Global node attribute that carries a stable identity for a node.
 * This is distinct from the variable node's `attrs.id` (which is the variable
 * *name*). When the editor serializes via `editor.getJSON()` this flows to the
 * server automatically; the `data-maily-id` form only matters for HTML
 * import/export.
 */
export const MAILY_ID_ATTR = 'mailyId';
export const MAILY_ID_DATA_ATTR = 'data-maily-id';

/**
 * Node types that should carry a stable `mailyId`. These are the locatable,
 * block-ish (and the inline `variable`) nodes a user can act on.
 */
export const MAILY_ID_NODE_TYPES = [
  'section',
  'repeat',
  'columns',
  'column',
  'button',
  'image',
  'logo',
  'spacer',
  'paragraph',
  'heading',
  'footer',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'horizontalRule',
  'htmlCodeBlock',
  'linkCard',
  'inlineImage',
  'variable',
] as const;

export type MailyIdNodeType = (typeof MAILY_ID_NODE_TYPES)[number];

export type MailyIssueKind =
  | 'missing-variable'
  | 'missing-link-variable'
  | 'repeat-missing'
  | 'repeat-not-array'
  | 'invalid-link'
  | 'unsupported-node'
  | 'unsupported-mark'
  | 'condition-missing';

export type MailyIssueSeverity = 'error' | 'warning';

/**
 * Where an issue lives. `nodeId` (when present) is the most reliable anchor;
 * `path` is the positional fallback (child indices from the document root) for
 * templates created before ids existed; `breadcrumb` is a human-readable trail.
 */
export interface MailyNodeLocation {
  nodeId?: string;
  path: number[];
  breadcrumb: string;
  nodeType: string;
}

export interface MailyIssue {
  kind: MailyIssueKind;
  severity: MailyIssueSeverity;
  message: string;
  location: MailyNodeLocation;
  meta?: Record<string, any>;
}

export interface MailyValidationResult {
  ok: boolean;
  issues: MailyIssue[];
}

/**
 * Minimal structural shape of a tiptap-like JSON node. Defined here to avoid a
 * tiptap dependency in the shared package.
 */
export interface MailyJSONNode {
  type?: string;
  attrs?: Record<string, any>;
  content?: MailyJSONNode[];
  [key: string]: any;
}

/**
 * Generate a short, stable node id. Uses `crypto.randomUUID` when available
 * (browser + Node 19+) and falls back to `Math.random` so no new dependency is
 * introduced. 8 characters is enough to avoid collisions within a single
 * template; the editor de-duplicates on the rare clash.
 */
export function generateNodeId(): string {
  try {
    const c = (globalThis as any)?.crypto;
    if (c && typeof c.randomUUID === 'function') {
      return c.randomUUID().slice(0, 8);
    }
  } catch {
    // ignore and fall through to the Math.random fallback
  }

  return Math.random().toString(36).slice(2, 10);
}

/**
 * Back-fill `attrs.mailyId` on every locatable node that is missing one.
 * Mutates and returns the same object (mirrors `replaceDeprecatedNode` in core)
 * so old templates gain ids that persist on the next save.
 */
export function ensureNodeIds<T extends MailyJSONNode>(json: T): T {
  const targets = new Set<string>(MAILY_ID_NODE_TYPES);
  const stack: MailyJSONNode[] = [json];

  while (stack.length) {
    const node = stack.pop();
    if (!node) {
      continue;
    }

    if (node.type && targets.has(node.type)) {
      const attrs = node.attrs || (node.attrs = {});
      if (!attrs[MAILY_ID_ATTR]) {
        attrs[MAILY_ID_ATTR] = generateNodeId();
      }
    }

    if (node.content) {
      stack.push(...node.content);
    }
  }

  return json;
}

const NODE_LABELS: Record<string, string> = {
  doc: 'Document',
  section: 'Section',
  repeat: 'Repeat',
  columns: 'Columns',
  column: 'Column',
  button: 'Button',
  image: 'Image',
  logo: 'Logo',
  spacer: 'Spacer',
  paragraph: 'Paragraph',
  heading: 'Heading',
  footer: 'Footer',
  blockquote: 'Quote',
  bulletList: 'Bullet List',
  orderedList: 'Ordered List',
  listItem: 'List Item',
  horizontalRule: 'Divider',
  htmlCodeBlock: 'HTML',
  linkCard: 'Link Card',
  inlineImage: 'Inline Image',
  variable: 'Variable',
  text: 'Text',
};

/**
 * Human-readable label for a single node, including the key attribute that
 * makes it identifiable (repeat `each`, variable name, condition key, heading
 * level).
 */
export function nodeLabel(node: {
  type?: string;
  attrs?: Record<string, any>;
}): string {
  const type = node.type || 'node';
  const base = NODE_LABELS[type] || type;
  const attrs = node.attrs || {};

  if (type === 'repeat' && attrs.each) {
    return `${base}(${attrs.each})`;
  }
  if (type === 'variable' && attrs.id) {
    return `${base}(${attrs.id})`;
  }
  if (type === 'heading' && attrs.level) {
    return `${base} ${attrs.level}`;
  }
  if (attrs.showIfKey) {
    return `${base}[if ${attrs.showIfKey}]`;
  }

  return base;
}

/**
 * Build a `Section › Repeat(items) › Button` style trail from a node's
 * ancestors plus the node itself.
 */
export function buildBreadcrumb(
  ancestors: { type?: string; attrs?: Record<string, any> }[],
  node: { type?: string; attrs?: Record<string, any> }
): string {
  const parts = [...(ancestors || []).map(nodeLabel), nodeLabel(node)];
  return parts.join(' › ');
}
