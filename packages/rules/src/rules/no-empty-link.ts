import type { DocumentRule, RuleFinding } from '../types';
import { walkNodes } from '../walk';

/** Empty or placeholder (`#`) hrefs are treated as missing. */
function isEmptyHref(href: unknown): boolean {
  const value = String(href ?? '').trim();
  return value === '' || value === '#';
}

/**
 * Flags links that are intended but have no real destination: button URLs,
 * text `link` marks, and link cards. Variable-driven URLs are skipped (the
 * stored value is a variable name, not a literal URL). Image `externalLink`
 * is intentionally NOT checked: an image without a wrapping link is valid.
 */
export const noEmptyLinkRule: DocumentRule = {
  id: 'no-empty-link',
  title: 'No empty links',
  description: 'Links must point to a real destination.',
  phase: 'document',
  defaultSeverity: 'error',
  check({ content }) {
    const findings: RuleFinding[] = [];
    walkNodes(content, ({ node, path }) => {
      const type = node.type ?? '';
      const attrs = node.attrs ?? {};

      if (type === 'button' && !attrs.isUrlVariable && isEmptyHref(attrs.url)) {
        findings.push({
          message: 'A button has an empty link.',
          path,
          nodeType: 'button',
        });
      }

      if (type === 'linkCard' && isEmptyHref(attrs.link)) {
        findings.push({
          message: 'A link card has an empty link.',
          path,
          nodeType: 'linkCard',
        });
      }

      for (const mark of node.marks ?? []) {
        if (
          mark.type === 'link' &&
          !mark.attrs?.isUrlVariable &&
          isEmptyHref(mark.attrs?.href)
        ) {
          findings.push({
            message: 'A text link has an empty or placeholder URL.',
            path,
            nodeType: type,
          });
        }
      }
    });
    return findings;
  },
};
