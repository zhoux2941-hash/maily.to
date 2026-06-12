import type { Editor, Range } from '@tiptap/core';

export interface CommandProps {
  editor: Editor;
  range: Range;
}

export type BlockItem = {
  title: string;
  description?: string;
  searchTerms: string[];
  icon?: JSX.Element;
  render?: (editor: Editor) => JSX.Element | null | true;
  preview?: string | ((editor: Editor) => JSX.Element | null);
  /**
   * ProseMirror node type(s) this item inserts. Used by the block-policy
   * layer to hide items that insert a disabled block (or a second copy of a
   * once-only block). Composite items (e.g. a header that inserts a column +
   * image + heading) list every node type they introduce. Items without a
   * `blockType` are always shown — the filterTransaction gate is the backstop.
   */
  blockType?: string | string[];
} & (
  | {
      command: (options: CommandProps) => void;
      id?: never;
      commands?: never;
    }
  | {
      /**
       * id to be used for the slash command query
       * `headers.` will go inside the header subcommand
       */
      id: string;
      command?: never;
      commands: BlockItem[];
    }
);

export type BlockGroupItem = {
  title: string;
  commands: BlockItem[];
};
