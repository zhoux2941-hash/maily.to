import { Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { MAILY_ID_ATTR, type MailyNodeLocation } from '@maily-to/shared';

/**
 * Plugin key for the transient "locate" highlight. The decoration is driven
 * entirely by transaction meta (set/clear) so it never persists in the document
 * and never ends up in undo history.
 */
export const locateHighlightPluginKey = new PluginKey<DecorationSet>(
  'mailyLocateHighlight'
);

type LocateHighlightMeta =
  | { type: 'set'; from: number; to: number }
  | { type: 'clear' };

/**
 * Draws a single transient node decoration used to pulse-highlight the node a
 * user navigated to from an issue. Registered by {@link NodeIdentity} so it is
 * active whenever the maily kit is in use; {@link focusMailyNode} drives it.
 */
export const LocateHighlightPlugin = new Plugin<DecorationSet>({
  key: locateHighlightPluginKey,
  state: {
    init: () => DecorationSet.empty,
    apply: (tr, value) => {
      const meta = tr.getMeta(locateHighlightPluginKey) as
        | LocateHighlightMeta
        | undefined;

      if (meta?.type === 'clear') {
        return DecorationSet.empty;
      }

      if (meta?.type === 'set') {
        return DecorationSet.create(tr.doc, [
          Decoration.node(meta.from, meta.to, {
            class: 'mly-locate-highlight',
          }),
        ]);
      }

      // keep any existing decoration aligned as the document changes
      return value.map(tr.mapping, tr.doc);
    },
  },
  props: {
    decorations(state) {
      return locateHighlightPluginKey.getState(state);
    },
  },
});

/**
 * Find the document position (the position *before* the node) of the node whose
 * `mailyId` matches, or `null` if none is found.
 */
export function findNodePosById(editor: Editor, mailyId: string): number | null {
  let found: number | null = null;

  editor.state.doc.descendants((node, pos) => {
    if (found !== null) {
      return false;
    }
    if (node.attrs?.[MAILY_ID_ATTR] === mailyId) {
      found = pos;
      return false;
    }
    return undefined;
  });

  return found;
}

/**
 * Resolve a positional `path` (child indices from the document root, the same
 * convention the render walk emits) to a document position. This is the
 * fallback used to locate nodes in templates created before `mailyId` existed.
 */
export function findNodePosByPath(
  editor: Editor,
  path: number[]
): number | null {
  if (!path || path.length === 0) {
    return null;
  }

  let node = editor.state.doc;
  // Position where the current node's content begins. The doc root's content
  // begins at 0; every deeper node's content begins one token after its own
  // position (to skip the opening token).
  let contentStart = 0;

  for (let depth = 0; depth < path.length; depth++) {
    const index = path[depth];
    if (index == null || index < 0 || index >= node.childCount) {
      return null;
    }

    let childPos = contentStart;
    for (let i = 0; i < index; i++) {
      childPos += node.child(i).nodeSize;
    }

    if (depth === path.length - 1) {
      return childPos;
    }

    node = node.child(index);
    contentStart = childPos + 1;
  }

  return null;
}

/**
 * Select, scroll to, and briefly pulse-highlight the node a {@link
 * MailyNodeLocation} points at. Prefers the stable `nodeId`; falls back to the
 * positional `path`. Returns `false` when the node can no longer be found (for
 * example it was deleted after the issue was reported).
 */
export function focusMailyNode(
  editor: Editor,
  location: MailyNodeLocation
): boolean {
  if (!editor || editor.isDestroyed || !location) {
    return false;
  }

  let pos: number | null = null;
  if (location.nodeId) {
    pos = findNodePosById(editor, location.nodeId);
  }
  if (pos === null && location.path?.length) {
    pos = findNodePosByPath(editor, location.path);
  }
  if (pos === null) {
    return false;
  }

  const node = editor.state.doc.nodeAt(pos);
  if (!node) {
    return false;
  }

  editor.chain().setNodeSelection(pos).scrollIntoView().focus().run();

  const from = pos;
  const to = pos + node.nodeSize;
  const { view } = editor;
  view.dispatch(
    view.state.tr.setMeta(locateHighlightPluginKey, { type: 'set', from, to })
  );

  window.setTimeout(() => {
    if (editor.isDestroyed) {
      return;
    }
    const { view: liveView } = editor;
    liveView.dispatch(
      liveView.state.tr.setMeta(locateHighlightPluginKey, { type: 'clear' })
    );
  }, 1500);

  return true;
}
