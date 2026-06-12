import type { Editor } from '@tiptap/core';
import type { Node as ProseMirrorNode, ResolvedPos } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';

/**
 * Walk up the ancestor chain from a resolved position and return the
 * nearest node whose `isProtected` attribute is truthy, or `null`.
 */
export function findProtectedAncestor(
  $pos: ResolvedPos
): ProseMirrorNode | null {
  for (let depth = $pos.depth; depth >= 0; depth--) {
    const node = $pos.node(depth);
    if (node.attrs?.isProtected) {
      return node;
    }
  }
  return null;
}

/**
 * Check whether a specific ProseMirror node (or any of its ancestors at the
 * given position) is protected.
 */
export function isNodeProtected(node: ProseMirrorNode): boolean {
  return !!node.attrs?.isProtected;
}

/**
 * Returns `true` when the editor's current selection is inside or on a
 * protected node.  Used by bubble menus to decide whether to show.
 */
export function isProtectedNodeActive(editor: Editor): boolean {
  const { selection } = editor.state;
  const { $from } = selection;

  // Check ancestor chain at cursor / selection start
  if (findProtectedAncestor($from)) {
    return true;
  }

  // Check the node directly at the position (atom nodes)
  const nodeAtPos = editor.state.doc.nodeAt($from.pos);
  if (nodeAtPos?.attrs?.isProtected) {
    return true;
  }

  // Check NodeSelection (e.g. when the user clicked to select a block)
  if (selection instanceof NodeSelection) {
    if (selection.node.attrs?.isProtected) {
      return true;
    }
  }

  return false;
}
