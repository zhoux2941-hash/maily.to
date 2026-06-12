import { Extension } from '@tiptap/core';
import {
  EditorState,
  Plugin,
  PluginKey,
  Transaction,
} from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  AddMarkStep,
  AttrStep,
  RemoveMarkStep,
  ReplaceAroundStep,
  ReplaceStep,
  Step,
} from '@tiptap/pm/transform';
import type { Fragment, Node as ProseMirrorNode } from '@tiptap/pm/model';

/**
 * Transactions carrying this meta key bypass the protection filter. It is set by
 * the `setProtectedAt`/`toggleProtectedAt` commands (so protection can be turned
 * off again on an already-protected node) and can be set by the host when it
 * establishes a new document state programmatically (e.g. importing content or
 * restoring a previous version) without granting full edit capability.
 */
export const PROTECTION_BYPASS_META = 'maily-protection-bypass';

export const protectionPluginKey = new PluginKey('maily-protection');

/**
 * Block-level node types that can be marked as `protected`. Protecting a
 * container (section/columns/repeat) protects everything inside it because the
 * protected range spans the whole subtree.
 */
export const DEFAULT_PROTECTED_TYPES = [
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  'horizontalRule',
  'image',
  'logo',
  'button',
  'spacer',
  'section',
  'columns',
  'column',
  'repeat',
  'footer',
  'linkCard',
  'htmlCodeBlock',
] as const;

export type ProtectionOptions = {
  /**
   * When true the protection filter is disabled for this editor instance and the
   * lock/unlock commands are allowed — i.e. the user is privileged and may edit
   * and toggle protected blocks. Defaults to false (normal editors are locked
   * out of protected content).
   */
  canManageProtected: boolean;
  /** Node type names that are allowed to carry the `protected` attribute. */
  types: string[];
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    protection: {
      /** Set the `protected` attribute on the node at `pos` (requires capability). */
      setProtectedAt: (pos: number, value: boolean) => ReturnType;
      /** Toggle the `protected` attribute on the node at `pos` (requires capability). */
      toggleProtectedAt: (pos: number) => ReturnType;
    };
  }
}

type Range = [number, number];

/** Collect [from, to] ranges of every protected node in `doc` (subtrees included). */
function getProtectedRanges(doc: ProseMirrorNode): Range[] {
  const ranges: Range[] = [];
  doc.descendants((node, pos) => {
    if (node.attrs?.protected) {
      ranges.push([pos, pos + node.nodeSize]);
      // The whole subtree is covered by this range; no need to descend further.
      return false;
    }
    return true;
  });
  return ranges;
}

/** Does a fragment contain any node flagged as protected? */
function fragmentHasProtected(fragment: Fragment): boolean {
  let found = false;
  fragment.descendants((node) => {
    if (node.attrs?.protected) {
      found = true;
      return false;
    }
    return true;
  });
  return found;
}

/**
 * Returns true when `tr` would modify a protected region of the old document and
 * therefore must be rejected. Handles every kind of step independently because
 * mark and attribute steps have empty position maps and would otherwise slip
 * through a naive map-overlap check.
 */
function transactionTouchesProtected(
  tr: Transaction,
  ranges: Range[]
): boolean {
  // `from < b && to > a` treats inserts exactly at a node boundary as outside the
  // protected range (so a sibling can be inserted right before/after a protected
  // block), while any strictly-interior position is inside.
  const overlaps = (from: number, to: number) =>
    ranges.some(([a, b]) => from < b && to > a);

  for (const step of tr.steps as Step[]) {
    if (step instanceof ReplaceStep || step instanceof ReplaceAroundStep) {
      // Reject edits/deletes/moves/turn-into/paste that touch a protected range.
      let bad = false;
      step.getMap().forEach((fromA, toA) => {
        if (overlaps(fromA, toA)) {
          bad = true;
        }
      });
      if (bad) {
        return true;
      }

      // Reject introducing brand-new protected content (paste/duplicate of a
      // protected block) — only a privileged user may create protected nodes.
      const slice = (step as ReplaceStep | ReplaceAroundStep).slice;
      if (slice && slice.content.size > 0 && fragmentHasProtected(slice.content)) {
        return true;
      }
    } else if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
      // Mark steps (links, bold, color, …) carry an empty position map.
      if (overlaps(step.from, step.to)) {
        return true;
      }
    } else if (typeof AttrStep !== 'undefined' && step instanceof AttrStep) {
      // setNodeAttribute (e.g. style/condition edits) — empty position map.
      if (overlaps(step.pos, step.pos + 1)) {
        return true;
      }
    }
  }

  return false;
}

function buildDecorations(
  doc: ProseMirrorNode,
  canManageProtected: boolean
): DecorationSet {
  const decorations: Decoration[] = [];
  // Privileged users still see the outline (so they know which blocks are
  // locked) but get a normal cursor; the `:not(.mly-protected-managed)` CSS
  // rule scopes `cursor: not-allowed` to non-privileged users only.
  const className = canManageProtected
    ? 'mly-protected mly-protected-managed'
    : 'mly-protected';
  for (const [from, to] of getProtectedRanges(doc)) {
    decorations.push(Decoration.node(from, to, { class: className }));
  }
  return DecorationSet.create(doc, decorations);
}

export const ProtectionExtension = Extension.create<ProtectionOptions>({
  name: 'protection',

  addOptions() {
    return {
      canManageProtected: false,
      types: [...DEFAULT_PROTECTED_TYPES],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          protected: {
            default: false,
            keepOnSplit: false,
            parseHTML: (element) =>
              element.getAttribute('data-protected') === 'true',
            renderHTML: (attributes) => {
              if (!attributes.protected) {
                return {};
              }
              return { 'data-protected': 'true' };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setProtectedAt:
        (pos, value) =>
        ({ tr, state, dispatch }) => {
          if (!this.options.canManageProtected) {
            return false;
          }
          const node = state.doc.nodeAt(pos);
          if (!node || !this.options.types.includes(node.type.name)) {
            return false;
          }
          if (dispatch) {
            tr.setNodeAttribute(pos, 'protected', value);
            tr.setMeta(PROTECTION_BYPASS_META, true);
          }
          return true;
        },

      toggleProtectedAt:
        (pos) =>
        ({ state, commands }) => {
          const node = state.doc.nodeAt(pos);
          if (!node) {
            return false;
          }
          return commands.setProtectedAt(pos, !node.attrs.protected);
        },
    };
  },

  addProseMirrorPlugins() {
    const { canManageProtected } = this.options;

    return [
      new Plugin({
        key: protectionPluginKey,
        filterTransaction: (tr: Transaction, state: EditorState) => {
          // Privileged users have full control; nothing is filtered.
          if (canManageProtected) {
            return true;
          }
          // Our own toggle commands and host-driven document restores opt out.
          if (tr.getMeta(PROTECTION_BYPASS_META)) {
            return true;
          }
          if (!tr.docChanged) {
            return true;
          }

          const ranges = getProtectedRanges(state.doc);
          if (ranges.length === 0) {
            return true;
          }

          // Returning false discards the transaction, leaving the doc unchanged.
          return !transactionTouchesProtected(tr, ranges);
        },
        props: {
          decorations: (state) =>
            buildDecorations(state.doc, canManageProtected),
        },
      }),
    ];
  },
});
