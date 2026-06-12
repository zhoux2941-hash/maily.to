import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { EmptyFallbackView } from './empty-fallback-view';

export const EmptyFallbackExtension = Node.create({
  name: 'emptyFallback',
  group: 'block',
  content: '(block|columns)+',
  draggable: false,
  isolating: true,

  parseHTML() {
    return [
      {
        tag: 'div[data-type="empty-fallback"]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'empty-fallback',
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmptyFallbackView, {
      contentDOMElementTag: 'div',
      className: 'mly:relative',
    });
  },
});
