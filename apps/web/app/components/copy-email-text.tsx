import { useMutation } from '@tanstack/react-query';
import type { JSONContent } from '@tiptap/core';
import { ClipboardCheckIcon, FileTextIcon, Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useCopyToClipboard } from '~/hooks/use-copy-to-clipboard';
import { cn } from '~/lib/classname';
import { httpPost } from '~/lib/http';

type CopyEmailTextProps = {
  previewText?: string;
  // Resolved content for the active source (draft or published).
  content: JSONContent | null;
};

type PreviewTextResponse = {
  text: string;
};

// Copies the plain-text rendering of the active content. Uses the same preview
// endpoint as Copy HTML, but with `plainText: true`.
export function CopyEmailText(props: CopyEmailTextProps) {
  const { previewText = '', content } = props;

  const [_, copy] = useCopyToClipboard();
  const [isCopied, setIsCopied] = useState(false);

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async () => {
      return httpPost<PreviewTextResponse>('/api/v1/emails/preview', {
        content: JSON.stringify(content),
        previewText,
        plainText: true,
      });
    },
  });

  return (
    <button
      className={cn(
        'flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed max-lg:w-7',
        isCopied
          ? 'bg-green-200 text-green-600'
          : 'bg-black disabled:opacity-50'
      )}
      onClick={async () => {
        if (!content) {
          toast.error('No email content to copy');
          return;
        }

        const data = await mutateAsync();
        const success = await copy(data.text);
        if (!success) {
          toast.error('Failed to Copy');
          return;
        }

        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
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
            <FileTextIcon className="inline-block size-4 shrink-0 lg:mr-1" />
          )}
        </>
      )}

      <span className="hidden lg:inline-block">
        {isCopied ? 'Copied' : 'Copy Text'}
      </span>
    </button>
  );
}
