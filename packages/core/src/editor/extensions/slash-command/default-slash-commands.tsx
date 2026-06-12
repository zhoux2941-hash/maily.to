import { FootprintsIcon, Heading1, BookCopy } from 'lucide-react';
import { button, linkCard } from '@/blocks/button';
import { htmlCodeBlock } from '@/blocks/code';
import { image, inlineImage, logo } from '@/blocks/image';
import { columns, divider, repeat, section, spacer } from '@/blocks/layout';
import { bulletList, orderedList } from '@/blocks/list';
import { BlockGroupItem } from '@/blocks/types';
import {
  blockquote,
  clearLine,
  footer,
  hardBreak,
  heading1,
  heading2,
  heading3,
  text,
} from '@/blocks/typography';
import {
  headerLogoWithCoverImage,
  headerLogoWithTextHorizontal,
  headerLogoWithTextVertical,
} from '@/blocks/headers';
import {
  footerCopyrightText,
  footerCommunityFeedbackCta,
  footerCompanySignature,
} from '@/blocks/footers';
import { snippetDialogEmitter } from '@/editor/utils/snippet-dialog-emitter';

export const DEFAULT_SLASH_COMMANDS: BlockGroupItem[] = [
  {
    title: 'Blocks',
    commands: [
      text,
      heading1,
      heading2,
      heading3,
      bulletList,
      orderedList,
      image,
      logo,
      inlineImage,
      columns,
      section,
      repeat,
      divider,
      spacer,
      button,
      linkCard,
      hardBreak,
      blockquote,
      footer,
      clearLine,
      {
        title: 'Insert Snippet',
        description: 'Insert a saved snippet with optional namespace',
        searchTerms: ['snippet', 'template', 'reusable', 'block', 'insert'],
        icon: <BookCopy className="mly:h-4 mly:w-4" />,
        command: ({ editor, range }) => {
          editor.chain().focus().deleteRange(range).run();
          snippetDialogEmitter.open();
        },
      },
    ],
  },
  {
    title: 'Components',
    commands: [
      {
        id: 'headers',
        title: 'Headers',
        description: 'Add pre-designed headers block',
        searchTerms: ['header', 'headers'],
        icon: <Heading1 className="mly:h-4 mly:w-4" />,
        preview: 'https://cdn.usemaily.com/previews/header-preview-xyz.png',
        commands: [
          headerLogoWithTextVertical,
          headerLogoWithTextHorizontal,
          headerLogoWithCoverImage,
        ],
      },
      {
        id: 'footers',
        title: 'Footers',
        description: 'Add pre-designed footers block',
        searchTerms: ['footers'],
        icon: <FootprintsIcon className="mly:h-4 mly:w-4" />,
        commands: [
          footerCopyrightText,
          footerCommunityFeedbackCta,
          footerCompanySignature,
        ],
      },
      htmlCodeBlock,
    ],
  },
];
