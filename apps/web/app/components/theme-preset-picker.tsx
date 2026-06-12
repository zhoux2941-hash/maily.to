import { useState } from 'react';
import {
  ChevronDownIcon,
  CheckIcon,
  Trash2Icon,
  SaveIcon,
  PaletteIcon,
} from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from './ui/popover';
import { useThemePreset } from '~/contexts/theme-preset-context';
import { cn } from '~/lib/classname';

export function ThemePresetPicker() {
  const {
    activePreset,
    presets,
    selectPreset,
    savePreset,
    deletePreset,
  } = useThemePreset();

  const [open, setOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [showSave, setShowSave] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 text-sm text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <PaletteIcon className="size-4" />
        <span className="hidden lg:inline-block max-w-[120px] truncate">
          {activePreset.name}
        </span>
        <ChevronDownIcon className="size-3 opacity-50" />
      </PopoverTrigger>

      <PopoverContent
        className="w-60 p-2"
        align="start"
        side="bottom"
        sideOffset={8}
      >
        {showSave ? (
          <div className="space-y-2 p-1">
            <p className="text-xs font-medium text-gray-500">
              Save current theme as preset
            </p>
            <input
              type="text"
              className="w-full rounded-md border border-gray-200 px-2 py-1.5 text-sm focus:border-gray-400 focus:outline-none"
              placeholder="Preset name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && saveName.trim()) {
                  savePreset(saveName.trim());
                  setSaveName('');
                  setShowSave(false);
                }
                if (e.key === 'Escape') {
                  setShowSave(false);
                  setSaveName('');
                }
              }}
              autoFocus
            />
            <div className="flex gap-1.5">
              <button
                className="flex items-center gap-1 rounded-md bg-black px-2 py-1 text-xs text-white hover:bg-gray-800 disabled:opacity-50"
                disabled={!saveName.trim()}
                onClick={() => {
                  savePreset(saveName.trim());
                  setSaveName('');
                  setShowSave(false);
                }}
              >
                <SaveIcon className="size-3" />
                Save
              </button>
              <button
                className="rounded-md px-2 py-1 text-xs text-gray-500 hover:text-gray-700"
                onClick={() => {
                  setShowSave(false);
                  setSaveName('');
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            <p className="px-2 py-1 text-xs font-medium text-gray-400">
              Theme Presets
            </p>
            {presets.map((preset) => (
              <div
                key={preset.id}
                className={cn(
                  'group flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors cursor-pointer',
                  activePreset.id === preset.id
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                )}
                onClick={() => {
                  selectPreset(preset.id);
                  setOpen(false);
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate">{preset.name}</span>
                  {activePreset.id === preset.id && (
                    <CheckIcon className="size-3.5 shrink-0 text-gray-500" />
                  )}
                </div>
                {!preset.isBuiltIn && (
                  <button
                    className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500"
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePreset(preset.id);
                    }}
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
            <div className="border-t border-gray-100 pt-1 mt-1">
              <button
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-700"
                onClick={() => setShowSave(true)}
              >
                <SaveIcon className="size-3.5" />
                Save as new preset...
              </button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
