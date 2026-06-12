import type { Editor } from '@tiptap/core';
import type { MailyIssue } from '@maily-to/render';
import { XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '~/lib/classname';

/**
 * Show a rich, dismissible toast listing template validation issues. Each row
 * carries the human-readable message, a breadcrumb of where it lives, and a
 * "Locate" button that selects, scrolls to, and pulse-highlights the offending
 * node in the editor.
 */
export function showIssues(issues: MailyIssue[], editor: Editor | null) {
  if (!issues?.length) {
    return;
  }

  toast.custom(
    (id) => (
      <div className="flex w-[380px] flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-gray-900">
            {issues.length === 1
              ? '1 issue needs your attention'
              : `${issues.length} issues need your attention`}
          </p>
          <button
            type="button"
            className="shrink-0 rounded p-0.5 text-gray-400 hover:text-gray-700"
            onClick={() => toast.dismiss(id)}
            aria-label="Dismiss"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <ul className="flex max-h-[280px] flex-col gap-1.5 overflow-auto">
          {issues.map((issue, index) => (
            <li
              key={index}
              className="flex items-start gap-2 rounded-md border border-gray-100 bg-gray-50 p-2"
            >
              <span
                className={cn(
                  'mt-1 size-2 shrink-0 rounded-full',
                  issue.severity === 'error' ? 'bg-red-500' : 'bg-amber-500'
                )}
                aria-hidden="true"
              />
              <div className="flex min-w-0 grow flex-col">
                <span className="text-sm text-gray-900">{issue.message}</span>
                {issue.location.breadcrumb && (
                  <span className="truncate text-xs text-gray-500">
                    {issue.location.breadcrumb}
                  </span>
                )}
              </div>
              {editor && (
                <button
                  type="button"
                  className="shrink-0 rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                  onClick={async () => {
                    // Import lazily so the heavy `@maily-to/core` editor bundle
                    // stays code-split (see email-editor.tsx) instead of being
                    // pulled into the page chunk just to locate a node.
                    const { focusMailyNode } = await import('@maily-to/core');
                    const located = focusMailyNode(editor, issue.location);
                    if (!located) {
                      toast.error('Could not locate this node in the editor');
                    }
                  }}
                >
                  Locate
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    ),
    { duration: Infinity }
  );
}
