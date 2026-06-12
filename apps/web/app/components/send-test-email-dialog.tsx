import { useMutation } from '@tanstack/react-query';
import type { Editor } from '@tiptap/core';
import { AsteriskIcon, Loader2Icon, SendIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { SceneDataset } from '@maily-to/shared';
import { cn } from '~/lib/classname';
import { FetchError, httpPost } from '~/lib/http';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

type SendTestEmailDialogProps = {
  editor: Editor | null;
  subject: string;
  previewText: string;
  from: string;
  to: string;
  replyTo: string;
  activeDataset: SceneDataset | null;
};

export function SendTestEmailDialog(props: SendTestEmailDialogProps) {
  const { editor, subject, previewText, from, to, replyTo, activeDataset } =
    props;

  const [open, setOpen] = useState(false);
  const [sendWithDataset, setSendWithDataset] = useState(true);

  const { mutate: sendEmail, isPending } = useMutation({
    mutationFn: async () => {
      const json = editor?.getJSON();
      if (!json) {
        throw new FetchError(400, 'Editor content is empty');
      }

      const dataset =
        sendWithDataset && activeDataset
          ? {
              variableValues: activeDataset.variableValues,
              payloadValues: activeDataset.payloadValues,
              linkValues: activeDataset.linkValues,
            }
          : null;

      return httpPost('/api/v1/emails/send', {
        subject,
        previewText,
        from,
        to,
        replyTo,
        content: JSON.stringify(json),
        dataset,
      });
    },
    onSuccess: () => {
      toast.success('Test Email has been sent');
      setOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to send test email');
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        type="button"
        disabled={isPending}
      >
        {isPending ? (
          <Loader2Icon className="mr-1 inline-block size-4 animate-spin" />
        ) : (
          <AsteriskIcon className="mr-1 inline-block size-4" />
        )}
        Send Email
      </DialogTrigger>

      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Send Test Email</DialogTitle>
          <DialogDescription>
            Choose how to render the email before sending.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Summary of fields */}
          <div className="flex flex-col gap-2 rounded-md border border-gray-100 bg-gray-50 p-3 text-sm">
            <div className="flex gap-2">
              <span className="w-12 shrink-0 text-gray-500">From:</span>
              <span className="truncate">{from || '(not set)'}</span>
            </div>
            <div className="flex gap-2">
              <span className="w-12 shrink-0 text-gray-500">To:</span>
              <span className="truncate">{to || '(not set)'}</span>
            </div>
            <div className="flex gap-2">
              <span className="w-12 shrink-0 text-gray-500">Subject:</span>
              <span className="truncate">{subject || '(not set)'}</span>
            </div>
          </div>

          {/* Dataset choice */}
          <div className="flex flex-col gap-2">
            <Label className="text-sm font-medium">Render with:</Label>

            <label
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors',
                sendWithDataset
                  ? 'border-black bg-gray-50'
                  : 'border-gray-200 hover:bg-gray-50'
              )}
            >
              <input
                checked={sendWithDataset}
                className="accent-black"
                name="sendDataset"
                type="radio"
                onChange={() => setSendWithDataset(true)}
              />
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {activeDataset
                    ? `Current dataset: ${activeDataset.name}`
                    : 'Current dataset (none selected)'}
                </span>
                <span className="text-xs text-gray-500">
                  Variables and conditions will be resolved with dataset values
                </span>
              </div>
            </label>

            <label
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors',
                !sendWithDataset
                  ? 'border-black bg-gray-50'
                  : 'border-gray-200 hover:bg-gray-50'
              )}
            >
              <input
                checked={!sendWithDataset}
                className="accent-black"
                name="sendDataset"
                type="radio"
                onChange={() => setSendWithDataset(false)}
              />
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  No payload (raw template)
                </span>
                <span className="text-xs text-gray-500">
                  Variables will show as {'{{placeholders}}'}, conditions always
                  visible
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            className="rounded-md px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
            type="button"
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
          <button
            className="flex items-center gap-1 rounded-md bg-black px-4 py-1.5 text-sm text-white disabled:opacity-50"
            type="button"
            disabled={isPending || !from || !to || !subject}
            onClick={() => sendEmail()}
          >
            {isPending ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <SendIcon className="size-4" />
            )}
            Send
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
