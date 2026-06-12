import {
  extractVariableSchema,
  type VariableKind,
  type VariableSchemaEntry,
} from '@maily-to/shared';
import type { Editor } from '@tiptap/core';
import { useEffect, useReducer } from 'react';
import { cn } from '~/lib/classname';

type VariableSchemaPanelProps = {
  editor: Editor | null;
  className?: string;
};

const KIND_LABEL: Record<VariableKind, string> = {
  string: 'text',
  boolean: 'bool',
  array: 'list',
};

const KIND_CLASS: Record<VariableKind, string> = {
  string: 'bg-sky-100 text-sky-800',
  boolean: 'bg-violet-100 text-violet-800',
  array: 'bg-emerald-100 text-emerald-800',
};

export function VariableSchemaPanel(props: VariableSchemaPanelProps) {
  const { editor, className } = props;
  const [, forceUpdate] = useReducer((count: number) => count + 1, 0);

  // The editor instance is stable, so React won't re-render this panel when its
  // content changes. Subscribe to updates and force a recompute of the schema.
  useEffect(() => {
    if (!editor) {
      return;
    }
    const handleUpdate = () => forceUpdate();
    editor.on('update', handleUpdate);
    return () => {
      editor.off('update', handleUpdate);
    };
  }, [editor]);

  const variables: VariableSchemaEntry[] = editor
    ? extractVariableSchema(editor.getJSON()).variables
    : [];

  // Required variables without a fallback must be supplied in the send payload
  // (the send route rejects the request otherwise).
  const mustProvide = variables.filter(
    (variable) => variable.required && variable.fallback === undefined
  );

  return (
    <div className={cn('rounded-lg border border-gray-200 bg-white', className)}>
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
        <h3 className="text-sm font-medium text-gray-700">Variables</h3>
        <span className="text-xs text-gray-400">{variables.length}</span>
      </div>

      {variables.length === 0 ? (
        <p className="px-3 py-4 text-center text-xs text-gray-400">
          No variables in this template.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-100">
          {variables.map((variable) => (
            <li
              key={variable.name}
              className="flex items-center justify-between gap-2 px-3 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <code className="truncate text-xs text-gray-800">
                  {variable.name}
                </code>
                {variable.required && (
                  <span className="text-red-400" title="Required">
                    *
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {variable.fallback !== undefined && (
                  <span className="text-[11px] text-gray-400">
                    = {variable.fallback}
                  </span>
                )}
                <span
                  className={cn(
                    'rounded px-1.5 py-0.5 text-[11px] font-medium',
                    KIND_CLASS[variable.kind]
                  )}
                >
                  {KIND_LABEL[variable.kind]}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {mustProvide.length > 0 && (
        <div className="border-t border-gray-100 px-3 py-2">
          <p className="text-[11px] text-gray-500">
            Must be provided when sending:{' '}
            <span className="text-gray-700">
              {mustProvide.map((variable) => variable.name).join(', ')}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
