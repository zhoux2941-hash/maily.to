import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { RepeatView } from './repeat-view';
import { updateAttributes } from '@/editor/utils/update-attribute';
import { DEFAULT_SECTION_SHOW_IF_KEY } from '../section/section';

export type FallbackMode = 'nothing' | 'placeholder';

type RepeatAttributes = {
  each: string;
  isUpdatingKey: boolean;
  showIfKey: string;
  itemAlias: string;
  fallbackMode: FallbackMode;
  maxCount: number | null;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    repeat: {
      setRepeat: () => ReturnType;
      updateRepeat: (attrs: Partial<RepeatAttributes>) => ReturnType;
    };
  }
}

export const DEFAULT_REPEAT_EACH = 'items';
export const DEFAULT_REPEAT_SHOW_IF_KEY = DEFAULT_SECTION_SHOW_IF_KEY;
export const DEFAULT_REPEAT_ITEM_ALIAS = '';
export const DEFAULT_REPEAT_FALLBACK_MODE: FallbackMode = 'nothing';
export const DEFAULT_REPEAT_MAX_COUNT: number | null = null;

export const RepeatExtension = Node.create({
  name: 'repeat',
  group: 'block',
  content: '(block|columns|emptyFallback)+',
  draggable: true,
  isolating: true,

  addAttributes() {
    return {
      each: {
        default: DEFAULT_REPEAT_EACH,
        parseHTML: (element) => {
          return element.getAttribute('each') || '';
        },
        renderHTML: (attributes) => {
          if (!attributes.each) {
            return {};
          }

          return {
            each: attributes.each,
          };
        },
      },
      isUpdatingKey: {
        default: false,
      },
      showIfKey: {
        default: DEFAULT_REPEAT_SHOW_IF_KEY,
        parseHTML: (element) => {
          return (
            element.getAttribute('data-show-if-key') ||
            DEFAULT_REPEAT_SHOW_IF_KEY
          );
        },
        renderHTML(attributes) {
          if (!attributes.showIfKey) {
            return {};
          }

          return {
            'data-show-if-key': attributes.showIfKey,
          };
        },
      },
      itemAlias: {
        default: DEFAULT_REPEAT_ITEM_ALIAS,
        parseHTML: (element) => {
          return (
            element.getAttribute('data-item-alias') ||
            DEFAULT_REPEAT_ITEM_ALIAS
          );
        },
        renderHTML: (attributes) => {
          if (!attributes.itemAlias) {
            return {};
          }
          return {
            'data-item-alias': attributes.itemAlias,
          };
        },
      },
      fallbackMode: {
        default: DEFAULT_REPEAT_FALLBACK_MODE,
        parseHTML: (element) => {
          return (
            (element.getAttribute('data-fallback-mode') as FallbackMode) ||
            DEFAULT_REPEAT_FALLBACK_MODE
          );
        },
        renderHTML: (attributes) => {
          if (
            !attributes.fallbackMode ||
            attributes.fallbackMode === DEFAULT_REPEAT_FALLBACK_MODE
          ) {
            return {};
          }
          return {
            'data-fallback-mode': attributes.fallbackMode,
          };
        },
      },
      maxCount: {
        default: DEFAULT_REPEAT_MAX_COUNT,
        parseHTML: (element) => {
          const value = element.getAttribute('data-max-count');
          if (value === null || value === '') {
            return DEFAULT_REPEAT_MAX_COUNT;
          }
          const parsed = parseInt(value, 10);
          return Number.isNaN(parsed) ? DEFAULT_REPEAT_MAX_COUNT : parsed;
        },
        renderHTML: (attributes) => {
          if (
            attributes.maxCount === null ||
            attributes.maxCount === undefined
          ) {
            return {};
          }
          return {
            'data-max-count': attributes.maxCount,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: `div[data-type="${this.name}"]`,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': this.name,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setRepeat:
        () =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {},
            content: [
              {
                type: 'paragraph',
              },
            ],
          });
        },
      updateRepeat: (attrs) => updateAttributes(this.name, attrs),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(RepeatView, {
      contentDOMElementTag: 'div',
      className: 'mly:relative',
    });
  },
});
