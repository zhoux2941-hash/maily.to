import type { JSONContent } from '@tiptap/core';

/**
 * Separator used when namespacing variable names on insert. `__` is safe inside
 * `{{ }}` interpolation, inside URLs, and survives the renderer's link-protocol
 * stripping (see `removeLinkProtocol` in `@maily-to/render`).
 */
export const SNIPPET_NAMESPACE_SEPARATOR = '__';

/**
 * Mirrors the renderer's protocol strip. The renderer calls
 * `href.replace(/https?:\/\//, '')` before resolving a url-variable, so we strip
 * the leading protocol here to recover the bare variable name, namespace it, and
 * store it back bare (the renderer re-strips, so a bare name round-trips).
 */
const LINK_PROTOCOL_REGEX = /^https?:\/\//i;

type JSONNode = JSONContent;

/**
 * Called for every variable name found at a contract site. If it returns a
 * non-empty string, that value is written back to the node (used by the remap);
 * if it returns `undefined`/`void`, the node is left untouched (used by the
 * read-only extract/collect passes).
 */
type VariableVisitor = (name: string) => string | void;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * A node opens a new (item-relative) scope for its children when it is a loop.
 * `for` is a deprecated alias of `repeat` in the renderer, so it loops too.
 */
function isLoopNode(node: JSONNode): boolean {
  return node?.type === 'repeat' || node?.type === 'for';
}

/**
 * Read a string attribute, run it through the visitor, and (if the visitor
 * returns a non-empty string) write the result back. No-op for empty/missing
 * values, so optional attributes like `showIfKey` are handled safely.
 */
function visitAttr(
  attrs: Record<string, any> | undefined,
  key: string,
  visit: VariableVisitor
): void {
  if (!attrs) {
    return;
  }
  const value = attrs[key];
  if (!isNonEmptyString(value)) {
    return;
  }
  const next = visit(value);
  if (isNonEmptyString(next)) {
    attrs[key] = next;
  }
}

/**
 * Link marks store the variable name in `href`, possibly with a protocol
 * prefix. Strip it to the bare name, visit, and write the (bare) result back —
 * the renderer strips the protocol again before lookup, so this round-trips.
 */
function visitLinkHref(
  attrs: Record<string, any> | undefined,
  visit: VariableVisitor
): void {
  if (!attrs || attrs.isUrlVariable !== true) {
    return;
  }
  const href = attrs.href;
  if (!isNonEmptyString(href)) {
    return;
  }
  const bare = href.replace(LINK_PROTOCOL_REGEX, '');
  if (!isNonEmptyString(bare)) {
    return;
  }
  const next = visit(bare);
  if (isNonEmptyString(next)) {
    attrs.href = next;
  }
}

/**
 * The single source of truth for *where* variable names live in a Maily doc.
 *
 * Scope rule: a reference is **free** (eligible for namespacing) only when it is
 * not inside a `repeat`. A `repeat`'s own `each`/`showIfKey` are evaluated in the
 * parent scope, so they are free when the repeat itself is free. Everything
 * *inside* a loop is item-relative — its data comes from the (already
 * namespaced) collection — so it is left alone.
 *
 * @param respectScope when false, the scope gate is ignored and every site is
 *   visited regardless of loop nesting (used to collect all names for collision
 *   detection on the host template).
 */
