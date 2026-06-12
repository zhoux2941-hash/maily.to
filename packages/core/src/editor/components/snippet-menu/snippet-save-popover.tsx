import { useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { BookmarkPlus } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/editor/components/popover';
import { BaseButton } from '@/editor/components/base-button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/editor/components/ui/tooltip';
import { createSnippet, getSnippetManager } from '@/snippets/snippet-manager';
import type { JSONContent } from '@tiptap/core';

interface SnippetSavePopoverProps {
  editor: Editor;
  /** The section node JSON to save as a snippet */
  sectionContent: JSONContent;
}

export function SnippetSavePopover({ editor, sectionContent }: SnippetSavePopoverProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saved, setSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    if (!name.trim()) return;

    const manager = getSnippetManager();
    const snippet = createSnippet(name.trim(), sectionContent, {
      description: description.trim() || undefined,
    });
    manager.save(snippet);

    setSaved(true);
    setTimeout(() => {
      setOpen(false);
      setSaved(false);
      setName('');
      setDescription('');
    }, 1200);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
    if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (isOpen) {
          setTimeout(() => inputRef.current?.focus(), 0);
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <BaseButton
              variant="ghost"
              size="sm"
              className="mly:h-7 mly:w-7 mly:shrink-0"
              type="button"
            >
              <BookmarkPlus className="mly:h-3 mly:w-3 mly:shrink-0" />
            </BaseButton>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent sideOffset={8}>Save as Snippet</TooltipContent>
      </Tooltip>

      <PopoverContent
        className="mly:w-72 mly:rounded-lg mly:p-3!"
        side="top"
        sideOffset={8}
        align="end"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {saved ? (
          <div className="mly:flex mly:flex-col mly:items-center mly:gap-1 mly:py-2 mly:text-center">
            <BookmarkPlus className="mly:h-5 mly:w-5 mly:text-green-600" />
            <span className="mly:text-sm mly:font-medium mly:text-green-700">
              Snippet saved!
            </span>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSave();
            }}
            className="mly:flex mly:flex-col mly:gap-2"
          >
            <div className="mly:text-xs mly:font-medium mly:text-gray-500">
              Save as Snippet
            </div>

            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Snippet name *"
              className="mly:h-8 mly:w-full mly:rounded-md mly:border mly:border-gray-200 mly:bg-white mly:px-2 mly:text-sm mly:text-gray-900 mly:outline-hidden mly:placeholder:text-gray-400 mly:focus:border-gray-400"
              autoComplete="off"
            />

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Description (optional)"
              className="mly:h-8 mly:w-full mly:rounded-md mly:border mly:border-gray-200 mly:bg-white mly:px-2 mly:text-sm mly:text-gray-900 mly:outline-hidden mly:placeholder:text-gray-400 mly:focus:border-gray-400"
              autoComplete="off"
            />

            <BaseButton
              type="submit"
              size="sm"
              className="mly:h-7 mly:w-full mly:text-xs"
              disabled={!name.trim()}
            >
              Save Snippet
            </BaseButton>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
