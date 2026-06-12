import { useMutation } from '@tanstack/react-query';
import type { Editor } from '@tiptap/core';
import {
  ChevronDownIcon,
  ClipboardCheckIcon,
  ClipboardIcon,
  FileTextIcon,
  Loader2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCopyToClipboard } from '~/hooks/use-copy-to-clipboard';
import { cn } from '~/lib/classname';
import { isSafari } from '~/lib/detect-browser';
import { httpPost } from '~/lib/http';

type CopyEmailHtmlProps = {
  previewText?: string;
  editor: Editor | null;
  templateId?: string;
  hasPublishedVersion?: boolean;
};

type PreviewEmailResponse = {
  html: string;
};

function htmlToPlainText(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  return doc.body.textContent?.trim() || '';
}

export function CopyEmailHtml(props: CopyEmailHtmlProps) {
  const {
    previewText = '',
    editor,
    templateId,
    hasPublishedVersion = false,
  } = props;

  const [_, copy] = useCopyToClipboard();
  const [isCopied, setIsCopied] = useState(false);
  const [source, setSource] = useState<'draft' | 'published'>('draft');
  const [format, setFormat] = useState<'html' | 'plaintext'>('html');

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async () => {
      const json = editor?.getJSON();
      return httpPost<PreviewEmailResponse>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        previewText,
        source,
        templateId,
      });
    },
  });

  const formatLabel = format === 'html' ? 'HTML' : 'Text';
  const buttonLabel = isCopied
    ? 'Copied'
    : `Copy ${formatLabel}`;

  async function handleCopy() {
    if (!editor && source === 'draft') {
      toast.error('No email content to copy');
      return;
    }

    if (source === 'published' && !hasPublishedVersion) {
      toast.error('No published version available');
      return;
    }

    const data = await mutateAsync();
    const textToCopy =
      format === 'html' ? data.html : htmlToPlainText(data.html);

    if (isSafari()) {
      toast.custom(
        (t) => (
          <div className="rounded-md border border-gray-200 bg-white p-2 text-sm shadow-sm">
            Please{' '}
            <button
              className="inline-flex items-center rounded-md bg-black px-1 text-white"
              onClick={async () => {
                toast.dismiss(t);
                const success = await copy(textToCopy);
                toast[success ? 'success' : 'error'](
                  success
                    ? `Email ${formatLabel} copied to clipboard`
                    : 'Failed to Copy'
                );
              }}
            >
              <ClipboardIcon className="inline-block size-3 shrink-0" />
              &nbsp;click here
            </button>{' '}
            to copy the email {formatLabel} to clipboard.{' '}
            <i>
              (Safari does not support copying HTML directly from async
              functions)
            </i>
          </div>
        ),
        {
          duration: 10000,
        }
      );
      return;
    }

    await copy(textToCopy);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  }

  return (
    <div className="flex items-center gap-0.5">
      {/* Source selector (only when published version exists) */}
      {hasPublishedVersion && (
        <div className="relative">
          <select
            className="h-[28px] appearance-none rounded-l-md border-none bg-gray-100 px-1.5 pr-5 text-xs text-gray-700 hover:bg-gray-200 focus:outline-none"
            value={source}
            onChange={(e) =>
              setSource(e.target.value as 'draft' | 'published')
            }
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
          <ChevronDownIcon className="pointer-events-none absolute right-1 top-1/2 size-3 -translate-y-1/2 text-gray-500" />
        </div>
      )}

      {/* Format selector */}
      <div className="relative">
        <select
          className={cn(
            'h-[28px] appearance-none border-none bg-gray-100 px-1.5 pr-5 text-xs text-gray-700 hover:bg-gray-200 focus:outline-none',
            !hasPublishedVersion && 'rounded-l-md'
          )}
          value={format}
          onChange={(e) => setFormat(e.target.value as 'html' | 'plaintext')}
        >
          <option value="html">HTML</option>
          <option value="plaintext">Plain Text</option>
        </select>
        <ChevronDownIcon className="pointer-events-none absolute right-1 top-1/2 size-3 -translate-y-1/2 text-gray-500" />
      </div>

      {/* Copy button */}
      <button
        className={cn(
          'flex min-h-[28px] cursor-pointer items-center justify-center rounded-r-md px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7',
          isCopied
            ? 'bg-green-200 text-green-600'
            : 'bg-black disabled:opacity-50'
        )}
        onClick={handleCopy}
        disabled={isPending || isCopied}
      >
        {isPending ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : (
          <>
            {isCopied ? (
              <ClipboardCheckIcon className="inline-block size-4 shrink-0 lg:mr-1" />
            ) : (
              <>
                {format === 'plaintext' ? (
                  <FileTextIcon className="inline-block size-4 shrink-0 lg:mr-1" />
                ) : (
                  <ClipboardIcon className="inline-block size-4 shrink-0 lg:mr-1" />
                )}
              </>
            )}
          </>
        )}

        <span className="hidden lg:inline-block">{buttonLabel}</span>
      </button>
    </div>
  );
}
