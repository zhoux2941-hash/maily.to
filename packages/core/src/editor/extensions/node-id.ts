import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { v4 as uuidv4 } from 'uuid';
import { NODE_ID_TYPES } from '@/editor/utils/node-id-attribute';

export const NodeIdPluginKey = new PluginKey('nodeId');

/**
 * ProseMirror extension that ensures every eligible node has a stable `nodeId`.
 *
 * Uses `appendTransaction` — fires after every editor transaction so any node
 * inserted by slash command, paste, drag, collaborative edit, or undo gets an
 * ID automatically if it lacks one.
 */
export const NodeIdExtension = Extension.create({
  name: 'nodeId',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: NodeIdPluginKey,
        appendTransaction(_transactions, _oldState, newState) {
          const tr = newState.tr;
          let modified = false;

          newState.doc.descendants((node, pos) => {
            if (NODE_ID_TYPES.has(node.type.name) && !node.attrs.nodeId) {
              tr.setNodeAttribute(pos, 'nodeId', uuidv4().slice(0, 12));
              modified = true;
            }
          });

          return modified ? tr : null;
        },
      }),
    ];
  },
});
