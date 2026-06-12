'use client';

import { Editor } from '@tiptap/core';
import { BookmarkPlus } from 'lucide-react';
import { memo, useState } from 'react';

import { cn } from '../utils/classname';
import { BaseButton } from '../components/base-button';
import { Input } from '../components/input';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '../components/ui/tooltip';
import { getActiveSectionSnippet } from './snippet';
import type { SnippetStore } from './types';
import { useSnippets } from './use-snippets';

type SaveSnippetButtonProps = {
  editor: Editor;
  store?: SnippetStore;
};

function _SaveSnippetButton({ editor, store }: SaveSnippetButtonProps) {
  const { saveSnippet } = useSnippets(store);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }
    const snippet = getActiveSectionSnippet(editor, { name: trimmed });
    if (!snippet) {
      return;
    }
    saveSnippet(snippet);
    setName('');
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setName('');
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger
            className={cn(
              'mly:flex mly:size-7 mly:items-center mly:justify-center mly:gap-1 mly:rounded-md mly:px-1.5 mly:text-sm mly:data-[state=open]:bg-soft-gray mly:hover:bg-soft-gray mly:focus-visible:relative mly:focus-visible:z-10 mly:focus-visible:outline-hidden mly:focus-visible:ring-2 mly:focus-visible:ring-gray-400 mly:focus-visible:ring-offset-2'
            )}
          >
            <BookmarkPlus className="mly:h-3 mly:w-3 mly:stroke-[2.5]" />
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent sideOffset={8}>Save as snippet</TooltipContent>
      </Tooltip>
      <PopoverContent
        className="mly:w-64 mly:rounded-lg"
        side="top"
        sideOffset={8}
        align="end"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          <label className="mly:mb-1.5 mly:block mly:text-sm mly:font-medium mly:text-gray-700">
            Save section as snippet
          </label>
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Snippet name"
            className="mly:h-9"
          />
          <div className="mly:mt-2 mly:flex mly:justify-end">
            <BaseButton type="submit" size="sm" disabled={!name.trim()}>
              Save
            </BaseButton>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export const SaveSnippetButton = memo(_SaveSnippetButton);
