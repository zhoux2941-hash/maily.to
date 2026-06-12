import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import { CopyIcon, DatabaseIcon, PlusIcon, TrashIcon } from 'lucide-react';
import { cn } from '~/lib/classname';
import {
  collectTemplateKeys,
  emptyPayloadFromKeys,
  type TemplateKeys,
} from '~/lib/template-keys';
import type { Dataset } from '~/types/dataset';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { DatasetForm } from './dataset-form';

/**
 * Manage a template's scenario datasets: add / rename / duplicate / delete,
 * pick the active one (the radio also selects which dataset the form edits),
 * and edit its payload via the auto-generated form. The template keys are read
 * from the *live* editor document every time the dialog opens so the form
 * always reflects what the template currently renders.
 */

type DatasetManagerDialogProps = {
  editor: Editor | null;
  datasets: Dataset[];
  selectedDatasetId: string | null;
  onChange: (datasets: Dataset[], selectedDatasetId: string | null) => void;
};

const EMPTY_KEYS: TemplateKeys = {
  variables: [],
  booleans: [],
  linkVariables: [],
  repeats: [],
};

export function DatasetManagerDialog(props: DatasetManagerDialogProps) {
  const { editor, datasets, selectedDatasetId, onChange } = props;

  const [open, setOpen] = useState(false);
  const [templateKeys, setTemplateKeys] = useState<TemplateKeys>(EMPTY_KEYS);

  const selected =
    datasets.find((dataset) => dataset.id === selectedDatasetId) ?? null;

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setTemplateKeys(collectTemplateKeys(editor?.getJSON() ?? null));
    }
    setOpen(next);
  };

  const updateDataset = (id: string, patch: Partial<Dataset>) => {
    onChange(
      datasets.map((dataset) =>
        dataset.id === id ? { ...dataset, ...patch } : dataset
      ),
      selectedDatasetId
    );
  };

  const addDataset = () => {
    const dataset: Dataset = {
      id: crypto.randomUUID(),
      name: `Dataset ${datasets.length + 1}`,
      payload: emptyPayloadFromKeys(templateKeys),
    };
    onChange([...datasets, dataset], dataset.id);
  };

  const duplicateDataset = (source: Dataset) => {
    const dataset: Dataset = {
      id: crypto.randomUUID(),
      name: `${source.name} copy`,
      payload: structuredClone(source.payload),
    };
    onChange([...datasets, dataset], dataset.id);
  };

  const deleteDataset = (id: string) => {
    const next = datasets.filter((dataset) => dataset.id !== id);
    // Deleting the active dataset falls back to the explicit empty payload
    // rather than silently promoting another dataset.
    onChange(next, selectedDatasetId === id ? null : selectedDatasetId);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7">
        <DatabaseIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">Datasets</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] flex max-h-[85vh] max-w-[760px] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Scenario datasets</DialogTitle>
            <DialogDescription>
              Save named sample payloads and switch between them to preview and
              test-send the template with real data.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-[220px_1fr] gap-4 overflow-hidden">
            <div className="flex min-h-0 flex-col gap-2 overflow-y-auto border-r border-gray-100 pr-3">
              {datasets.length === 0 && (
                <p className="text-sm text-gray-500">No datasets yet.</p>
              )}

              {datasets.map((dataset) => (
                <div
                  key={dataset.id}
                  className={cn(
                    'flex flex-col gap-1 rounded-md border p-2',
                    dataset.id === selectedDatasetId
                      ? 'border-black'
                      : 'border-gray-200'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="active-dataset"
                      checked={dataset.id === selectedDatasetId}
                      onChange={() => onChange(datasets, dataset.id)}
                      aria-label={`Use ${dataset.name}`}
                    />
                    <Input
                      className="h-7 px-1 py-0 text-sm"
                      value={dataset.name}
                      onChange={(event) =>
                        updateDataset(dataset.id, { name: event.target.value })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      className="text-gray-400 hover:text-gray-700"
                      title="Duplicate dataset"
                      onClick={() => duplicateDataset(dataset)}
                    >
                      <CopyIcon className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className="text-gray-400 hover:text-red-500"
                      title="Delete dataset"
                      onClick={() => deleteDataset(dataset.id)}
                    >
                      <TrashIcon className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                className="flex items-center justify-center gap-1 rounded-md border border-dashed border-gray-300 px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
                onClick={addDataset}
              >
                <PlusIcon className="size-4" /> Add dataset
              </button>
            </div>

            <div className="min-h-0 overflow-y-auto pr-1">
              {selected ? (
                <DatasetForm
                  key={selected.id}
                  templateKeys={templateKeys}
                  payload={selected.payload}
                  onChange={(payload) => updateDataset(selected.id, { payload })}
                />
              ) : (
                <p className="text-sm text-gray-500">
                  Select a dataset on the left, or add one, to edit its data.
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
