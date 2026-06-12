import type { JSONContent } from '@tiptap/core';

export interface WalkEntry {
  node: JSONContent;
  /** Index path of this node within the document tree. */
  path: number[];
  parent?: JSONContent;
}

/**
 * Depth-first walk over a TipTap `JSONContent` tree, visiting every node
 * (including the root). Mirrors the traversal used by `Maily.getAllLinks`
 * in `packages/render/src/maily.tsx`.
 */
export function walkNodes(
  content: JSONContent,
  visitor: (entry: WalkEntry) => void
): void {
  const visit = (
    node: JSONContent,
    path: number[],
    parent: JSONContent | undefined
  ): void => {
    visitor({ node, path, parent });
    const children = node.content;
    if (!children) {
      return;
    }
    children.forEach((child, index) => {
      visit(child, [...path, index], node);
    });
  };

  visit(content, [], undefined);
}

/** Concatenate the text content of a node and its descendants. */
export function textContent(node: JSONContent): string {
  let text = node.text ?? '';
  for (const child of node.content ?? []) {
    text += textContent(child);
  }
  return text;
}

/** Strip a leading http(s):// from a string (matches renderer behavior). */
export function stripProtocol(value: string): string {
  return value.replace(/^https?:\/\//, '');
}
