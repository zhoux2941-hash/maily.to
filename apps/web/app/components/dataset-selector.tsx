import { ChevronDownIcon, DatabaseIcon, PlusIcon, SettingsIcon } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import type { SceneDataset } from '@maily-to/shared';
import { cn } from '~/lib/classname';

type DatasetSelectorProps = {
  datasets: SceneDataset[];
  activeDatasetId: string | null;
  onSelect: (datasetId: string | null) => void;
  onManage: () => void;
  onAdd: () => void;
};

export function DatasetSelector(props: DatasetSelectorProps) {
  const { datasets, activeDatasetId, onSelect, onManage, onAdd } = props;

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const activeDataset = datasets.find((d) => d.id === activeDatasetId);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        className={cn(
          'flex min-h-[28px] cursor-pointer items-center justify-center gap-1 rounded-md bg-white px-2 py-1 text-sm text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50'
        )}
        type="button"
        onClick={() => setOpen(!open)}
      >
        <DatabaseIcon className="size-3.5 shrink-0 text-gray-500" />
        <span className="max-w-[120px] truncate">
          {activeDataset ? activeDataset.name : 'No Dataset'}
        </span>
        <ChevronDownIcon className="size-3 shrink-0 text-gray-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 min-w-[200px] rounded-md border border-gray-200 bg-white py-1 shadow-lg">
          {/* No dataset option */}
          <button
            className={cn(
              'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50',
              !activeDatasetId ? 'font-medium text-black' : 'text-gray-600'
            )}
            type="button"
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
          >
            No Dataset
          </button>

          {/* Dataset list */}
          {datasets.map((ds) => (
            <button
              key={ds.id}
              className={cn(
                'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50',
                ds.id === activeDatasetId
                  ? 'font-medium text-black'
                  : 'text-gray-600'
              )}
              type="button"
              onClick={() => {
                onSelect(ds.id);
                setOpen(false);
              }}
            >
              <span className="truncate">{ds.name}</span>
            </button>
          ))}

          {/* Divider + actions */}
          <div className="my-1 border-t border-gray-100" />
          <button
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-gray-600 hover:bg-gray-50"
            type="button"
            onClick={() => {
              onAdd();
              setOpen(false);
            }}
          >
            <PlusIcon className="size-3.5" />
            New Dataset
          </button>
          <button
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-gray-600 hover:bg-gray-50"
            type="button"
            onClick={() => {
              onManage();
              setOpen(false);
            }}
          >
            <SettingsIcon className="size-3.5" />
            Manage Datasets
          </button>
        </div>
      )}
    </div>
  );
}
