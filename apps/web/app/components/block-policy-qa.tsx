import type { PolicyIssue } from '@maily-to/core';
import { AlertTriangleIcon, CheckCircle2Icon } from 'lucide-react';
import { cn } from '~/lib/classname';

type BlockPolicyQaProps = {
  issues: PolicyIssue[];
  className?: string;
};

const ISSUE_LABEL: Record<PolicyIssue['code'], string> = {
  'required-missing': 'Required block missing',
  'disabled-present': 'Disabled block present',
  'duplicate-once': 'Block used more than once',
};

/**
 * Presentational QA panel for template block-policy issues. It is fed live
 * issues (from `useBlockPolicyIssues`) so it mirrors exactly what publish
 * validation enforces on the server — the two share `validateBlockPolicy`.
 */
export function BlockPolicyQa(props: BlockPolicyQaProps) {
  const { issues, className } = props;

  if (issues.length === 0) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700',
          className
        )}
      >
        <CheckCircle2Icon className="size-4 shrink-0" />
        <span>Template block policy is satisfied.</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700',
        className
      )}
    >
      <p className="flex items-center gap-2 font-medium">
        <AlertTriangleIcon className="size-4 shrink-0" />
        <span>
          {issues.length} block policy{' '}
          {issues.length === 1 ? 'issue' : 'issues'}
        </span>
      </p>
      <ul className="mt-1.5 space-y-1 pl-6">
        {issues.map((issue) => (
          <li
            key={`${issue.code}-${issue.blockType}`}
            className="list-disc marker:text-red-400"
          >
            <span className="font-medium">{ISSUE_LABEL[issue.code]}:</span>{' '}
            {issue.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
