import { useMutation, useQuery } from '@tanstack/react-query';
import type { Editor, FocusPosition, JSONContent } from '@tiptap/core';
import {
  FileCogIcon,
  Loader2Icon,
  SaveIcon,
  XIcon,
  AsteriskIcon,
} from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';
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
import { useCopyToClipboard } from '~/hooks/use-copy-to-clipboard';
import { isSafari } from '~/lib/detect-browser';
import { ClipboardIcon } from 'lucide-react';

// Payload schema imports
import type { PayloadSchema, DocumentReference } from '@maily-to/render';
import {
  extractPayloadSchema,
  stripPayloadSchema,
  injectPayloadSchema,
  collectDocumentReferences,
} from '@maily-to/render';
import { PayloadSchemaEditor } from './payload-schema-editor';
import { PayloadValuesDialog } from './payload-values-dialog';

type UpdateTemplateData = {
  title: string;
  previewText: string;
  content: string;
};

type SaveTemplateResponse = {
  template: Database['public']['Tables']['mails']['Row'];
};

type PreviewEmailResponse = {
  html: string;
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
  const [_, copyToClipboard] = useCopyToClipboard();

  // ── Schema: extract from template content on load ────────────
  const initialContentParsed = useMemo(() => {
    const raw = template?.content || JSON.stringify(defaultEmailJSON);
    try {
      return JSON.parse(raw as string) as JSONContent;
    } catch {
      return { type: 'doc', content: [] } as JSONContent;
    }
  }, [template?.content]);

  const [payloadSchema, setPayloadSchema] = useState<
    PayloadSchema | undefined
  >(() => extractPayloadSchema(initialContentParsed));

  // Content for the editor — schema stripped so TipTap doesn't see it
  const editorContent = useMemo(
    () => JSON.stringify(stripPayloadSchema(initialContentParsed)),
    [initialContentParsed]
  );

  // ── Standard state ───────────────────────────────────────────
  const [subject, setSubject] = useState(template?.title || '');
  const [previewText, setPreviewText] = useState(template?.preview_text || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [showReplyTo, setShowReplyTo] = useState(false);
  const [replyTo, setReplyTo] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);

  // ── Preview dialog state (now controlled by parent) ──────────
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');

  // ── Payload values dialog state ──────────────────────────────
  const [payloadDialogOpen, setPayloadDialogOpen] = useState(false);
  const [payloadDialogAction, setPayloadDialogAction] = useState<
    'preview' | 'copy' | 'send' | null
  >(null);

  // ── Helper: get content with schema injected ─────────────────
  const getContentWithSchema = useCallback((): JSONContent | null => {
    const json = editor?.getJSON();
    if (!json) return null;
    return injectPayloadSchema(json, payloadSchema);
  }, [editor, payloadSchema]);

  // ── Helper: get content string for API calls ─────────────────
  const getContentString = useCallback((): string | null => {
    const json = getContentWithSchema();
    if (!json) return null;
    return JSON.stringify(json);
  }, [getContentWithSchema]);

  // ── Document references (for schema editor warnings) ─────────
  const documentReferences = useMemo<DocumentReference[]>(() => {
    const json = editor?.getJSON();
    if (!json) return [];
    return collectDocumentReferences(json);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // ── Mutations ────────────────────────────────────────────────
  const { mutateAsync: updateTemplate, isPending: isUpdateTemplatePending } =
    useMutation({
      mutationFn: (data: UpdateTemplateData) => {
        return httpPost(`/api/v1/templates/${template?.id}`, data);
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
        navigate(`/templates/${data.template.id}`);
      },
    });

  const { mutateAsync: previewEmail, isPending: isPreviewPending } =
    useMutation({
      mutationFn: async (payloadValues?: Record<string, unknown>) => {
        const contentStr = getContentString();
        if (!contentStr) {
          throw new FetchError(400, 'Editor content is empty');
        }
        return httpPost<PreviewEmailResponse>('/api/v1/emails/preview', {
          content: contentStr,
          previewText,
          payloadValues,
        });
      },
    });

  const {
    mutateAsync: sendTestEmail,
    isPending: isSendTestEmailPending,
  } = useMutation({
    mutationFn: async (payloadValues?: Record<string, unknown>) => {
      const contentStr = getContentString();
      if (!contentStr) {
        throw new FetchError(400, 'Editor content is empty');
      }
      return httpPost(`/api/v1/emails/send`, {
        subject,
        previewText,
        from,
        to,
        replyTo,
        content: contentStr,
        payloadValues,
      });
    },
  });

  // ── Action dispatchers ───────────────────────────────────────
  const openPayloadDialog = useCallback(
    (action: 'preview' | 'copy' | 'send') => {
      setPayloadDialogAction(action);
      setPayloadDialogOpen(true);
    },
    []
  );

  const doPreview = useCallback(
    async (payloadValues?: Record<string, unknown>) => {
      try {
        const data = await previewEmail(payloadValues);
        setPreviewHtml(data.html);
        setPreviewOpen(true);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to preview email');
      }
    },
    [previewEmail]
  );

  const doCopy = useCallback(
    async (payloadValues?: Record<string, unknown>) => {
      try {
        const data = await previewEmail(payloadValues);
        if (isSafari()) {
          toast.custom(
            (t) => (
              <div className="rounded-md border border-gray-200 bg-white p-2 text-sm shadow-sm">
                Please{' '}
                <button
                  className="inline-flex items-center rounded-md bg-black px-1 text-white"
                  onClick={async () => {
                    toast.dismiss(t);
                    const success = await copyToClipboard(data.html);
                    toast[success ? 'success' : 'error'](
                      success
                        ? 'Email HTML copied to clipboard'
                        : 'Failed to Copy'
                    );
                  }}
                >
                  <ClipboardIcon className="inline-block size-3 shrink-0" />
                  &nbsp;click here
                </button>{' '}
                to copy the email HTML to clipboard.{' '}
                <i>
                  (Safari does not support copying HTML directly from async
                  functions)
                </i>
              </div>
            ),
            { duration: 10000 }
          );
        } else {
          await copyToClipboard(data.html);
          toast.success('Email HTML copied to clipboard');
        }
      } catch (err: any) {
        toast.error(err?.message || 'Failed to copy HTML');
      }
    },
    [previewEmail, copyToClipboard]
  );

  const doSend = useCallback(
    async (payloadValues?: Record<string, unknown>) => {
      toast.promise(sendTestEmail(payloadValues), {
        loading: 'Sending Test Email...',
        success: 'Test Email has been sent',
        error: (err) => err?.message || 'Failed to send test email',
      });
    },
    [sendTestEmail]
  );

  // ── Handle payload dialog confirmation ───────────────────────
  const handlePayloadConfirm = useCallback(
    (values: Record<string, unknown>) => {
      setPayloadDialogOpen(false);
      if (payloadDialogAction === 'preview') {
        doPreview(values);
      } else if (payloadDialogAction === 'copy') {
        doCopy(values);
      } else if (payloadDialogAction === 'send') {
        doSend(values);
      }
    },
    [payloadDialogAction, doPreview, doCopy, doSend]
  );

  // ── Handler for Copy without schema ──────────────────────────
  const handleCopyWithoutSchema = useCallback(async (): Promise<string> => {
    const data = await previewEmail(undefined);
    return data.html;
  }, [previewEmail]);

  const isAnyPending = isPreviewPending || isSendTestEmailPending;

  return (
    <>
      <div className="max-w-[calc(600px+80px)]! mx-auto mb-8 flex items-center justify-between gap-1.5 px-10 pt-5">
        <div className="flex items-center gap-1.5">
          <ApiKeyConfigDialog
            apiKey={apiKeyConfig?.apiKey}
            provider={apiKeyConfig?.provider}
          />

          {/* Preview button */}
          <button
            className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
            type="button"
            disabled={isAnyPending}
            onClick={() => {
              if (!editor) {
                toast.error('No email content to preview');
                return;
              }
              if (payloadSchema) {
                openPayloadDialog('preview');
              } else {
                doPreview();
              }
            }}
          >
            {isPreviewPending ? (
              <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
            ) : (
              <svg
                className="inline-block size-4 shrink-0 lg:mr-1"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
            <span className="hidden lg:inline-block">Preview Email</span>
          </button>

          <CopyEmailHtml
            previewText={previewText}
            editor={editor}
            payloadSchema={payloadSchema}
            getContentWithSchema={getContentWithSchema}
            openPayloadDialog={openPayloadDialog}
            onCopyWithoutSchema={handleCopyWithoutSchema}
          />

          <button
            className="flex items-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            disabled={isSendTestEmailPending}
            onClick={() => {
              if (payloadSchema) {
                openPayloadDialog('send');
              } else {
                doSend();
              }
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
              const json = getContentWithSchema();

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
            <DeleteEmailDialog templateId={template.id} />
            <button
              className={cn(
                'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7'
              )}
              disabled={isUpdateTemplatePending}
              onClick={() => {
                const json = getContentWithSchema();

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

      {/* Payload Schema Editor */}
      <div className="max-w-[calc(600px+80px)]! mx-auto px-10 mt-2">
        <PayloadSchemaEditor
          schema={payloadSchema}
          onSchemaChange={setPayloadSchema}
          documentReferences={documentReferences}
        />
      </div>

      <EmailEditor
        defaultContent={editorContent}
        setEditor={setEditor}
        autofocus={autofocus}
      />

      {/* Preview dialog (controlled by parent) */}
      <PreviewEmailDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        subject={subject}
        previewText={previewText}
        html={previewHtml}
      />

      {/* Payload Values Dialog (for schema-gated actions) */}
      {payloadSchema && (
        <PayloadValuesDialog
          open={payloadDialogOpen}
          onOpenChange={setPayloadDialogOpen}
          schema={payloadSchema}
          onConfirm={handlePayloadConfirm}
          actionLabel={
            payloadDialogAction === 'preview'
              ? 'Preview'
              : payloadDialogAction === 'copy'
                ? 'Copy HTML'
                : 'Send'
          }
          isPending={isAnyPending}
        />
      )}
    </>
  );
}