function traverse(
  node: JSONNode | null | undefined,
  inLoop: boolean,
  respectScope: boolean,
  visit: VariableVisitor
): void {
  if (!node || typeof node !== 'object') {
    return;
  }

  const loop = isLoopNode(node);
  // A site is "active" (visited) when we are not gating by scope, or when the
  // node is not inside a loop.
  const active = respectScope ? !inLoop : true;

  if (active) {
    const attrs = node.attrs as Record<string, any> | undefined;

    // `showIfKey` may appear on any block (including a `repeat`, where it is
    // parent-scoped).
    visitAttr(attrs, 'showIfKey', visit);

    if (loop) {
      // The collection a `repeat` iterates is resolved in the parent scope.
      visitAttr(attrs, 'each', visit);
    }

    switch (node.type) {
      case 'variable':
        visitAttr(attrs, 'id', visit);
        break;
      case 'button':
        if (attrs?.isUrlVariable === true) {
          visitAttr(attrs, 'url', visit);
        }
        if (attrs?.isTextVariable === true) {
          visitAttr(attrs, 'text', visit);
        }
        break;
      case 'logo':
        if (attrs?.isSrcVariable === true) {
          visitAttr(attrs, 'src', visit);
        }
        break;
      case 'image':
      case 'inlineImage':
        if (attrs?.isSrcVariable === true) {
          visitAttr(attrs, 'src', visit);
        }
        if (attrs?.isExternalLinkVariable === true) {
          visitAttr(attrs, 'externalLink', visit);
        }
        break;
      default:
        break;
    }

    // Link marks (attached to text/variable nodes) can carry a url-variable.
    if (Array.isArray(node.marks)) {
      for (const mark of node.marks) {
        if (mark?.type === 'link') {
          visitLinkHref(mark.attrs as Record<string, any> | undefined, visit);
        }
      }
    }
  }

  // Children of a loop are item-relative.
  if (Array.isArray(node.content)) {
    const childInLoop = inLoop || loop;
    for (const child of node.content) {
      traverse(child, childInLoop, respectScope, visit);
    }
  }
}

function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function forEachRoot(
  content: JSONNode | JSONNode[],
  fn: (node: JSONNode) => void
): void {
  if (Array.isArray(content)) {
    content.forEach(fn);
  } else {
    fn(content);
  }
}

/**
 * Deep-clone `content` and namespace every **free** variable reference with
 * `namespace`, leaving item-relative (loop-internal) references untouched. The
 * input is never mutated. If `namespace` is empty the content is returned cloned
 * but unchanged.
 *
 * The result is a normal Maily document: the renderer/preview/send resolve the
 * (now namespaced) names against whatever values the caller supplies under those
 * keys — no renderer change is required.
 */
export function remapSnippetVariables<T extends JSONNode | JSONNode[]>(
  content: T,
  namespace: string
): T {
  const clone = deepClone(content);
  if (!isNonEmptyString(namespace)) {
    return clone;
  }

  const visit: VariableVisitor = (name) =>
    `${namespace}${SNIPPET_NAMESPACE_SEPARATOR}${name}`;

  forEachRoot(clone, (node) => traverse(node, false, true, visit));
  return clone;
}

/**
 * The free / top-level variable names a snippet declares (the ones that get
 * namespaced on insert). Read-only — does not mutate `content`.
 */
export function extractSnippetVariables(
  content: JSONNode | JSONNode[]
): string[] {
  const names = new Set<string>();
  const visit: VariableVisitor = (name) => {
    names.add(name);
  };
  forEachRoot(content, (node) => traverse(node, false, true, visit));
  return [...names].sort();
}

/**
 * Every variable name used anywhere in `doc` — free *and* loop-internal, across
 * all contract sites. Used against the host template to detect which names are
 * already taken so a fresh namespace can be chosen. Read-only.
 */
export function collectVariableNames(doc: JSONNode | JSONNode[]): Set<string> {
  const names = new Set<string>();
  const visit: VariableVisitor = (name) => {
    names.add(name);
  };
  forEachRoot(doc, (node) => traverse(node, false, false, visit));
  return names;
}

function slugifyNamespace(name: string): string {
  const slug = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
  return slug.length > 0 ? slug : 'snippet';
}

/**
 * Compute a namespace prefix derived from `name` that does not collide with any
 * name already present in the host template. A candidate collides if it equals
 * an existing name or if some existing name is itself prefixed by
 * `candidate__` (which would make our namespaced names ambiguous). The suffix is
 * bumped (`coupon`, `coupon1`, `coupon2`, …) until a free candidate is found.
 */
export function generateNamespace(
  name: string,
  existing: Set<string>
): string {
  const base = slugifyNamespace(name);
  const existingNames = [...existing];

  const isTaken = (candidate: string): boolean => {
    if (existing.has(candidate)) {
      return true;
    }
    const prefix = `${candidate}${SNIPPET_NAMESPACE_SEPARATOR}`;
    return existingNames.some((n) => n.startsWith(prefix));
  };

  if (!isTaken(base)) {
    return base;
  }

  let suffix = 1;
  while (isTaken(`${base}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${suffix}`;
}
