import { useState, useCallback, useMemo } from 'react';
import {
  ChevronRightIcon,
  ChevronDownIcon,
  PlusIcon,
  AlertTriangleIcon,
  InfoIcon,
  Trash2Icon,
  PencilIcon,
  CheckIcon,
  XIcon,
} from 'lucide-react';
import type {
  PayloadSchema,
  PayloadSchemaField,
  ArraySchemaField,
  DocumentReference,
} from '@maily-to/render';
import { diffSchemaAndDocument } from '@maily-to/render';

// ────────────────────────────────────────────────────────────────
// Props
// ────────────────────────────────────────────────────────────────

export type PayloadSchemaEditorProps = {
  schema: PayloadSchema | undefined;
  onSchemaChange: (schema: PayloadSchema | undefined) => void;
  documentReferences?: DocumentReference[];
};

// ────────────────────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────────────────────

export function PayloadSchemaEditor(props: PayloadSchemaEditorProps) {
  const { schema, onSchemaChange, documentReferences } = props;
  const [isExpanded, setIsExpanded] = useState(false);
  const [isAddingField, setIsAddingField] = useState(false);

  const fields = schema?.fields ?? [];
  const hasSchema = !!schema;

  const warnings = useMemo(() => {
    if (!schema || !documentReferences) return null;
    return diffSchemaAndDocument(schema, documentReferences);
  }, [schema, documentReferences]);

  const handleAddField = useCallback(
    (field: PayloadSchemaField) => {
      onSchemaChange({ version: 1, fields: [...fields, field] });
      setIsAddingField(false);
    },
    [fields, onSchemaChange]
  );

  const handleRemoveField = useCallback(
    (name: string) => {
      const remaining = fields.filter((f) => f.name !== name);
      onSchemaChange(
        remaining.length > 0 ? { version: 1, fields: remaining } : undefined
      );
    },
    [fields, onSchemaChange]
  );

  const handleUpdateField = useCallback(
    (oldName: string, updated: PayloadSchemaField) => {
      onSchemaChange({
        version: 1,
        fields: fields.map((f) => (f.name === oldName ? updated : f)),
      });
    },
    [fields, onSchemaChange]
  );

  return (
    <div className="rounded-lg border border-gray-200 bg-white mb-4">
      {/* Collapsible header */}
      <button
        className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-gray-50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
        type="button"
      >
        <div className="flex items-center gap-2">
          {isExpanded ? (
            <ChevronDownIcon className="size-4" />
          ) : (
            <ChevronRightIcon className="size-4" />
          )}
          <span className="font-medium">Payload Schema</span>
          <span className="text-gray-500">
            ({fields.length} field{fields.length !== 1 ? 's' : ''})
          </span>
          {!hasSchema && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700">
              <AlertTriangleIcon className="size-3" />
              No schema — permissive mode
            </span>
          )}
        </div>
      </button>

      {/* Expanded body */}
      {isExpanded && (
        <div className="border-t border-gray-200 p-3">
          {/* Compatibility notice for legacy templates */}
          {!hasSchema && (
            <div className="mb-3 flex items-start gap-1.5 rounded bg-amber-50 p-2 text-xs text-amber-700">
              <InfoIcon className="size-3.5 shrink-0 mt-0.5" />
              <span>
                This template has no payload schema. Preview, Copy HTML, and
                Send will proceed <strong>without validation</strong>. Define a
                schema below to enable validation.
              </span>
            </div>
          )}

          {/* Schema ↔ Document mismatch warnings */}
          {warnings && (
            <SchemaWarnings
              unreferenced={warnings.unreferenced}
              unused={warnings.unused}
            />
          )}

          {/* Field rows */}
          {fields.length > 0 && (
            <div className="space-y-0.5">
              {fields.map((field) => (
                <SchemaFieldRow
                  key={field.name}
                  field={field}
                  depth={0}
                  onRemove={handleRemoveField}
                  onUpdate={handleUpdateField}
                />
              ))}
            </div>
          )}

          {/* Add field */}
          {isAddingField ? (
            <AddFieldForm
              existingNames={fields.map((f) => f.name)}
              onAdd={handleAddField}
              onCancel={() => setIsAddingField(false)}
            />
          ) : (
            <button
              className="mt-2 flex items-center gap-1 rounded px-2 py-1 text-sm text-blue-600 hover:bg-blue-50"
              type="button"
              onClick={() => {
                if (!hasSchema) {
                  onSchemaChange({ version: 1, fields: [] });
                }
                setIsAddingField(true);
              }}
            >
              <PlusIcon className="size-4" />
              Add Field
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Schema Field Row
// ────────────────────────────────────────────────────────────────

type SchemaFieldRowProps = {
  field: PayloadSchemaField;
  depth: number;
  onRemove: (name: string) => void;
  onUpdate: (oldName: string, updated: PayloadSchemaField) => void;
};

function SchemaFieldRow(props: SchemaFieldRowProps) {
  const { field, depth, onRemove, onUpdate } = props;
  const [isExpanded, setIsExpanded] = useState(depth < 1);
  const [isEditing, setIsEditing] = useState(false);
  const [isAddingNested, setIsAddingNested] = useState(false);
  const isArray = field.type === 'array';

  return (
    <div style={{ paddingLeft: depth * 16 }}>
      <div className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-gray-50">
        {isArray ? (
          <button type="button" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? (
              <ChevronDownIcon className="size-3.5" />
            ) : (
              <ChevronRightIcon className="size-3.5" />
            )}
          </button>
        ) : (
          <span className="w-3.5" />
        )}

        <span className="font-mono text-xs text-gray-800">{field.name}</span>
        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-gray-500">
          {field.type}
        </span>
        {field.required !== false && (
          <span className="text-[10px] font-medium text-red-500">required</span>
        )}
        {field.label && (
          <span className="text-xs text-gray-400">— {field.label}</span>
        )}

        <div className="ml-auto flex gap-0.5">
          <button
            className="rounded p-1 hover:bg-gray-200"
            type="button"
            onClick={() => setIsEditing(!isEditing)}
          >
            <PencilIcon className="size-3" />
          </button>
          <button
            className="rounded p-1 text-red-500 hover:bg-red-50"
            type="button"
            onClick={() => onRemove(field.name)}
          >
            <Trash2Icon className="size-3" />
          </button>
        </div>
      </div>

      {isEditing && (
        <InlineFieldEditor
          field={field}
          onSave={(updated) => {
            onUpdate(field.name, updated);
            setIsEditing(false);
          }}
          onCancel={() => setIsEditing(false)}
        />
      )}

      {isArray && isExpanded && (
        <div className="border-l border-gray-200 ml-2">
          {(field as ArraySchemaField).properties.map((prop) => (
            <SchemaFieldRow
              key={prop.name}
              field={prop}
              depth={depth + 1}
              onRemove={(propName) => {
                const af = field as ArraySchemaField;
                onUpdate(field.name, {
                  ...af,
                  properties: af.properties.filter((p) => p.name !== propName),
                });
              }}
              onUpdate={(oldName, updated) => {
                const af = field as ArraySchemaField;
                onUpdate(field.name, {
                  ...af,
                  properties: af.properties.map((p) =>
                    p.name === oldName ? updated : p
                  ),
                });
              }}
            />
          ))}
          {isAddingNested ? (
            <AddFieldForm
              existingNames={(field as ArraySchemaField).properties.map(
                (p) => p.name
              )}
              onAdd={(newProp) => {
                const af = field as ArraySchemaField;
                onUpdate(field.name, {
                  ...af,
                  properties: [...af.properties, newProp],
                });
                setIsAddingNested(false);
              }}
              onCancel={() => setIsAddingNested(false)}
            />
          ) : (
            <button
              className="mt-1 ml-4 text-xs text-blue-500 hover:underline"
              type="button"
              onClick={() => setIsAddingNested(true)}
            >
              + Add property
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Add Field Form
// ────────────────────────────────────────────────────────────────

const FIELD_TYPES = ['string', 'number', 'boolean', 'array'] as const;

type AddFieldFormProps = {
  existingNames: string[];
  onAdd: (field: PayloadSchemaField) => void;
  onCancel: () => void;
};

function AddFieldForm(props: AddFieldFormProps) {
  const { existingNames, onAdd, onCancel } = props;
  const [name, setName] = useState('');
  const [type, setType] = useState<PayloadSchemaField['type']>('string');
  const [required, setRequired] = useState(true);
  const [label, setLabel] = useState('');

  const nameError = !name.trim()
    ? 'Name is required'
    : existingNames.includes(name.trim())
      ? 'Already exists'
      : !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name.trim())
        ? 'Invalid identifier'
        : null;

  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2 rounded border border-dashed border-gray-300 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (nameError) return;
        const base = {
          name: name.trim(),
          label: label.trim() || undefined,
          required,
        };
        if (type === 'array') {
          onAdd({ ...base, type: 'array', properties: [] });
        } else {
          onAdd({ ...base, type } as PayloadSchemaField);
        }
      }}
    >
      <div>
        <label className="block text-[10px] text-gray-500">Name</label>
        <input
          className="rounded border border-gray-300 px-2 py-1 text-xs w-28"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="field_name"
          autoFocus
        />
        {nameError && (
          <span className="block text-[10px] text-red-500">{nameError}</span>
        )}
      </div>
      <div>
        <label className="block text-[10px] text-gray-500">Type</label>
        <select
          className="rounded border border-gray-300 px-2 py-1 text-xs"
          value={type}
          onChange={(e) =>
            setType(e.target.value as PayloadSchemaField['type'])
          }
        >
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[10px] text-gray-500">Label</label>
        <input
          className="rounded border border-gray-300 px-2 py-1 text-xs w-24"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Display label"
        />
      </div>
      <label className="flex items-center gap-1 text-xs">
        <input
          type="checkbox"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
        />
        Required
      </label>
      <div className="flex gap-1">
        <button
          type="submit"
          disabled={!!nameError}
          className="rounded bg-green-600 p-1 text-white hover:bg-green-700 disabled:opacity-50"
        >
          <CheckIcon className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded bg-gray-200 p-1 hover:bg-gray-300"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
    </form>
  );
}

// ────────────────────────────────────────────────────────────────
// Inline Field Editor
// ────────────────────────────────────────────────────────────────

type InlineFieldEditorProps = {
  field: PayloadSchemaField;
  onSave: (updated: PayloadSchemaField) => void;
  onCancel: () => void;
};

function InlineFieldEditor(props: InlineFieldEditorProps) {
  const { field, onSave, onCancel } = props;
  const [name, setName] = useState(field.name);
  const [type, setType] = useState(field.type);
  const [label, setLabel] = useState(field.label || '');
  const [required, setRequired] = useState(field.required !== false);

  return (
    <div className="ml-5 mt-1 flex flex-wrap items-end gap-2 rounded border border-dashed border-blue-200 bg-blue-50/30 p-2">
      <div>
        <label className="block text-[10px] text-gray-500">Name</label>
        <input
          className="rounded border border-gray-300 px-2 py-1 text-xs w-28"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>
      <div>
        <label className="block text-[10px] text-gray-500">Type</label>
        <select
          className="rounded border border-gray-300 px-2 py-1 text-xs"
          value={type}
          onChange={(e) =>
            setType(e.target.value as PayloadSchemaField['type'])
          }
        >
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[10px] text-gray-500">Label</label>
        <input
          className="rounded border border-gray-300 px-2 py-1 text-xs w-24"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      <label className="flex items-center gap-1 text-xs">
        <input
          type="checkbox"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
        />
        Required
      </label>
      <div className="flex gap-1">
        <button
          className="rounded bg-green-600 p-1 text-white hover:bg-green-700"
          type="button"
          onClick={() => {
            const base = {
              name: name.trim(),
              label: label.trim() || undefined,
              required,
            };
            if (type === 'array') {
              const properties =
                field.type === 'array'
                  ? (field as ArraySchemaField).properties
                  : [];
              onSave({ ...base, type: 'array', properties });
            } else {
              onSave({ ...base, type } as PayloadSchemaField);
            }
          }}
        >
          <CheckIcon className="size-3.5" />
        </button>
        <button
          className="rounded bg-gray-200 p-1 hover:bg-gray-300"
          type="button"
          onClick={onCancel}
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────
// Schema Warnings
// ────────────────────────────────────────────────────────────────

type SchemaWarningsProps = {
  unreferenced: DocumentReference[];
  unused: PayloadSchemaField[];
};

function SchemaWarnings(props: SchemaWarningsProps) {
  const { unreferenced, unused } = props;
  if (unreferenced.length === 0 && unused.length === 0) return null;

  return (
    <div className="mb-2 space-y-1">
      {unreferenced.length > 0 && (
        <div className="flex items-start gap-1.5 rounded bg-amber-50 p-2 text-xs text-amber-700">
          <AlertTriangleIcon className="size-3.5 shrink-0 mt-0.5" />
          <span>
            Used in document but not in schema:{' '}
            <strong>
              {unreferenced.map((r) => `${r.name} (${r.kind})`).join(', ')}
            </strong>
          </span>
        </div>
      )}
      {unused.length > 0 && (
        <div className="flex items-start gap-1.5 rounded bg-blue-50 p-2 text-xs text-blue-700">
          <InfoIcon className="size-3.5 shrink-0 mt-0.5" />
          <span>
            In schema but not referenced in document:{' '}
            <strong>{unused.map((f) => f.name).join(', ')}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
