import { useMemo, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { BracesIcon, RefreshCwIcon, Trash2Icon, WandSparklesIcon } from 'lucide-react';
import {
  generatePayloadSchema,
  mergePayloadSchema,
  validateTemplatePayloadSchema,
  type PayloadField,
  type PayloadFieldType,
  type PayloadSchema,
  type SchemaJsonNode,
} from '@maily-to/shared';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';

type PayloadSchemaDialogProps = {
  editor: Editor | null;
  payloadSchema: PayloadSchema | undefined;
  onChange: (next: PayloadSchema | undefined) => void;
};

const FIELD_TYPE_OPTIONS: PayloadFieldType[] = [
  'string',
  'url',
  'boolean',
  'array',
];

// Apply a type change while keeping the field internally consistent: arrays must
// carry an `item` shape and cannot have a fallback; scalars/booleans must not
// carry an `item`; only string/url keep a fallback.
function changeFieldType(
  field: PayloadField,
  type: PayloadFieldType
): PayloadField {
  const next: PayloadField = { ...field, type };
  if (type === 'array') {
    next.item = field.item ?? {};
    delete next.fallback;
  } else {
    delete next.item;
    if (type === 'boolean') {
      delete next.fallback;
    }
  }
  return next;
}

function SchemaFields(props: {
  schema: PayloadSchema;
  onChange: (next: PayloadSchema) => void;
}) {
  const { schema, onChange } = props;
  const entries = Object.entries(schema);

  if (entries.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        No references found in this scope.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {entries.map(([name, field]) => {
        const setField = (next: PayloadField) =>
          onChange({ ...schema, [name]: next });

        return (
          <div key={name} className="rounded-md border border-gray-200 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded bg-gray-100 px-1.5 py-0.5 text-sm">
                {name}
              </code>

              <select
                className="ml-auto rounded-md border border-gray-200 bg-white px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
                value={field.type}
                onChange={(event) =>
                  setField(
                    changeFieldType(
                      field,
                      event.target.value as PayloadFieldType
                    )
                  )
                }
              >
                {FIELD_TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-1 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={field.required ?? true}
                  onChange={(event) =>
                    setField({ ...field, required: event.target.checked })
                  }
                />
                required
              </label>
            </div>

            {(field.type === 'string' || field.type === 'url') && (
              <Input
                className="mt-2 h-8 text-sm"
                placeholder="Fallback (optional)"
                value={field.fallback ?? ''}
                onChange={(event) =>
                  setField({
                    ...field,
                    fallback: event.target.value || undefined,
                  })
                }
              />
            )}

            {field.type === 'array' && (
              <div className="mt-2 border-l-2 border-gray-200 pl-3">
                <p className="mb-1 text-xs font-medium text-gray-500">
                  Item fields
                </p>
                <SchemaFields
                  schema={field.item ?? {}}
                  onChange={(itemNext) =>
                    setField({ ...field, item: itemNext })
                  }
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function PayloadSchemaDialog(props: PayloadSchemaDialogProps) {
  const { editor, payloadSchema, onChange } = props;

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PayloadSchema>(payloadSchema ?? {});

  const isLegacy = payloadSchema === undefined;

  function handleOpenChange(next: boolean) {
    if (next) {
      // Re-sync the editable draft from the committed schema each time we open.
      setDraft(payloadSchema ?? {});
    }
    setOpen(next);
  }

  function handleGenerate() {
    if (!editor) {
      toast.error('No email content to read');
      return;
    }
    const generated = generatePayloadSchema(editor.getJSON() as SchemaJsonNode);
    setDraft(generated);
    onChange(generated);
    toast.success('Generated payload schema from content');
  }

  function handleRefresh() {
    if (!editor) {
      toast.error('No email content to read');
      return;
    }
    setDraft((prev) =>
      mergePayloadSchema(prev, editor.getJSON() as SchemaJsonNode)
    );
    toast.success('Refreshed schema from content');
  }

  function handleSave() {
    onChange(draft);
    toast.success('Payload schema saved');
    setOpen(false);
  }

  function handleClear() {
    onChange(undefined);
    setOpen(false);
  }

  const validation = useMemo(() => {
    if (!open || isLegacy || !editor) {
      return null;
    }
    return validateTemplatePayloadSchema(
      editor.getJSON() as SchemaJsonNode,
      draft
    );
  }, [open, isLegacy, editor, draft]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7">
        <BracesIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        <span className="hidden lg:inline-block">Payload Schema</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] flex max-h-[85vh] max-w-[560px] flex-col gap-4 overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Payload Schema</DialogTitle>
            <DialogDescription>
              Declare the data this template expects. The same schema is enforced
              on preview, copy HTML and test send.
            </DialogDescription>
          </DialogHeader>

          {isLegacy ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                This template has no payload schema (legacy). Validation is off
                until you generate one.
              </div>
              <Button
                type="button"
                onClick={handleGenerate}
                className="self-start"
              >
                <WandSparklesIcon className="mr-1 inline-block size-4" />
                Generate from content
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <SchemaFields schema={draft} onChange={setDraft} />
              </div>

              {validation && (
                <div className="flex flex-col gap-1 rounded-md border border-gray-200 p-2">
                  {validation.errors.length === 0 ? (
                    <p className="text-sm text-green-600">No schema errors.</p>
                  ) : (
                    <ul className="list-disc pl-4 text-sm text-red-600">
                      {validation.errors.map((issue, index) => (
                        <li key={`error-${index}`}>{issue.message}</li>
                      ))}
                    </ul>
                  )}
                  {validation.warnings.length > 0 && (
                    <ul className="list-disc pl-4 text-sm text-amber-600">
                      {validation.warnings.map((issue, index) => (
                        <li key={`warning-${index}`}>{issue.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={handleSave}>
                  Save
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRefresh}
                >
                  <RefreshCwIcon className="mr-1 inline-block size-4" />
                  Refresh from content
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="ml-auto text-red-600 hover:text-red-700"
                  onClick={handleClear}
                >
                  <Trash2Icon className="mr-1 inline-block size-4" />
                  Clear schema
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
