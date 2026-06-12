import type { FocusPosition, Editor as TiptapEditor } from '@tiptap/core';
import type { TemplateError } from '@maily-to/shared';
import { Loader2Icon } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { cn } from '~/lib/classname';
import type { Database } from '~/types/database';

const Editor = lazy(() =>
  import('@maily-to/core').then((module) => ({
    default: module.Editor,
  }))
);

type EmailEditorProps = {
  defaultContent: Database['public']['Tables']['mails']['Row']['content'];
  setEditor: (editor: TiptapEditor) => void;
  autofocus?: FocusPosition;
  errors?: TemplateError[];
  onContentUpdate?: () => void;
};

export function EmailEditor(props: EmailEditorProps) {
  const {
    defaultContent,
    setEditor,
    autofocus,
    errors,
    onContentUpdate,
  } = props;

  const [isLoading, setIsLoading] = useState(true);
  const [editorInstance, setEditorInstance] = useState<TiptapEditor | null>(
    null
  );

  // Update error decorations when errors change
  useEffect(() => {
    if (!editorInstance || !errors) return;
    const ext = editorInstance.extensionManager.extensions.find(
      (e) => e.name === 'errorDecoration'
    );
    if (ext) {
      ext.options.errors = errors;
      // Trigger a transaction to re-render decorations
      editorInstance.view.dispatch(editorInstance.view.state.tr);
    }
  }, [editorInstance, errors]);

  return (
    <>
      {isLoading && (
        <div className="flex w-full items-center justify-center py-10">
          <Loader2Icon className="h-8 w-8 animate-spin stroke-[2.5] text-gray-500" />
        </div>
      )}

      <Suspense>
        <Editor
          config={{
            hasMenuBar: false,
            wrapClassName: cn('editor-wrap', isLoading && 'hidden'),
            bodyClassName: '!mt-0 !border-0 !p-0',
            contentClassName: `editor-content mx-auto max-w-[calc(600px+80px)]! px-10! pb-10!`,
            toolbarClassName: 'flex-wrap !items-start',
            spellCheck: false,
            autofocus,
            immediatelyRender: false,
          }}
          contentJson={
            defaultContent ? JSON.parse(defaultContent as string) : null
          }
          onCreate={(editor) => {
            setIsLoading(false);
            setEditorInstance(editor);
            setEditor(editor);
          }}
          onUpdate={(editor) => {
            setEditor(editor);
            onContentUpdate?.();
          }}
        />
      </Suspense>
    </>
  );
}
