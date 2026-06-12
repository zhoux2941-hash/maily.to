import { Editor, Extension } from '@tiptap/core';
import type { JSONContent } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import {
  countBlockTypes,
  type BlockPolicy,
  type PolicyDocNode,
} from '@maily-to/shared';

export type BlockPolicyOptions = {
  /** The template-level block policy to enforce. */
  policy: BlockPolicy;
};

export type BlockPolicyStorage = {
  policy: BlockPolicy;
};

/**
 * Transaction meta flag. When set to `true` on a transaction, the block-policy
 * enforcement plugin will not reject it. Used to load/replace an entire
 * document (e.g. opening a saved template) even when it does not conform — the
 * non-conformance is surfaced by QA/publish validation instead of silently
 * dropping content.
 */
export const BLOCK_POLICY_BYPASS = 'blockPolicyBypass';

/**
 * Read the active block policy from an editor instance. Available to any layer
 * that has the editor (slash menu, turn-into menu, QA hook).
 */
export function getBlockPolicy(editor?: Editor | null): BlockPolicy {
  const storage = editor?.storage?.blockPolicy as
    | BlockPolicyStorage
    | undefined;
  return storage?.policy ?? {};
}

/**
 * Replace the whole document, bypassing block-policy enforcement so a
 * non-conforming template can be loaded (and then flagged by QA) without being
 * gutted. Use this instead of `editor.commands.setContent` for runtime loads.
 */
export function loadContentWithPolicy(
  editor: Editor,
  content: JSONContent | string,
  emitUpdate = false
): boolean {
  return editor
    .chain()
    .command(({ tr }) => {
      tr.setMeta(BLOCK_POLICY_BYPASS, true);
      return true;
    })
    .setContent(content, emitUpdate)
    .run();
}

/**
 * Enforces a template's block policy at the document-structure layer.
 *
 * This is the single chokepoint that all content-mutating paths flow through
 * (slash command, paste, snippet/fragment insertion, turn-into, drag & drop):
 * any transaction that would *introduce* a disabled block, or push a
 * once-only block past a single occurrence, is rejected wholesale.
 *
 * The rule is a delta (compare counts before vs. after the transaction) so it
 * only blocks *new* violations — it never force-deletes blocks that already
 * exist, which means editing around a pre-existing (e.g. imported) violation
 * still works and unrelated edits are never blocked.
 */
export const BlockPolicyExtension = Extension.create<
  BlockPolicyOptions,
  BlockPolicyStorage
>({
  name: 'blockPolicy',

  addOptions() {
    return {
      policy: {},
    };
  },

  addStorage() {
    return {
      policy: this.options.policy ?? {},
    };
  },

  addProseMirrorPlugins() {
    const getPolicy = (): BlockPolicy => this.storage.policy ?? {};

    return [
      new Plugin({
        key: new PluginKey('blockPolicy'),
        filterTransaction: (tr, state) => {
          // Selection-only / no-op transactions can never add a block.
          if (!tr.docChanged) {
            return true;
          }

          // Explicit whole-document loads opt out of enforcement.
          if (tr.getMeta(BLOCK_POLICY_BYPASS)) {
            return true;
          }

          const policy = getPolicy();
          const disabled = policy.disabled ?? [];
          const once = policy.once ?? [];
          if (disabled.length === 0 && once.length === 0) {
            return true;
          }

          const before = countBlockTypes(
            state.doc.toJSON() as PolicyDocNode
          );
          const after = countBlockTypes(tr.doc.toJSON() as PolicyDocNode);

          // Reject if a disabled block was newly added.
          for (const type of disabled) {
            if ((after[type] ?? 0) > (before[type] ?? 0)) {
              return false;
            }
          }

          // Reject if a once-only block was pushed past its single allowance.
          // `Math.max(before, 1)` keeps unrelated edits valid when a document
          // already exceeds the limit (we never worsen, but never block more).
          for (const type of once) {
            const limit = Math.max(before[type] ?? 0, 1);
            if ((after[type] ?? 0) > limit) {
              return false;
            }
          }

          return true;
        },
      }),
    ];
  },
});
