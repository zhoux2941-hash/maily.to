import type { QARule } from '../types';
import { requireFooter } from './require-footer';
import { requireUnsubscribe } from './require-unsubscribe';
import { imageAltText } from './image-alt-text';
import { noEmptyLinks } from './no-empty-links';
import { noUndeclaredVariables } from './no-undeclared-variables';

export {
  requireFooter,
  requireUnsubscribe,
  imageAltText,
  noEmptyLinks,
  noUndeclaredVariables,
};

/**
 * Returns the default set of built-in QA rules.
 */
export function getDefaultRules(): QARule[] {
  return [
    requireFooter,
    requireUnsubscribe,
    imageAltText,
    noEmptyLinks,
    noUndeclaredVariables,
  ];
}
