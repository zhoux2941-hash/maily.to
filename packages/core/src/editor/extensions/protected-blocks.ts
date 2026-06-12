import { Extension } from '@tiptap/core';
import {
  createProtectedBlocksPlugin,
  PROTECTED_BLOCKS_BYPASS,
} from '@/editor/plugins/protected-blocks/protected-blocks-plugin';

// ---------------------------------------------------------------------------
// Block types that should receive the `isProtected` global attribute.
// ---------------------------------------------------------------------------

const PROTECTED_TYPES = [
  'section',
  'columns',
  'column',
  'repeat',
  'paragraph',
  'heading',
  'footer',
  'spacer',
  'button',
  'image',
  'logo',
  'linkCard',
  'htmlCodeBlock',
  'horizontalRule',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
];

// ---------------------------------------------------------------------------
// Command type augmentation
// ---------------------------------------------------------------------------

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    protectedBlocks: {
      /** Toggle protection on the block at the current selection. */
      toggleBlockProtection: () => ReturnType;
      /** Protect the block at the current selection. */
      protectBlock: () => ReturnType;
      /** Unprotect the block at the current selection. */
      unprotectBlock: () => ReturnType;
    };
  }
}

// ---------------------------------------------------------------------------
// Helper — find the nearest block-level node at the current selection
// ---------------------------------------------------------------------------

function findBlockAtSelection(editor: any): { pos: number; isProtected: boolean } | null {
  const { selection } = editor.state;
  const { $from } = selection;

  for (let depth = $from.depth; depth >= 0; depth--) {
    const node = $from.node(depth);
    if (
      node.type.spec.group?.includes('block') ||
      ['columns', 'column', 'repeat'].includes(node.type.name)
    ) {
      return {
        pos: $from.before(depth),
        isProtected: !!node.attrs.isProtected,
      };
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Extension
// ---------------------------------------------------------------------------

export const ProtectedBlocksExtension = Extension.create({
  name: 'protectedBlocks',

  addGlobalAttributes() {
    return [
      {
        types: PROTECTED_TYPES,
        attributes: {
          isProtected: {
            default: false,
            parseHTML: (element: HTMLElement) =>
              element.getAttribute('data-protected') === 'true',
            renderHTML: (attributes: Record<string, any>) => {
              if (!attributes.isProtected) return {};
              return { 'data-protected': 'true' };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      toggleBlockProtection:
        () =>
        ({ editor, tr }) => {
          const block = findBlockAtSelection(editor);
          if (!block) return false;

          tr.setNodeAttribute(block.pos, 'isProtected', !block.isProtected);
          tr.setMeta(PROTECTED_BLOCKS_BYPASS, true);
          return true;
        },

      protectBlock:
        () =>
        ({ editor, tr }) => {
          const block = findBlockAtSelection(editor);
          if (!block || block.isProtected) return false;

          tr.setNodeAttribute(block.pos, 'isProtected', true);
          tr.setMeta(PROTECTED_BLOCKS_BYPASS, true);
          return true;
        },

      unprotectBlock:
        () =>
        ({ editor, tr }) => {
          const block = findBlockAtSelection(editor);
          if (!block || !block.isProtected) return false;

          tr.setNodeAttribute(block.pos, 'isProtected', false);
          tr.setMeta(PROTECTED_BLOCKS_BYPASS, true);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-l': () => this.editor.commands.toggleBlockProtection(),
    };
  },

  addProseMirrorPlugins() {
    return [createProtectedBlocksPlugin()];
  },
});
