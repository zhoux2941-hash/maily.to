import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import {
  collectTemplateSchema,
  validateTemplateProfile,
  type TemplateSchema,
  type RepeatSchemaField,
  type ValidationIssue,
} from '@maily-to/render';
import {
  CircleAlertIcon,
  CopyIcon,
  CrosshairIcon,
  PlusIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { cn } from '~/lib/classname';
import { jumpToIssue } from '~/lib/editor-node-locator';
import {
  getActiveProfile,
  type TemplateTestProfile,
} from '~/lib/test-profile';
import { Input } from './ui/input';
import { Label } from './ui/label';

type TestDataPanelProps = {
  editor: Editor | null;
  profiles: TemplateTestProfile[];
  activeId?: string;
  onChange: (
    profiles: TemplateTestProfile[],
    activeId: string | undefined
  ) => void;
};

const EMPTY_SCHEMA: TemplateSchema = {
  variables: [],
  conditions: [],
  repeats: [],
};

function asArray(value: unknown): Record<string, any>[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value);
}

/**
 * Track the editor's JSON, debounced, so the collected schema re-derives as the
 * author edits the document.
 */
function useEditorJSON(editor: Editor | null): JSONContent | null {
  const [json, setJson] = useState<JSONContent | null>(
    () => editor?.getJSON() ?? null
  );

  useEffect(() => {
    if (!editor) {
      setJson(null);
      return;
    }

    setJson(editor.getJSON());

    let timer: ReturnType<typeof setTimeout>;
    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setJson(editor.getJSON()), 300);
    };

    editor.on('update', handler);
    return () => {
      clearTimeout(timer);
      editor.off('update', handler);
    };
  }, [editor]);

  return json;
}

