import type { DocumentRule } from '../types';
import { walkNodes } from '../walk';

export const requireFooterRule: DocumentRule = {
  id: 'require-footer',
  title: 'Footer required',
  description: 'The email must include a footer block.',
  phase: 'document',
  defaultSeverity: 'error',
  check({ content }) {
    let found = false;
    walkNodes(content, ({ node }) => {
      if (node.type === 'footer') {
        found = true;
      }
    });
    return found ? [] : [{ message: 'Email is missing a footer block.' }];
  },
};
