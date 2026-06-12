import { useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { httpPost } from '~/lib/http';
import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { EmailPreviewIFrame } from './email-preview-iframe';
import { EyeIcon, Loader2Icon } from 'lucide-react';
import { toast } from 'sonner';
import type { PlainTextStrategy } from '@maily-to/render';
import { cn } from '~/lib/classname';

type PreviewEmailDialogProps = {
  subject?: string;
  previewText?: string;
  plainTextStrategy?: PlainTextStrategy;
  editor: Editor | null;
};

type PreviewEmailResponse = {
  html: string;
  text: string;
};

export function PreviewEmailDialog(props: PreviewEmailDialogProps) {
  const { subject = '', previewText = '', plainTextStrategy, editor } = props;

  const [open, setOpen] = useState(false);
  const [html, setHtml] = useState('');
  const [text, setText] = useState('');
  const [view, setView] = useState<'html' | 'text'>('html');

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const json = editor?.getJSON();
      return httpPost<PreviewEmailResponse>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        previewText,
        plainTextStrategy,
      });
    },
    onSuccess: (data) => {
      setHtml(data?.html);
      setText(data?.text);
      setOpen(true);
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to preview email');
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();

          if (!editor) {
            toast.error('No email content to preview');
            return;
          }

          setHtml('');
          setText('');
          setView('html');
          mutate();
        }}
        disabled={isPending}
      >
        {isPending ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : (
          <EyeIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        )}
        <span className="hidden lg:inline-block">Preview Email</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] flex max-w-[620px] flex-col border-none bg-transparent p-0 shadow-none max-[680px]:h-full max-[680px]:border-0 max-[680px]:p-2">
          <DialogHeader className="sr-only">
            <DialogTitle>Preview Email</DialogTitle>
            <DialogDescription>
              Preview of the email that end users will receive
            </DialogDescription>
          </DialogHeader>

          <div className="shadow-xs flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-3">
            <div className="flex size-8 items-center justify-center rounded-full border border-gray-200 bg-white text-sm">
              AC
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-medium">Arik Chakma</h3>
              <h4 className="text-sm">{subject || 'Your Subject Goes Here'}</h4>
              <p className="text-sm text-gray-500">
                {previewText ||
                  'This is a preview text of your email, that will be shown in the inbox preview...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 self-start rounded-lg border border-gray-200 bg-white p-1">
            {(['html', 'text'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                className={cn(
                  'rounded-md px-3 py-1 text-sm capitalize',
                  view === item
                    ? 'bg-black text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                )}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="shadow-xs flex min-h-[75vh] w-full grow overflow-hidden rounded-xl border border-gray-200 bg-white">
            {view === 'html' ? (
              <EmailPreviewIFrame
                wrapperClassName="w-full"
                className="h-full w-full grow"
                innerHTML={html}
              />
            ) : (
              <pre className="h-full w-full grow overflow-auto whitespace-pre-wrap break-words p-4 text-sm text-gray-800">
                {text}
              </pre>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
