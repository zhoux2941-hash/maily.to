/**
 * Variable namespace rewriting for Maily snippets.
 *
 * When a snippet (a saved document fragment) is inserted into a target template,
 * its external variables may collide with variables already present in the
 * target. The strategy is "namespace only on conflict": names that do not
 * collide are reused as-is, and colliding names are rewritten to
 * `<snippet-slug>__<name>` (with a numeric suffix on the slug if that namespace
 * is already taken in the target).
 *
 * Rewriting happens once, on the document JSON, at insert time. Because render,
 * the derived schema, the validation panel, and import/export all operate on the
 * same document, they automatically agree on the resulting names.
 */

import {
  extractVariableSchema,
  type MailyJSONNode,
  type VariableSchema,
} from './variable-schema';

export const NAMESPACE_SEPARATOR = '__';

export type NamespaceRename = { from: string; to: string };

export type NamespaceResult<T extends MailyJSONNode = MailyJSONNode> = {
  /** The rewritten document fragment, ready to insert. */
  doc: T;
  /** The namespace token used for renamed variables (e.g. `welcome`). */
  namespace: string;
  /** Names kept unchanged because they did not collide with the target. */
  reused: string[];
  /** Names that were rewritten to avoid a collision. */
  renamed: NamespaceRename[];
  /**
   * Names that collide but could not be safely rewritten because they appear in
   * a place with no explicit variable flag (a link `href` or image `src` whose
   * value is a bare variable name). These are left untouched and surfaced so the
   * user can resolve them manually.
   */
  unrewritable: string[];
};

/** Slugify a snippet name into a safe namespace token. */
export function slugifyNamespace(name: string): string {
  const slug = (name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'snippet';
}

/**
 * Choose a namespace token that does not clash with names already using it in
 * the target. If `welcome__*` is taken, try `welcome2`, `welcome3`, …
 */
function resolveNamespace(base: string, targetNames: Set<string>): string {
  const isTaken = (ns: string) => {
    const prefix = `${ns}${NAMESPACE_SEPARATOR}`;
    for (const name of targetNames) {
      if (name.startsWith(prefix)) {
        return true;
      }
    }
    return false;
  };

  if (!isTaken(base)) {
    return base;
  }

  let suffix = 2;
  while (isTaken(`${base}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${suffix}`;
}

/**
 * Build the rename map for a snippet's external variables against a target.
 *
 * @returns The conflict renames, the reused (non-colliding) names, and the
 *          chosen namespace token.
 */
export function buildNamespaceRenameMap(input: {
  schema: VariableSchema;
  targetNames: Set<string>;
  snippetName: string;
}): { renames: Map<string, string>; reused: string[]; namespace: string } {
  const { schema, targetNames, snippetName } = input;
  const namespace = resolveNamespace(slugifyNamespace(snippetName), targetNames);

  const renames = new Map<string, string>();
  const reused: string[] = [];
  // Names already occupied in the result (target names + everything we assign),
  // so a rename never collides with a reused name or a prior rename.
  const occupied = new Set(targetNames);

  for (const entry of schema.variables) {
    const name = entry.name;
    if (!targetNames.has(name)) {
      reused.push(name);
      occupied.add(name);
      continue;
    }

    let candidate = `${namespace}${NAMESPACE_SEPARATOR}${name}`;
    let suffix = 2;
    while (occupied.has(candidate)) {
      candidate = `${namespace}${NAMESPACE_SEPARATOR}${name}${NAMESPACE_SEPARATOR}${suffix}`;
      suffix += 1;
    }
    renames.set(name, candidate);
    occupied.add(candidate);
  }

  return { renames, reused, namespace };
}

function stripProtocol(value: string): string {
  return value.replace(/^(https?:\/\/|mailto:|tel:)/i, '');
}

const URL_NODE_TYPES = new Set(['image', 'logo', 'inlineImage']);

function rewriteNode(
  node: MailyJSONNode,
  depth: number,
  renames: Map<string, string>,
  unrewritable: Set<string>
) {
  const attrs = node.attrs ?? {};

  if (depth === 0) {
    // showIfKey (any node, evaluated in this scope)
    if (typeof attrs.showIfKey === 'string' && renames.has(attrs.showIfKey)) {
      attrs.showIfKey = renames.get(attrs.showIfKey)!;
    }

    // Bare-name URL variables (no explicit flag) cannot be safely rewritten.
    for (const mark of node.marks ?? []) {
      const href = mark?.attrs?.href;
      if (typeof href === 'string' && renames.has(stripProtocol(href))) {
        unrewritable.add(stripProtocol(href));
      }
    }
    if (node.type && URL_NODE_TYPES.has(node.type)) {
      const src = attrs.src;
      if (typeof src === 'string' && renames.has(stripProtocol(src))) {
        unrewritable.add(stripProtocol(src));
      }
    }
  }

  if (node.type === 'variable') {
    if (depth === 0 && typeof attrs.id === 'string' && renames.has(attrs.id)) {
      const next = renames.get(attrs.id)!;
      // Keep the display label in sync only when it mirrored the id.
      if (!attrs.label || attrs.label === attrs.id) {
        attrs.label = next;
      }
      attrs.id = next;
    }
  } else if (node.type === 'button') {
    if (depth === 0 && attrs.isTextVariable && renames.has(attrs.text)) {
      attrs.text = renames.get(attrs.text)!;
    }
    if (depth === 0 && attrs.isUrlVariable && renames.has(attrs.url)) {
      attrs.url = renames.get(attrs.url)!;
    }
  } else if (node.type === 'repeat' || node.type === 'for') {
    if (depth === 0 && typeof attrs.each === 'string' && renames.has(attrs.each)) {
      attrs.each = renames.get(attrs.each)!;
    }
    node.attrs = attrs;
    for (const child of node.content ?? []) {
      rewriteNode(child, depth + 1, renames, unrewritable);
    }
    return;
  }

  node.attrs = attrs;
  for (const child of node.content ?? []) {
    rewriteNode(child, depth, renames, unrewritable);
  }
}

/**
 * Apply a rename map to a snippet fragment. Operates on a deep clone, so the
 * input is never mutated. Only explicit, depth-0 variable surfaces are
 * rewritten; item-local (in-repeat) references are left untouched.
 */
export function applyNamespace<T extends MailyJSONNode>(
  node: T,
  renames: Map<string, string>
): { doc: T; unrewritable: string[] } {
  const clone = JSON.parse(JSON.stringify(node)) as T;
  const unrewritable = new Set<string>();
  rewriteNode(clone, 0, renames, unrewritable);
  return { doc: clone, unrewritable: Array.from(unrewritable) };
}

/**
 * High-level helper: namespace a snippet against a target template.
 *
 * Falls back to deriving the schema from the fragment when none is supplied
 * (e.g. a legacy snippet saved before schema metadata existed).
 */
export function namespaceSnippet<T extends MailyJSONNode>(input: {
  snippetDoc: T;
  snippetName: string;
  targetNames: Set<string>;
  schema?: VariableSchema;
}): NamespaceResult<T> {
  const { snippetDoc, snippetName, targetNames } = input;
  const schema = input.schema ?? extractVariableSchema(snippetDoc);

  const { renames, reused, namespace } = buildNamespaceRenameMap({
    schema,
    targetNames,
    snippetName,
  });

  const { doc, unrewritable } = applyNamespace(snippetDoc, renames);

  return {
    doc,
    namespace,
    reused,
    renamed: Array.from(renames, ([from, to]) => ({ from, to })),
    unrewritable,
  };
}
