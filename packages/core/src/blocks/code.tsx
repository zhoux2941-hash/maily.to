import { CodeXmlIcon } from 'lucide-react';
import { BlockItem } from './types';

export const htmlCodeBlock: BlockItem = {
  title: 'Custom HTML',
  description: 'Insert a custom html block',
  searchTerms: ['html', 'code', 'custom'],
  icon: <CodeXmlIcon className="mly:h-4 mly:w-4" />,
  blockType: 'htmlCodeBlock',
  command: ({ editor, range }) => {
    // @ts-ignore
    editor
      .chain()
      .focus()
      .deleteRange(range)
      // @ts-ignore
      .setHtmlCodeBlock({ language: 'html' })
      .run();
  },
};
