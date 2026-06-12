import { useMutation, useQuery } from '@tanstack/react-query';
import type { Editor, FocusPosition } from '@tiptap/core';
import {
  FileCogIcon,
  Loader2Icon,
  SaveIcon,
  XIcon,
  AsteriskIcon,
  LanguagesIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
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
import { Select } from './ui/select';
import defaultEmailJSON from '~/lib/default-editor-json.json';
import {
  ApiKeyConfigDialog,
  apiKeyQueryOptions,
} from './api-key-config-dialog';
import {
  type LocaleVariant,
  type LocalizedTemplate,
  addLocale,
  getVariant,
  migrateLegacyContent,
  removeLocale,
  resolveLocale,
  serializeTemplate,
  setDefaultLocale,
  upsertVariant,
} from '~/lib/localized-template';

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

const localeControlButtonClassName =
  'inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50';

export function EmailEditorSandbox(props: EmailEditorSandboxProps) {
  const { template, showSaveButton = true, autofocus } = props;

  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { data: apiKeyConfig } = useQuery(apiKeyQueryOptions());

  // The whole template is a single locale-keyed envelope stored in `content`.
  // Legacy rows (a raw TipTap doc) are upgraded on read; a brand-new template
  // seeds the default locale with the starter document.
  const [tpl, setTpl] = useState<LocalizedTemplate>(() =>
    migrateLegacyContent(template?.content ?? defaultEmailJSON, {
      title: template?.title,
      previewText: template?.preview_text,
    })
  );
  const [activeLocale, setActiveLocale] = useState(tpl.defaultLocale);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [showReplyTo, setShowReplyTo] = useState(false);
  const [replyTo, setReplyTo] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);

  // The active locale's subject/preview text live in the envelope (per-locale).
  // The editor holds the active locale's *content* until it is synced back on a
  // locale switch or save.
  const activeVariant = getVariant(tpl, activeLocale);
  const subject = activeVariant.subject;
  const previewText = activeVariant.previewText;

  // Effective render inputs for the active locale (shared config deep-merged with
  // this locale's overrides). Every output flow (Preview / Copy HTML / Send)
  // uses this so a locale never leaks the default variant's theme/policy.
  const resolved = resolveLocale(tpl, activeLocale);

  function patchActiveVariant(patch: Partial<LocaleVariant>) {
    setTpl((prev) => upsertVariant(prev, activeLocale, patch));
  }

  // Fold the live editor content for the active locale back into `base`.
  function withSyncedContent(base: LocalizedTemplate): LocalizedTemplate {
    const json = editor?.getJSON();
    return json ? upsertVariant(base, activeLocale, { content: json }) : base;
  }

  function handleLocaleChange(nextLocale: string) {
    if (nextLocale === activeLocale) {
      return;
    }
    // Persist the current locale's editor content before swapping the document.
    setTpl((prev) => withSyncedContent(prev));
    setActiveLocale(nextLocale);
  }

  function handleAddLocale() {
    const code = window.prompt('New locale code (e.g. fr, es, de)')?.trim();
    if (!code) {
      return;
    }
    if (tpl.variants[code]) {
      toast.error(`Locale "${code}" already exists`);
      setActiveLocale(code);
      return;
    }
    // Seed the new locale from the current one (content + per-locale config,
    // never its publish snapshot — addLocale drops it).
    setTpl((prev) =>
      addLocale(withSyncedContent(prev), code, { copyFromLocale: activeLocale })
    );
    setActiveLocale(code);
  }

  function handleSetDefaultLocale() {
    setTpl((prev) => setDefaultLocale(withSyncedContent(prev), activeLocale));
  }

  function handleRemoveLocale() {
    if (activeLocale === tpl.defaultLocale) {
      toast.error('Cannot remove the default locale');
      return;
    }
    const fallback = tpl.defaultLocale;
    setTpl((prev) => removeLocale(prev, activeLocale));
    setActiveLocale(fallback);
  }

  // Build the payload to persist: sync the active editor content first, then
  // mirror the default locale's subject/preview text onto the shared columns
  // (`title` is the SHARED template name) so the template list stays meaningful.
  function buildSavePayload():
    | { ok: true; data: UpdateTemplateData }
    | { ok: false; error: string } {
    const json = editor?.getJSON();
    if (!json) {
      return {
        ok: false,
        error: 'Subject, Preview Text and Content are required',
      };
    }
    const envelope = upsertVariant(tpl, activeLocale, { content: json });
    const defaultVariant = getVariant(envelope, envelope.defaultLocale);
    const title = defaultVariant.subject.trim();
    if (!title) {
      return {
        ok: false,
        error: 'Subject, Preview Text and Content are required',
      };
    }
    if (title.length < 3) {
      return { ok: false, error: 'Subject must be at least 3 characters' };
    }
    return {
      ok: true,
      data: {
        title,
        previewText: defaultVariant.previewText.trim(),
        content: serializeTemplate(envelope),
      },
    };
  }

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
          // Active locale's resolved theme + plain-text policy.
          theme: resolved.theme,
          plainText: resolved.plainText,
        });
      },
    });

  return (
    <>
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
            theme={resolved.theme}
          />
          <CopyEmailHtml
            previewText={previewText}
            editor={editor}
            theme={resolved.theme}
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
              const result = buildSavePayload();
              if (!result.ok) {
                toast.error(result.error);
                return;
              }

              toast.promise(saveTemplate(result.data), {
                loading: 'Saving Template...',
                success: 'Template has been saved',
                error: (err) => err?.message || 'Failed to save email',
              });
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
                const result = buildSavePayload();
                if (!result.ok) {
                  toast.error(result.error);
                  return;
                }

                toast.promise(updateTemplate(result.data), {
                  loading: 'Updating Template...',
                  success: 'Template has been updated',
                  error: (err) => err?.message || 'Failed to update email',
                });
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

      <div className="max-w-[calc(600px+80px)]! mx-auto mb-2 flex flex-wrap items-center gap-1.5 px-10">
        <span className="flex items-center gap-1 text-sm font-normal text-gray-600">
          <LanguagesIcon className="size-4" />
          Locale
        </span>
        <Select
          label="Active locale"
          options={tpl.locales.map((locale) => ({
            value: locale,
            label:
              locale === tpl.defaultLocale ? `${locale} (default)` : locale,
          }))}
          value={activeLocale}
          onValueChange={handleLocaleChange}
        />
        <button
          type="button"
          className={localeControlButtonClassName}
          onClick={handleAddLocale}
        >
          <PlusIcon className="size-4" />
          Add locale
        </button>
        {activeLocale !== tpl.defaultLocale && (
          <button
            type="button"
            className={localeControlButtonClassName}
            onClick={handleSetDefaultLocale}
          >
            <StarIcon className="size-4" />
            Set default
          </button>
        )}
        {activeLocale !== tpl.defaultLocale && (
          <button
            type="button"
            className={cn(localeControlButtonClassName, 'hover:text-red-600')}
            onClick={handleRemoveLocale}
            aria-label="Remove locale"
          >
            <Trash2Icon className="size-4" />
          </button>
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
            onChange={(event) =>
              patchActiveVariant({ subject: event.target.value })
            }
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
            onChange={(event) =>
              patchActiveVariant({ previewText: event.target.value })
            }
          />
          <span className="absolute right-0 top-0 flex h-full items-center">
            <PreviewTextInfo />
          </span>
        </div>
      </div>

      <EmailEditor
        key={activeLocale}
        defaultContent={JSON.stringify(getVariant(tpl, activeLocale).content)}
        setEditor={setEditor}
        autofocus={autofocus}
      />
    </>
  );
}
