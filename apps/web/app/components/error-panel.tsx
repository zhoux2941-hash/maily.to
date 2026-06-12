import type { Editor } from '@tiptap/core';
import type { TemplateError } from '@maily-to/shared';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  XIcon,
} from 'lucide-react';
import { cn } from '~/lib/classname';

type ErrorPanelProps = {
  errors: TemplateError[];
  editor: Editor | null;
  onDismiss?: () => void;
};

const severityConfig = {
  error: { icon: AlertCircleIcon, color: 'text-red-500' },
  warning: { icon: AlertTriangleIcon, color: 'text-amber-500' },
  info: { icon: InfoIcon, color: 'text-blue-500' },
};

/**
 * Resolves an array-index path to a ProseMirror position.
 * Returns null if the path is invalid.
 */
function resolvePathToPos(doc: any, path: number[]): number | null {
  let pos = 0;
  let node = doc;
  for (let i = 0; i < path.length; i++) {
    const index = path[i];
    if (index >= node.childCount) return null;
    if (i > 0) pos += 1;
    for (let j = 0; j < index; j++) {
      pos += node.child(j).nodeSize;
    }
    node = node.child(index);
  }
  return pos;
}

export function ErrorPanel({ errors, editor, onDismiss }: ErrorPanelProps) {
  if (!errors.length) return null;

  const errorCount = errors.filter((e) => e.severity === 'error').length;
  const warningCount = errors.filter((e) => e.severity === 'warning').length;

  function jumpToError(error: TemplateError) {
    if (!editor) return;

    let targetPos: number | null = null;

    // Find by nodeId
    if (error.location.nodeId) {
      editor.state.doc.descendants((node, pos) => {
        if (node.attrs?.nodeId === error.location.nodeId) {
          targetPos = pos;
          return false; // stop traversal
        }
      });
    }

    // Fallback: resolve by path
    if (targetPos === null && error.location.path.length > 0) {
      targetPos = resolvePathToPos(editor.state.doc, error.location.path);
    }

    if (targetPos !== null) {
      // Select the node and scroll into view
      editor.commands.setTextSelection(targetPos);

      // Flash animation on the DOM element
      const dom = editor.view.nodeDOM(targetPos);
      if (dom instanceof HTMLElement) {
        dom.classList.add('mly-error-flash');
        dom.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => dom.classList.remove('mly-error-flash'), 1400);
      }
    }
  }

  return (
    <div className="mx-auto max-w-[calc(600px+80px)] px-10">
      <div
        className={cn(
          'rounded-lg border p-3',
          errorCount > 0
            ? 'border-red-200 bg-red-50'
            : 'border-amber-200 bg-amber-50'
        )}
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium">
            {errorCount > 0
              ? `${errorCount} error${errorCount > 1 ? 's' : ''}`
              : `${warningCount} warning${warningCount > 1 ? 's' : ''}`}
          </span>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-gray-400 hover:text-gray-600"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>
        <ul className="max-h-48 space-y-1 overflow-y-auto">
          {errors.map((error, i) => {
            const cfg = severityConfig[error.severity];
            const Icon = cfg.icon;
            return (
              <li key={i}>
                <button
                  onClick={() => jumpToError(error)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm',
                    'hover:bg-white/60 transition-colors',
                    cfg.color
                  )}
                >
                  <Icon className="mt-0.5 size-3.5 shrink-0" />
                  <span className="grow">{error.message}</span>
                  <span className="shrink-0 text-xs text-gray-400">
                    {error.location.nodeType}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
