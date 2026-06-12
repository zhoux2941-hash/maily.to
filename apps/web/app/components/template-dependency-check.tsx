import { useMutation } from '@tanstack/react-query';
import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangleIcon, ListChecksIcon, Loader2Icon } from 'lucide-react';
import type { EditorThemeOptions } from '@maily-to/shared';
import {
  warningTargetsDependency,
  type DependencyReport,
  type DependencyType,
  type TemplateDependency,
} from '@maily-to/render';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import { fetchDependencies } from '~/lib/dependency-check';

type TemplateDependencyCheckProps = {
  editor: Editor | null;
  previewText?: string;
  theme?: EditorThemeOptions;
};

const GROUPS: { type: DependencyType; label: string }[] = [
  { type: 'image', label: 'Images' },
  { type: 'button-link', label: 'Button links' },
  { type: 'link', label: 'Links' },
  { type: 'variable-link', label: 'Variable links' },
  { type: 'web-font', label: 'Web font' },
  { type: 'preview-text', label: 'Preview text' },
  { type: 'tracking-pixel', label: 'Tracking pixel' },
];

export function TemplateDependencyCheck(props: TemplateDependencyCheckProps) {
  const { editor, previewText, theme } = props;

  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<DependencyReport | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: () => fetchDependencies(editor, { previewText, theme }),
    onSuccess: (data) => {
      setReport(data);
      setOpen(true);
    },
    onError: (error) => {
      toast.error(error?.message || 'Failed to check template dependencies');
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="flex min-h-[28px] cursor-pointer items-center justify-center rounded-md bg-black px-2 py-1 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50 max-lg:w-7"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();

          if (!editor) {
            toast.error('No email content to check');
            return;
          }

          setReport(null);
          mutate();
        }}
        disabled={isPending}
      >
        {isPending ? (
          <Loader2Icon className="inline-block size-4 shrink-0 animate-spin lg:mr-1" />
        ) : (
          <ListChecksIcon className="inline-block size-4 shrink-0 lg:mr-1" />
        )}
        <span className="hidden lg:inline-block">Dependencies</span>
      </DialogTrigger>

      {open && report && (
        <DialogContent className="z-[99999] max-h-[85vh] max-w-[560px] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Template dependency check</DialogTitle>
            <DialogDescription>
              All external dependencies this template pulls in, with their final
              rendered values.
            </DialogDescription>
          </DialogHeader>

          {report.warnings.length > 0 && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <AlertTriangleIcon className="size-4 shrink-0" />
                {report.warnings.length} issue
                {report.warnings.length === 1 ? '' : 's'} found
              </div>
              <ul className="list-disc space-y-0.5 pl-5">
                {report.warnings.map((warning, index) => (
                  <li key={index}>{warning.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-4">
            {GROUPS.map(({ type, label }) => {
              const deps = report.dependencies.filter(
                (dep) => dep.type === type
              );
              if (deps.length === 0) {
                return null;
              }
              return (
                <DependencyGroup
                  key={type}
                  label={label}
                  deps={deps}
                  report={report}
                />
              );
            })}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function DependencyGroup(props: {
  label: string;
  deps: TemplateDependency[];
  report: DependencyReport;
}) {
  const { label, deps, report } = props;

  return (
    <div>
      <h4 className="mb-1.5 text-sm font-medium text-gray-700">
        {label} ({deps.length})
      </h4>
      <ul className="space-y-1.5">
        {deps.map((dep, index) => {
          const warned = report.warnings.some((warning) =>
            warningTargetsDependency(warning, dep)
          );

          return (
            <li
              key={index}
              className="rounded-md border border-gray-200 p-2 text-sm"
            >
              <div className="flex items-center gap-1.5">
                {warned && (
                  <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
                )}
                <span className="break-all font-mono text-xs">
                  {dep.value || '(empty)'}
                </span>
                {dep.isVariable && (
                  <span className="shrink-0 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                    variable
                  </span>
                )}
              </div>
              {dep.resolvedValues.length > 0 && (
                <div className="mt-1 break-all text-xs text-gray-500">
                  → {dep.resolvedValues.join(', ')}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
