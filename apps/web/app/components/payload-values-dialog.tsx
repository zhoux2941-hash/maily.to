import { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog';
import { AlertTriangleIcon, Loader2Icon } from 'lucide-react';
import type {
  PayloadSchema,
  PayloadSchemaField,
  ValidationError,
} from '@maily-to/render';
import { validatePayload, generateDefaultPayload } from '@maily-to/render';

// ────────────────────────────────────────────────────────────────
// Props
// ────────────────────────────────────────────────────────────────

type PayloadValuesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schema: PayloadSchema;
  onConfirm: (values: Record<string, unknown>) => void;
  isPending?: boolean;
  actionLabel: string;
};

// ────────────────────────────────────────────────────────────────
// Main Dialog
// ────────────────────────────────────────────────────────────────

export function PayloadValuesDialog(props: PayloadValuesDialogProps) {
  const { open, onOpenChange, schema, onConfirm, isPending, actionLabel } =
    props;

  const [values, setValues] = useState<Record<string, unknown>>(() =>
    generateDefaultPayload(schema)
  );
  const [errors, setErrors] = useState<ValidationError[]>([]);

  const handleConfirm = () => {
    const validationErrors = validatePayload(schema, values);
    setErrors(validationErrors);
    if (validationErrors.length === 0) {
      onConfirm(values);
    }
  };

  const errorMap = useMemo(() => {
    const map = new Map<string, string>();
    errors.forEach((e) => map.set(e.path, e.message));
    return map;
  }, [errors]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enter Payload Values</DialogTitle>
          <DialogDescription>
            Provide values for the template payload schema to{' '}
            {actionLabel.toLowerCase()} the email.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {schema.fields.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              value={values[field.name]}
              onChange={(v) => setValues({ ...values, [field.name]: v })}
              error={errorMap.get(field.name)}
              errorMap={errorMap}
              prefix=""
            />
          ))}
        </div>

        {errors.length > 0 && (
          <div className="rounded bg-red-50 p-2 text-sm text-red-700">
            <div className="flex items-center gap-1 font-medium">
              <AlertTriangleIcon className="size-4" />
              Validation errors ({errors.length})
            </div>
            <ul className="mt-1 list-inside list-disc text-xs">
              {errors.map((e, i) => (
                <li key={i}>{e.message}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          className="flex items-center justify-center rounded bg-black px-4 py-2 text-sm text-white hover:bg-gray-800 disabled:opacity-50"
          onClick={handleConfirm}
          disabled={isPending}
          type="button"
        >
          {isPending && (
            <Loader2Icon className="mr-1 size-4 animate-spin" />
          )}
          {actionLabel}
        </button>
      </DialogContent>
    </Dialog>
  );
}

// ────────────────────────────────────────────────────────────────
// Recursive Field Input
// ────────────────────────────────────────────────────────────────

function FieldInput(props: {
  field: PayloadSchemaField;
  value: unknown;
  onChange: (value: unknown) => void;
  error?: string;
  errorMap: Map<string, string>;
  prefix: string;
}) {
  const { field, value, onChange, error, errorMap, prefix } = props;
  const label = `${prefix}${field.label || field.name}`;

  switch (field.type) {
    case 'string':
      return (
        <div>
          <label className="block text-xs text-gray-600">{label}</label>
          <input
            className="w-full rounded border px-2 py-1 text-sm"
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.defaultValue || ''}
          />
          {error && <span className="text-xs text-red-500">{error}</span>}
        </div>
      );
    case 'number':
      return (
        <div>
          <label className="block text-xs text-gray-600">{label}</label>
          <input
            type="number"
            className="w-full rounded border px-2 py-1 text-sm"
            value={(value as number) ?? 0}
            onChange={(e) => onChange(Number(e.target.value))}
          />
          {error && <span className="text-xs text-red-500">{error}</span>}
        </div>
      );
    case 'boolean':
      return (
        <div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!value}
              onChange={(e) => onChange(e.target.checked)}
            />
            {label}
          </label>
          {error && <span className="text-xs text-red-500">{error}</span>}
        </div>
      );
    case 'array': {
      const items = (value as unknown[]) || [];
      return (
        <div className="rounded border p-2">
          <label className="block text-xs font-medium text-gray-700">
            {label}
          </label>
          {error && <span className="text-xs text-red-500">{error}</span>}
          {items.map((item, i) => (
            <div key={i} className="mt-1 rounded border border-dashed p-2">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Item {i + 1}</span>
                <button
                  className="text-red-500 hover:underline"
                  type="button"
                  onClick={() =>
                    onChange(items.filter((_, j) => j !== i))
                  }
                >
                  Remove
                </button>
              </div>
              {field.properties.map((prop) => (
                <FieldInput
                  key={prop.name}
                  field={prop}
                  value={(item as Record<string, unknown>)?.[prop.name]}
                  onChange={(v) => {
                    const newItems = [...items];
                    newItems[i] = {
                      ...(newItems[i] as object),
                      [prop.name]: v,
                    };
                    onChange(newItems);
                  }}
                  error={errorMap.get(`${field.name}[${i}].${prop.name}`)}
                  errorMap={errorMap}
                  prefix=""
                />
              ))}
            </div>
          ))}
          <button
            className="mt-1 text-xs text-blue-600 hover:underline"
            type="button"
            onClick={() => {
              const newItem: Record<string, unknown> = {};
              field.properties.forEach((p) => {
                if (p.type === 'string') newItem[p.name] = p.defaultValue || '';
                else if (p.type === 'number') newItem[p.name] = p.defaultValue ?? 0;
                else if (p.type === 'boolean') newItem[p.name] = p.defaultValue ?? true;
                else if (p.type === 'array') newItem[p.name] = [];
              });
              onChange([...items, newItem]);
            }}
          >
            + Add item
          </button>
        </div>
      );
    }
  }
}
