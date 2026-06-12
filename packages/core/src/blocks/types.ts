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
   * The block type identifier used for block policy enforcement.
   * Maps this slash command item to a node type (e.g., 'heading', 'image')
   * or a semantic tag for composite snippets (e.g., 'header-component').
   */
  blockType?: string;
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
