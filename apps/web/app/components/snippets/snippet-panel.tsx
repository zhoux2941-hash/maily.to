import {
  BookmarkIcon,
  DownloadIcon,
  PencilIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import {
  useSnippetStore,
  downloadSnippets,
  readSnippetFile,
} from '@maily-to/core';
import type { Snippet } from '@maily-to/core';

type SnippetPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SnippetPanel(props: SnippetPanelProps) {
  const { open, onOpenChange } = props;

  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const snippets = useSnippetStore((s) => s.snippets);
  const removeSnippet = useSnippetStore((s) => s.removeSnippet);
  const updateSnippet = useSnippetStore((s) => s.updateSnippet);
  const importSnippets = useSnippetStore((s) => s.importSnippets);

  const filteredSnippets = useMemo(() => {
    if (!search.trim()) return snippets;
    const q = search.toLowerCase();
    return snippets.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        s.tags?.some((t) => t.toLowerCase().includes(q))
    );
  }, [snippets, search]);

  function startEdit(snippet: Snippet) {
    setEditingId(snippet.id);
    setEditName(snippet.name);
    setEditDescription(snippet.description || '');
  }

  function saveEdit() {
    if (!editingId) return;
    const trimmedName = editName.trim();
    if (!trimmedName) {
      toast.error('Snippet name is required');
      return;
    }
    updateSnippet(editingId, {
      name: trimmedName,
      description: editDescription.trim() || undefined,
    });
    setEditingId(null);
    toast.success('Snippet updated');
  }

  function handleExportAll() {
    if (snippets.length === 0) {
      toast.error('No snippets to export');
      return;
    }
    downloadSnippets(snippets);
    toast.success(`Exported ${snippets.length} snippet(s)`);
  }

  async function handleImport() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const imported = await readSnippetFile(file);
      if (imported.length === 0) {
        toast.error('No valid snippets found in file');
        return;
      }
      importSnippets(imported);
      toast.success(`Imported ${imported.length} snippet(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to import snippets');
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookmarkIcon className="size-5" />
            Snippet Library
          </DialogTitle>
          <DialogDescription>
            Manage your reusable snippets. Insert them via the{' '}
            <code className="rounded bg-gray-100 px-1 text-xs">/</code> slash
            command in the editor.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {/* Search */}
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search snippets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              onClick={handleImport}
              type="button"
            >
              <UploadIcon className="size-3.5" />
              Import
            </button>
            <button
              className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              onClick={handleExportAll}
              type="button"
            >
              <DownloadIcon className="size-3.5" />
              Export All
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleFileChange}
            />
            <span className="ml-auto text-xs text-gray-400">
              {snippets.length} snippet{snippets.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Snippet list */}
          <div className="max-h-[400px] overflow-y-auto">
            {filteredSnippets.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">
                {search
                  ? 'No snippets match your search'
                  : 'No snippets yet. Save a block from the editor to get started.'}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {filteredSnippets.map((snippet) => (
                  <div
                    key={snippet.id}
                    className="flex items-start gap-2 rounded-md border border-gray-100 p-2.5 hover:border-gray-200 hover:bg-gray-50/50"
                  >
                    <BookmarkIcon className="mt-0.5 size-4 shrink-0 text-gray-400" />

                    {editingId === snippet.id ? (
                      /* Edit mode */
                      <div className="flex grow flex-col gap-1.5">
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-7 text-sm"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit();
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                        />
                        <Input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="h-7 text-sm"
                          placeholder="Description (optional)"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEdit();
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                        />
                        <div className="flex gap-1.5">
                          <button
                            className="rounded bg-black px-2 py-1 text-xs text-white"
                            onClick={saveEdit}
                            type="button"
                          >
                            Save
                          </button>
                          <button
                            className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-600"
                            onClick={() => setEditingId(null)}
                            type="button"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Display mode */
                      <>
                        <div className="grow">
                          <p className="text-sm font-medium text-gray-900">
                            {snippet.name}
                          </p>
                          {snippet.description && (
                            <p className="mt-0.5 text-xs text-gray-500">
                              {snippet.description}
                            </p>
                          )}
                          {snippet.tags && snippet.tags.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {snippet.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            onClick={() => startEdit(snippet)}
                            type="button"
                            title="Edit snippet"
                          >
                            <PencilIcon className="size-3.5" />
                          </button>
                          <button
                            className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                            onClick={() => {
                              removeSnippet(snippet.id);
                              toast.success('Snippet deleted');
                            }}
                            type="button"
                            title="Delete snippet"
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
