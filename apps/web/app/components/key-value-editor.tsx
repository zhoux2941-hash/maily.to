import { useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Input } from './ui/input';

type KeyValueEntry = {
  key: string;
  value: string;
};

type KeyValueEditorProps = {
  entries: KeyValueEntry[];
  onChange: (entries: KeyValueEntry[]) => void;
  valueType?: 'string' | 'json';
  valuePlaceholder?: string;
  keyPlaceholder?: string;
};

export function KeyValueEditor(props: KeyValueEditorProps) {
  const {
    entries,
    onChange,
    valueType = 'string',
    valuePlaceholder = 'Value',
    keyPlaceholder = 'Key',
  } = props;

  const [jsonErrors, setJsonErrors] = useState<Record<number, string>>({});

  const addRow = () => {
    onChange([...entries, { key: '', value: '' }]);
  };

  const removeRow = (index: number) => {
    const next = entries.filter((_, i) => i !== index);
    onChange(next);
    setJsonErrors((prev) => {
      const copy = { ...prev };
      delete copy[index];
      return copy;
    });
  };

  const updateEntry = (
    index: number,
    field: 'key' | 'value',
    val: string
  ) => {
    const next = entries.map((entry, i) => {
      if (i !== index) return entry;
      return { ...entry, [field]: val };
    });
    onChange(next);

    // Validate JSON if needed
    if (field === 'value' && valueType === 'json') {
      try {
        if (val.trim()) JSON.parse(val);
        setJsonErrors((prev) => {
          const copy = { ...prev };
          delete copy[index];
          return copy;
        });
      } catch (e) {
        setJsonErrors((prev) => ({
          ...prev,
          [index]: 'Invalid JSON',
        }));
      }
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {entries.map((entry, index) => (
        <div key={index} className="flex items-start gap-2">
          <Input
            className="h-auto flex-1 rounded-md border border-gray-200 px-2 py-1.5 text-sm focus-visible:ring-1 focus-visible:ring-gray-400"
            placeholder={keyPlaceholder}
            type="text"
            value={entry.key}
            onChange={(e) => updateEntry(index, 'key', e.target.value)}
          />
          <div className="flex-1">
            <Input
              className="h-auto w-full rounded-md border border-gray-200 px-2 py-1.5 text-sm focus-visible:ring-1 focus-visible:ring-gray-400"
              placeholder={valuePlaceholder}
              type="text"
              value={entry.value}
              onChange={(e) => updateEntry(index, 'value', e.target.value)}
            />
            {jsonErrors[index] && (
              <p className="mt-0.5 text-xs text-red-500">{jsonErrors[index]}</p>
            )}
          </div>
          <button
            className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-red-50 hover:text-red-500"
            type="button"
            onClick={() => removeRow(index)}
          >
            <Trash2Icon className="size-3.5" />
          </button>
        </div>
      ))}

      <button
        className="flex items-center gap-1 self-start rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700"
        type="button"
        onClick={addRow}
      >
        <PlusIcon className="size-3" />
        Add row
      </button>
    </div>
  );
}
