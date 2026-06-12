import { Editor, useEditorState } from '@tiptap/react';
import deepEql from 'fast-deep-equal';
import type { FallbackMode } from '@/editor/nodes/repeat/repeat';

export const useRepeatState = (editor: Editor) => {
  const states = useEditorState({
    editor,
    selector: (ctx) => {
      const attrs = ctx.editor.getAttributes('repeat');
      return {
        each: attrs?.each,
        currentShowIfKey: attrs?.showIfKey || '',
        itemAlias: attrs?.itemAlias || '',
        fallbackMode: (attrs?.fallbackMode as FallbackMode) || 'nothing',
        maxCount: attrs?.maxCount ?? null,

        isSectionActive: ctx.editor.isActive('section'),
      };
    },
    equalityFn: deepEql,
  });

  return states;
};
