import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import { BookCopy, Search, AlertTriangle, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { BaseButton } from '@/editor/components/base-button';
import {
  extractVariableNames,
} from '@/snippets/extract-variables';
import {
  detectConflicts,
  generateNamespace,
  rewriteNamespace,
  rewriteWithMapping,
  buildNamespaceMapping,
} from '@/snippets/namespace-rewriter';
import { useSnippets } from '@/snippets/snippet-manager';
import type { Snippet } from '@/snippets/types';

interface SnippetDialogProps {
  editor: Editor;
  open: boolean;
  onClose: () => void;
  /** Current template JSON, used for conflict detection */
  templateContent?: JSONContent;
}

export function SnippetDialog({
  editor,
  open,
  onClose,
  templateContent,
}: SnippetDialogProps) {
  const snippets = useSnippets();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [useNamespace, setUseNamespace] = useState(true);
  const [customNamespace, setCustomNamespace] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Filter snippets by search query
  const filteredSnippets = useMemo(() => {
    if (!query.trim()) return snippets;
    const q = query.toLowerCase();
    return snippets.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.description?.toLowerCase().includes(q)) ||
        s.tags?.some((t) => t.toLowerCase().includes(q))
    );
  }, [snippets, query]);

  // Selected snippet
  const selectedSnippet = useMemo(
    () => snippets.find((s) => s.id === selectedId) ?? null,
    [snippets, selectedId]
  );

  // Conflict detection
  const conflictReport = useMemo(() => {
    if (!selectedSnippet || !templateContent) return null;
    const templateVars = extractVariableNames(templateContent);
    return detectConflicts(selectedSnippet.variableNames, templateVars);
  }, [selectedSnippet, templateContent]);

  // Auto-generate namespace when snippet is selected
  useEffect(() => {
    if (selectedSnippet) {
      const existingNamespaces = snippets
        .filter((s) => s.id !== selectedSnippet.id)
        .flatMap((s) => s.variableNames)
        .filter((n) => n.includes('.'))
        .map((n) => n.split('.')[0]);

      const ns = generateNamespace(selectedSnippet.name, [
        ...new Set(existingNamespaces),
      ]);
      setCustomNamespace(ns);

      // Default to namespace mode when there are conflicts
      if (conflictReport?.hasConflicts) {
        setUseNamespace(true);
      }
    }
  }, [selectedSnippet, conflictReport]);

  // Focus search on open
  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 100);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const handleInsert = useCallback(() => {
    if (!selectedSnippet) return;

    let content: JSONContent;

    if (useNamespace && customNamespace.trim()) {
      // Apply namespace
      if (
        conflictReport?.hasConflicts &&
        Object.keys(conflictReport.conflicts).length > 0
      ) {
        // Use namespace mapping to rewrite all variables
        const mapping = buildNamespaceMapping(
          selectedSnippet.variableNames,
          customNamespace.trim()
        );
        content = rewriteWithMapping(selectedSnippet.content, mapping);
      } else {
        content = rewriteNamespace(
          selectedSnippet.content,
          customNamespace.trim()
        );
      }
    } else {
      content = selectedSnippet.content;
    }

    // Insert content at cursor position
    editor.chain().focus().insertContent(content).run();
    onClose();
  }, [selectedSnippet, useNamespace, customNamespace, conflictReport, editor, onClose]);

  // Variable mapping preview
  const variableMappingPreview = useMemo(() => {
    if (!selectedSnippet || !useNamespace || !customNamespace.trim()) return null;
    return selectedSnippet.variableNames.map((name) => ({
      original: name,
      rewritten: `${customNamespace.trim()}.${name}`,
    }));
  }, [selectedSnippet, useNamespace, customNamespace]);

  if (!open) return null;

  return createPortal(
    <div
      className="mly-editor mly:fixed mly:inset-0 mly:z-[99999] mly:flex mly:items-center mly:justify-center mly:bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mly:flex mly:h-[520px] mly:w-[720px] mly:max-w-[95vw] mly:flex-col mly:overflow-hidden mly:rounded-xl mly:border mly:border-gray-200 mly:bg-white mly:shadow-xl">
        {/* Header */}
        <div className="mly:flex mly:items-center mly:justify-between mly:border-b mly:border-gray-200 mly:px-4 mly:py-3">
          <div className="mly:flex mly:items-center mly:gap-2">
            <BookCopy className="mly:h-4 mly:w-4 mly:text-gray-500" />
            <span className="mly:text-sm mly:font-semibold mly:text-gray-900">
              Insert Snippet
            </span>
          </div>
          <BaseButton
            variant="ghost"
            size="sm"
            className="mly:h-7 mly:w-7 mly:p-0"
            onClick={onClose}
          >
            <X className="mly:h-3.5 mly:w-3.5" />
          </BaseButton>
        </div>

        {/* Body */}
        <div className="mly:flex mly:flex-1 mly:overflow-hidden">
          {/* Left: snippet list */}
          <div className="mly:flex mly:w-[240px] mly:shrink-0 mly:flex-col mly:border-r mly:border-gray-200">
            <div className="mly:p-2">
              <div className="mly:relative">
                <Search className="mly:absolute mly:left-2 mly:top-1/2 mly:h-3.5 mly:w-3.5 mly:-translate-y-1/2 mly:text-gray-400" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search snippets..."
                  className="mly:h-8 mly:w-full mly:rounded-md mly:border mly:border-gray-200 mly:bg-white mly:pl-7 mly:pr-2 mly:text-sm mly:text-gray-900 mly:outline-hidden mly:placeholder:text-gray-400 mly:focus:border-gray-400"
                />
              </div>
            </div>

            <div className="mly:flex-1 mly:overflow-y-auto">
              {filteredSnippets.length === 0 ? (
                <div className="mly:px-4 mly:py-8 mly:text-center mly:text-xs mly:text-gray-400">
                  {snippets.length === 0
                    ? 'No snippets saved yet'
                    : 'No matches found'}
                </div>
              ) : (
                filteredSnippets.map((snippet) => (
                  <button
                    key={snippet.id}
                    type="button"
                    className={`mly:block mly:w-full mly:px-3 mly:py-2 mly:text-left mly:transition-colors mly:hover:bg-gray-50 ${
                      selectedId === snippet.id
                        ? 'mly:bg-blue-50 mly:border-l-2 mly:border-l-blue-500'
                        : 'mly:border-l-2 mly:border-l-transparent'
                    }`}
                    onClick={() => setSelectedId(snippet.id)}
                  >
                    <div className="mly:text-sm mly:font-medium mly:text-gray-900">
                      {snippet.name}
                    </div>
                    {snippet.description && (
                      <div className="mly:mt-0.5 mly:text-xs mly:text-gray-500 mly:line-clamp-2">
                        {snippet.description}
                      </div>
                    )}
                    <div className="mly:mt-1 mly:flex mly:items-center mly:gap-1">
                      <span className="mly:inline-flex mly:items-center mly:rounded mly:bg-gray-100 mly:px-1.5 mly:py-0.5 mly:text-[10px] mly:font-medium mly:text-gray-600">
                        {snippet.variableNames.length} vars
                      </span>
                      {snippet.tags?.map((tag) => (
                        <span
                          key={tag}
                          className="mly:inline-flex mly:items-center mly:rounded mly:bg-blue-50 mly:px-1.5 mly:py-0.5 mly:text-[10px] mly:font-medium mly:text-blue-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right: configuration panel */}
          <div className="mly:flex mly:flex-1 mly:flex-col mly:overflow-y-auto mly:p-4">
            {!selectedSnippet ? (
              <div className="mly:flex mly:flex-1 mly:items-center mly:justify-center mly:text-sm mly:text-gray-400">
                Select a snippet to insert
              </div>
            ) : (
              <div className="mly:flex mly:flex-col mly:gap-4">
                {/* Snippet info */}
                <div>
                  <h3 className="mly:text-sm mly:font-semibold mly:text-gray-900">
                    {selectedSnippet.name}
                  </h3>
                  {selectedSnippet.description && (
                    <p className="mly:mt-1 mly:text-xs mly:text-gray-500">
                      {selectedSnippet.description}
                    </p>
                  )}
                </div>

                {/* Conflict banner */}
                {conflictReport?.hasConflicts && (
                  <div className="mly:flex mly:items-start mly:gap-2 mly:rounded-lg mly:border mly:border-yellow-200 mly:bg-yellow-50 mly:p-3">
                    <AlertTriangle className="mly:mt-0.5 mly:h-4 mly:w-4 mly:shrink-0 mly:text-yellow-600" />
                    <div>
                      <div className="mly:text-xs mly:font-medium mly:text-yellow-800">
                        {conflictReport.conflicts.length} variable conflict
                        {conflictReport.conflicts.length > 1 ? 's' : ''} detected
                      </div>
                      <div className="mly:mt-1 mly:text-[11px] mly:text-yellow-700">
                        Conflicting:{' '}
                        {conflictReport.conflicts
                          .slice(0, 5)
                          .join(', ')}
                        {conflictReport.conflicts.length > 5
                          ? ` +${conflictReport.conflicts.length - 5} more`
                          : ''}
                      </div>
                    </div>
                  </div>
                )}

                {/* Namespace toggle */}
                {selectedSnippet.variableNames.length > 0 && (
                  <div className="mly:flex mly:flex-col mly:gap-2">
                    <div className="mly:text-xs mly:font-medium mly:text-gray-700">
                      Variable Naming
                    </div>

                    <label className="mly:flex mly:cursor-pointer mly:items-center mly:gap-2">
                      <input
                        type="radio"
                        name="snippet-ns-mode"
                        checked={useNamespace}
                        onChange={() => setUseNamespace(true)}
                        className="mly:accent-blue-600"
                      />
                      <span className="mly:text-xs mly:text-gray-700">
                        Add namespace prefix
                      </span>
                    </label>

                    <label className="mly:flex mly:cursor-pointer mly:items-center mly:gap-2">
                      <input
                        type="radio"
                        name="snippet-ns-mode"
                        checked={!useNamespace}
                        onChange={() => setUseNamespace(false)}
                        className="mly:accent-blue-600"
                      />
                      <span className="mly:text-xs mly:text-gray-700">
                        Use original names
                      </span>
                    </label>

                    {useNamespace && (
                      <input
                        type="text"
                        value={customNamespace}
                        onChange={(e) => setCustomNamespace(e.target.value)}
                        placeholder="Namespace prefix"
                        className="mly:h-8 mly:w-48 mly:rounded-md mly:border mly:border-gray-200 mly:bg-white mly:px-2 mly:font-mono mly:text-xs mly:text-gray-900 mly:outline-hidden mly:placeholder:text-gray-400 mly:focus:border-blue-400"
                      />
                    )}
                  </div>
                )}

                {/* Variable mapping preview */}
                {variableMappingPreview && variableMappingPreview.length > 0 && (
                  <div className="mly:flex mly:flex-col mly:gap-1">
                    <div className="mly:text-xs mly:font-medium mly:text-gray-700">
                      Variable Mapping
                    </div>
                    <div className="mly:max-h-[180px] mly:overflow-y-auto mly:rounded-md mly:border mly:border-gray-200">
                      <table className="mly:w-full mly:text-xs">
                        <thead>
                          <tr className="mly:border-b mly:border-gray-200 mly:bg-gray-50">
                            <th className="mly:px-2 mly:py-1.5 mly:text-left mly:font-medium mly:text-gray-600">
                              Original
                            </th>
                            <th className="mly:px-2 mly:py-1.5 mly:text-left mly:font-medium mly:text-gray-600">
                              New Name
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {variableMappingPreview.map((v) => (
                            <tr
                              key={v.original}
                              className="mly:border-b mly:border-gray-100"
                            >
                              <td className="mly:px-2 mly:py-1 mly:font-mono mly:text-gray-700">
                                {v.original}
                              </td>
                              <td className="mly:px-2 mly:py-1 mly:font-mono mly:text-blue-700">
                                {v.rewritten}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mly:flex mly:items-center mly:justify-end mly:gap-2 mly:border-t mly:border-gray-200 mly:px-4 mly:py-3">
          <BaseButton variant="outline" size="sm" onClick={onClose}>
            Cancel
          </BaseButton>
          <BaseButton
            size="sm"
            disabled={!selectedSnippet}
            onClick={handleInsert}
          >
            Insert Snippet
          </BaseButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
