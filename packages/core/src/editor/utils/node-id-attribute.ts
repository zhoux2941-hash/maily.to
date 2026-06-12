/**
 * Returns the `nodeId` attribute descriptor.
 * Spread into any node's `addAttributes()` return value to enable
 * stable identification for the Error Location Protocol.
 */
export function nodeIdAttribute() {
  return {
    nodeId: {
      default: null,
      parseHTML: (element: HTMLElement) =>
        element.getAttribute('data-node-id') || null,
      renderHTML: (attributes: Record<string, any>) => {
        if (!attributes.nodeId) return {};
        return { 'data-node-id': attributes.nodeId };
      },
    },
  };
}

/**
 * Node types that should receive a stable nodeId.
 * Excludes `text` and `hardBreak` (leaf/inline, identified by position).
 */
export const NODE_ID_TYPES = new Set([
  'paragraph',
  'heading',
  'footer',
  'blockquote',
  'button',
  'image',
  'logo',
  'spacer',
  'horizontalRule',
  'section',
  'columns',
  'column',
  'repeat',
  'htmlCodeBlock',
  'bulletList',
  'orderedList',
  'listItem',
  'linkCard',
  'variable',
  'inlineImage',
]);
