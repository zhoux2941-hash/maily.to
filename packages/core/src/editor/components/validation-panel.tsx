import { useMemo, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { Copy, Download, X, Repeat, Eye, Type, Link, Image } from 'lucide-react';
import { createPortal } from 'react-dom';
import { BaseButton } from '@/editor/components/base-button';
import { extractVariables } from '@/snippets/extract-variables';
import type { VariableReference } from '@/snippets/types';

interface ValidationPanelProps {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}

/** Metadata for a variable grouped from references */
interface VariableInfo {
  name: string;
  namespace: string | null;
  baseName: string;
  occurrences: number;
  nodeTypes: string[];
  isInsideRepeat: boolean;
}

/** Parse namespace from a dot-separated variable name */
function parseNamespace(name: string): { namespace: string | null; baseName: string } {
  const dotIndex = name.indexOf('.');
  if (dotIndex === -1) return { namespace: null, baseName: name };
  return {
    namespace: name.substring(0, dotIndex),
    baseName: name.substring(dotIndex + 1),
  };
}

/** Icon for node type */
function NodeTypeIcon({ nodeType }: { nodeType: string }) {
  switch (nodeType) {
    case 'variable':
      return <Type className="mly:h-3 mly:w-3" />;
    case 'repeat':
      return <Repeat className="mly:h-3 mly:w-3" />;
    case 'link':
      return <Link className="mly:h-3 mly:w-3" />;
    case 'image':
    case 'logo':
    case 'inlineImage':
      return <Image className="mly:h-3 mly:w-3" />;
    default:
      return <Eye className="mly:h-3 mly:w-3" />;
  }
}

export function ValidationPanel({ editor, open, onClose }: ValidationPanelProps) {
  const [copied, setCopied] = useState(false);

  // Analyze all variables in the current template
  const variableInfos = useMemo(() => {
    if (!open) return [];
    const content = editor.getJSON();
    const refs = extractVariables(content);

    // Group by variable name
    const groups = new Map<string, VariableReference[]>();
    for (const ref of refs) {
      const existing = groups.get(ref.name) || [];
      existing.push(ref);
      groups.set(ref.name, existing);
    }

    // Build info objects
    return [...groups.entries()].map(([name, refs]) => {
      const { namespace, baseName } = parseNamespace(name);
      const nodeTypes = [...new Set(refs.map((r) => r.nodeType))];
      const isInsideRepeat = refs.some((r) => r.isInsideRepeat);
      return {
        name,
        namespace,
        baseName,
        occurrences: refs.length,
        nodeTypes,
        isInsideRepeat,
      };
    });
  }, [open, editor]);

  // Group by namespace for display
  const namespaceGroups = useMemo(() => {
    const groups = new Map<string, VariableInfo[]>();
    for (const info of variableInfos) {
      const key = info.namespace || '(no namespace)';
      const existing = groups.get(key) || [];
      existing.push(info);
      groups.set(key, existing);
    }
    return [...groups.entries()].sort(([a], [b]) => {
      if (a === '(no namespace)') return 1;
      if (b === '(no namespace)') return -1;
      return a.localeCompare(b);
    });
  }, [variableInfos]);

  const handleCopyAll = () => {
    const names = variableInfos.map((v) => v.name).join('\n');
    navigator.clipboard.writeText(names).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleExportJson = () => {
    const data = JSON.stringify(variableInfos, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'template-variables.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return createPortal(
    <div
      className="mly-editor mly:fixed mly:inset-0 mly:z-[99999] mly:flex mly:items-start mly:justify-end mly:bg-black/20"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mly:m-4 mly:flex mly:h-[calc(100vh-2rem)] mly:w-[360px] mly:max-w-[90vw] mly:flex-col mly:overflow-hidden mly:rounded-xl mly:border mly:border-gray-200 mly:bg-white mly:shadow-xl">
        {/* Header */}
        <div className="mly:flex mly:items-center mly:justify-between mly:border-b mly:border-gray-200 mly:px-4 mly:py-3">
          <div className="mly:flex mly:items-center mly:gap-2">
            <span className="mly:text-sm mly:font-semibold mly:text-gray-900">
              Variables
            </span>
            <span className="mly:inline-flex mly:items-center mly:rounded-full mly:bg-gray-100 mly:px-2 mly:py-0.5 mly:text-xs mly:font-medium mly:text-gray-600">
              {variableInfos.length}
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
        <div className="mly:flex-1 mly:overflow-y-auto mly:p-3">
          {variableInfos.length === 0 ? (
            <div className="mly:py-12 mly:text-center mly:text-sm mly:text-gray-400">
              No variables found in this template
            </div>
          ) : (
            <div className="mly:flex mly:flex-col mly:gap-4">
              {namespaceGroups.map(([namespace, vars]) => (
                <div key={namespace}>
                  <div className="mly:mb-2 mly:flex mly:items-center mly:gap-1.5">
                    <span
                      className={`mly:inline-flex mly:items-center mly:rounded mly:px-1.5 mly:py-0.5 mly:text-[10px] mly:font-semibold ${
                        namespace === '(no namespace)'
                          ? 'mly:bg-gray-100 mly:text-gray-600'
                          : 'mly:bg-blue-50 mly:text-blue-700'
                      }`}
                    >
                      {namespace}
                    </span>
                    <span className="mly:text-[10px] mly:text-gray-400">
                      ({vars.length})
                    </span>
                  </div>

                  <div className="mly:flex mly:flex-col mly:gap-1">
                    {vars.map((info) => (
                      <div
                        key={info.name}
                        className="mly:flex mly:items-center mly:justify-between mly:rounded-md mly:border mly:border-gray-100 mly:px-2 mly:py-1.5 mly:hover:bg-gray-50"
                      >
                        <div className="mly:flex mly:min-w-0 mly:flex-1 mly:items-center mly:gap-1.5">
                          <span className="mly:truncate mly:font-mono mly:text-xs mly:text-gray-800">
                            {info.baseName}
                          </span>
                          {info.isInsideRepeat && (
                            <Repeat className="mly:h-2.5 mly:w-2.5 mly:shrink-0 mly:text-rose-400" />
                          )}
                        </div>

                        <div className="mly:flex mly:shrink-0 mly:items-center mly:gap-1">
                          <span className="mly:text-[10px] mly:text-gray-400">
                            x{info.occurrences}
                          </span>
                          <div className="mly:flex mly:gap-0.5">
                            {info.nodeTypes.map((nt) => (
                              <span
                                key={nt}
                                className="mly:inline-flex mly:items-center mly:rounded mly:bg-gray-50 mly:p-0.5 mly:text-gray-400"
                                title={nt}
                              >
                                <NodeTypeIcon nodeType={nt} />
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer actions */}
        {variableInfos.length > 0 && (
          <div className="mly:flex mly:items-center mly:gap-2 mly:border-t mly:border-gray-200 mly:px-3 mly:py-2">
            <BaseButton
              variant="outline"
              size="sm"
              className="mly:h-7 mly:flex-1 mly:text-xs"
              onClick={handleCopyAll}
            >
              <Copy className="mly:mr-1 mly:h-3 mly:w-3" />
              {copied ? 'Copied!' : 'Copy All'}
            </BaseButton>
            <BaseButton
              variant="outline"
              size="sm"
              className="mly:h-7 mly:flex-1 mly:text-xs"
              onClick={handleExportJson}
            >
              <Download className="mly:mr-1 mly:h-3 mly:w-3" />
              Export JSON
            </BaseButton>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
