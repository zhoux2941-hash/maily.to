import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { KeyValueEditor } from './key-value-editor';
import type { SceneDataset } from '@maily-to/shared';
import { cn } from '~/lib/classname';

type DatasetEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dataset: SceneDataset | null;
  onSave: (dataset: SceneDataset) => void;
};

type TabKey = 'variables' | 'payload' | 'links';

const tabs: { key: TabKey; label: string }[] = [
  { key: 'variables', label: 'Variables' },
  { key: 'payload', label: 'Payload' },
  { key: 'links', label: 'Links' },
];

function recordToEntries(record: Record<string, any>): { key: string; value: string }[] {
  return Object.entries(record).map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? value : JSON.stringify(value),
  }));
}

function entriesToRecord(
  entries: { key: string; value: string }[],
  parseJson: boolean
): Record<string, any> {
  const result: Record<string, any> = {};
  for (const entry of entries) {
    if (!entry.key.trim()) continue;
    if (parseJson) {
      try {
        result[entry.key] = JSON.parse(entry.value);
      } catch {
        result[entry.key] = entry.value;
      }
    } else {
      result[entry.key] = entry.value;
    }
  }
  return result;
}

export function DatasetEditorDialog(props: DatasetEditorDialogProps) {
  const { open, onOpenChange, dataset, onSave } = props;

  const [activeTab, setActiveTab] = useState<TabKey>('variables');
  const [name, setName] = useState('');
  const [variableEntries, setVariableEntries] = useState<{ key: string; value: string }[]>([]);
  const [payloadEntries, setPayloadEntries] = useState<{ key: string; value: string }[]>([]);
  const [linkEntries, setLinkEntries] = useState<{ key: string; value: string }[]>([]);

  // Initialize from dataset when opened
  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && dataset) {
      setName(dataset.name);
      setVariableEntries(recordToEntries(dataset.variableValues));
      setPayloadEntries(recordToEntries(dataset.payloadValues));
      setLinkEntries(recordToEntries(dataset.linkValues));
      setActiveTab('variables');
    } else if (nextOpen && !dataset) {
      setName('');
      setVariableEntries([]);
      setPayloadEntries([]);
      setLinkEntries([]);
      setActiveTab('variables');
    }
    onOpenChange(nextOpen);
  };

  const handleSave = () => {
    if (!name.trim()) return;

    const now = new Date().toISOString();
    const saved: SceneDataset = {
      id: dataset?.id || '',
      name: name.trim(),
      variableValues: entriesToRecord(variableEntries, false),
      payloadValues: entriesToRecord(payloadEntries, true),
      linkValues: entriesToRecord(linkEntries, false),
      createdAt: dataset?.createdAt || now,
      updatedAt: now,
    };

    onSave(saved);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{dataset ? 'Edit Dataset' : 'New Dataset'}</DialogTitle>
          <DialogDescription>
            Define sample data for preview rendering.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Label className="w-16 shrink-0 text-sm font-normal text-gray-600">
              Name
            </Label>
            <Input
              className="h-auto rounded-md border border-gray-200 px-2 py-1.5 text-sm focus-visible:ring-1 focus-visible:ring-gray-400"
              placeholder="e.g. Welcome Scenario"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-gray-200">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                className={cn(
                  'px-3 py-1.5 text-sm transition-colors',
                  activeTab === tab.key
                    ? 'border-b-2 border-black font-medium text-black'
                    : 'text-gray-500 hover:text-gray-700'
                )}
                type="button"
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="min-h-[200px]">
            {activeTab === 'variables' && (
              <KeyValueEditor
                entries={variableEntries}
                onChange={setVariableEntries}
                keyPlaceholder="Variable name"
                valuePlaceholder="Sample value"
              />
            )}
            {activeTab === 'payload' && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-gray-500">
                  Payload values control showIf conditions and repeat loops.
                  Use JSON for arrays/booleans/objects.
                </p>
                <KeyValueEditor
                  entries={payloadEntries}
                  onChange={setPayloadEntries}
                  valueType="json"
                  keyPlaceholder="Payload key"
                  valuePlaceholder="JSON value (e.g. true, [1,2,3])"
                />
              </div>
            )}
            {activeTab === 'links' && (
              <KeyValueEditor
                entries={linkEntries}
                onChange={setLinkEntries}
                keyPlaceholder="Link variable name"
                valuePlaceholder="URL (e.g. https://example.com)"
              />
            )}
          </div>
        </div>

        <DialogFooter>
          <button
            className="rounded-md px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
            type="button"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-black px-4 py-1.5 text-sm text-white disabled:opacity-50"
            type="button"
            disabled={!name.trim()}
            onClick={handleSave}
          >
            Save
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
