import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import {
  MAILY_ID_ATTR,
  MAILY_ID_DATA_ATTR,
  MAILY_ID_NODE_TYPES,
  generateNodeId,
} from '@maily-to/shared';
import { LocateHighlightPlugin } from '../utils/locate-node';

const targetTypes = new Set<string>(MAILY_ID_NODE_TYPES);

/**
 * NodeIdentity gives every locatable node a stable `mailyId`.
 *
 * - As a **global attribute** it (de)serializes `data-maily-id` for HTML
 *   import/export and, more importantly, flows through `editor.getJSON()` so the
 *   id reaches the server with the rest of the document.
 * - An **appendTransaction** plugin back-fills ids on nodes that are created,
 *   pasted, or split while editing (and de-duplicates the rare clash), mirroring
 *   TipTap's UniqueID pattern. These id assignments are kept out of the undo
 *   history.
 * - It also registers {@link LocateHighlightPlugin} so the editor can pulse a
 *   node when the user navigates to an issue.
 */
export const NodeIdentity = Extension.create({
  name: 'nodeIdentity',

  addGlobalAttributes() {
    return [
      {
        types: [...MAILY_ID_NODE_TYPES],
        attributes: {
          [MAILY_ID_ATTR]: {
            default: null,
            keepOnSplit: false,
            parseHTML: (element) => element.getAttribute(MAILY_ID_DATA_ATTR),
            renderHTML: (attributes) => {
              const id = attributes[MAILY_ID_ATTR];
              if (!id) {
                return {};
              }
              return { [MAILY_ID_DATA_ATTR]: id };
            },
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('nodeIdentity'),
        appendTransaction: (transactions, _oldState, newState) => {
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged) {
            return null;
          }

          const tr = newState.tr;
          const seen = new Set<string>();
          let modified = false;

          newState.doc.descendants((node, pos) => {
            if (!targetTypes.has(node.type.name)) {
              return;
            }

            const current = node.attrs?.[MAILY_ID_ATTR] as string | null;
            if (!current || seen.has(current)) {
              const id = generateNodeId();
              seen.add(id);
              tr.setNodeMarkup(pos, undefined, {
                ...node.attrs,
                [MAILY_ID_ATTR]: id,
              });
              modified = true;
            } else {
              seen.add(current);
            }
          });

          if (!modified) {
            return null;
          }

          // ids are infrastructure, not a user edit — keep them out of undo
          tr.setMeta('addToHistory', false);
          return tr;
        },
      }),
      LocateHighlightPlugin,
    ];
  },
});
