import { Suspense, useEffect, useRef, useState } from 'react';
import { Editor } from '@maily-to/core';
import { cn } from '~/lib/classname';
import defaultEmailJSON from '~/lib/default-editor-json.json';
import { EyeIcon, Loader2Icon } from 'lucide-react';
import {
  DEFAULT_EDITOR_THEME,
  getMailyCssVariables,
  loadFont,
  type EditorThemeOptions,
} from '@maily-to/shared';
import type { Editor as TiptapEditor } from '@tiptap/core';
import { useMutation } from '@tanstack/react-query';
import { httpPost } from '~/lib/http';
import { toast } from 'sonner';
import type { Route } from './+types/_skeleton.[_p].editor';
import { Base64 } from 'js-base64';
import { EditorThemeSettings } from '~/components/editor-theme-settings';

const THEME_KEY = 't';

export function clientLoader(args: Route.ClientLoaderArgs) {
  const searchParams = new URL(args.request.url).searchParams;
  const theme = searchParams.get(THEME_KEY);
  if (!theme) {
    return { theme: DEFAULT_EDITOR_THEME };
  }

  const themeOptions = JSON.parse(Base64.decode(theme)) as EditorThemeOptions;
  if (themeOptions.font?.webFont) {
    loadFont(themeOptions.font);
  }

  return { theme: themeOptions };
}

export default function SkeletonEditor(props: Route.ComponentProps) {
  const { loaderData } = props;
  const [editorTheme, setEditorTheme] = useState<EditorThemeOptions>(
    loaderData.theme
  );
  const editorRef = useRef<TiptapEditor | null>(null);

  useEffect(() => {
    const base64 = Base64.encodeURI(JSON.stringify(editorTheme));
    window.history.replaceState(
      {},
      '',
      `?${THEME_KEY}=${encodeURIComponent(base64)}`
    );
  }, [editorTheme]);

  const { mutateAsync: previewEmail, isPending } = useMutation({
    mutationFn: async () => {
      const json = editorRef.current?.getJSON();
      return httpPost<{ html: string }>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        theme: editorTheme,
      });
    },
    onSuccess: (data) => {
      const newWindow = window.open('about:blank', '_blank');
      newWindow?.focus();

      const newDoc = newWindow?.document;
      if (!newDoc) {
        toast.error('Something went wrong.');
        return;
      }

      const html = new DOMParser().parseFromString(data?.html, 'text/html');

      newDoc.open();
      newDoc.write(html.documentElement.outerHTML);
      newDoc.close();
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to preview email');
    },
  });

  return (
    <div
      className="flex h-screen w-screen"
      style={getMailyCssVariables(editorTheme)}
    >
      <div className="grow">
        <div className="flex items-center border-b px-10 py-4">
          <button
            className="flex items-center gap-2 rounded-lg bg-black p-2 px-4 pr-5 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending}
            onClick={() => {
              previewEmail();
            }}
          >
            {isPending && <Loader2Icon className="size-4 animate-spin" />}
            {!isPending && <EyeIcon className="size-4" />}
            Preview
          </button>
        </div>
        <div className="px-10 py-6">
          <Suspense>
            <Editor
              config={{
                hasMenuBar: false,
                wrapClassName: cn(
                  'editor-wrap w-full bg-[var(--mly-body-background-color)] px-[var(--mly-body-padding-left)] py-[var(--mly-body-padding-top)] [font-family:var(--mly-font)]'
                ),
                bodyClassName:
                  'editor-body bg-transparent! !mt-0 !border-0 !p-0 w-full',
                contentClassName: `editor-content mx-auto max-w-[var(--mly-container-max-width)]! bg-[var(--mly-container-background-color)] px-[var(--mly-container-padding-left)]! py-[var(--mly-container-padding-top)]! rounded-[var(--mly-container-border-radius)]! [border-width:var(--mly-container-border-width)]! [border-color:var(--mly-container-border-color)]!`,
                toolbarClassName: 'flex-wrap !items-start',
                spellCheck: false,
                autofocus: 'end',
                immediatelyRender: false,
              }}
              contentJson={defaultEmailJSON}
              onCreate={(editor) => {
                editorRef.current = editor;
              }}
              onUpdate={(editor) => {
                editorRef.current = editor;
              }}
            />
          </Suspense>
        </div>
      </div>
      <EditorThemeSettings
        theme={editorTheme}
        onChange={setEditorTheme}
        className="w-xs border-l border-gray-200 px-6 pt-20"
      />
    </div>
  );
}
