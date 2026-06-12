'use client';

import type { BlockPolicy } from '@maily-to/shared';
import {
  filterContentByBlockPolicy,
} from '@maily-to/shared';
import {
  AnyExtension,
  FocusPosition,
  Editor as TiptapEditor,
  JSONContent,
} from '@tiptap/core';
import { Editor, EditorContent, useEditor } from '@tiptap/react';

import { useMemo, useRef } from 'react';
import { ColumnsBubbleMenu } from './components/column-menu/columns-bubble-menu';
import { ContentMenu } from './components/content-menu';
import { EditorMenuBar } from './components/editor-menu-bar';
import { HTMLBubbleMenu } from './components/html-menu/html-menu';
import { ImageBubbleMenu } from './components/image-menu/image-bubble-menu';
import { InlineImageBubbleMenu } from './components/inline-image-menu/inline-image-bubble-menu';
import { PolicyValidationBar } from './components/policy-validation/policy-validation-bar';
import { RepeatBubbleMenu } from './components/repeat-menu/repeat-bubble-menu';
import { SectionBubbleMenu } from './components/section-menu/section-bubble-menu';
import { SpacerBubbleMenu } from './components/spacer-menu/spacer-bubble-menu';
import { TextBubbleMenu } from './components/text-menu/text-bubble-menu';
import { VariableBubbleMenu } from './components/variable-menu/variable-bubble-menu';
import { extensions as defaultExtensions } from './extensions';
import { DEFAULT_SLASH_COMMANDS } from './extensions/slash-command/default-slash-commands';
import { useBlockPolicyValidation } from './hooks/use-block-policy-validation';
import {
  DEFAULT_PLACEHOLDER_URL,
  MailyContextType,
  MailyProvider,
} from './provider';
import { cn } from './utils/classname';
import { replaceDeprecatedNode } from './utils/replace-deprecated';

type ParitialMailContextType = Partial<MailyContextType>;

export type EditorProps = {
  contentHtml?: string;
  contentJson?: JSONContent;
  onUpdate?: (editor: TiptapEditor) => void;
  onCreate?: (editor: TiptapEditor) => void;
  extensions?: AnyExtension[];
  config?: {
    hasMenuBar?: boolean;
    hideContextMenu?: boolean;
    spellCheck?: boolean;
    wrapClassName?: string;
    toolbarClassName?: string;
    contentClassName?: string;
    bodyClassName?: string;
    autofocus?: FocusPosition;
    immediatelyRender?: boolean;
  };
  editable?: boolean;
  scrollThreshold?: number;
  scrollMargin?: number;
  blockPolicy?: BlockPolicy;
} & ParitialMailContextType;

/**
 * Inner component that renders the editor UI once the editor is ready.
 * Separated to ensure hooks are always called unconditionally.
 */
function EditorInner(props: {
  editor: Editor;
  blockPolicy?: BlockPolicy;
  wrapClassName: string;
  bodyClassName: string;
  hasMenuBar: boolean;
  hideContextMenu: boolean;
  config?: EditorProps['config'];
  placeholderUrl?: string;
  blocks?: EditorProps['blocks'];
}) {
  const {
    editor,
    blockPolicy,
    wrapClassName,
    bodyClassName,
    hasMenuBar,
    hideContextMenu,
    config,
    placeholderUrl,
    blocks,
  } = props;

  const menuContainerRef = useRef(null);
  const policyViolations = useBlockPolicyValidation(editor, blockPolicy);

  return (
    <MailyProvider
      placeholderUrl={placeholderUrl}
      blocks={blocks}
      blockPolicy={blockPolicy}
    >
      <div
        id="mly-editor"
        className={cn(
          'mly-editor mly:antialiased',
          editor.isEditable ? 'mly-editable' : 'mly-not-editable',
          wrapClassName
        )}
        ref={menuContainerRef}
      >
        {hasMenuBar && <EditorMenuBar config={config} editor={editor} />}
        <PolicyValidationBar violations={policyViolations} />
        <div
          className={cn(
            'mly:mt-4 mly:rounded mly:border mly:border-gray-200 mly:bg-white mly:p-4',
            bodyClassName
          )}
        >
          <TextBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <ImageBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <SpacerBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <EditorContent editor={editor} />
          <SectionBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <ColumnsBubbleMenu editor={editor} appendTo={menuContainerRef} />
          {!hideContextMenu && <ContentMenu editor={editor} />}
          <VariableBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <RepeatBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <HTMLBubbleMenu editor={editor} appendTo={menuContainerRef} />
          <InlineImageBubbleMenu editor={editor} appendTo={menuContainerRef} />
        </div>
      </div>
    </MailyProvider>
  );
}

export function Editor(props: EditorProps) {
  const {
    config: {
      wrapClassName = '',
      contentClassName = '',
      bodyClassName = '',
      hasMenuBar = true,
      hideContextMenu = false,
      spellCheck = false,
      autofocus = 'end',
      immediatelyRender = false,
    } = {},
    onCreate,
    onUpdate,
    extensions,
    contentHtml,
    contentJson,
    blocks = DEFAULT_SLASH_COMMANDS,
    blockPolicy,
    editable = true,
    placeholderUrl = DEFAULT_PLACEHOLDER_URL,
    scrollThreshold = 40,
    scrollMargin = 40,
  } = props;

  const formattedContent = useMemo(() => {
    if (contentJson) {
      let json =
        contentJson?.type === 'doc'
          ? contentJson
          : ({
              type: 'doc',
              content: contentJson,
            } as JSONContent);

      json = replaceDeprecatedNode(json);

      // Filter out blocks that violate the template policy on import/load
      if (blockPolicy) {
        json = filterContentByBlockPolicy(
          json,
          blockPolicy
        ) as JSONContent;
      }

      return json;
    } else if (contentHtml) {
      return contentHtml;
    } else {
      return {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [],
          },
        ],
      };
    }
  }, [contentHtml, contentJson, replaceDeprecatedNode, blockPolicy]);

  const editor = useEditor({
    editorProps: {
      scrollThreshold,
      scrollMargin,
      attributes: {
        class: cn('mly:prose mly:w-full', contentClassName),
        spellCheck: spellCheck ? 'true' : 'false',
      },
    },
    immediatelyRender,
    onCreate: ({ editor }) => {
      onCreate?.(editor);
    },
    onUpdate: ({ editor }) => {
      onUpdate?.(editor);
    },
    extensions: defaultExtensions({
      extensions,
      blocks,
      blockPolicy,
    }),
    content: formattedContent,
    autofocus,
    editable,
  });

  if (!editor) {
    return null;
  }

  return (
    <EditorInner
      editor={editor}
      blockPolicy={blockPolicy}
      wrapClassName={wrapClassName}
      bodyClassName={bodyClassName}
      hasMenuBar={hasMenuBar}
      hideContextMenu={hideContextMenu}
      config={props.config}
      placeholderUrl={placeholderUrl}
      blocks={blocks}
    />
  );
}
