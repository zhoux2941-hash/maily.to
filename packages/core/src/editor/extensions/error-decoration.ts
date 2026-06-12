import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { TemplateError } from '@maily-to/shared';

export const ErrorDecorationPluginKey = new PluginKey('errorDecoration');

/**
 * Resolves an array-index path (e.g. [0, 2, 1]) to a ProseMirror position.
 * Returns null if the path is invalid for the given document.
 */
function resolvePathToPos(doc: any, path: number[]): number | null {
  let pos = 0;
  let current = doc;

  for (let i = 0; i < path.length; i++) {
    const index = path[i];
    if (index >= current.childCount) return null;
    if (i > 0) pos += 1; // opening tag of container
    for (let j = 0; j < index; j++) {
      pos += current.child(j).nodeSize;
    }
    current = current.child(index);
  }

  return pos;
}

/**
 * ProseMirror extension that decorates nodes matching TemplateError locations
 * with CSS classes for visual highlighting.
 *
 * Uses `nodeId` when available (preferred), falls back to `path`-based
 * resolution for legacy templates.
 */
export const ErrorDecorationExtension = Extension.create<{
  errors: TemplateError[];
}>({
  name: 'errorDecoration',

  addOptions() {
    return { errors: [] };
  },

  addProseMirrorPlugins() {
    const extension = this;

    return [
      new Plugin({
        key: ErrorDecorationPluginKey,
        props: {
          decorations(state) {
            const errors = extension.options.errors;
            if (!errors?.length) return DecorationSet.empty;

            const decorations: Decoration[] = [];

            // Build nodeId → pos map for fast lookup
            const nodeIdToPos = new Map<string, number>();
            state.doc.descendants((node, pos) => {
              if (node.attrs?.nodeId) {
                nodeIdToPos.set(node.attrs.nodeId, pos);
              }
            });

            for (const error of errors) {
              let targetPos: number | null = null;

              // Strategy 1: find by nodeId (preferred)
              if (error.location.nodeId) {
                targetPos = nodeIdToPos.get(error.location.nodeId) ?? null;
              }

              // Strategy 2: fallback by path
              if (targetPos === null && error.location.path.length > 0) {
                targetPos = resolvePathToPos(state.doc, error.location.path);
              }

              if (targetPos !== null) {
                const node = state.doc.nodeAt(targetPos);
                if (node) {
                  decorations.push(
                    Decoration.node(targetPos, targetPos + node.nodeSize, {
                      class: `mly-error-decoration mly-error-${error.severity}`,
                      'data-error-code': error.code,
                      'data-error-message': error.message,
                      'data-node-id': error.location.nodeId || '',
                    })
                  );
                }
              }
            }

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
