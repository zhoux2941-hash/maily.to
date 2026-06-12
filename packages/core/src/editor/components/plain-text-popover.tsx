import { Editor } from '@tiptap/core';
import { FileText } from 'lucide-react';
import { memo, useState } from 'react';
import { cn } from '../utils/classname';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

type PlainTextPopoverProps = {
  editor: Editor;
  skipInPlainText?: boolean;
  plainTextOverride?: string | null;
  onSkipInPlainTextChange?: (value: boolean) => void;
  onPlainTextOverrideChange?: (value: string | null) => void;
};

function _PlainTextPopover(props: PlainTextPopoverProps) {
  const {
    skipInPlainText = false,
    plainTextOverride = null,
    onSkipInPlainTextChange,
    onPlainTextOverrideChange,
  } = props;

  const [overrideText, setOverrideText] = useState(plainTextOverride || '');

  const isActive = skipInPlainText || !!plainTextOverride;

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger
            className={cn(
              'mly:flex mly:size-7 mly:items-center mly:justify-center mly:gap-1 mly:rounded-md mly:px-1.5 mly:text-sm mly:data-[state=open]:bg-soft-gray mly:hover:bg-soft-gray mly:focus-visible:relative mly:focus-visible:z-10 mly:focus-visible:outline-hidden mly:focus-visible:ring-2 mly:focus-visible:ring-gray-400 mly:focus-visible:ring-offset-2',
              isActive &&
                'mly:bg-blue-100 mly:text-blue-800 mly:data-[state=open]:bg-blue-100 mly:hover:bg-blue-100'
            )}
          >
            <FileText className="mly:h-3 mly:w-3 mly:stroke-[2.5]" />
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent sideOffset={8}>Plain text settings</TooltipContent>
      </Tooltip>
      <PopoverContent
        className="mly:flex mly:w-[260px] mly:flex-col mly:gap-3 mly:rounded-lg mly:p-3!"
        side="top"
        sideOffset={8}
        align="end"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
        }}
      >
        <div className="mly:flex mly:items-center mly:justify-between">
          <label className="mly:text-sm mly:font-medium mly:text-gray-700">
            Skip in plain text
          </label>
          <button
            type="button"
            role="switch"
            aria-checked={skipInPlainText}
            className={cn(
              'mly:inline-flex mly:h-5 mly:w-9 mly:shrink-0 mly:cursor-pointer mly:items-center mly:rounded-full mly:border-2 mly:border-transparent mly:transition-colors',
              skipInPlainText ? 'mly:bg-blue-600' : 'mly:bg-gray-200'
            )}
            onClick={() => {
              onSkipInPlainTextChange?.(!skipInPlainText);
            }}
          >
            <span
              className={cn(
                'mly:block mly:h-4 mly:w-4 mly:rounded-full mly:bg-white mly:shadow-sm mly:transition-transform',
                skipInPlainText
                  ? 'mly:translate-x-4'
                  : 'mly:translate-x-0'
              )}
            />
          </button>
        </div>

        <div className="mly:flex mly:flex-col mly:gap-1.5">
          <label className="mly:text-sm mly:font-medium mly:text-gray-700">
            Custom text override
          </label>
          <textarea
            className="mly:w-full mly:rounded-md mly:border mly:border-gray-300 mly:p-2 mly:text-sm mly:placeholder:text-gray-400 mly:focus-visible:outline-hidden mly:focus-visible:ring-2 mly:focus-visible:ring-gray-400"
            placeholder="Leave empty to auto-generate..."
            rows={3}
            value={overrideText}
            onChange={(e) => {
              setOverrideText(e.target.value);
            }}
            onBlur={() => {
              onPlainTextOverrideChange?.(overrideText || null);
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

export const PlainTextPopover = memo(_PlainTextPopover);
