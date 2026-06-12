import { useQuery } from '@tanstack/react-query';
import type { Editor, JSONContent, Range } from '@tiptap/core';
import {
  getVariableNames,
  namespaceSnippet,
  type NamespaceResult,
  type VariableSchema,
} from '@maily-to/shared';
import { AlertTriangleIcon, Loader2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { snippetsQueryOptions, type SnippetRow } from './snippets-query';

/** Number of renames above which we surface an explicit before/after confirm. */
const HEAVY_CONFLICT_THRESHOLD = 3;

export type PendingInsert = {
  editor: Editor;
  /** Optional slash-command range to replace; omit to insert at the cursor. */
  range?: Range;
};

type InsertSnippetPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Insertion context captured when the slash command fired. */
  pending: PendingInsert | null;
};

type ConfirmState = {
  snippet: SnippetRow;
  result: NamespaceResult<JSONContent>;
  legacy: boolean;
};

function needsConfirm(result: NamespaceResult, legacy: boolean): boolean {
  return (
    legacy ||
    result.unrewritable.length > 0 ||
    result.renamed.length > HEAVY_CONFLICT_THRESHOLD
  );
}

function describeResult(result: NamespaceResult): string {
  const parts: string[] = [];
  if (result.reused.length > 0) {
    parts.push(`reused ${result.reused.length}`);
  }
  if (result.renamed.length > 0) {
    const preview = result.renamed
      .slice(0, 2)
      .map((rename) => `${rename.from}→${rename.to}`)
      .join(', ');
    const more =
      result.renamed.length > 2 ? ` +${result.renamed.length - 2} more` : '';
    parts.push(`renamed ${result.renamed.length} (${preview}${more})`);
  }
  if (parts.length === 0) {
    return 'Snippet inserted';
  }
  return `Snippet inserted: ${parts.join(', ')}`;
}

export function InsertSnippetPicker(props: InsertSnippetPickerProps) {
  const { open, onOpenChange, pending } = props;
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const { data, isLoading } = useQuery({
    ...snippetsQueryOptions(),
    enabled: open,
  });
  const snippets = data?.snippets ?? [];

  // Drop any pending confirmation whenever the dialog is closed.
  useEffect(() => {
    if (!open) {
      setConfirm(null);
    }
  }, [open]);

  const commit = (result: NamespaceResult<JSONContent>) => {
    if (!pending) {
      return;
    }
    const chain = pending.editor.chain().focus();
    if (pending.range) {
      chain.deleteRange(pending.range);
    }
    chain.insertContent(result.doc).run();
    toast.success(describeResult(result));
    setConfirm(null);
    onOpenChange(false);
  };

  const handlePick = (snippet: SnippetRow) => {
    if (!pending) {
      return;
    }
    const targetNames = getVariableNames(pending.editor.getJSON());
    const legacy = snippet.schema == null;
    const result = namespaceSnippet<JSONContent>({
      snippetDoc: snippet.content as unknown as JSONContent,
      snippetName: snippet.name,
      targetNames,
      schema: (snippet.schema as unknown as VariableSchema) ?? undefined,
    });

    if (needsConfirm(result, legacy)) {
      setConfirm({ snippet, result, legacy });
      return;
    }
    commit(result);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md p-4">
        {confirm ? (
          <ConfirmView
            confirm={confirm}
            onBack={() => setConfirm(null)}
            onConfirm={() => commit(confirm.result)}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Insert snippet</DialogTitle>
              <DialogDescription>
                Conflicting variable names are automatically namespaced;
                non-conflicting names are reused.
              </DialogDescription>
            </DialogHeader>

            <div className="max-h-72 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center py-8 text-gray-500">
                  <Loader2Icon className="size-5 animate-spin" />
                </div>
              ) : snippets.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  No snippets yet. Use “Save as snippet” on a section to create
                  one.
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {snippets.map((snippet) => (
                    <li key={snippet.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-left text-sm hover:bg-gray-50"
                        onClick={() => handlePick(snippet)}
                      >
                        <span className="font-medium">{snippet.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmView(props: {
  confirm: ConfirmState;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const { confirm, onBack, onConfirm } = props;
  const { result, legacy, snippet } = confirm;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Review “{snippet.name}”</DialogTitle>
        <DialogDescription>
          Confirm how this snippet’s variables map into your template before
          inserting.
        </DialogDescription>
      </DialogHeader>

      <div className="flex max-h-72 flex-col gap-3 overflow-y-auto text-sm">
        {legacy && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
            This snippet was saved without schema metadata; its variables were
            derived automatically.
          </p>
        )}

        {result.reused.length > 0 && (
          <div>
            <p className="mb-1 font-medium text-gray-700">Reused</p>
            <div className="flex flex-wrap gap-1">
              {result.reused.map((name) => (
                <code
                  key={name}
                  className="rounded bg-gray-100 px-1.5 py-0.5 text-xs"
                >
                  {name}
                </code>
              ))}
            </div>
          </div>
        )}

        {result.renamed.length > 0 && (
          <div>
            <p className="mb-1 font-medium text-gray-700">Renamed</p>
            <ul className="flex flex-col gap-1">
              {result.renamed.map((rename) => (
                <li
                  key={rename.from}
                  className="flex items-center gap-1.5 text-xs"
                >
                  <code className="rounded bg-gray-100 px-1.5 py-0.5">
                    {rename.from}
                  </code>
                  <span className="text-gray-400">→</span>
                  <code className="rounded bg-gray-100 px-1.5 py-0.5">
                    {rename.to}
                  </code>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.unrewritable.length > 0 && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-red-800">
            <p className="mb-1 flex items-center gap-1.5 font-medium">
              <AlertTriangleIcon className="size-4" />
              Could not rewrite
            </p>
            <p className="text-xs">
              These names collide but appear as bare-name URLs and were left
              untouched. Fix them manually after inserting:
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {result.unrewritable.map((name) => (
                <code
                  key={name}
                  className="rounded bg-red-100 px-1.5 py-0.5 text-xs"
                >
                  {name}
                </code>
              ))}
            </div>
          </div>
        )}
      </div>

      <DialogFooter>
        <button
          type="button"
          className="flex min-h-[28px] items-center justify-center rounded-md bg-gray-100 px-3 py-1.5 text-sm hover:opacity-90"
          onClick={onBack}
        >
          Back
        </button>
        <button
          type="button"
          className="flex min-h-[28px] items-center justify-center rounded-md bg-black px-3 py-1.5 text-sm text-white hover:opacity-90"
          onClick={onConfirm}
        >
          Insert anyway
        </button>
      </DialogFooter>
    </>
  );
}
