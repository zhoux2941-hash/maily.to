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
import { useEffect, useState } from 'react';
import { EmailPreviewIFrame } from './email-preview-iframe';
import { EyeIcon, Loader2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';
import type { Dataset } from '~/types/dataset';
import { DatasetSelect } from './datasets/dataset-select';

type PreviewEmailDialogProps = {
  subject?: string;
  previewText?: string;
  editor: Editor | null;
  datasets: Dataset[];
  selectedDatasetId: string | null;
  onSelectDataset: (id: string | null) => void;
  currentPayload?: Record<string, any>;
};

type PreviewEmailResponse = {
  html: string;
};

type PreviewMode = 'html' | 'text';

export function PreviewEmailDialog(props: PreviewEmailDialogProps) {
  const {
    subject = '',
    previewText = '',
    editor,
    datasets,
    selectedDatasetId,
    onSelectDataset,
    currentPayload,
  } = props;

  const [open, setOpen] = useState(false);
  const [html, setHtml] = useState('');
  const [mode, setMode] = useState<PreviewMode>('html');

  const { mutate, isPending } = useMutation({
    mutationFn: async (vars: { plainText: boolean }) => {
      const json = editor?.getJSON();
      return httpPost<PreviewEmailResponse>('/api/v1/emails/preview', {
        content: JSON.stringify(json),
        previewText,
        payload: currentPayload,
        plainText: vars.plainText,
      });
    },
    onSuccess: (data) => {
      setHtml(data?.html ?? '');
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to preview email');
    },
  });

  // Re-render through the API whenever the dialog opens, the chosen dataset's
  // payload changes, or the HTML/plain-text mode flips. This guarantees that
  // showIf / repeat / variables / link-vars / plain text all reflect the active
  // dataset via a real re-render, never a cached HTML swap inside the iframe.
  useEffect(() => {
    if (!open || !editor) {
      return;
    }
    setHtml('');
    mutate({ plainText: mode === 'text' });
  }, [open, mode, currentPayload, editor, mutate]);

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

          setOpen(true);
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
        <DialogContent className="z-[99999] flex max-w-[620px] flex-col gap-3 border-none bg-transparent p-0 shadow-none max-[680px]:h-full max-[680px]:border-0 max-[680px]:p-2">
          <DialogHeader className="sr-only">
            <DialogTitle>Preview Email</DialogTitle>
            <DialogDescription>
              Preview of the email that end users will receive
            </DialogDescription>
          </DialogHeader>

          <div className="shadow-xs flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3">
            <DatasetSelect
              datasets={datasets}
              value={selectedDatasetId}
              onChange={onSelectDataset}
              aria-label="Preview dataset"
            />

            <div className="flex items-center gap-1 rounded-md border border-gray-200 p-0.5 text-sm">
              <button
                type="button"
                className={cn(
                  'rounded px-2 py-1',
                  mode === 'html' ? 'bg-black text-white' : 'text-gray-600'
                )}
                onClick={() => setMode('html')}
              >
                HTML
              </button>
              <button
                type="button"
                className={cn(
                  'rounded px-2 py-1',
                  mode === 'text' ? 'bg-black text-white' : 'text-gray-600'
                )}
                onClick={() => setMode('text')}
              >
                Plain text
              </button>
            </div>
          </div>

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

          <div className="shadow-xs flex min-h-[75vh] w-full grow overflow-hidden rounded-xl border border-gray-200 bg-white">
            <EmailPreviewIFrame
              wrapperClassName="w-full"
              className="h-full w-full grow"
              innerHTML={html}
              plainText={mode === 'text'}
            />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
