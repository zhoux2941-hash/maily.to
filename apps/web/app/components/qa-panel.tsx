import {
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleXIcon,
  InfoIcon,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '~/lib/classname';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import type { QaIssue, QaReport, RuleSeverity } from '~/lib/qa';

const SEVERITY_ICON: Record<RuleSeverity, LucideIcon> = {
  error: CircleXIcon,
  warning: CircleAlertIcon,
  info: InfoIcon,
};

const SEVERITY_COLOR: Record<RuleSeverity, string> = {
  error: 'text-red-600',
  warning: 'text-amber-600',
  info: 'text-blue-600',
};

type QaPanelProps = {
  report: QaReport | null;
  className?: string;
  contentClassName?: string;
};

/**
 * Presentational summary of a {@link QaReport}. Reused verbatim by the editor
 * toolbar and the preview dialog so the exact same issues render everywhere.
 */
export function QaPanel(props: QaPanelProps) {
  const { report, className, contentClassName } = props;

  if (!report) {
    return (
      <span
        className={cn(
          'flex min-h-[28px] items-center gap-1 rounded-md px-2 py-1 text-sm text-gray-400',
          className
        )}
      >
        <CircleCheckIcon className="size-4 shrink-0" />
        <span className="hidden lg:inline-block">QA</span>
      </span>
    );
  }

  const { summary, issues, deferredRuleIds } = report;
  const hasError = summary.error > 0;
  const hasWarning = summary.warning > 0;

  const triggerColor = hasError
    ? 'text-red-600 hover:bg-red-50'
    : hasWarning
      ? 'text-amber-600 hover:bg-amber-50'
      : 'text-emerald-600 hover:bg-emerald-50';

  const TriggerIcon = hasError
    ? CircleXIcon
    : hasWarning
      ? CircleAlertIcon
      : CircleCheckIcon;

  const triggerLabel = hasError
    ? `${summary.error} error${summary.error === 1 ? '' : 's'}`
    : hasWarning
      ? `${summary.warning} warning${summary.warning === 1 ? '' : 's'}`
      : 'QA passed';

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          'flex min-h-[28px] cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-sm transition-colors',
          triggerColor,
          className
        )}
      >
        <TriggerIcon className="size-4 shrink-0" />
        <span className="hidden lg:inline-block">{triggerLabel}</span>
        <ChevronDownIcon className="size-3 shrink-0 opacity-60" />
      </PopoverTrigger>

      <PopoverContent align="start" className={cn('w-80 p-0', contentClassName)}>
        <div className="border-b border-gray-100 px-3 py-2">
          <p className="text-sm font-medium text-gray-900">Template QA</p>
          <p className="text-xs text-gray-500">
            {summary.error} error{summary.error === 1 ? '' : 's'} ·{' '}
            {summary.warning} warning{summary.warning === 1 ? '' : 's'} ·{' '}
            {summary.info} info
          </p>
        </div>

        {issues.length === 0 ? (
          <div className="flex items-center gap-2 px-3 py-3 text-sm text-emerald-600">
            <CircleCheckIcon className="size-4 shrink-0" />
            All checks passed.
          </div>
        ) : (
          <ul className="max-h-72 divide-y divide-gray-100 overflow-y-auto">
            {issues.map((issue, index) => (
              <QaIssueRow key={`${issue.ruleId}-${index}`} issue={issue} />
            ))}
          </ul>
        )}

        {deferredRuleIds.length > 0 && (
          <div className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
            Checked on preview/send: {deferredRuleIds.join(', ')}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function QaIssueRow(props: { issue: QaIssue }) {
  const { issue } = props;
  const Icon = SEVERITY_ICON[issue.severity];

  return (
    <li className="flex items-start gap-2 px-3 py-2">
      <Icon
        className={cn('mt-0.5 size-4 shrink-0', SEVERITY_COLOR[issue.severity])}
      />
      <div className="min-w-0">
        <p className="break-words text-sm text-gray-800">{issue.message}</p>
        <p className="text-xs text-gray-400">{issue.ruleId}</p>
      </div>
    </li>
  );
}
