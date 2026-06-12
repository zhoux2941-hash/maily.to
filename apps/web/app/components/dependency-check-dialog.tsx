import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import {
  ShieldCheckIcon,
  ShieldAlertIcon,
  Loader2Icon,
  AlertCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  ChevronRightIcon,
  RefreshCwIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import type { DependencyIssue, DependencyReport } from '@maily-to/render';
import { cn } from '~/lib/classname';
import { useDependencyCheck } from '~/hooks/use-dependency-check';

type DependencyCheckDialogProps = {
  previewText?: string;
  editor: Editor | null;
};

export function DependencyCheckDialog(
  props: DependencyCheckDialogProps
) {
  const { previewText = '', editor } = props;

  const [open, setOpen] = useState(false);
  const { runCheck, lastReport, isChecking } = useDependencyCheck({
    editor,
    previewText,
  });

  const handleOpen = async () => {
    setOpen(true);
    if (editor) {
      await runCheck();
    }
  };

  const hasIssues =
    lastReport &&
    (lastReport.summary.errors > 0 || lastReport.summary.warnings > 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();

          if (!editor) {
            return;
          }

          handleOpen();
        }}
        disabled={isChecking}
      >
        {isChecking ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : hasIssues ? (
          <ShieldAlertIcon className="inline-block size-4 shrink-0 text-amber-300 lg:mr-1" />
        ) : (
          <ShieldCheckIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        )}
        <span className="hidden lg:inline-block">Check Dependencies</span>
      </DialogTrigger>

      {open && (
        <DialogContent className="z-[99999] max-h-[80vh] max-w-[560px] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Template Dependency Check</DialogTitle>
            <DialogDescription>
              External dependencies found in your email template
            </DialogDescription>
          </DialogHeader>

          {isChecking && !lastReport ? (
            <div className="flex items-center justify-center py-8">
              <Loader2Icon className="size-6 animate-spin text-gray-400" />
              <span className="ml-2 text-sm text-gray-500">
                Scanning template...
              </span>
            </div>
          ) : lastReport ? (
            <ReportView report={lastReport} />
          ) : null}

          <div className="flex items-center justify-between border-t border-gray-100 pt-4">
            <button
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              onClick={async () => {
                if (editor) {
                  await runCheck();
                }
              }}
              disabled={isChecking}
            >
              {isChecking ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
              Re-check
            </button>
            <button
              className="rounded-md bg-black px-3 py-1.5 text-sm text-white hover:bg-gray-800"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function ReportView({ report }: { report: DependencyReport }) {
  const { summary, issues } = report;

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
        {summary.errors > 0 && (
          <span className="inline-flex items-center gap-1 text-red-700">
            <AlertCircleIcon className="size-3.5" />
            {summary.errors} error{summary.errors !== 1 ? 's' : ''}
          </span>
        )}
        {summary.warnings > 0 && (
          <span className="inline-flex items-center gap-1 text-amber-700">
            <AlertTriangleIcon className="size-3.5" />
            {summary.warnings} warning{summary.warnings !== 1 ? 's' : ''}
          </span>
        )}
        {summary.infos > 0 && (
          <span className="inline-flex items-center gap-1 text-blue-700">
            <InfoIcon className="size-3.5" />
            {summary.infos} info{summary.infos !== 1 ? 's' : ''}
          </span>
        )}
        {summary.total === 0 && (
          <span className="text-gray-500">No issues found</span>
        )}
      </div>

      {errors.length > 0 && (
        <IssueGroup
          title="Errors"
          issues={errors}
          defaultExpanded
          severityColor="red"
        />
      )}

      {warnings.length > 0 && (
        <IssueGroup
          title="Warnings"
          issues={warnings}
          defaultExpanded={errors.length === 0}
          severityColor="amber"
        />
      )}

      {infos.length > 0 && (
        <IssueGroup
          title="Info"
          issues={infos}
          defaultExpanded={false}
          severityColor="blue"
        />
      )}
    </div>
  );
}

function IssueGroup({
  title,
  issues,
  defaultExpanded,
  severityColor,
}: {
  title: string;
  issues: DependencyIssue[];
  defaultExpanded: boolean;
  severityColor: 'red' | 'amber' | 'blue';
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const colorClasses = {
    red: 'text-red-700 bg-red-50 border-red-200',
    amber: 'text-amber-700 bg-amber-50 border-amber-200',
    blue: 'text-blue-700 bg-blue-50 border-blue-200',
  };

  return (
    <div
      className={cn(
        'rounded-lg border',
        colorClasses[severityColor]
      )}
    >
      <button
        className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-sm font-medium"
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronRightIcon
          className={cn(
            'size-4 shrink-0 transition-transform',
            expanded && 'rotate-90'
          )}
        />
        {title} ({issues.length})
      </button>

      {expanded && (
        <div className="border-t border-inherit px-3 pb-2">
          {issues.map((issue) => (
            <IssueRow key={issue.id} issue={issue} />
          ))}
        </div>
      )}
    </div>
  );
}

function IssueRow({ issue }: { issue: DependencyIssue }) {
  const SeverityIcon =
    issue.severity === 'error'
      ? AlertCircleIcon
      : issue.severity === 'warning'
        ? AlertTriangleIcon
        : InfoIcon;

  return (
    <div className="border-b border-inherit py-2 last:border-b-0">
      <div className="flex items-start gap-2">
        <SeverityIcon className="mt-0.5 size-3.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm">{issue.message}</p>
          {issue.nodePath && (
            <p className="mt-0.5 font-mono text-xs opacity-70">
              {issue.nodePath}
            </p>
          )}
          {issue.value && (
            <p className="mt-0.5 truncate font-mono text-xs opacity-60">
              {issue.value.length > 80
                ? issue.value.slice(0, 80) + '...'
                : issue.value}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
