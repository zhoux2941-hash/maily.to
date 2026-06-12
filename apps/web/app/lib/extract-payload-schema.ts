import type { JSONContent } from '@tiptap/core';
import type {
  PayloadSchema,
  VariableRef,
  RepeatRef,
  ShowIfRef,
  VariableUsage,
} from './payload-schema';

/** Node types that support showIfKey (from codebase grep). */
const SHOW_IF_NODE_TYPES = new Set([
  'paragraph',
  'heading',
  'button',
  'spacer',
  'logo',
  'image',
  'section',
  'columns',
  'column',
  'repeat',
  'html',
]);

/**
 * Walk a TipTap JSONContent tree and extract all payload-relevant references:
 * variables (inline + URL/src), repeat `each` keys, and `showIfKey` conditionals.
 */
export function extractPayloadSchema(content: JSONContent): PayloadSchema {
  const variables: VariableRef[] = [];
  const repeats: RepeatRef[] = [];
  const showIfKeys: ShowIfRef[] = [];
  let nodeIndex = 0;

  function pushVariable(
    name: string,
    nodeType: string,
    idx: number,
    usage: VariableUsage,
    fallback: string | null = null,
    required = false
  ) {
    if (!name) return;
    variables.push({ name, fallback, required, nodeType, nodeIndex: idx, usage });
  }

  function walk(node: JSONContent): void {
    const idx = nodeIndex++;
    const attrs = node.attrs || {};
    const type = node.type || '';

    // 1. Inline variable nodes
    if (type === 'variable' && attrs.id) {
      pushVariable(
        attrs.id,
        'variable',
        idx,
        'text',
        attrs.fallback || null,
        attrs.required !== false
      );
    }

    // 2. Repeat each keys
    if (type === 'repeat' && attrs.each) {
      repeats.push({ eachKey: attrs.each, nodeIndex: idx });
    }

    // 3. showIfKey on supported node types
    if (SHOW_IF_NODE_TYPES.has(type) && attrs.showIfKey) {
      showIfKeys.push({ key: attrs.showIfKey, nodeType: type, nodeIndex: idx });
    }

    // 4. Button variable URL + text
    if (type === 'button') {
      if (attrs.isUrlVariable && attrs.url) {
        pushVariable(attrs.url, 'button', idx, 'url');
      }
      if (attrs.isTextVariable && attrs.text) {
        pushVariable(attrs.text, 'button', idx, 'text-variable');
      }
    }

    // 5. Image variable src + external link
    if (type === 'image') {
      if (attrs.isSrcVariable && attrs.src) {
        pushVariable(attrs.src, 'image', idx, 'src');
      }
      if (attrs.isExternalLinkVariable && attrs.externalLink) {
        pushVariable(attrs.externalLink, 'image', idx, 'external-link');
      }
    }

    // 6. Logo variable src
    if (type === 'logo' && attrs.isSrcVariable && attrs.src) {
      pushVariable(attrs.src, 'logo', idx, 'src');
    }

    // 7. Link marks with isUrlVariable
    if (node.marks) {
      for (const mark of node.marks) {
        if (mark.type === 'link' && mark.attrs?.isUrlVariable && mark.attrs?.href) {
          pushVariable(mark.attrs.href, 'link', idx, 'url');
        }
      }
    }

    // 8. Recurse into children
    if (node.content) {
      for (const child of node.content) {
        walk(child);
      }
    }
  }

  if (content.content) {
    for (const child of content.content) {
      walk(child);
    }
  }

  return {
    variables,
    repeats,
    showIfKeys,
    uniqueVariableNames: [
      ...new Set(variables.map((v) => v.name).filter(Boolean)),
    ],
    uniqueRepeatKeys: [
      ...new Set(repeats.map((r) => r.eachKey).filter(Boolean)),
    ],
    uniqueShowIfKeys: [
      ...new Set(showIfKeys.map((s) => s.key).filter(Boolean)),
    ],
  };
}
