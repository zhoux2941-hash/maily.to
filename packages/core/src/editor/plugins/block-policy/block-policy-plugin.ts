import type { BlockPolicy, JSONContentLike } from '@maily-to/shared';
import { filterContentByBlockPolicy } from '@maily-to/shared';
import { Extension } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { EditorView } from '@tiptap/pm/view';

export type BlockPolicyPluginOptions = {
  blockPolicy?: BlockPolicy;
};

/**
 * A TipTap extension that enforces block policy during paste operations.
 *
 * Uses ProseMirror's `transformPasted` hook to filter the pasted Slice,
 * stripping out nodes whose types are disabled or exceed unique limits
 * according to the template's block policy.
 */
export const BlockPolicyExtension = Extension.create<BlockPolicyPluginOptions>({
  name: 'blockPolicy',

  addOptions() {
    return {
      blockPolicy: undefined,
    };
  },

  addProseMirrorPlugins() {
    const blockPolicy = this.options.blockPolicy;

    return [
      new Plugin({
        key: new PluginKey('blockPolicyPaste'),
        props: {
          transformPasted(slice: Slice, view: EditorView): Slice {
            if (!blockPolicy) {
              return slice;
            }

            try {
              // Convert slice content to JSON
              const jsonContent: JSONContentLike[] = [];
              slice.content.forEach((node) => {
                jsonContent.push(node.toJSON() as JSONContentLike);
              });

              // Wrap in a doc-like structure for the filter
              const docJson: JSONContentLike = {
                type: 'doc',
                content: jsonContent,
              };

              // Run the policy filter
              const filtered = filterContentByBlockPolicy(docJson, blockPolicy);

              // Convert filtered JSON back to ProseMirror nodes
              const schema = view.state.schema;
              const filteredContent = filtered.content ?? [];

              const nodes = filteredContent
                .map((child) => {
                  try {
                    return schema.nodeFromJSON(child as any);
                  } catch {
                    // If a node can't be converted, skip it
                    return null;
                  }
                })
                .filter(Boolean);

              return new Slice(
                Fragment.fromArray(nodes),
                slice.openStart,
                slice.openEnd
              );
            } catch {
              // If anything fails, return the original slice unmodified
              return slice;
            }
          },
        },
      }),
    ];
  },
});
