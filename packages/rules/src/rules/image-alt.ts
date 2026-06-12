import type { DocumentRule, RuleFinding } from '../types';
import { walkNodes } from '../walk';

const IMAGE_TYPES = ['image', 'inlineImage', 'logo'];

/**
 * Every image-like node must carry non-empty alt text.
 *
 * Note: this MUST be checked on the JSON `attrs.alt`, not the rendered HTML,
 * because the renderer injects `'Image'`/`'Logo'` defaults
 * (`packages/render/src/maily.tsx`), so the HTML always has an alt attribute.
 */
export const imageAltRule: DocumentRule = {
  id: 'image-alt',
  title: 'Images need alt text',
  description: 'Every image must have descriptive alt text for accessibility.',
  phase: 'document',
  defaultSeverity: 'warning',
  check({ content }) {
    const findings: RuleFinding[] = [];
    walkNodes(content, ({ node, path }) => {
      const type = node.type ?? '';
      if (!IMAGE_TYPES.includes(type)) {
        return;
      }
      const alt = String(node.attrs?.alt ?? '').trim();
      if (!alt) {
        findings.push({
          message: `An ${type} block is missing alt text.`,
          path,
          nodeType: type,
        });
      }
    });
    return findings;
  },
};
