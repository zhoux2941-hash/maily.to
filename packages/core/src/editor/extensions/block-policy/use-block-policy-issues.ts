import { Editor, useEditorState } from '@tiptap/react';
import {
  validateBlockPolicy,
  type PolicyDocNode,
  type PolicyIssue,
} from '@maily-to/shared';
import { getBlockPolicy } from './block-policy';

/**
 * Live block-policy issues for the current document. Recomputes on every editor
 * change so a QA panel can show missing-required / disabled / duplicate-once
 * violations in real time. Backed by the same `validateBlockPolicy` used by
 * publish validation, so the two never disagree.
 */
export function useBlockPolicyIssues(editor: Editor | null): PolicyIssue[] {
  const issues = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance) {
        return [];
      }

      return validateBlockPolicy(
        instance.getJSON() as PolicyDocNode,
        getBlockPolicy(instance)
      );
    },
  });

  return issues ?? [];
}
