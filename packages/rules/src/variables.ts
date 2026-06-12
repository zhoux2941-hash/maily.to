import type { JSONContent } from '@tiptap/core';
import { stripProtocol, walkNodes } from './walk';

export type VariableSource =
  | 'variable-node'
  | 'link-mark'
  | 'button-url'
  | 'button-text'
  | 'image-src'
  | 'image-link'
  | 'repeat-each'
  | 'show-if';

export interface VariableReference {
  name: string;
  source: VariableSource;
  path: number[];
}

const IMAGE_TYPES = ['image', 'inlineImage', 'logo'];

function pushName(
  refs: VariableReference[],
  raw: unknown,
  source: VariableSource,
  path: number[]
): void {
  const name = stripProtocol(String(raw ?? '').trim());
  if (name) {
    refs.push({ name, source, path });
  }
}

/**
 * Collect every variable referenced anywhere in the document, across all the
 * forms the renderer understands (see `packages/render/src/maily.tsx`):
 * `variable` nodes, url/text/src/externalLink variable flags, `repeat.each`
 * and `showIfKey`.
 */
export function collectReferencedVariables(
  content: JSONContent
): VariableReference[] {
  const refs: VariableReference[] = [];

  walkNodes(content, ({ node, path }) => {
    const type = node.type ?? '';
    const attrs = node.attrs ?? {};

    if (type === 'variable') {
      pushName(refs, attrs.id, 'variable-node', path);
    }

    if (type === 'button') {
      if (attrs.isUrlVariable) {
        pushName(refs, attrs.url, 'button-url', path);
      }
      if (attrs.isTextVariable) {
        pushName(refs, attrs.text, 'button-text', path);
      }
    }

    if (IMAGE_TYPES.includes(type)) {
      if (attrs.isSrcVariable) {
        pushName(refs, attrs.src, 'image-src', path);
      }
      if (attrs.isExternalLinkVariable) {
        pushName(refs, attrs.externalLink, 'image-link', path);
      }
    }

    if (type === 'repeat' || type === 'for') {
      pushName(refs, attrs.each, 'repeat-each', path);
    }

    if (attrs.showIfKey) {
      pushName(refs, attrs.showIfKey, 'show-if', path);
    }

    for (const mark of node.marks ?? []) {
      if (mark.type === 'link' && mark.attrs?.isUrlVariable) {
        pushName(refs, mark.attrs?.href, 'link-mark', path);
      }
    }
  });

  return refs;
}
