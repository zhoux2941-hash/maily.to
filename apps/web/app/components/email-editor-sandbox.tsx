import { useMutation, useQuery } from '@tanstack/react-query';
import type { Editor, FocusPosition } from '@tiptap/core';
import {
  FileCogIcon,
  Loader2Icon,
  SaveIcon,
  XIcon,
  AsteriskIcon,
  PanelRightIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import { FetchError, httpPost } from '~/lib/http';
import type {
  TemplateWithVariants,
  TemplateVariant,
  PlainTextStrategy,
  SceneDataset,
} from '~/lib/locale-boundary';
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
import { LocaleSwitcher } from './locale-switcher';
import { VariantHistoryPanel } from './variant-history-panel';
import { SceneDatasetsEditor } from './scene-datasets-editor';
import { PlainTextStrategyEditor } from './plain-text-strategy-editor';
import { PublishVariantButton } from './publish-variant-button';
import { useActiveLocale } from '~/hooks/use-active-locale';
import {
  addVariant,
  deleteVariant,
  updateVariant,
} from '~/hooks/use-template-with-variants';

type UpdateTemplateData = {
  title: string;
  locale: string;
  subject: string;
  previewText: string;
  content: string;
};

type EmailEditorSandboxProps = {
  templateData?: TemplateWithVariants;
  showSaveButton?: boolean;
  autofocus?: FocusPosition;
};

export function EmailEditorSandbox(props: EmailEditorSandboxProps) {
  const { templateData, showSaveButton = true, autofocus } = props;

  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const { data: apiKeyConfig } = useQuery(apiKeyQueryOptions());

  // --- Locale management ---
  const localeInfo = templateData
    ? useActiveLocale(templateData)
    : {
        activeLocale: 'en',
        setActiveLocale: () => {},
        availableLocales: ['en'],
        activeVariant: undefined as TemplateVariant | undefined,
        defaultLocale: 'en',
      };

  const { activeLocale, setActiveLocale, availableLocales, activeVariant, defaultLocale } =
    localeInfo;

  // --- Local state derived from active variant ---
  const [subject, setSubject] = useState(activeVariant?.subject || '');
  const [previewText, setPreviewText] = useState(activeVariant?.previewText || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showReplyTo, setShowReplyTo] = useState(false);
  const [replyTo, setReplyTo] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [showSidePanel, setShowSidePanel] = useState(false);

  // Per-locale scene datasets and plain text strategy (local state until save)
  const [sceneDatasets, setSceneDatasets] = useState<Record<string, SceneDataset>>(
    (activeVariant?.sceneDatasets as Record<string, SceneDataset>) || {}
  );
  const [plainTextStrategy, setPlainTextStrategy] =
    useState<PlainTextStrategy | null>(
      (activeVariant?.plainTextStrategy as PlainTextStrategy) || null
    );

  // --- Sync state when locale changes ---
  const prevLocaleRef = useRef(activeLocale);
  useEffect(() => {
    if (prevLocaleRef.current !== activeLocale && activeVariant) {
      // Swap editor content
      const contentStr =
        typeof activeVariant.content === 'string'
          ? activeVariant.content
          : JSON.stringify(activeVariant.content);
      const parsed = contentStr ? JSON.parse(contentStr) : null;
      if (editor && parsed) {
        editor.commands.setContent(parsed);
      } else if (editor) {
        editor.commands.setContent(defaultEmailJSON);
      }

      setSubject(activeVariant.subject || '');
      setPreviewText(activeVariant.previewText || '');
      setSceneDatasets(
        (activeVariant.sceneDatasets as Record<string, SceneDataset>) || {}
      );
      setPlainTextStrategy(
        (activeVariant.plainTextStrategy as PlainTextStrategy) || null
      );

      prevLocaleRef.current = activeLocale;
    }
  }, [activeLocale, activeVariant, editor]);

  // --- Mutations ---
  const { mutateAsync: updateTemplate, isPending: isUpdateTemplatePending } =
    useMutation({
      mutationFn: (data: UpdateTemplateData) => {
        return httpPost(`/api/v1/templates/${templateData?.template.id}`, data);
      },
      onSettled: () => {
        revalidator.revalidate();
      },
    });

  const { mutateAsync: saveTemplate, isPending: isSaveTemplatePending } =
    useMutation({
      mutationFn: (data: UpdateTemplateData) => {
        return httpPost(`/api/v1/templates`, {
          title: data.title,
          previewText: data.previewText,
          content: data.content,
          locale: data.locale,
        });
      },
      onSuccess: (data: any) => {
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
          locale: activeLocale,
          theme: templateData?.template.theme || null,
          plainTextStrategy,
        });
      },
    });

  const { mutateAsync: addLocaleVariant } = useMutation({
    mutationFn: (locale: string) => {
      return addVariant(templateData!.template.id, { locale });
    },
    onSuccess: () => {
      revalidator.revalidate();
    },
  });

  const { mutateAsync: removeLocaleVariant } = useMutation({
    mutationFn: (variantId: string) => {
      return deleteVariant(templateData!.template.id, variantId);
    },
    onSuccess: () => {
      revalidator.revalidate();
      // If we removed the active locale, switch to default
      if (activeLocale !== defaultLocale) {
        setActiveLocale(defaultLocale);
      }
    },
  });

  const { mutateAsync: saveVariantSettings } = useMutation({
    mutationFn: (data: {
      sceneDatasets?: string;
      plainTextStrategy?: string;
    }) => {
      return updateVariant(
        templateData!.template.id,
        activeVariant!.id,
        data
      );
    },
    onSuccess: () => {
      revalidator.revalidate();
    },
  });

  // --- Handlers ---
  const handleAddLocale = useCallback(
    async (locale: string) => {
      try {
        await addLocaleVariant(locale);
        toast.success(`Added locale: ${locale}`);
        setActiveLocale(locale);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to add locale');
      }
    },
    [addLocaleVariant, setActiveLocale]
  );

  const handleRemoveLocale = useCallback(
    async (locale: string) => {
      if (locale === defaultLocale) {
        toast.error('Cannot remove the default locale');
        return;
      }
      const variant = templateData?.variants.find((v) => v.locale === locale);
      if (!variant) return;

      try {
        await removeLocaleVariant(variant.id);
        toast.success(`Removed locale: ${locale}`);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to remove locale');
      }
    },
    [removeLocaleVariant, templateData, defaultLocale]
  );

  const handleSaveSceneDatasets = useCallback(
    async (datasets: Record<string, SceneDataset>) => {
      setSceneDatasets(datasets);
      try {
        await saveVariantSettings({
          sceneDatasets: JSON.stringify(datasets),
        });
        toast.success('Scene datasets saved');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to save scene datasets');
      }
    },
    [saveVariantSettings]
  );

  const handleSavePlainTextStrategy = useCallback(
    async (strategy: PlainTextStrategy | null) => {
      setPlainTextStrategy(strategy);
      try {
        await saveVariantSettings({
          plainTextStrategy: strategy ? JSON.stringify(strategy) : undefined,
        });
        toast.success('Plain text strategy saved');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to save plain text strategy');
      }
    },
    [saveVariantSettings]
  );

  // --- Shared theme (from template shell, applies to all locales) ---
  const sharedTheme = templateData?.template.theme || undefined;

  // --- Determine default content for editor ---
  const defaultContent = activeVariant
    ? typeof activeVariant.content === 'string'
      ? activeVariant.content
      : JSON.stringify(activeVariant.content)
    : JSON.stringify(defaultEmailJSON);

  return (
    <div className="flex">
      {/* Main editor area */}
      <div className="flex-1">
        {/* Toolbar */}
        <div className="max-w-[calc(600px+80px)]! mx-auto mb-8 flex flex-col gap-2 px-10 pt-5">
          {/* Top toolbar row */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <ApiKeyConfigDialog
                apiKey={apiKeyConfig?.apiKey}
                provider={apiKeyConfig?.provider}
              />
              <PreviewEmailDialog
                subject={subject}
                previewText={previewText}
                editor={editor}
                locale={activeLocale}
                plainTextStrategy={plainTextStrategy}
                theme={sharedTheme}
              />
              <CopyEmailHtml
                previewText={previewText}
                editor={editor}
                locale={activeLocale}
                plainTextStrategy={plainTextStrategy}
                theme={sharedTheme}
              />
              <button
                className="flex items-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                type="submit"
                disabled={isSendTestEmailPending}
                onClick={() => {
                  toast.promise(sendTestEmail(), {
                    loading: 'Sending Test Email...',
                    success: 'Test Email has been sent',
                    error: (err: any) =>
                      err?.message || 'Failed to send test email',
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

            {/* Right side toolbar buttons */}
            <div className="flex items-center gap-1.5">
              {/* Publish button (when editing saved template with a variant) */}
              {templateData?.template.id && activeVariant && (
                <PublishVariantButton
                  templateId={templateData.template.id}
                  variantId={activeVariant.id}
                  locale={activeLocale}
                  publishedAt={activeVariant.publishedAt}
                  onPublished={() => revalidator.revalidate()}
                />
              )}

              {/* Side panel toggle */}
              {templateData?.template.id && (
                <button
                  className={cn(
                    'flex items-center rounded-md px-2 py-1 text-sm transition-colors',
                    showSidePanel
                      ? 'bg-black text-white'
                      : 'bg-white text-black hover:bg-gray-100'
                  )}
                  onClick={() => setShowSidePanel(!showSidePanel)}
                  title="Toggle side panel (History, Scene Data, Plain Text)"
                >
                  <PanelRightIcon className="size-4" />
                </button>
              )}

              {!templateData?.template.id && showSaveButton && (
                <button
                  className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7"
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
                        locale: activeLocale,
                        subject: trimmedSubject,
                        previewText: trimmedPreviewText,
                        content: JSON.stringify(json),
                      }),
                      {
                        loading: 'Saving Template...',
                        success: 'Template has been saved',
                        error: (err: any) =>
                          err?.message || 'Failed to save email',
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

              {templateData?.template.id && (
                <div className="flex items-center gap-1.5">
                  <DeleteEmailDialog
                    templateId={templateData.template.id}
                  />
                  <button
                    className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7"
                    disabled={isUpdateTemplatePending}
                    onClick={() => {
                      const json = editor?.getJSON();
                      const trimmedSubject = subject.trim();
                      const trimmedPreviewText = previewText.trim();
                      if (!trimmedSubject || !json) {
                        toast.error(
                          'Subject, Preview Text and Content are required'
                        );
                        return;
                      }
                      if (trimmedSubject.length < 3) {
                        toast.error('Subject must be at least 3 characters');
                        return;
                      }
                      toast.promise(
                        updateTemplate({
                          title: templateData.template.title,
                          locale: activeLocale,
                          subject: trimmedSubject,
                          previewText: trimmedPreviewText,
                          content: JSON.stringify(json),
                        }),
                        {
                          loading: 'Updating Template...',
                          success: 'Template has been updated',
                          error: (err: any) =>
                            err?.message || 'Failed to update email',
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
          </div>

          {/* Locale switcher row */}
          {templateData && availableLocales.length > 0 && (
            <LocaleSwitcher
              activeLocale={activeLocale}
              availableLocales={availableLocales}
              defaultLocale={defaultLocale}
              onLocaleChange={setActiveLocale}
              onAddLocale={handleAddLocale}
              onRemoveLocale={handleRemoveLocale}
            />
          )}
        </div>

        {/* Metadata fields */}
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
                onClick={() => setShowReplyTo(true)}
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

        {/* Editor */}
        <EmailEditor
          key={`${activeLocale}-${activeVariant?.id || 'new'}`}
          defaultContent={defaultContent}
          setEditor={setEditor}
          autofocus={autofocus}
        />
      </div>

      {/* Side panel: History, Scene Datasets, Plain Text Strategy */}
      {showSidePanel && templateData?.template.id && (
        <div className="w-80 shrink-0 border-l border-gray-200 bg-gray-50 p-4">
          <div className="space-y-3">
            <VariantHistoryPanel
              templateId={templateData.template.id}
              variantId={activeVariant?.id}
              locale={activeLocale}
              onRollbackComplete={() => revalidator.revalidate()}
            />

            <SceneDatasetsEditor
              sceneDatasets={sceneDatasets}
              onChange={handleSaveSceneDatasets}
            />

            <PlainTextStrategyEditor
              strategy={plainTextStrategy}
              onChange={handleSavePlainTextStrategy}
            />
          </div>
        </div>
      )}
    </div>
  );
}
