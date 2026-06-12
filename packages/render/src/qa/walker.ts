import type { JSONContent } from '@tiptap/core';

export type WalkVisitor = (
  node: JSONContent,
  parent: JSONContent | null,
  path: string
) => void;

/**
 * Recursively walks every node in a TipTap JSONContent tree,
 * calling the visitor for each node with its parent reference and path.
 *
 * @param root - The root JSONContent node (typically `type: "doc"`)
 * @param visitor - Callback invoked for every node (including root)
 *
 * @example
 * ```ts
 * walkJSONContent(content, (node, parent, path) => {
 *   if (node.type === 'image' && !node.attrs?.alt) {
 *     violations.push({ message: 'Image missing alt', path });
 *   }
 * });
 * ```
 */
export function walkJSONContent(
  root: JSONContent,
  visitor: WalkVisitor
): void {
  function walk(
    node: JSONContent,
    parent: JSONContent | null,
    path: string
  ): void {
    visitor(node, parent, path);

    const children = node.content;
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i++) {
        const childPath = path ? `${path}.content.${i}` : `content.${i}`;
        walk(children[i], node, childPath);
      }
    }
  }

  walk(root, null, '');
}

/**
 * Collects all nodes matching a predicate.
 */
export function findNodes(
  root: JSONContent,
  predicate: (node: JSONContent) => boolean
): Array<{ node: JSONContent; path: string }> {
  const results: Array<{ node: JSONContent; path: string }> = [];

  walkJSONContent(root, (node, _parent, path) => {
    if (predicate(node)) {
      results.push({ node, path });
    }
  });

  return results;
}

/**
 * Checks whether at least one node matches the predicate.
 */
export function hasNode(
  root: JSONContent,
  predicate: (node: JSONContent) => boolean
): boolean {
  let found = false;

  walkJSONContent(root, (node) => {
    if (!found && predicate(node)) {
      found = true;
    }
  });

  return found;
}
