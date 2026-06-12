import { AnyExtension, Extension } from '@tiptap/core';
import TiptapBlockquote from '@tiptap/extension-blockquote';
import TiptapBulletList from '@tiptap/extension-bullet-list';
import TiptapListItem from '@tiptap/extension-list-item';
import TiptapOrderedList from '@tiptap/extension-ordered-list';
import StarterKit from '@tiptap/starter-kit';
import Paragraph from '@tiptap/extension-paragraph';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Underline from '@tiptap/extension-underline';
import Document from '@tiptap/extension-document';
import Focus from '@tiptap/extension-focus';
import Dropcursor from '@tiptap/extension-dropcursor';

import { Color } from './color';
import { HorizontalRule } from './horizontal-rule';
import { Footer } from '../nodes/footer';
import { Spacer } from '../nodes/spacer';
import { LinkCardExtension, LinkCardOptions } from './link-card';
import { ColumnsExtension } from '../nodes/columns/columns';
import { ColumnExtension } from '../nodes/columns/column';
import { SectionExtension } from '../nodes/section/section';
import { ButtonExtension } from '../nodes/button/button';
import { LogoExtension } from '../nodes/logo/logo';
import { ImageExtension } from '../nodes/image/image';
import { LinkExtension } from '../nodes/link';
import { LinkOptions } from '@tiptap/extension-link';
import { HeadingExtension } from '../nodes/heading/heading';
import { ParagraphExtension } from '../nodes/paragraph/paragraph';
import { RepeatExtension } from '../nodes/repeat/repeat';
import { nodeIdAttribute } from '@/editor/utils/node-id-attribute';

export type MailyKitOptions = {
  linkCard?: Partial<LinkCardOptions> | false;
  repeat?: Partial<{}> | false;
  section?: Partial<{}> | false;
  columns?: Partial<{}> | false;
  column?: Partial<{}> | false;
  button?: Partial<{}> | false;
  spacer?: Partial<{}> | false;
  logo?: Partial<{}> | false;
  image?: Partial<{}> | false;
  link?: Partial<LinkOptions> | false;
};

export const MailyKit = Extension.create<MailyKitOptions>({
  name: 'maily-kit',

  addOptions() {
    return {
      link: {
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
          class: 'mly:no-underline',
        },
        openOnClick: false,
      },
    };
  },

  addExtensions() {
    // Extend StarterKit-provided nodes with nodeIdAttribute for the
    // Error Location Protocol
    const BlockquoteWithId = TiptapBlockquote.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          ...nodeIdAttribute(),
        };
      },
    });
    const BulletListWithId = TiptapBulletList.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          ...nodeIdAttribute(),
        };
      },
    });
    const OrderedListWithId = TiptapOrderedList.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          ...nodeIdAttribute(),
        };
      },
    });
    const ListItemWithId = TiptapListItem.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          ...nodeIdAttribute(),
        };
      },
    });

    const extensions: AnyExtension[] = [
      Document.extend({
        content: '(block|columns)+',
      }),
      StarterKit.configure({
        code: {
          HTMLAttributes: {
            class:
              'mly:px-1 mly:relative mly:py-0.5 mly:bg-[#efefef] mly:text-sm mly:rounded-md mly:tracking-normal mly:font-normal',
          },
        },
        blockquote: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        heading: false,
        paragraph: false,
        horizontalRule: false,
        dropcursor: false,
        document: false,
      }) as AnyExtension,
      BlockquoteWithId.configure({
        HTMLAttributes: {
          class:
            'mly:not-prose mly:border-l-4 mly:border-gray-300 mly:pl-4 mly:mt-4 mly:mb-4 mly:relative',
        },
      }),
      BulletListWithId.configure({
        HTMLAttributes: {
          class: 'mly:relative',
        },
      }),
      OrderedListWithId.configure({
        HTMLAttributes: {
          class: 'mly:relative',
        },
      }),
      ListItemWithId,
      Underline,
      Color.configure({ types: [TextStyle.name, TiptapListItem.name] }),
      TextStyle.configure(),
      TextAlign.configure({
        types: [Paragraph.name, HeadingExtension.name, Footer.name],
      }),
      HorizontalRule,
      Footer,
      Focus,
      Dropcursor.configure({
        color: '#555',
        width: 3,
        class: 'ProseMirror-dropcursor',
      }),
      HeadingExtension.configure({
        levels: [1, 2, 3],
        HTMLAttributes: {
          class: 'mly:relative',
        },
      }),
      ParagraphExtension.configure({
        HTMLAttributes: {
          class: 'mly:relative',
        },
      }),
    ];

    if (this.options.linkCard !== false) {
      extensions.push(LinkCardExtension.configure(this.options.linkCard));
    }

    if (this.options.repeat !== false) {
      extensions.push(RepeatExtension);
    }

    if (this.options.section !== false) {
      extensions.push(SectionExtension);
    }

    if (this.options.columns !== false) {
      extensions.push(ColumnsExtension);
    }

    if (this.options.column !== false) {
      extensions.push(ColumnExtension);
    }

    if (this.options.button !== false) {
      extensions.push(ButtonExtension);
    }

    if (this.options.spacer !== false) {
      extensions.push(Spacer);
    }

    if (this.options.logo !== false) {
      extensions.push(LogoExtension);
    }

    if (this.options.image !== false) {
      extensions.push(ImageExtension);
    }

    if (this.options.link !== false) {
      extensions.push(LinkExtension.configure(this.options.link));
    }

    return extensions;
  },
});
