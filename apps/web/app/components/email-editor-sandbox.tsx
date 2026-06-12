import { useMutation, useQuery } from '@tanstack/react-query';
import type { Editor, FocusPosition } from '@tiptap/core';
import {
  FileCogIcon,
  Loader2Icon,
  SaveIcon,
  XIcon,
  AsteriskIcon,
  CopyIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { FetchError, httpPost } from '~/lib/http';
import type { Database } from '~/types/database';
import { CopyEmailHtml } from './copy-email-html';
import { DeleteEmailDialog } from './delete-email-dialog';
import { EmailEditor } from './email-editor';
import { PreviewEmailDialog } from './preview-email-dialog';
import { PreviewTextInfo } from './preview-text-info';
import { Input } from './ui/input';
import { Label } from './ui/label';
import defaultEmailJSON from '~/lib/default-editor-json.json';
import {
  ApiKeyConfigDialog,
  apiKeyQueryOptions,
} from './api-key-config-dialog';
import {
  DEFAULT_EDITOR_THEME,
  getMailyCssVariables,
  loadFont,
  type EditorThemeOptions,
} from '@maily-to/shared';
import { EditorThemeSettings } from './editor-theme-settings';
import { VersionHistoryDialog } from './version-history-dialog';
import {
  addVersion,
  buildSnapshot,
  copyTemplateData,
  getTemplateTheme,
  listVersions,
  setTemplateTheme,
  type TemplateSnapshot,
  type TemplateVersion,
} from '~/lib/template-versions';

type UpdateTemplateData = {
  title: string;
  previewText: string;
  content: string;
};

type SaveTemplateResponse = {
  template: Database['public']['Tables']['mails']['Row'];
};

type EmailEditorSandboxProps = {
  template?: Database['public']['Tables']['mails']['Row'];
  showSaveButton?: boolean;
  autofocus?: FocusPosition;
};

export function EmailEditorSandbox(props: EmailEditorSandboxProps) {
  const { template, showSaveButton = true, autofocus } = props;

  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { data: apiKeyConfig } = useQuery(apiKeyQueryOptions());

  const [subject, setSubject] = useState(template?.title || '');
  const [previewText, setPreviewText] = useState(template?.preview_text || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [showReplyTo, setShowReplyTo] = useState(false);
  const [replyTo, setReplyTo] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);

  const [editorTheme, setEditorTheme] =
    useState<EditorThemeOptions>(DEFAULT_EDITOR_THEME);
  const [versions, setVersions] = useState<TemplateVersion[]>([]);
  const [content, setContent] = useState<string>(
    (template?.content as string) || JSON.stringify(defaultEmailJSON)
  );
  const [contentNonce, setContentNonce] = useState(0);

  // The `mails` table has no theme or version columns, so both the live theme
  // and the version history live in localStorage keyed by template id. Load
  // them on mount (and whenever the template id changes – the route remounts
  // this component via `key`, so this effectively runs once per template).
  useEffect(() => {
    const storedTheme = getTemplateTheme(template?.id);
    if (storedTheme) {
      setEditorTheme(storedTheme);
      const font = storedTheme.font;
      if (font?.webFont) {
        loadFont(font);
      }
    }
    setVersions(listVersions(template?.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template?.id]);

  // Snapshot of the live editor state, used both when recording a version on
  // save/update and as the "current" side of the diff in the history dialog.
  const getCurrentSnapshot = (): TemplateSnapshot =>
    buildSnapshot({
      subject,
      previewText,
      content: editor?.getJSON() ?? {},
      theme: editorTheme,
    });

  // Apply *all four* fields of a version together (subject / preview / content
  // / theme). Content is reloaded by re-mounting <EmailEditor> via `contentNonce`.
  // Non-destructive: it does not write the DB – the user clicks Update to save.
  const handleRestore = (version: TemplateVersion) => {
    setSubject(version.subject);
    setPreviewText(version.previewText);
    setEditorTheme(version.theme);
    const font = version.theme?.font;
    if (font?.webFont) {
      loadFont(font);
    }
    setContent(version.content);
    setContentNonce((nonce) => nonce + 1);
    if (template?.id) {
      setTemplateTheme(template.id, version.theme);
    }
    toast.success('Version restored — click Update to save the changes.');
  };

  const { mutateAsync: updateTemplate, isPending: isUpdateTemplatePending } =
    useMutation({
      mutationFn: (data: UpdateTemplateData) => {
        return httpPost(`/api/v1/templates/${template?.id}`, data);
      },
      onSuccess: () => {
        if (!template?.id) {
          return;
        }
        setTemplateTheme(template.id, editorTheme);
        addVersion(template.id, getCurrentSnapshot());
        setVersions(listVersions(template.id));
      },
      onSettled: () => {
        revalidator.revalidate();
      },
    });

  const { mutateAsync: saveTemplate, isPending: isSaveTemplatePending } =
    useMutation({
      mutationFn: (data: UpdateTemplateData) => {
        return httpPost<SaveTemplateResponse>(`/api/v1/templates`, data);
      },
      onSuccess: (data) => {
        const id = data.template.id;
        setTemplateTheme(id, editorTheme);
        addVersion(id, getCurrentSnapshot());
        navigate(`/templates/${id}`);
      },
    });

  const { mutateAsync: sendTestEmail, isPending: isSendTestEmailPending } =
    useMutation({
      mutationFn: async () => {
        const json = editor?.getJSON();
        if (!json) {
          throw new FetchError(400, 'Editor content is empty');
        }

        return httpPost(`/api/v1/emails/send`, {
          subject,
          previewText,
          from,
          to,
          replyTo,
          content: JSON.stringify(json),
          theme: editorTheme,
        });
      },
    });

  const {
    mutateAsync: duplicateTemplate,
    isPending: isDuplicateTemplatePending,
  } = useMutation({
    mutationFn: () => {
      const json = editor?.getJSON();
      // Send the current on-screen state so a duplicate taken right after a
      // restore reflects the restored version, not the last-saved DB row.
      return httpPost<SaveTemplateResponse>(
        `/api/v1/templates/${template?.id}/duplicate`,
        {
          title: subject.trim(),
          previewText: previewText.trim(),
          content: JSON.stringify(json),
        }
      );
    },
    onSuccess: (data) => {
      // Theme can't be persisted server-side, so carry it to the copy in
      // localStorage before navigating to the new template.
      if (template?.id) {
        copyTemplateData(template.id, data.template.id);
      }
      navigate(`/templates/${data.template.id}`);
    },
  });

  return (
    <div className="flex">
      <div className="grow" style={getMailyCssVariables(editorTheme)}>
        <div className="max-w-[calc(600px+80px)]! mx-auto mb-8 flex items-center justify-between gap-1.5 px-10 pt-5">
        <div className="flex items-center gap-1.5">
          <ApiKeyConfigDialog
            apiKey={apiKeyConfig?.apiKey}
            provider={apiKeyConfig?.provider}
          />
          <PreviewEmailDialog
            subject={subject}
            previewText={previewText}
            editor={editor}
            theme={editorTheme}
          />
          <CopyEmailHtml
            previewText={previewText}
            editor={editor}
            theme={editorTheme}
          />
          <button
            className="flex items-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={isSendTestEmailPending}
            onClick={() => {
              toast.promise(sendTestEmail(), {
                loading: 'Sending Test Email...',
                success: 'Test Email has been sent',
                error: (err) => err?.message || 'Failed to send test email',
              });
            }}
          >
            {isSendTestEmailPending ? (
              <Loader2Icon className="mr-1 inline-block size-4 animate-spin" />
            ) : (
              <AsteriskIcon className="mr-1 inline-block size-4" />
            )}
            Send Email
          </button>
        </div>

        {!template?.id && showSaveButton && (
          <button
            className={cn(
              'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7'
            )}
            disabled={isSaveTemplatePending}
            onClick={() => {
              const json = editor?.getJSON();

              const trimmedSubject = subject.trim();
              const trimmedPreviewText = previewText.trim();
              if (!trimmedSubject || !json) {
                toast.error('Subject, Preview Text and Content are required');
                return;
              }

              if (trimmedSubject.length < 3) {
                toast.error('Subject must be at least 3 characters');
                return;
              }

              toast.promise(
                saveTemplate({
                  title: trimmedSubject,
                  previewText: trimmedPreviewText,
                  content: JSON.stringify(json),
                }),
                {
                  loading: 'Saving Template...',
                  success: 'Template has been saved',
                  error: (err) => err?.message || 'Failed to save email',
                }
              );
            }}
          >
            {isSaveTemplatePending ? (
              <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
            ) : (
              <SaveIcon className="inline-block size-4 shrink-0 lg:mr-1" />
            )}
            <span className="hidden lg:inline-block">Save</span>
          </button>
        )}

        {template?.id && (
          <div className="flex items-center gap-1.5">
            <VersionHistoryDialog
              versions={versions}
              getCurrentSnapshot={getCurrentSnapshot}
              onRestore={handleRestore}
            />
            <button
              className={cn(
                'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7'
              )}
              disabled={isDuplicateTemplatePending}
              onClick={() => {
                const json = editor?.getJSON();

                const trimmedSubject = subject.trim();
                if (!trimmedSubject || !json) {
                  toast.error('Subject and Content are required');
                  return;
                }

                if (trimmedSubject.length < 3) {
                  toast.error('Subject must be at least 3 characters');
                  return;
                }

                toast.promise(duplicateTemplate(), {
                  loading: 'Duplicating Template...',
                  success: 'Template has been duplicated',
                  error: (err) =>
                    err?.message || 'Failed to duplicate template',
                });
              }}
            >
              {isDuplicateTemplatePending ? (
                <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
              ) : (
                <CopyIcon className="inline-block size-4 shrink-0 lg:mr-1" />
              )}
              <span className="hidden lg:inline-block">Duplicate</span>
            </button>
            <DeleteEmailDialog templateId={template.id} />
            <button
              className={cn(
                'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7'
              )}
              disabled={isUpdateTemplatePending}
              onClick={() => {
                const json = editor?.getJSON();

                const trimmedSubject = subject.trim();
                const trimmedPreviewText = previewText.trim();
                if (!trimmedSubject || !json) {
                  toast.error('Subject, Preview Text and Content are required');
                  return;
                }

                if (trimmedSubject.length < 3) {
                  toast.error('Subject must be at least 3 characters');
                  return;
                }

                toast.promise(
                  updateTemplate({
                    title: trimmedSubject,
                    previewText: trimmedPreviewText,
                    content: JSON.stringify(json),
                  }),
                  {
                    loading: 'Updating Template...',
                    success: 'Template has been updated',
                    error: (err) => err?.message || 'Failed to update email',
                  }
                );
              }}
            >
              {isUpdateTemplatePending ? (
                <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
              ) : (
                <FileCogIcon className="inline-block size-4 shrink-0 lg:mr-1" />
              )}
              <span className="hidden lg:inline-block">Update</span>
            </button>
          </div>
        )}
      </div>

      <div className="max-w-[calc(600px+80px)]! mx-auto px-10">
        <Label className="flex items-center font-normal">
          <span className="w-20 shrink-0 font-normal text-gray-600 after:ml-0.5 after:text-red-400 after:content-['*']">
            Subject
          </span>
          <Input
            className="h-auto rounded-none border-none py-2.5 font-normal focus-visible:ring-0 focus-visible:ring-offset-0"
            placeholder="Email Subject"
            type="text"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        </Label>
        <div className="flex items-center gap-1.5">
          <Label className="flex grow items-center font-normal">
            <span className="w-20 shrink-0 font-normal text-gray-600">
              From
            </span>
            <Input
              className="h-auto rounded-none border-none py-2.5 font-normal focus-visible:ring-0 focus-visible:ring-offset-0"
              placeholder="Arik Chakma <hello@maily.to>"
              type="text"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </Label>

          {!showReplyTo && (
            <button
              className="inline-block h-full shrink-0 bg-transparent px-1 text-sm text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed disabled:text-gray-400 disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-gray-400"
              type="button"
              onClick={() => {
                setShowReplyTo(true);
              }}
            >
              Reply-To
            </button>
          )}
        </div>

        {showReplyTo && (
          <Label className="flex items-center font-normal">
            <span className="w-20 shrink-0 font-normal text-gray-600">
              Reply-To
            </span>
            <div className="align-content-stretch flex grow items-center">
              <Input
                className="h-auto rounded-none border-none py-2.5 font-normal focus-visible:ring-0 focus-visible:ring-offset-0"
                placeholder="noreply@maily.to"
                type="text"
                value={replyTo}
                onChange={(event) => setReplyTo(event.target.value)}
              />
              <button
                className="flex h-10 shrink-0 items-center bg-transparent px-1 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                type="button"
                onClick={() => {
                  setReplyTo('');
                  setShowReplyTo(false);
                }}
              >
                <XIcon className="inline-block size-4" />
              </button>
            </div>
          </Label>
        )}

        <Label className="flex items-center font-normal">
          <span className="w-20 shrink-0 font-normal text-gray-600">To</span>
          <Input
            className="h-auto rounded-none border-none py-2.5 font-normal focus-visible:ring-0 focus-visible:ring-offset-0"
            placeholder="Email Recipient(s)"
            type="text"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </Label>

        <div className="relative my-6">
          <Input
            className="h-auto rounded-none border-x-0 border-gray-300 px-0 py-2.5 pr-5 text-base focus-visible:border-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0"
            placeholder="Preview Text"
            type="text"
            value={previewText}
            onChange={(event) => setPreviewText(event.target.value)}
          />
          <span className="absolute right-0 top-0 flex h-full items-center">
            <PreviewTextInfo />
          </span>
        </div>
      </div>

        <EmailEditor
          key={contentNonce}
          defaultContent={content}
          setEditor={setEditor}
          autofocus={autofocus}
        />
      </div>
      <EditorThemeSettings
        theme={editorTheme}
        onChange={setEditorTheme}
        className="w-xs shrink-0 border-l border-gray-200 px-6 py-6"
      />
    </div>
  );
}
