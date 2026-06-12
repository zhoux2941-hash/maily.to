import { useState } from 'react';
import {
  AlertTriangleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleXIcon,
} from 'lucide-react';
import { cn } from '~/lib/classname';
import type { QAResult } from '@maily-to/render';

type QAPanelProps = {
  result: QAResult | null;
  className?: string;
};

export function QAPanel({ result, className }: QAPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!result || result.stats.total === 0) {
    return null;
  }

  const { stats, violations } = result;

  return (
    <div
      className={cn(
        'mx-auto max-w-[calc(600px+80px)] px-10',
        className
      )}
    >
      <div className="overflow-hidden rounded-md border border-gray-200 bg-white">
        {/* Header — always visible, toggles expansion */}
        <button
          className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50"
          onClick={() => setIsExpanded((prev) => !prev)}
          type="button"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangleIcon
              className={cn(
                'size-4',
                stats.errors > 0 ? 'text-red-500' : 'text-yellow-500'
              )}
            />
            QA Issues
            <span className="text-xs font-normal text-gray-500">
              ({stats.errors} error{stats.errors !== 1 ? 's' : ''},{' '}
              {stats.warnings} warning
              {stats.warnings !== 1 ? 's' : ''})
            </span>
          </span>
          {isExpanded ? (
            <ChevronDownIcon className="size-4 text-gray-400" />
          ) : (
            <ChevronRightIcon className="size-4 text-gray-400" />
          )}
        </button>

        {/* Violation list — collapsible */}
        {isExpanded && (
          <div className="border-t border-gray-100">
            {violations.map((violation, index) => (
              <div
                key={`${violation.ruleId}-${violation.path ?? 'root'}-${index}`}
                className="flex items-start gap-2 border-b border-gray-50 px-3 py-2 last:border-b-0"
              >
                {violation.severity === 'error' ? (
                  <CircleXIcon className="mt-0.5 size-3.5 shrink-0 text-red-500" />
                ) : (
                  <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-yellow-500" />
                )}
                <div className="min-w-0">
                  <p className="text-sm text-gray-800">
                    {violation.message}
                  </p>
                  <p className="text-xs text-gray-400">
                    {violation.ruleId}
                    {violation.nodeType
                      ? ` · ${violation.nodeType}`
                      : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
