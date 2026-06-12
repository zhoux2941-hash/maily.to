import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { JSONContent } from '@tiptap/core';
import { extractVariableSchema } from '@maily-to/shared';
import { Loader2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { httpPost } from '~/lib/http';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { SNIPPETS_QUERY_KEY } from './snippets-query';

type SaveSnippetDialogProps = {
  /** The section fragment to persist, or null when nothing is selected. */
  sectionJson: JSONContent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SaveSnippetDialog(props: SaveSnippetDialogProps) {
  const { sectionJson, open, onOpenChange } = props;
  const [name, setName] = useState('');
  const queryClient = useQueryClient();

  // Reset the name each time the dialog opens for a fresh section.
  useEffect(() => {
    if (open) {
      setName('');
    }
  }, [open]);

  const { mutate: saveSnippet, isPending } = useMutation({
    mutationFn: async (snippetName: string) => {
      if (!sectionJson) {
        throw new Error('No section selected');
      }
      const schema = extractVariableSchema(sectionJson);
      return httpPost('/api/v1/snippets', {
        name: snippetName,
        content: sectionJson,
        schema,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SNIPPETS_QUERY_KEY });
      onOpenChange(false);
    },
  });

  const handleSubmit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('Please provide a snippet name');
      return;
    }
    toast.promise(
      new Promise<void>((resolve, reject) => {
        saveSnippet(trimmed, {
          onSuccess: () => resolve(),
          onError: (err) => reject(err),
        });
      }),
      {
        loading: 'Saving snippet...',
        success: 'Snippet has been saved',
        error: (err) => err?.message || 'Failed to save snippet',
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-sm p-4">
        <DialogHeader>
          <DialogTitle>Save as snippet</DialogTitle>
          <DialogDescription>
            Save this section as a reusable snippet. You can insert it into any
            template later.
          </DialogDescription>
        </DialogHeader>

        <Label className="flex flex-col gap-1.5 font-normal">
          <span className="text-sm text-gray-600">Name</span>
          <Input
            autoFocus
            placeholder="e.g. Welcome header"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleSubmit();
              }
            }}
          />
        </Label>

        <DialogFooter>
          <button
            type="button"
            className="flex min-h-[28px] items-center justify-center rounded-md bg-gray-100 px-3 py-1.5 text-sm hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="flex min-h-[28px] items-center justify-center rounded-md bg-black px-3 py-1.5 text-sm text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending}
            onClick={handleSubmit}
          >
            {isPending ? (
              <Loader2Icon className="inline-block size-4 animate-spin" />
            ) : (
              'Save snippet'
            )}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
