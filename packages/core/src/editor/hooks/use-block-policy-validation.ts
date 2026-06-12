import type { BlockPolicy, PolicyViolation } from '@maily-to/shared';
import { validateBlockPolicy } from '@maily-to/shared';
import { useEditorState } from '@tiptap/react';
import type { Editor } from '@tiptap/react';

/**
 * Reactively validates the document against the block policy
 * whenever the editor content changes.
 *
 * @returns An array of policy violations (empty if valid)
 */
export function useBlockPolicyValidation(
  editor: Editor | null,
  blockPolicy?: BlockPolicy
): PolicyViolation[] {
  return useEditorState({
    editor: editor!,
    selector: ({ editor: ed }) => {
      if (!blockPolicy || !ed) {
        return [];
      }

      try {
        const doc = ed.getJSON();
        return validateBlockPolicy(doc, blockPolicy);
      } catch {
        return [];
      }
    },
  }) ?? [];
}
