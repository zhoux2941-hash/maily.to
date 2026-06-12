import { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export function isNodeProtected(node?: ProseMirrorNode | null): boolean {
  return !!node?.attrs?.protected;
}

/**
 * Whether the current selection sits inside (or directly on) a protected node.
 * Used to disable/hide editing affordances over protected content. Enforcement
 * is handled by the protection filterTransaction; this is for UX only.
 */
export function isSelectionProtected(editor: Editor): boolean {
  const { selection } = editor.state;
  const { $from } = selection;

  for (let depth = $from.depth; depth >= 0; depth--) {
    if (isNodeProtected($from.node(depth))) {
      return true;
    }
  }

  if (selection instanceof NodeSelection && isNodeProtected(selection.node)) {
    return true;
  }

  return false;
}
