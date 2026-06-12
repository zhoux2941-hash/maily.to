import type { JSONContent } from '@tiptap/core';
import { BookmarkIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { useSnippetStore } from '@maily-to/core';

type SaveSnippetDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content: JSONContent | null;
};

export function SaveSnippetDialog(props: SaveSnippetDialogProps) {
  const { open, onOpenChange, content } = props;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const addSnippet = useSnippetStore((s) => s.addSnippet);

  function handleSave() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error('Snippet name is required');
      return;
    }

    if (!content) {
      toast.error('No content to save');
      return;
    }

    addSnippet(trimmedName, content, description.trim() || undefined);
    toast.success('Snippet saved');

    // Reset form
    setName('');
    setDescription('');
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookmarkIcon className="size-5" />
            Save as Snippet
          </DialogTitle>
          <DialogDescription>
            Save the selected block as a reusable snippet. Variables will be
            automatically namespaced when inserted.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="snippet-name">Name</Label>
            <Input
              id="snippet-name"
              placeholder="e.g., Product Card, Header Block"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSave();
                }
              }}
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="snippet-description">
              Description{' '}
              <span className="text-gray-400">(optional)</span>
            </Label>
            <Input
              id="snippet-description"
              placeholder="Brief description of this snippet"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSave();
                }
              }}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              className="rounded-md bg-white px-3 py-1.5 text-sm text-gray-700 border border-gray-200 hover:bg-gray-50"
              onClick={() => {
                setName('');
                setDescription('');
                onOpenChange(false);
              }}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-md bg-black px-3 py-1.5 text-sm text-white hover:bg-gray-800"
              onClick={handleSave}
              type="button"
            >
              Save Snippet
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
