'use client';

import { Editor } from '@tiptap/core';
import { Bookmark, Download, Trash2, Upload } from 'lucide-react';
import { memo, useRef } from 'react';

import { cn } from '../utils/classname';
import { BaseButton } from '../components/base-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { insertSnippet } from './snippet';
import type { SnippetStore } from './types';
import { useSnippets } from './use-snippets';

type SnippetMenuProps = {
  editor: Editor;
  store?: SnippetStore;
  className?: string;
};

function _SnippetMenu({ editor, store, className }: SnippetMenuProps) {
  const { snippets, removeSnippet, importFromJson, exportToJson } =
    useSnippets(store);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const json = exportToJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'maily-snippets.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      try {
        importFromJson(await file.text());
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Failed to import snippets:', error);
      }
    }
    // Reset so selecting the same file again still fires `change`.
    event.target.value = '';
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="mly:hidden"
        onChange={handleImportFile}
      />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <BaseButton
            variant="outline"
            size="sm"
            type="button"
            className={cn('mly:gap-1.5', className)}
          >
            <Bookmark className="mly:size-3.5 mly:shrink-0 mly:stroke-[2.5]" />
            Snippets
          </BaseButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="mly:w-60" portal>
          <DropdownMenuLabel>Snippets</DropdownMenuLabel>

          {snippets.length === 0 ? (
            <DropdownMenuItem disabled>No snippets yet</DropdownMenuItem>
          ) : (
            snippets.map((snippet) => (
              <DropdownMenuItem
                key={snippet.id}
                onSelect={() => insertSnippet(editor, snippet)}
                className="mly:justify-between"
              >
                <span className="mly:truncate">{snippet.name}</span>
                <button
                  type="button"
                  aria-label={`Delete ${snippet.name}`}
                  className="mly:ml-2 mly:shrink-0 mly:rounded-sm mly:p-1 mly:text-gray-500 mly:hover:bg-red-50 mly:hover:text-red-600"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeSnippet(snippet.id);
                  }}
                >
                  <Trash2 className="mly:size-3.5 mly:stroke-[2.5]" />
                </button>
              </DropdownMenuItem>
            ))
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              fileInputRef.current?.click();
            }}
          >
            <Upload className="mly:size-3.5 mly:stroke-[2.5]" />
            Import…
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={snippets.length === 0}
            onSelect={(e) => {
              e.preventDefault();
              handleExport();
            }}
          >
            <Download className="mly:size-3.5 mly:stroke-[2.5]" />
            Export…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

export const SnippetMenu = memo(_SnippetMenu);
