import { useState } from 'react';
import { PlusIcon, TrashIcon } from 'lucide-react';
import { cn } from '~/lib/classname';
import { emptyPayloadFromKeys, type TemplateKeys } from '~/lib/template-keys';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

/**
 * Auto-generated dataset editor.
 *
 * `DatasetFields` renders one control per key returned by
 * `collectTemplateKeys` (text inputs for variables / link variables,
 * checkboxes for `showIf` booleans, and an editable item list for each
 * `repeat`, recursing into the repeat's per-item keys). `DatasetForm` wraps it
 * with a Form / Raw-JSON tab toggle so shapes the form can't express still have
 * an escape hatch. Unknown keys present in the payload are preserved untouched
 * because every edit spreads over the existing payload object.
 */

type Payload = Record<string, any>;

type DatasetFieldsProps = {
  templateKeys: TemplateKeys;
  payload: Payload;
  onChange: (next: Payload) => void;
};

function hasAnyKeys(keys: TemplateKeys): boolean {
  return (
    keys.variables.length > 0 ||
    keys.booleans.length > 0 ||
    keys.linkVariables.length > 0 ||
    keys.repeats.length > 0
  );
}

function DatasetFields(props: DatasetFieldsProps) {
  const { templateKeys, payload, onChange } = props;

  const setKey = (key: string, value: any) => {
    onChange({ ...payload, [key]: value });
  };

  if (!hasAnyKeys(templateKeys)) {
    return (
      <p className="text-sm text-gray-500">
        This template has no variables, conditions, or repeats. Use the Raw JSON
        tab to provide custom data.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {templateKeys.variables.length > 0 && (
        <div className="flex flex-col gap-2">
          {templateKeys.variables.map((variable) => (
            <Label
              key={variable.name}
              className="flex flex-col gap-1 font-normal"
            >
              <span className="text-xs text-gray-600">{variable.name}</span>
              <Input
                type="text"
                value={payload[variable.name] ?? ''}
                placeholder={variable.fallback ?? ''}
                onChange={(event) => setKey(variable.name, event.target.value)}
              />
            </Label>
          ))}
        </div>
      )}

      {templateKeys.linkVariables.length > 0 && (
        <div className="flex flex-col gap-2">
          {templateKeys.linkVariables.map((name) => (
            <Label key={name} className="flex flex-col gap-1 font-normal">
              <span className="text-xs text-gray-600">{name} (link)</span>
              <Input
                type="text"
                value={payload[name] ?? ''}
                placeholder="https://..."
                onChange={(event) => setKey(name, event.target.value)}
              />
            </Label>
          ))}
        </div>
      )}

      {templateKeys.booleans.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {templateKeys.booleans.map((name) => (
            <label key={name} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!payload[name]}
                onChange={(event) => setKey(name, event.target.checked)}
              />
              <span className="text-gray-700">{name}</span>
            </label>
          ))}
        </div>
      )}

      {templateKeys.repeats.map((repeat) => {
        const items: Payload[] = Array.isArray(payload[repeat.key])
          ? payload[repeat.key]
          : [];
        const updateItems = (next: Payload[]) => setKey(repeat.key, next);

        return (
          <div
            key={repeat.key}
            className="flex flex-col gap-2 rounded-md border border-gray-200 p-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-700">
                {repeat.key} (repeat)
              </span>
              <button
                type="button"
                className="flex items-center gap-1 rounded-md border border-gray-200 px-2 py-0.5 text-xs hover:bg-gray-50"
                onClick={() =>
                  updateItems([...items, emptyPayloadFromKeys(repeat.itemKeys)])
                }
              >
                <PlusIcon className="size-3" /> Add item
              </button>
            </div>

            {items.length === 0 && (
              <p className="text-xs text-gray-400">No items.</p>
            )}

            {items.map((item, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 rounded-md bg-gray-50 p-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wide text-gray-400">
                    Item {index + 1}
                  </span>
                  <button
                    type="button"
                    className="text-gray-400 hover:text-red-500"
                    onClick={() =>
                      updateItems(items.filter((_, i) => i !== index))
                    }
                  >
                    <TrashIcon className="size-3.5" />
                  </button>
                </div>
                <DatasetFields
                  templateKeys={repeat.itemKeys}
                  payload={item ?? {}}
                  onChange={(nextItem) =>
                    updateItems(
                      items.map((it, i) => (i === index ? nextItem : it))
                    )
                  }
                />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

type DatasetFormProps = {
  templateKeys: TemplateKeys;
  payload: Payload;
  onChange: (next: Payload) => void;
};

export function DatasetForm(props: DatasetFormProps) {
  const { templateKeys, payload, onChange } = props;

  const [tab, setTab] = useState<'form' | 'json'>('form');
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const openJsonTab = () => {
    // Seed the editable buffer from the current payload only when entering the
    // tab, so subsequent typing isn't clobbered by the round-trip through props.
    setJsonText(JSON.stringify(payload ?? {}, null, 2));
    setJsonError(null);
    setTab('json');
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1 self-start rounded-md border border-gray-200 p-0.5 text-xs">
        <button
          type="button"
          className={cn(
            'rounded px-2 py-1',
            tab === 'form' ? 'bg-black text-white' : 'text-gray-600'
          )}
          onClick={() => setTab('form')}
        >
          Form
        </button>
        <button
          type="button"
          className={cn(
            'rounded px-2 py-1',
            tab === 'json' ? 'bg-black text-white' : 'text-gray-600'
          )}
          onClick={openJsonTab}
        >
          Raw JSON
        </button>
      </div>

      {tab === 'form' ? (
        <DatasetFields
          templateKeys={templateKeys}
          payload={payload ?? {}}
          onChange={onChange}
        />
      ) : (
        <div className="flex flex-col gap-1">
          <textarea
            className="h-64 w-full rounded-md border border-gray-200 bg-white p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-600"
            value={jsonText}
            spellCheck={false}
            onChange={(event) => {
              const next = event.target.value;
              setJsonText(next);
              try {
                const parsed = JSON.parse(next);
                if (
                  parsed &&
                  typeof parsed === 'object' &&
                  !Array.isArray(parsed)
                ) {
                  setJsonError(null);
                  onChange(parsed);
                } else {
                  setJsonError('Payload must be a JSON object');
                }
              } catch {
                setJsonError('Invalid JSON');
              }
            }}
          />
          {jsonError && (
            <span className="text-xs text-red-500">{jsonError}</span>
          )}
        </div>
      )}
    </div>
  );
}
