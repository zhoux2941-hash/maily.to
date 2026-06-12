import { toast } from 'sonner';
import type { NodeValidationError } from '~/lib/payload-schema';

/**
 * Display validation errors as rich sonner toasts.
 * Errors are shown as an error toast with a list of issues.
 * Warnings are shown as a warning toast (non-blocking).
 */
export function showValidationToast(errors: NodeValidationError[]) {
  const criticalErrors = errors.filter((e) => e.severity === 'error');
  const warnings = errors.filter((e) => e.severity === 'warning');

  if (criticalErrors.length > 0) {
    toast.error(
      <div>
        <p className="font-medium">Missing required values:</p>
        <ul className="mt-1 space-y-0.5">
          {criticalErrors.map((err, i) => (
            <li key={i} className="text-sm">
              {err.message}
              <span className="ml-1 text-gray-400">({err.nodeType})</span>
            </li>
          ))}
        </ul>
      </div>,
      { duration: 8000 }
    );
    return;
  }

  if (warnings.length > 0) {
    toast.warning(
      <div>
        <p className="font-medium">
          {warnings.length} field(s) have no test value:
        </p>
        <ul className="mt-1 space-y-0.5">
          {warnings.slice(0, 5).map((err, i) => (
            <li key={i} className="text-sm">
              {err.message}
              <span className="ml-1 text-gray-400">({err.nodeType})</span>
            </li>
          ))}
          {warnings.length > 5 && (
            <li className="text-sm text-gray-400">
              ...and {warnings.length - 5} more
            </li>
          )}
        </ul>
      </div>,
      { duration: 5000 }
    );
  }
}
