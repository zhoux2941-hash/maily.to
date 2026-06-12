import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { ProtectionExtension } from './protection';

/**
 * Builds a headless editor whose document is two paragraphs, the first of which
 * is protected. StarterKit supplies the block types; ProtectionExtension adds
 * the `protected` global attribute + the enforcement filter.
 *
 * Document layout / positions:
 *   [0, 8]  -> protected paragraph "locked"  (open 0, text 1..7, close 7)
 *   [8, 14] -> free paragraph "free"         (open 8, text 9..13, close 13)
 */
function createEditor(canManageProtected: boolean): Editor {
  return new Editor({
    extensions: [
      StarterKit,
      ProtectionExtension.configure({ canManageProtected }),
    ],
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { protected: true },
          content: [{ type: 'text', text: 'locked' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'free' }],
        },
      ],
    },
  });
}

describe('ProtectionExtension', () => {
  describe('normal user (canManageProtected: false)', () => {
    let editor: Editor;

    beforeEach(() => {
      editor = createEditor(false);
    });

    afterEach(() => {
      editor.destroy();
    });

    it('blocks typing inside a protected block', () => {
      editor.commands.insertContentAt(3, 'X');
      expect(editor.state.doc.child(0).textContent).toBe('locked');
    });

    it('blocks marks (bold) inside a protected block', () => {
      editor.chain().setTextSelection({ from: 1, to: 7 }).setBold().run();
      expect(editor.state.doc.child(0).child(0).marks).toHaveLength(0);
    });

    it('blocks a raw setNodeAttribute on a protected block', () => {
      // A normal user must not be able to strip protection via a bare
      // transaction (AttrStep) that lacks the bypass meta.
      const tr = editor.state.tr.setNodeAttribute(0, 'protected', false);
      editor.view.dispatch(tr);
      expect(editor.state.doc.child(0).attrs.protected).toBe(true);
    });

    it('blocks deleting a protected block (select-all + delete)', () => {
      editor.chain().selectAll().deleteSelection().run();
      expect(editor.state.doc.childCount).toBe(2);
      expect(editor.state.doc.child(0).textContent).toBe('locked');
    });

    it('blocks turning a protected block into a heading', () => {
      editor.chain().setTextSelection(3).setHeading({ level: 1 }).run();
      expect(editor.state.doc.child(0).type.name).toBe('paragraph');
    });

    it('blocks inserting brand-new protected content', () => {
      editor.commands.insertContentAt(editor.state.doc.content.size, {
        type: 'paragraph',
        attrs: { protected: true },
        content: [{ type: 'text', text: 'mint' }],
      });
      expect(editor.state.doc.childCount).toBe(2);
    });

    it('cannot toggle protection off without capability', () => {
      const result = editor.commands.toggleProtectedAt(0);
      expect(result).toBe(false);
      expect(editor.state.doc.child(0).attrs.protected).toBe(true);
    });

    it('allows editing a sibling, non-protected block', () => {
      editor.commands.insertContentAt(9, 'X');
      expect(editor.state.doc.child(1).textContent).toBe('Xfree');
    });

    it('allows marks on a sibling, non-protected block', () => {
      editor.chain().setTextSelection({ from: 9, to: 13 }).setBold().run();
      expect(
        editor.state.doc.child(1).child(0).marks.length
      ).toBeGreaterThan(0);
    });
  });

  describe('privileged user (canManageProtected: true)', () => {
    let editor: Editor;

    beforeEach(() => {
      editor = createEditor(true);
    });

    afterEach(() => {
      editor.destroy();
    });

    it('allows typing inside a protected block', () => {
      editor.commands.insertContentAt(3, 'X');
      expect(editor.state.doc.child(0).textContent).toBe('loXcked');
    });

    it('allows deleting a protected block', () => {
      editor.chain().selectAll().deleteSelection().run();
      expect(editor.state.doc.textContent).toBe('');
    });

    it('toggleProtectedAt flips the flag', () => {
      expect(editor.state.doc.child(0).attrs.protected).toBe(true);
      editor.commands.toggleProtectedAt(0);
      expect(editor.state.doc.child(0).attrs.protected).toBe(false);
      editor.commands.toggleProtectedAt(0);
      expect(editor.state.doc.child(0).attrs.protected).toBe(true);
    });
  });

  describe('round-trip serialization', () => {
    it('keeps protected in JSON and data-protected in HTML', () => {
      const editor = createEditor(false);
      const json = editor.getJSON();
      expect(json.content?.[0]?.attrs?.protected).toBe(true);
      expect(editor.getHTML()).toContain('data-protected="true"');
      editor.destroy();

      const restored = new Editor({
        extensions: [
          StarterKit,
          ProtectionExtension.configure({ canManageProtected: false }),
        ],
        content: json,
      });
      expect(restored.state.doc.child(0).attrs.protected).toBe(true);
      restored.destroy();
    });
  });
});
