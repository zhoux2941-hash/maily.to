import { useState } from 'react';
import { AsteriskIcon, Loader2Icon } from 'lucide-react';
import { cn } from '~/lib/classname';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';

/**
 * Test-send confirmation. Forces an explicit choice between rendering with the
 * currently-selected dataset or with an empty payload (placeholders), so the
 * delivered mail can't silently diverge from what the user previewed. The
 * chosen payload is handed back to the sandbox, which owns the send mutation
 * (from / to / subject / replyTo all live there).
 */

type SendEmailDialogProps = {
  hasDataset: boolean;
  selectedDatasetName?: string;
  currentPayload?: Record<string, any>;
  isPending: boolean;
  onSend: (payload?: Record<string, any>) => void;
};

export function SendEmailDialog(props: SendEmailDialogProps) {
  const { hasDataset, selectedDatasetName, currentPayload, isPending, onSend } =
    props;

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'dataset' | 'empty'>(
    hasDataset ? 'dataset' : 'empty'
  );

  const handleOpenChange = (next: boolean) => {
    if (next) {
      // Re-derive the default each time the dialog opens, since the active
      // dataset may have changed in the meantime.
      setMode(hasDataset ? 'dataset' : 'empty');
    }
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className="flex items-center rounded-md bg-white px-2 py-1 text-sm text-black hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isPending}
      >
        {isPending ? (
          <Loader2Icon className="mr-1 inline-block size-4 animate-spin" />
        ) : (
          <AsteriskIcon className="mr-1 inline-block size-4" />
        )}
        Send Email
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Send test email</DialogTitle>
            <DialogDescription>
              Choose what data to render the email with before sending, so the
              delivered mail matches the preview you expect.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <label
              className={cn(
                'flex items-center gap-2 rounded-md border p-2 text-sm',
                mode === 'dataset' ? 'border-black' : 'border-gray-200',
                !hasDataset && 'cursor-not-allowed opacity-50'
              )}
            >
              <input
                type="radio"
                name="send-mode"
                checked={mode === 'dataset'}
                disabled={!hasDataset}
                onChange={() => setMode('dataset')}
              />
              <span>
                Current dataset
                {hasDataset && selectedDatasetName ? (
                  <span className="font-medium"> «{selectedDatasetName}»</span>
                ) : (
                  <span className="text-gray-500"> (none selected)</span>
                )}
              </span>
            </label>

            <label
              className={cn(
                'flex items-center gap-2 rounded-md border p-2 text-sm',
                mode === 'empty' ? 'border-black' : 'border-gray-200'
              )}
            >
              <input
                type="radio"
                name="send-mode"
                checked={mode === 'empty'}
                onChange={() => setMode('empty')}
              />
              <span>Empty payload (placeholders)</span>
            </label>
          </div>

          <DialogFooter>
            <button
              type="button"
              className="flex items-center justify-center rounded-md bg-black px-3 py-1.5 text-sm text-white hover:bg-black/90 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isPending}
              onClick={() => {
                onSend(mode === 'dataset' ? currentPayload : undefined);
                setOpen(false);
              }}
            >
              Send
            </button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