export function TestDataPanel(props: TestDataPanelProps) {
  const { editor, profiles, activeId, onChange } = props;

  const json = useEditorJSON(editor);
  const schema = useMemo(
    () => (json ? collectTemplateSchema(json) : EMPTY_SCHEMA),
    [json]
  );
  const active = useMemo(
    () => getActiveProfile({ profiles, activeId }),
    [profiles, activeId]
  );

  const issues = useMemo(() => {
    if (!active) {
      return [] as ValidationIssue[];
    }
    return validateTemplateProfile(schema, {
      variables: active.variables,
      payload: active.payload,
    });
  }, [schema, active]);

  const hasFields =
    schema.variables.length > 0 ||
    schema.conditions.length > 0 ||
    schema.repeats.length > 0;

  const updateActive = useCallback(
    (updater: (profile: TemplateTestProfile) => TemplateTestProfile) => {
      if (!active) {
        return;
      }
      const next = profiles.map((profile) =>
        profile.id === active.id ? updater(profile) : profile
      );
      onChange(next, activeId ?? active.id);
    },
    [active, profiles, activeId, onChange]
  );

  const handleCreate = () => {
    const id = crypto.randomUUID();
    onChange(
      [
        ...profiles,
        {
          id,
          name: `Profile ${profiles.length + 1}`,
          variables: {},
          payload: {},
        },
      ],
      id
    );
  };

  const handleDuplicate = () => {
    if (!active) {
      return;
    }
    const id = crypto.randomUUID();
    onChange(
      [...profiles, { ...active, id, name: `${active.name} (copy)` }],
      id
    );
  };

  const handleDelete = () => {
    if (!active) {
      return;
    }
    const next = profiles.filter((profile) => profile.id !== active.id);
    onChange(next, next[0]?.id);
  };

  const setVariable = (name: string, value: string) =>
    updateActive((profile) => ({
      ...profile,
      variables: { ...profile.variables, [name]: value },
    }));

  const setCondition = (name: string, value: boolean) =>
    updateActive((profile) => ({
      ...profile,
      payload: { ...profile.payload, [name]: value },
    }));

  const setRepeatItems = (each: string, items: Record<string, any>[]) =>
    updateActive((profile) => ({
      ...profile,
      payload: { ...profile.payload, [each]: items },
    }));

  const errors = issues.filter((issue) => issue.severity === 'error');
  const warnings = issues.filter((issue) => issue.severity === 'warning');
  const disabled = !active;

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-gray-800">Test Data</span>
          {profiles.length > 0 && (
            <select
              className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-gray-400"
              value={active?.id ?? ''}
              onChange={(event) => onChange(profiles, event.target.value)}
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name || 'Untitled profile'}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
            onClick={handleCreate}
          >
            <PlusIcon className="size-3.5" />
            New
          </button>
          <button
            type="button"
            className="flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleDuplicate}
            disabled={disabled}
          >
            <CopyIcon className="size-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            className="flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleDelete}
            disabled={disabled}
          >
            Delete
          </button>
        </div>
      </div>

      {active && (
        <Label className="flex items-center gap-2 font-normal">
          <span className="w-24 shrink-0 text-xs text-gray-500">
            Profile name
          </span>
          <Input
            className="h-auto py-1.5 text-sm"
            value={active.name}
            onChange={(event) =>
              updateActive((profile) => ({
                ...profile,
                name: event.target.value,
              }))
            }
          />
        </Label>
      )}

      {profiles.length === 0 && (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-500">
          Create a profile to fill in test data for previews, copied HTML, and
          test sends.
        </p>
      )}

      {!hasFields && (
        <p className="rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-500">
          This template has no variables, repeat lists, or conditions yet.
        </p>
      )}

      {/* Variables */}
      {schema.variables.length > 0 && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Variables
          </h4>
          <div className="space-y-2">
            {schema.variables.map((variable) => (
              <Label
                key={variable.name}
                className="flex items-center gap-2 font-normal"
              >
                <span className="flex w-40 shrink-0 items-center gap-1 text-xs text-gray-600">
                  <span className="truncate" title={variable.name}>
                    {variable.name}
                  </span>
                  {variable.required && (
                    <span className="text-red-400" title="Required">
                      *
                    </span>
                  )}
                </span>
                <Input
                  className="h-auto py-1.5 text-sm"
                  placeholder={
                    variable.fallback
                      ? `Fallback: ${variable.fallback}`
                      : 'Value'
                  }
                  value={asString(active?.variables[variable.name])}
                  disabled={disabled}
                  onChange={(event) =>
                    setVariable(variable.name, event.target.value)
                  }
                />
              </Label>
            ))}
          </div>
        </section>
      )}

      {/* Repeat lists */}
      {schema.repeats.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Repeat lists
          </h4>
          {schema.repeats.map((repeat) => (
            <RepeatEditor
              key={repeat.each}
              repeat={repeat}
              items={asArray(active?.payload[repeat.each])}
              disabled={disabled}
              onChange={(items) => setRepeatItems(repeat.each, items)}
            />
          ))}
        </section>
      )}

      {/* Conditions */}
      {schema.conditions.length > 0 && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Conditions
          </h4>
          <div className="space-y-1.5">
            {schema.conditions.map((condition) => (
              <label
                key={condition.name}
                className="flex items-center gap-2 text-sm text-gray-700"
              >
                <input
                  type="checkbox"
                  className="size-4 rounded border-gray-300"
                  checked={Boolean(active?.payload[condition.name])}
                  disabled={disabled}
                  onChange={(event) =>
                    setCondition(condition.name, event.target.checked)
                  }
                />
                <span className="truncate" title={condition.name}>
                  {condition.name}
                </span>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* Validation */}
      {active && issues.length > 0 && (
        <section className="space-y-2 border-t border-gray-100 pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            {errors.length > 0
              ? `${errors.length} missing required ${errors.length === 1 ? 'field' : 'fields'}`
              : 'Suggestions'}
          </h4>
          <ul className="space-y-1.5">
            {[...errors, ...warnings].map((issue) => (
              <IssueRow
                key={`${issue.kind}:${issue.name}:${issue.severity}`}
                issue={issue}
                editor={editor}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function describeIssue(issue: ValidationIssue): string {
  if (issue.kind === 'variable') {
    return `Variable “${issue.name}” is required`;
  }
  if (issue.kind === 'condition') {
    return `Condition “${issue.name}” is not set (block stays hidden)`;
  }
  // repeat
  if (issue.severity === 'error') {
    return `Repeat “${issue.name}” must be a list`;
  }
  return `Repeat “${issue.name}” has no items`;
}

function IssueRow(props: { issue: ValidationIssue; editor: Editor | null }) {
  const { issue, editor } = props;
  const isError = issue.severity === 'error';

  return (
    <li
      className={cn(
        'flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs',
        isError ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
      )}
    >
      <span className="flex items-center gap-1.5">
        {isError ? (
          <CircleAlertIcon className="size-3.5 shrink-0" />
        ) : (
          <TriangleAlertIcon className="size-3.5 shrink-0" />
        )}
        {describeIssue(issue)}
      </span>
      <button
        type="button"
        className="flex shrink-0 items-center gap-1 rounded border border-black/10 px-1.5 py-0.5 font-medium hover:bg-white/40 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!editor}
        onClick={() => {
          if (editor) {
            jumpToIssue(editor, issue);
          }
        }}
      >
        <CrosshairIcon className="size-3" />
        Jump
      </button>
    </li>
  );
}

function RepeatEditor(props: {
  repeat: RepeatSchemaField;
  items: Record<string, any>[];
  disabled: boolean;
  onChange: (items: Record<string, any>[]) => void;
}) {
  const { repeat, items, disabled, onChange } = props;

  const addItem = () => onChange([...items, {}]);
  const removeItem = (index: number) =>
    onChange(items.filter((_, current) => current !== index));
  const setItem = (index: number, next: Record<string, any>) =>
    onChange(items.map((item, current) => (current === index ? next : item)));

  return (
    <div className="space-y-2 rounded-lg border border-gray-200 p-3">
      <div className="flex items-center justify-between">
        <span className="font-medium text-gray-700">{repeat.each}</span>
        <button
          type="button"
          className="flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={addItem}
          disabled={disabled}
        >
          <PlusIcon className="size-3.5" />
          Add item
        </button>
      </div>

      {items.length === 0 && (
        <p className="text-xs text-gray-400">No items.</p>
      )}

      <div className="space-y-3">
        {items.map((item, index) => (
          <div
            key={index}
            className="space-y-2 rounded-md bg-gray-50 p-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500">
                Item {index + 1}
              </span>
              <button
                type="button"
                className="text-xs text-red-500 hover:text-red-700"
                onClick={() => removeItem(index)}
              >
                Remove
              </button>
            </div>

            {repeat.fields.map((field) => (
              <Label
                key={field.name}
                className="flex items-center gap-2 font-normal"
              >
                <span className="flex w-32 shrink-0 items-center gap-1 text-xs text-gray-600">
                  <span className="truncate" title={field.name}>
                    {field.name}
                  </span>
                  {field.required && <span className="text-red-400">*</span>}
                </span>
                <Input
                  className="h-auto py-1.5 text-sm"
                  placeholder={
                    field.fallback ? `Fallback: ${field.fallback}` : 'Value'
                  }
                  value={asString(item[field.name])}
                  onChange={(event) =>
                    setItem(index, { ...item, [field.name]: event.target.value })
                  }
                />
              </Label>
            ))}

            {repeat.conditions.map((condition) => (
              <label
                key={condition.name}
                className="flex items-center gap-2 text-sm text-gray-700"
              >
                <input
                  type="checkbox"
                  className="size-4 rounded border-gray-300"
                  checked={Boolean(item[condition.name])}
                  onChange={(event) =>
                    setItem(index, {
                      ...item,
                      [condition.name]: event.target.checked,
                    })
                  }
                />
                <span className="truncate" title={condition.name}>
                  {condition.name}
                </span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
