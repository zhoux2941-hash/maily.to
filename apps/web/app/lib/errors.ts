import type { ZodError } from 'zod';
import type { MailyIssue } from '@maily-to/render';
import { json } from './response';

export function serializeZodError(error: ZodError) {
  return json(
    {
      status: 400,
      message: error.errors?.map((e) => e.message)?.join(', '),
      errors: error?.errors || [],
    },
    {
      status: 400,
    }
  );
}

/**
 * Build the JSON body returned when a template fails validation. Surfaces a
 * short human-readable message (the first error) plus the full structured issue
 * list so the client can render a located, clickable list. The `errors` key is
 * kept so the existing client error handling (`'errors' in data`) keeps working.
 */
export function summarizeIssues(issues: MailyIssue[]) {
  const errors = issues.filter((issue) => issue.severity === 'error');
  const primary = errors[0] ?? issues[0];
  const extra = errors.length > 1 ? ` (+${errors.length - 1} more)` : '';
  const message = primary
    ? `${primary.message}${extra}`
    : 'The template has issues that need to be fixed.';

  return {
    status: 422,
    message,
    errors: issues,
    issues,
  };
}
