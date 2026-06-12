import type { PolicyViolation } from '@maily-to/shared';
import { AlertTriangleIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/editor/utils/classname';

type PolicyValidationBarProps = {
  violations: PolicyViolation[];
};

/**
 * A non-blocking amber banner that shows above the editor when
 * block policy violations exist in the document.
 */
export function PolicyValidationBar(props: PolicyValidationBarProps) {
  const { violations } = props;
  const [dismissed, setDismissed] = useState(false);

  if (violations.length === 0 || dismissed) {
    return null;
  }

  const errors = violations.filter(
    (v) => v.kind === 'disabled' || v.kind === 'required-missing'
  );
  const warnings = violations.filter((v) => v.kind === 'unique-exceeded');

  return (
    <div
      className={cn(
        'mly:mb-3 mly:flex mly:items-start mly:gap-2 mly:rounded-md mly:border mly:p-3 mly:text-sm',
        errors.length > 0
          ? 'mly:border-amber-300 mly:bg-amber-50 mly:text-amber-800'
          : 'mly:border-yellow-300 mly:bg-yellow-50 mly:text-yellow-800'
      )}
    >
      <AlertTriangleIcon className="mly:mt-0.5 mly:h-4 mly:w-4 mly:shrink-0" />
      <div className="mly:flex-1">
        <p className="mly:font-medium">
          {errors.length > 0
            ? 'Block policy violations'
            : 'Block policy warnings'}
        </p>
        <ul className="mly:mt-1 mly:list-disc mly:space-y-0.5 mly:pl-4">
          {violations.map((v, i) => (
            <li key={i}>{v.message}</li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        className="mly:shrink-0 mly:rounded mly:p-0.5 mly:hover:bg-amber-200/50"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
      >
        <XIcon className="mly:h-3.5 mly:w-3.5" />
      </button>
    </div>
  );
}
