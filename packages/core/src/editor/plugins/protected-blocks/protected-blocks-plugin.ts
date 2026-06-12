import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import type { Step } from '@tiptap/pm/transform';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const ProtectedBlocksPluginKey = new PluginKey('protectedBlocks');

/** Meta key — when truthy on a transaction the filter is bypassed. */
export const PROTECTED_BLOCKS_BYPASS = 'protectedBlocksBypass';

// ---------------------------------------------------------------------------
// Step inspection helpers
// ---------------------------------------------------------------------------

/**
 * Check whether a position sits inside (or on) a protected node.
 */
function posTouchesProtected(
  pos: number,
  doc: ProseMirrorNode
): boolean {
  if (pos < 0 || pos > doc.content.size) return false;

  const $pos = doc.resolve(pos);

  // Walk ancestors
  for (let depth = $pos.depth; depth >= 0; depth--) {
    const node = $pos.node(depth);
    if (node.attrs?.isProtected) {
      return true;
    }
  }

  // Check the node directly at the position (atom nodes like image, spacer)
  const nodeAtPos = doc.nodeAt(pos);
  if (nodeAtPos?.attrs?.isProtected) {
    return true;
  }

  return false;
}

/**
 * Returns `true` when a ProseMirror step would modify content that belongs to
 * (or is inside) a protected node.
 *
 * Covers ReplaceStep, ReplaceAroundStep, AddMarkStep, RemoveMarkStep by
 * inspecting their `from` / `to` properties.
 */
function stepTouchesProtected(step: Step, doc: ProseMirrorNode): boolean {
  const stepAny = step as any;
  const from: number | undefined = stepAny.from;
  const to: number | undefined = stepAny.to;

  if (from === undefined) {
    // If we can't determine the range, let it through (fail-open for unknown
    // step types — safer than breaking unrelated functionality).
    return false;
  }

  if (posTouchesProtected(from, doc)) return true;
  if (to !== undefined && to !== from && posTouchesProtected(to, doc)) {
    return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export function createProtectedBlocksPlugin() {
  return new Plugin({
    key: ProtectedBlocksPluginKey,

    filterTransaction(tr, state: EditorState) {
      // 1. Transactions that don't change the document (selection, meta-only) → allow
      if (!tr.docChanged) return true;

      // 2. Explicit bypass (toggle protection, internal commands) → allow
      if (tr.getMeta(PROTECTED_BLOCKS_BYPASS)) return true;

      // 3. Check every step against the *old* document
      const doc = state.doc;
      for (const step of tr.steps) {
        if (stepTouchesProtected(step, doc)) {
          return false;
        }
      }

      return true;
    },

    props: {
      decorations(state: EditorState) {
        const decorations: Decoration[] = [];

        state.doc.descendants((node, pos) => {
          if (node.attrs?.isProtected) {
            decorations.push(
              Decoration.node(pos, pos + node.nodeSize, {
                class: 'mly-protected-block',
                'data-protected': 'true',
              })
            );
          }
        });

        return DecorationSet.create(state.doc, decorations);
      },
    },
  });
}
