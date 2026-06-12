import { Editor, useEditorState } from '@tiptap/react';
import { countBlockTypes, type PolicyDocNode } from '@maily-to/shared';
import { getBlockPolicy } from '../../extensions/block-policy/block-policy';
import {
  FootprintsIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ListIcon,
  ListOrderedIcon,
  LucideIcon,
  PilcrowIcon,
} from 'lucide-react';

export type TurnIntoBlockOptions = {
  label: string;
  id: string;
  type: 'option';
  disabled: () => boolean;
  isActive: () => boolean;
  onClick: () => void;
  icon: LucideIcon;
};

export type TurnIntoBlockCategory = {
  label: string;
  id: string;
  type: 'category';
};

export type TurnIntoOptions = Array<
  TurnIntoBlockOptions | TurnIntoBlockCategory
>;

/**
 * True when the block policy should grey out a turn-into target: the target
 * node is disabled, or it is once-only and already present elsewhere (turning a
 * different block into it would create a second copy). If the current block is
 * already that type the turn-into is a no-op and stays enabled.
 */
function isTurnIntoDisabledByPolicy(
  editor: Editor,
  targetType: string
): boolean {
  const policy = getBlockPolicy(editor);
  if ((policy.disabled ?? []).includes(targetType)) {
    return true;
  }

  if ((policy.once ?? []).includes(targetType)) {
    const counts = countBlockTypes(editor.getJSON() as PolicyDocNode);
    if ((counts[targetType] ?? 0) >= 1 && !editor.isActive(targetType)) {
      return true;
    }
  }

  return false;
}

export function useTurnIntoBlockOptions(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor }): TurnIntoOptions => [
      {
        type: 'category',
        label: 'Hierarchy',
        id: 'hierarchy',
      },
      {
        icon: PilcrowIcon,
        onClick: () =>
          editor.chain().focus().liftListItem('listItem').setParagraph().run(),
        id: 'paragraph',
        disabled: () =>
          !editor.can().setParagraph() ||
          isTurnIntoDisabledByPolicy(editor, 'paragraph'),
        isActive: () =>
          editor.isActive('paragraph') &&
          !editor.isActive('orderedList') &&
          !editor.isActive('bulletList') &&
          !editor.isActive('taskList'),
        label: 'Paragraph',
        type: 'option',
      },
      {
        icon: Heading1Icon,
        onClick: () =>
          editor
            .chain()
            .focus()
            .liftListItem('listItem')
            .setHeading({ level: 1 })
            .run(),
        id: 'heading1',
        disabled: () =>
          !editor.can().setHeading({ level: 1 }) ||
          isTurnIntoDisabledByPolicy(editor, 'heading'),
        isActive: () => editor.isActive('heading', { level: 1 }),
        label: 'Heading 1',
        type: 'option',
      },
      {
        icon: Heading2Icon,
        onClick: () =>
          editor
            .chain()
            .focus()
            .liftListItem('listItem')
            .setHeading({ level: 2 })
            .run(),
        id: 'heading2',
        disabled: () =>
          !editor.can().setHeading({ level: 2 }) ||
          isTurnIntoDisabledByPolicy(editor, 'heading'),
        isActive: () => editor.isActive('heading', { level: 2 }),
        label: 'Heading 2',
        type: 'option',
      },
      {
        icon: Heading3Icon,
        onClick: () =>
          editor
            .chain()
            .focus()
            .liftListItem('listItem')
            .setHeading({ level: 3 })
            .run(),
        id: 'heading3',
        disabled: () =>
          !editor.can().setHeading({ level: 3 }) ||
          isTurnIntoDisabledByPolicy(editor, 'heading'),
        isActive: () => editor.isActive('heading', { level: 3 }),
        label: 'Heading 3',
        type: 'option',
      },
      {
        id: 'footer',
        type: 'option',
        label: 'Footer',
        icon: FootprintsIcon,
        onClick: () => {
          editor.chain().focus().liftListItem('listItem').setFooter().run();
        },
        disabled: () =>
          !editor.can().setFooter() ||
          isTurnIntoDisabledByPolicy(editor, 'footer'),
        isActive: () => editor.isActive('footer'),
      },
      {
        type: 'category',
        label: 'Lists',
        id: 'lists',
      },
      {
        icon: ListIcon,
        onClick: () => editor.chain().focus().toggleBulletList().run(),
        id: 'bulletList',
        disabled: () =>
          !editor.can().toggleBulletList() ||
          isTurnIntoDisabledByPolicy(editor, 'bulletList'),
        isActive: () => editor.isActive('bulletList'),
        label: 'Bullet list',
        type: 'option',
      },
      {
        icon: ListOrderedIcon,
        onClick: () => editor.chain().focus().toggleOrderedList().run(),
        id: 'orderedList',
        disabled: () =>
          !editor.can().toggleOrderedList() ||
          isTurnIntoDisabledByPolicy(editor, 'orderedList'),
        isActive: () => editor.isActive('orderedList'),
        label: 'Numbered list',
        type: 'option',
      },
    ],
  });
}
