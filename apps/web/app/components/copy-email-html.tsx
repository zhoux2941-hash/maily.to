import { useMutation } from '@tanstack/react-query';
import type { Editor } from '@tiptap/core';
import {
  ClipboardCheckIcon,
  ClipboardIcon,
  Loader2Icon,
  ChevronDownIcon,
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
  plainTextStrategy?: 'auto' | 'mixed' | 'manual';
  plainTextContent?: string | null;
};

type PreviewEmailResponse = {
  html: string;
  plainText: string;
};

export function CopyEmailHtml(props: CopyEmailHtmlProps) {
  const {
    previewText = '',
    editor,
    plainTextStrategy = 'auto',
    plainTextContent = null,
  } = props;

  const [_, copy] = useCopyToClipboard();
  const [isCopied, setIsCopied] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async () => {
      const json = editor?.getJSON();
      return httpPost<PreviewEmailResponse>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        previewText,
        plainTextStrategy,
        plainTextContent,
      });
    },
  });

  const handleCopy = async (type: 'html' | 'plainText') => {
    if (!editor) {
      toast.error('No email content to copy');
      return;
    }

    const data = await mutateAsync();
    const content = type === 'html' ? data.html : data.plainText;
    const label = type === 'html' ? 'Email HTML' : 'Plain text';

    if (isSafari()) {
      toast.custom(
        (t) => (
          <div className="rounded-md border border-gray-200 bg-white p-2 text-sm shadow-sm">
            Please{' '}
            <button
              className="inline-flex items-center rounded-md bg-black px-1 text-white"
              onClick={async () => {
                toast.dismiss(t);
                const success = await copy(content);
                toast[success ? 'success' : 'error'](
                  success
                    ? `${label} copied to clipboard`
                    : 'Failed to Copy'
                );
              }}
            >
              <ClipboardIcon className="inline-block size-3 shrink-0" />
              &nbsp;click here
            </button>{' '}
            to copy the {label.toLowerCase()} to clipboard.{' '}
            <i>
              (Safari does not support copying directly from async functions)
            </i>
          </div>
        ),
        {
          duration: 10000,
        }
      );
      return;
    }

    await copy(content);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    setShowDropdown(false);
  };

  return (
    <div className="relative">
      <button
        className={cn(
          'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7',
          isCopied
            ? 'bg-green-200 text-green-600'
            : 'bg-black disabled:opacity-50'
        )}
        onClick={async (e) => {
          // Default behavior: copy HTML. Long press or dropdown for options
          await handleCopy('html');
        }}
        disabled={isPending || isCopied}
      >
        {isPending ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : (
          <>
            {isCopied ? (
              <ClipboardCheckIcon className="inline-block size-4 shrink-0 lg:mr-1" />
            ) : (
              <ClipboardIcon className="inline-block size-4 shrink-0 lg:mr-1" />
            )}
          </>
        )}

        <span className="hidden lg:inline-block">
          {isCopied ? 'Copied' : 'Copy HTML'}
        </span>
      </button>

      <button
        className="ml-0.5 flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-1 text-sm text-white hover:bg-gray-800"
        onClick={() => setShowDropdown(!showDropdown)}
        title="Copy options"
      >
        <ChevronDownIcon className="size-3" />
      </button>

      {showDropdown && (
        <div className="absolute left-0 top-full z-50 mt-1 flex flex-col rounded-md border border-gray-200 bg-white shadow-lg">
          <button
            className="px-3 py-1.5 text-left text-sm hover:bg-gray-100"
            onClick={() => handleCopy('html')}
          >
            Copy HTML
          </button>
          <button
            className="px-3 py-1.5 text-left text-sm hover:bg-gray-100"
            onClick={() => handleCopy('plainText')}
          >
            Copy Plain Text
          </button>
        </div>
      )}
    </div>
  );
}
