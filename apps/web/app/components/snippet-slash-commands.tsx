import type { BlockGroupItem, BlockItem } from '@maily-to/core/blocks';
import { BookmarkIcon } from 'lucide-react';
import {
  useSnippetStore,
  remapSnippet,
  collectEditorVariableNames,
  generateSnippetNamespace,
} from '@maily-to/core';

/**
 * Build a BlockGroupItem containing all saved snippets as insertable
 * slash commands. Each snippet insertion automatically remaps variables
 * to avoid namespace conflicts with the current template.
 */
export function buildSnippetBlockGroup(): BlockGroupItem {
  const snippets = useSnippetStore.getState().snippets;

  const commands: BlockItem[] = snippets.map((snippet) => ({
    title: snippet.name,
    description: snippet.description || `Insert snippet: ${snippet.name}`,
    searchTerms: ['snippet', 'snippets', snippet.name.toLowerCase(), ...(snippet.tags || [])],
    icon: <BookmarkIcon className="mly:h-4 mly:w-4" />,
    command: ({ editor, range }) => {
      // 1. Collect existing variable names in the editor
      const editorJson = editor.getJSON();
      const existingNames = collectEditorVariableNames(editorJson);

      // 2. Generate a unique namespace for this insertion
      const namespace = generateSnippetNamespace();

      // 3. Remap the snippet content to avoid conflicts
      const result = remapSnippet(snippet.content, {
        namespace,
        existingVariableNames: existingNames,
      });

      // 4. Insert the remapped content at the slash command range
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent(result.content)
        .run();
    },
  }));

  return {
    title: 'Snippets',
    commands,
  };
}
