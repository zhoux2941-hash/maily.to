import type { MailyIssue } from '@maily-to/shared';

/**
 * Thrown by `Maily.render()` (and friends) when a located issue with severity
 * `error` is encountered. Carries the structured {@link MailyIssue} so callers
 * can point the user at the offending node. The `message` is the issue message,
 * so existing `catch (e) { e.message }` handlers keep working.
 */
export class MailyValidationError extends Error {
  issue: MailyIssue;

  constructor(issue: MailyIssue) {
    super(issue.message);
    this.name = 'MailyValidationError';
    this.issue = issue;
  }
}
