/**
 * Shared TipTap attribute definitions for plain text strategy.
 * Spread into any node extension's addAttributes() to support
 * skipInPlainText and plainTextOverride.
 */
export function plainTextAttributes() {
  return {
    skipInPlainText: {
      default: false,
      parseHTML: (element: HTMLElement) => {
        return element.getAttribute('data-skip-in-plain-text') === 'true';
      },
      renderHTML: (attributes: Record<string, any>) => {
        if (!attributes.skipInPlainText) {
          return {};
        }
        return {
          'data-skip-in-plain-text': 'true',
        };
      },
    },
    plainTextOverride: {
      default: null as string | null,
      parseHTML: (element: HTMLElement) => {
        return element.getAttribute('data-plain-text-override') || null;
      },
      renderHTML: (attributes: Record<string, any>) => {
        if (!attributes.plainTextOverride) {
          return {};
        }
        return {
          'data-plain-text-override': attributes.plainTextOverride,
        };
      },
    },
  };
}
